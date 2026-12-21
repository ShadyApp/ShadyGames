import { barChart, lineChart, shortDate } from './charts.js';

/* ---------------- Outils ---------------- */

/** Crée un élément. Les textes passent toujours par textContent (jamais de HTML injecté). */
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

const nf = new Intl.NumberFormat('fr-FR');
const n0 = (v) => (v == null ? '–' : nf.format(Math.round(v)));
const n1 = (v, d = 1) => (v == null ? '–' : new Intl.NumberFormat('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: d }).format(v));
const compactNum = (v) => (v == null ? '–' : Math.abs(v) >= 10000 ? new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(v) : nf.format(Math.round(v)));
let CUR = 'EUR';
const money = (v, digits = 2) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: CUR, maximumFractionDigits: digits, minimumFractionDigits: digits }).format(v || 0);
const moneyShort = (v) => (Math.abs(v) >= 1000 ? money(v, 0) : money(v));
const bytes = (b) => {
  if (b == null) return '–';
  const u = ['o', 'Ko', 'Mo', 'Go', 'To', 'Po'];
  let i = 0;
  while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; }
  return `${n1(b, b >= 100 ? 0 : 1)} ${u[i]}`;
};
const rel = (iso) => {
  if (!iso) return '';
  const s = (Date.now() - Date.parse(iso)) / 1000;
  const f = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' });
  if (s < 60) return 'à l’instant';
  if (s < 3600) return f.format(-Math.round(s / 60), 'minute');
  if (s < 86400) return f.format(-Math.round(s / 3600), 'hour');
  return f.format(-Math.round(s / 86400), 'day');
};
const plural = (n, one, many) => `${n0(n)} ${Math.abs(n) >= 2 ? many : one}`;

const COLORS = { steam: 'var(--steam)', itch: 'var(--itch)', play: 'var(--play)' };
const NAMES = { steam: 'Steam', itch: 'itch.io', play: 'Google Play' };

/* ---------------- Cartes ---------------- */

const openTables = new Set(); // quelles cartes affichent leur tableau de chiffres

function card({ id, title, dot, span = 4, tools = [], widget, children }) {
  const head = h('div', { class: 'card-head' },
    h('h2', { class: 'card-title' }, dot && h('i', { class: 'dot', style: `background:${dot}` }), title),
    h('div', { class: 'card-tools' },
      tools,
      widget?.updatedAt && h('span', { class: 'age', title: new Date(widget.updatedAt).toLocaleString('fr-FR') }, rel(widget.updatedAt)),
      widget && widget.status !== 'off' && !STATE.demo && h('button', { class: 'ghost', title: 'Recharger maintenant', 'aria-label': `Recharger ${title}`, onclick: (e) => refresh(widget.id, e.currentTarget) }, '↻'),
    ));
  return h('section', { class: `card span-${span}`, id: id ? `card-${id}` : null, 'aria-label': title },
    head,
    widget?.status === 'error' && h('p', { class: 'alert' }, widget.error),
    widget?.status === 'loading' && h('p', { class: 'note' }, 'Récupération des données…'),
    children);
}

/** Bouton « Chiffres » : ouvre un tableau avec toutes les valeurs du graphique. */
function tableToggle(key) {
  return h('button', {
    class: 'ghost', 'aria-pressed': String(openTables.has(key)),
    onclick: () => { openTables.has(key) ? openTables.delete(key) : openTables.add(key); render(); },
  }, 'Chiffres');
}

function dataTable(headers, rows) {
  return h('div', { class: 'table-wrap' }, h('table', { class: 'data' },
    h('thead', {}, h('tr', {}, headers.map((x, i) => h('th', { class: i ? 'n' : null }, x)))),
    h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c, i) => h('td', { class: i ? 'n' : null }, c)))))));
}

function stat(label, value, sub, subClass) {
  return h('div', { class: 'stat' },
    h('div', { class: 'stat-label' }, label),
    h('div', { class: 'stat-value' }, value),
    sub && h('div', { class: `stat-sub ${subClass || ''}` }, sub));
}

function chartBox(fn, opts) {
  const el = h('div', { class: 'chart' });
  requestAnimationFrame(() => fn(el, opts));
  return el;
}

/* ---------- Ventes réunies ---------- */

function revenueCard(rev) {
  const series = rev.sources.map((k) => ({ key: k, name: NAMES[k], color: COLORS[k] }));
  if (!series.length) return null;
  const m = rev.month;
  const legend = h('div', { class: 'legend' }, rev.sources.map((k) => h('div', { class: 'legend-item' },
    h('i', { class: 'sw', style: `background:${COLORS[k]}` }),
    h('span', {}, NAMES[k]),
    h('strong', {}, moneyShort(m[k].amount)),
    h('span', { class: 'muted' }, plural(m[k].units, 'vente', 'ventes')))));
  const key = 'revenue';
  return card({
    id: 'revenue', title: 'Ventes', dot: 'var(--pink)', span: 6, tools: [tableToggle(key)],
    children: [
      h('div', {},
        h('div', { class: 'hero-label' }, `Ce mois-ci (${m.label})`),
        h('div', { class: 'hero' }, money(m.total, m.total >= 1000 ? 0 : 2)),
        h('div', { class: 'note' }, `${moneyShort(rev.last30)} sur les 30 derniers jours`)),
      legend,
      chartBox(barChart, { rows: rev.daily, series, format: (v) => money(v), height: 190, label: 'Ventes par jour et par boutique, 30 derniers jours' }),
      openTables.has(key) && dataTable(['Jour', ...series.map((s) => s.name), 'Total'],
        [...rev.daily].reverse().map((d) => [shortDate(d.day), ...series.map((s) => money(d[s.key])), money(series.reduce((a, s) => a + d[s.key], 0))])),
      h('p', { class: 'note' }, 'Montants convertis en ', CUR, ' au taux du jour. Steam : ventes nettes (après remboursements et taxes, avant la part de Valve). ',
        m.itch.since && rev.sources.includes('itch') ? `itch.io : calculé à partir des relevés quotidiens, suivis depuis le ${shortDate(m.itch.since)}` : ''),
    ],
  });
}

/* ---------- Steam ---------- */

function steamCards(w) {
  if (!w || w.status === 'off') return [];
  const d = w.data;
  if (!d) return [card({ id: 'steam', title: 'Steam', dot: COLORS.steam, widget: w, span: 6 })];
  return d.apps.map((a, i) => {
    const key = `steam-${a.appid}`;
    const wl = a.wishlist;
    const stats = [
      stat('Abonnés', n0(a.followers), deltaText(a.followersSeries)),
      wl && stat('Souhaits en attente', n0(wl.outstanding), wl.complete ? null : 'historique en cours de chargement'),
      wl && stat('Souhaits ajoutés', `+${n0(wl.adds30)}`, `30 jours · hier +${n0(wl.yesterday)}`),
      a.reviews && stat('Avis', `${a.reviews.pct} %`, `${a.reviews.desc} · ${n0(a.reviews.total)}`),
      a.players != null && !a.comingSoon && stat('En jeu maintenant', n0(a.players)),
      a.sales && stat('Ventes', n0(a.sales.units), `${n0(a.sales.monthUnits)} ce mois-ci`),
    ].filter(Boolean);
    const chart = wl
      ? [h('div', { class: 'legend' },
        h('div', { class: 'legend-item' }, h('i', { class: 'sw', style: 'background:var(--steam)' }), 'Ajouts'),
        h('div', { class: 'legend-item' }, h('i', { class: 'sw', style: 'background:var(--itch)' }), 'Retraits')),
      chartBox(barChart, {
        rows: wl.daily, height: 150, grouped: true,
        series: [{ key: 'adds', name: 'Ajouts', color: COLORS.steam }, { key: 'deletes', name: 'Retraits', color: COLORS.itch }],
        format: (v) => n0(v), label: `Listes de souhaits de ${a.name}, 30 derniers jours`,
      })]
      : a.followersSeries.length > 1
        ? [h('div', { class: 'note' }, 'Abonnés, 30 derniers jours'), chartBox(lineChart, {
          points: a.followersSeries.map((p) => [Date.parse(`${p.day}T12:00:00Z`), p.value]), name: 'Abonnés', format: n0, height: 110,
          xFormat: (t) => shortDate(new Date(t).toISOString().slice(0, 10)),
        })]
        : [];
    return card({
      id: key, title: 'Steam', dot: COLORS.steam, span: 6, widget: i === 0 ? w : null,
      tools: wl ? [tableToggle(key)] : [],
      children: [
        i === 0 && d.financialError && h('p', { class: 'alert' }, d.financialError),
        h('div', { class: 'game-head' },
          a.image ? h('img', { class: 'game-thumb', src: a.image, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror: (e) => e.currentTarget.removeAttribute('src') }) : h('div', { class: 'game-thumb' }),
          h('div', {},
            h('div', { class: 'game-name' }, h('a', { href: a.url, target: '_blank', rel: 'noopener' }, a.name)),
            h('div', { class: 'note' }, [a.comingSoon ? `À venir · ${a.releaseDate || ''}` : a.releaseDate, a.price].filter(Boolean).join(' · ')))),
        h('div', { class: 'stats' }, stats),
        chart,
        wl && openTables.has(key) && dataTable(['Jour', 'Ajouts', 'Retraits', 'Achats'], [...wl.daily].reverse().map((x) => [shortDate(x.day), n0(x.adds), n0(x.deletes), n0(x.purchases)])),
        !d.financial && i === d.apps.length - 1 && h('p', { class: 'note' }, 'Ajoute STEAM_FINANCIAL_KEY dans .env pour voir les ventes et les listes de souhaits.'),
      ],
    });
  });
}

function deltaText(series) {
  if (!series || series.length < 2) return null;
  const diff = series.at(-1).value - series[0].value;
  if (!diff) return 'stable sur la période';
  return `${diff > 0 ? '+' : '−'}${n0(Math.abs(diff))} depuis le ${shortDate(series[0].day)}`;
}

/* ---------- itch.io ---------- */

function itchCard(w) {
  if (!w || w.status === 'off') return null;
  const d = w.data;
  const key = 'itch';
  return card({
    id: 'itch', title: 'itch.io', dot: COLORS.itch, span: 6, widget: w, tools: d ? [tableToggle(key)] : [],
    children: d && [
      h('div', { class: 'stats' },
        stat('Vues', compactNum(d.totals.views), `+${n0(d.daily.at(-1)?.views)} aujourd’hui`),
        stat('Téléchargements', compactNum(d.totals.downloads), `+${n0(d.daily.at(-1)?.downloads)} aujourd’hui`),
        stat('Achats', n0(d.totals.purchases)),
        stat('Revenus', moneyShort(d.totals.earnings), 'depuis le début')),
      h('div', { class: 'legend' },
        h('div', { class: 'legend-item' }, h('i', { class: 'sw', style: 'background:var(--itch)' }), 'Vues'),
        h('div', { class: 'legend-item' }, h('i', { class: 'sw', style: 'background:var(--steam)' }), 'Téléchargements')),
      chartBox(barChart, {
        rows: d.daily, height: 150, isKnown: (r) => r.known, grouped: true,
        series: [{ key: 'views', name: 'Vues', color: COLORS.itch }, { key: 'downloads', name: 'Téléchargements', color: COLORS.steam }],
        format: n0, label: 'Vues et téléchargements itch.io par jour',
      }),
      openTables.has(key) && dataTable(['Jour', 'Vues', 'Téléch.', 'Achats', 'Revenus'],
        [...d.daily].reverse().map((x) => (x.known ? [shortDate(x.day), n0(x.views), n0(x.downloads), n0(x.purchases), money(x.earnings)] : [shortDate(x.day), '–', '–', '–', '–']))),
      h('div', { class: 'rows' }, d.games.map((g) => h('div', { class: 'row' },
        h('div', { class: 'row-main' },
          h('div', { class: 'row-title' }, h('a', { href: g.url, target: '_blank', rel: 'noopener' }, g.title)),
          h('div', { class: 'row-sub' }, [g.published ? 'En ligne' : 'Brouillon', g.free ? 'gratuit' : null, `${n0(g.downloads)} téléchargements`].filter(Boolean).join(' · '))),
        h('div', { class: 'row-val' }, `${compactNum(g.views)} vues`)))),
      !d.daily.some((x) => x.known) && h('p', { class: 'note' }, 'Les chiffres jour par jour apparaissent à partir de demain (il faut deux relevés).'),
    ],
  });
}

/* ---------- Google Play ---------- */

function playCards(w) {
  if (!w || w.status === 'off') return [];
  const d = w.data;
  if (!d) return [card({ id: 'play', title: 'Google Play', dot: COLORS.play, span: 6, widget: w })];
  return d.apps.map((a, i) => card({
    id: `play-${a.id}`, title: 'Google Play', dot: COLORS.play, span: 6, widget: i === 0 ? w : null,
    children: [
      h('div', { class: 'game-name' }, h('a', { href: a.url, target: '_blank', rel: 'noopener' }, a.name)),
      h('div', { class: 'stats' },
        stat('Installations', n0(a.total), 'au total'),
        stat('Appareils actifs', n0(a.active)),
        stat('Note', a.rating ? `${n1(a.rating)} ★` : '–'),
        i === 0 && stat('Ventes', n0(d.sales.monthUnits), `${moneyShort(d.sales.monthAmount)} ce mois-ci`)),
      h('div', { class: 'legend' },
        h('div', { class: 'legend-item' }, h('i', { class: 'sw', style: 'background:var(--play)' }), 'Installations'),
        h('div', { class: 'legend-item' }, h('i', { class: 'sw', style: 'background:var(--itch)' }), 'Désinstallations')),
      chartBox(barChart, {
        rows: a.daily, height: 150, isKnown: (r) => r.known, grouped: true,
        series: [{ key: 'installs', name: 'Installations', color: COLORS.play }, { key: 'uninstalls', name: 'Désinstallations', color: COLORS.itch }],
        format: n0, label: `Installations de ${a.name} par jour`,
      }),
      h('p', { class: 'note' }, `Google publie ses rapports avec 1 à 2 jours de retard${a.lastReport ? ` (dernier : ${shortDate(a.lastReport)})` : ''}.`),
    ],
  }));
}

/* ---------- Home Assistant ---------- */

function haCard(w) {
  if (!w || w.status === 'off') return null;
  const d = w.data;
  const words = { on: 'Allumé', off: 'Éteint', open: 'Ouvert', closed: 'Fermé', home: 'Présent', not_home: 'Absent', unavailable: 'Indisponible', unknown: 'Inconnu' };
  const doorWords = { on: 'Ouverte', off: 'Fermée' };
  const graphs = d?.entities.filter((e) => e.history) || [];
  return card({
    id: 'ha', title: 'Maison', dot: 'var(--cyan)', span: 6, widget: w,
    tools: d?.url && d.url !== '#' ? [h('a', { class: 'ghost', href: d.url, target: '_blank', rel: 'noopener', style: 'text-decoration:none' }, 'Ouvrir')] : [],
    children: d && [
      h('div', { class: 'tiles' }, d.entities.map((e) => {
        if (e.missing) return h('div', { class: 'tile missing' }, h('div', { class: 'tile-name' }, e.name), h('div', { class: 'state-word' }, 'Introuvable'));
        const numeric = e.state !== '' && !Number.isNaN(Number(e.state));
        const word = e.domain === 'binary_sensor' && ['door', 'window', 'opening', 'garage_door'].includes(e.deviceClass) ? doorWords[e.state] : words[e.state];
        const value = numeric
          ? h('div', { class: 'tile-val' }, n1(Number(e.state), Math.abs(Number(e.state)) >= 100 ? 0 : 1), e.unit && h('small', {}, e.unit))
          : h('div', { class: 'state-word' }, word || e.state);
        if (!e.action) return h('div', { class: 'tile' }, h('div', { class: 'tile-name' }, e.name), value);
        const on = e.action === 'toggle' && e.state === 'on';
        return h('button', {
          class: `tile${on ? ' on' : ''}`, 'aria-pressed': e.action === 'toggle' ? String(on) : null,
          title: e.action === 'toggle' ? 'Cliquer pour allumer / éteindre' : 'Cliquer pour lancer',
          onclick: (ev) => haAction(e.id, ev.currentTarget),
        }, h('div', { class: 'tile-name' }, e.name), e.action === 'press' ? h('div', { class: 'state-word' }, '▶ Lancer') : value);
      })),
      graphs.map((g) => [
        h('div', { class: 'note' }, `${g.name}, dernières 24 h`),
        chartBox(lineChart, {
          points: g.history, name: g.name, color: 'var(--cyan)', height: 110, zero: true,
          format: (v) => `${n1(v, v >= 100 ? 0 : 1)} ${g.unit}`,
          xFormat: (t, long) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', ...(long ? {} : {}) }),
        }),
      ]),
    ],
  });
}

async function haAction(entity, btn) {
  btn.classList.add('busy');
  try {
    const r = await fetch('api/ha/action', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ entity }) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.status);
    setTimeout(load, 1200);
  } catch (e) {
    btn.classList.remove('busy');
    alert(`Home Assistant : ${e.message}`);
  }
}

/* ---------- NAS ---------- */

function meter(name, pct, value, sub) {
  const level = pct >= 90 ? 'bad' : pct >= 75 ? 'warn' : '';
  return h('div', { class: 'meter' },
    h('span', { class: 'meter-name' }, name),
    h('span', { class: 'meter-val' }, value),
    h('div', { class: `meter-bar ${level}`, role: 'meter', 'aria-valuenow': Math.round(pct), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': name }, h('i', { style: `width:${Math.min(100, pct).toFixed(1)}%` })),
    sub && h('span', { class: 'meter-sub' }, sub));
}

function systemCard(w) {
  const d = w?.data;
  const up = d ? `${Math.floor(d.uptime / 86400)} j ${Math.floor((d.uptime % 86400) / 3600)} h` : '';
  return card({
    id: 'system', title: d?.host ? `NAS · ${d.host}` : 'NAS', dot: 'var(--good)', span: 3, widget: w,
    children: d && [
      h('div', { class: 'stats' },
        stat('Allumé depuis', up),
        d.temp != null && stat('Température', `${n1(d.temp, 0)} °C`, null)),
      meter('Processeur', d.cpu ?? 0, d.cpu == null ? '…' : `${n1(d.cpu, 0)} %`, `${d.cores} cœurs · charge ${n1(d.load[0], 2)}`),
      meter('Mémoire', d.mem.pct, `${n1(d.mem.pct, 0)} %`, `${bytes(d.mem.used)} sur ${bytes(d.mem.total)}`),
      d.disks.map((k) => (k.error ? h('p', { class: 'note' }, `${k.name} : ${k.error}`) : meter(k.name, k.pct, `${n1(k.pct, 0)} %`, `${bytes(k.total - k.used)} libres sur ${bytes(k.total)}`))),
      d.docker && (d.docker.error
        ? h('p', { class: 'note' }, `Docker : ${d.docker.error}`)
        : h('div', {},
          h('div', { class: 'stat-label' }, `Conteneurs : ${d.docker.running} sur ${d.docker.total} en marche`),
          h('div', { class: 'rows' }, d.docker.list.slice(0, 8).map((c) => h('div', { class: 'row' },
            h('div', { class: 'row-main' }, h('div', { class: 'row-title' }, c.name), h('div', { class: 'row-sub' }, c.status)),
            h('span', { class: `status ${c.state === 'running' ? 'good' : 'bad'}` }, c.state === 'running' ? 'Marche' : 'Arrêté')))))),
    ],
  });
}

/* ---------- Sites ---------- */

function sitesCard(w) {
  if (!w || w.status === 'off') return null;
  const d = w.data;
  return card({
    id: 'sites', title: 'Sites en ligne', dot: 'var(--good)', span: 3, widget: w,
    children: d && h('div', { class: 'rows' }, d.sites.map((s) => {
      // 48 cases de 30 minutes = dernières 24 h
      const now = Date.now();
      const cells = Array.from({ length: 48 }, (_, i) => {
        const from = now - (48 - i) * 1800e3;
        const pts = s.history.filter(([t]) => t >= from && t < from + 1800e3);
        const bad = pts.filter(([, v]) => v < 0).length;
        const cls = !pts.length ? 'none' : bad === pts.length ? 'bad' : bad ? 'partial' : '';
        return h('i', { class: cls, title: `${new Date(from).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} : ${!pts.length ? 'pas de relevé' : bad ? `${bad} échec(s)` : 'OK'}` });
      });
      return h('div', { class: 'row', style: 'flex-direction:column;align-items:stretch;gap:2px' },
        h('div', { style: 'display:flex;gap:10px;align-items:center' },
          h('div', { class: 'row-main' },
            h('div', { class: 'row-title' }, h('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.name)),
            h('div', { class: 'row-sub' }, s.up ? `${n0(s.ms)} ms · ${n1(s.uptime, s.uptime === 100 ? 0 : 1)} % sur 24 h` : s.error)),
          h('span', { class: `status ${s.up ? 'good' : 'bad'}` }, s.up ? 'En ligne' : 'Hors ligne')),
        h('div', { class: 'strip', 'aria-hidden': 'true' }, cells));
    })),
  });
}

/* ---------- GitHub ---------- */

function githubCard(w) {
  if (!w || w.status === 'off') return null;
  const d = w.data;
  const dep = d?.deploy;
  const depState = !dep ? null : dep.status !== 'completed' ? ['warn', 'En cours'] : dep.conclusion === 'success' ? ['good', 'Réussie'] : ['bad', 'Échec'];
  return card({
    id: 'github', title: 'GitHub', dot: 'var(--muted)', span: 3, widget: w,
    children: d && [
      dep && h('div', { class: 'row', style: 'border:0;padding-top:0' },
        h('div', { class: 'row-main' },
          h('div', { class: 'row-title' }, h('a', { href: dep.url, target: '_blank', rel: 'noopener' }, 'Dernière mise en ligne')),
          h('div', { class: 'row-sub' }, `${dep.name} · ${rel(dep.date)}`)),
        h('span', { class: `status ${depState[0]}` }, depState[1])),
      h('div', { class: 'rows' }, d.commits.map((c) => h('div', { class: 'row' },
        h('div', { class: 'row-main' },
          h('div', { class: 'row-title' }, h('a', { href: c.url, target: '_blank', rel: 'noopener' }, c.message)),
          h('div', { class: 'row-sub' }, `${c.author} · ${rel(c.date)}`)),
        h('code', { class: 'row-sub' }, c.sha)))),
    ],
  });
}

/* ---------- Discord, météo, compte à rebours ---------- */

function discordCard(w) {
  if (!w || w.status === 'off') return null;
  const d = w.data;
  return card({
    id: 'discord', title: 'Discord', dot: '#7c87f5', span: 3, widget: w,
    children: d && h('div', { class: 'stats' }, stat('Membres', n0(d.members), d.name), stat('En ligne', n0(d.online))),
  });
}

const WX = {
  0: ['☀️', 'Ciel dégagé'], 1: ['🌤️', 'Peu nuageux'], 2: ['⛅', 'Partiellement nuageux'], 3: ['☁️', 'Couvert'],
  45: ['🌫️', 'Brouillard'], 48: ['🌫️', 'Brouillard givrant'], 51: ['🌦️', 'Bruine'], 53: ['🌦️', 'Bruine'], 55: ['🌦️', 'Bruine forte'],
  61: ['🌧️', 'Pluie faible'], 63: ['🌧️', 'Pluie'], 65: ['🌧️', 'Forte pluie'], 66: ['🌧️', 'Pluie verglaçante'], 67: ['🌧️', 'Pluie verglaçante'],
  71: ['🌨️', 'Neige faible'], 73: ['🌨️', 'Neige'], 75: ['❄️', 'Forte neige'], 77: ['🌨️', 'Grésil'],
  80: ['🌦️', 'Averses'], 81: ['🌧️', 'Averses'], 82: ['⛈️', 'Fortes averses'], 85: ['🌨️', 'Averses de neige'], 86: ['🌨️', 'Averses de neige'],
  95: ['⛈️', 'Orage'], 96: ['⛈️', 'Orage et grêle'], 99: ['⛈️', 'Orage et grêle'],
};
const wx = (c, day = true) => {
  const [i, l] = WX[c] || ['🌡️', ''];
  return [c === 0 && !day ? '🌙' : i, l];
};

function weatherCard(w) {
  if (!w || w.status === 'off') return null;
  const d = w.data;
  const wd = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', timeZone: 'UTC' });
  return card({
    id: 'weather', title: d?.city ? `Météo · ${d.city}` : 'Météo', dot: 'var(--warn)', span: 3, widget: w,
    children: d && [
      h('div', { class: 'wx-now' },
        h('span', { class: 'wx-icon', 'aria-hidden': 'true' }, wx(d.now.code, d.now.day)[0]),
        h('div', {},
          h('div', { class: 'wx-temp' }, `${n1(d.now.temp, 0)}°`),
          h('div', { class: 'note' }, `${wx(d.now.code)[1]} · ressenti ${n1(d.now.feels, 0)}° · vent ${n0(d.now.wind)} km/h`))),
      h('div', { class: 'wx-days' }, d.days.map((x, i) => h('div', { class: 'wx-day', title: wx(x.code)[1] },
        h('div', {}, i === 0 ? 'Auj.' : wd.format(new Date(`${x.day}T12:00:00Z`))),
        h('div', { class: 'i', 'aria-label': wx(x.code)[1] }, wx(x.code)[0]),
        h('div', { class: 'mm' }, `${n1(x.max, 0)}° `, h('span', {}, `${n1(x.min, 0)}°`)),
        x.rain != null && h('div', { class: 'note' }, `💧 ${x.rain} %`)))),
    ],
  });
}

function countdownCard(list, tz) {
  if (!list.length) return null;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
  const items = list
    .map((c) => ({ ...c, days: Math.round((Date.parse(`${c.date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400e3) }))
    .filter((c) => c.days >= -1)
    .sort((a, b) => a.days - b.days);
  if (!items.length) return null;
  const long = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return card({
    id: 'countdown', title: 'À venir', dot: 'var(--pink)', span: 3,
    children: h('div', {}, items.slice(0, 5).map((c) => h('div', { class: 'cd' },
      h('div', { class: 'row-main' }, h('div', { class: 'row-title wrap' }, c.name), h('div', { class: 'row-sub' }, long.format(new Date(`${c.date}T12:00:00Z`)))),
      h('div', { class: 'cd-days' }, c.days <= 0 ? (c.days === 0 ? 'Aujourd’hui' : 'Hier') : [n0(c.days), h('small', {}, c.days > 1 ? ' jours' : ' jour')])))),
  });
}

/* ---------- Modules à activer ---------- */

const HINTS = {
  steam: ['Steam', 'Ajoute tes jeux (numéro d’app) dans config.yml, rubrique steam.'],
  itch: ['itch.io', 'Ajoute ITCH_API_KEY dans .env (itch.io → Paramètres → Clés d’API).'],
  play: ['Google Play', 'Renseigne play.bucket et play.packages dans config.yml, et dépose le compte de service.'],
  homeassistant: ['Home Assistant', 'Renseigne homeassistant.url et les entités dans config.yml, et HA_TOKEN dans .env.'],
  weather: ['Météo', 'Indique latitude et longitude dans config.yml, rubrique weather.'],
  sites: ['Sites en ligne', 'Ajoute des adresses dans config.yml, rubrique sites.'],
  github: ['GitHub', 'Indique le dépôt dans config.yml, rubrique github.'],
  discord: ['Discord', 'Indique ton code d’invitation dans config.yml, rubrique discord.'],
};

function setupCard(widgets) {
  const off = Object.keys(HINTS).filter((k) => widgets[k]?.status === 'off');
  if (!off.length) return null;
  return card({
    title: 'Modules à activer', span: 12,
    children: h('div', { class: 'setup' }, off.map((k) => h('div', { class: 'setup-item' }, h('strong', {}, HINTS[k][0]), HINTS[k][1]))),
  });
}

/* ---------------- Rendu ---------------- */

/** Range les cartes sur 12 colonnes : la dernière carte d'une ligne incomplète s'élargit pour la remplir. */
function pack(items) {
  const span = (el) => parseInt(el.className.match(/span-(\d+)/)?.[1] || '4', 10);
  const setSpan = (el, n) => { el.className = el.className.replace(/span-\d+/, `span-${n}`); };
  let used = 0;
  items.forEach((el, i) => {
    const n = span(el);
    if (used + n > 12) { setSpan(items[i - 1], span(items[i - 1]) + 12 - used); used = 0; }
    used += n;
  });
  if (used && used < 12) setSpan(items.at(-1), span(items.at(-1)) + 12 - used);
  return items;
}

let STATE = null;
const app = document.getElementById('app');

function render() {
  if (!STATE) return;
  const s = STATE;
  const W = s.widgets;
  CUR = s.currency;
  document.getElementById('title').textContent = s.title;
  document.title = `${s.title} · Tableau de bord`;
  document.getElementById('demo').hidden = !s.demo;
  document.getElementById('rates').textContent = s.rates?.usd ? `1 € = ${n1(s.rates.usd, 4)} $ (BCE)` : '';

  const scroll = window.scrollY;
  const focusId = document.activeElement?.closest?.('section')?.id;
  const grid = (...items) => {
    const list = items.flat().filter(Boolean);
    return list.length ? h('div', { class: 'grid' }, pack(list)) : null;
  };

  // Ligne 1 : ventes + ce qui sert tous les jours ; ensuite les boutiques ; puis maison et NAS.
  const rev = revenueCard(s.revenue);
  const sideCards = [countdownCard(s.countdown, s.timezone), weatherCard(W.weather)].filter(Boolean);
  // À côté des ventes, les petites cartes s'empilent dans une colonne au lieu de s'étirer.
  const side = rev && sideCards.length ? h('div', { class: 'stack span-4' }, sideCards) : sideCards;
  if (rev) rev.className = rev.className.replace(/span-\d+/, 'span-8');
  const stores = [...steamCards(W.steam), itchCard(W.itch), ...playCards(W.play)].filter(Boolean);
  const infra = [haCard(W.homeassistant), systemCard(W.system), sitesCard(W.sites)].filter(Boolean);
  const misc = [discordCard(W.discord), githubCard(W.github)].filter(Boolean);

  app.replaceChildren(
    s.configError ? h('p', { class: 'alert', style: 'margin-bottom:16px' }, s.configError) : '',
    grid(rev, side) || '',
    grid(stores) || '',
    grid(infra, misc) || '',
    grid(setupCard(W)) || '',
  );
  window.scrollTo(0, scroll);
  if (focusId) document.getElementById(focusId)?.querySelector('button,[tabindex]')?.focus({ preventScroll: true });
  document.getElementById('updated').textContent = `Mis à jour ${new Date(s.now).toLocaleTimeString('fr-FR')}`;
}

async function load() {
  try {
    const r = await fetch('api/dashboard', { cache: 'no-store' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    STATE = await r.json();
    // Pas de rendu pendant qu'une infobulle est ouverte : on attend qu'elle se ferme.
    if (document.getElementById('tooltip').hidden) render();
    else pending = true;
  } catch (e) {
    document.getElementById('updated').textContent = `Serveur injoignable (${e.message}), nouvel essai dans 30 s`;
  }
}
let pending = false;
setInterval(() => {
  if (pending && document.getElementById('tooltip').hidden) { pending = false; render(); }
}, 1000);

async function refresh(id, btn) {
  btn.disabled = true;
  btn.closest('.card')?.querySelectorAll('.chart').forEach((c) => c.classList.add('reloading'));
  await fetch(`api/refresh/${id}`, { method: 'POST' }).catch(() => {});
  await load();
}

function tick() {
  const now = new Date();
  document.getElementById('clock').textContent = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  document.getElementById('date').textContent = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

tick();
setInterval(tick, 10_000);
load();
setInterval(load, 30_000);
