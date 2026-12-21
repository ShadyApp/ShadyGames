// Petits graphiques SVG faits maison : barres (empilées ou non) et courbes, avec infobulle.

const NS = 'http://www.w3.org/2000/svg';
const tip = document.getElementById('tooltip');

export function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

/** Infobulle : la valeur en gras d'abord, le nom de la série ensuite, un trait de couleur comme clé. */
export function showTip(x, y, title, rows) {
  tip.replaceChildren();
  const t = document.createElement('div');
  t.className = 'tt-title';
  t.textContent = title;
  tip.append(t);
  for (const r of rows) {
    const row = document.createElement('div');
    row.className = 'tt-row';
    const name = document.createElement('span');
    if (r.color) {
      const k = document.createElement('i');
      k.className = 'sw line';
      k.style.background = r.color;
      name.append(k);
    }
    name.append(document.createTextNode(r.name));
    const val = document.createElement('strong');
    val.textContent = r.value;
    row.append(name, val);
    tip.append(row);
  }
  tip.hidden = false;
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  const left = Math.min(window.innerWidth - w - 8, Math.max(8, x + 14));
  const top = y - h - 12 < 8 ? y + 16 : y - h - 12;
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
}
export const hideTip = () => { tip.hidden = true; };

const dayFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const longDay = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
export const shortDate = (d) => dayFmt.format(new Date(`${d}T12:00:00Z`));
export const longDate = (d) => longDay.format(new Date(`${d}T12:00:00Z`));

/** Graduations « rondes » : 0, 5, 10… ou 0, 200, 400… */
function niceScale(max, count = 4) {
  if (!(max > 0)) return { max: 1, step: 1 / count };
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  return { max: step * Math.ceil(max / step), step };
}

const compact = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 });
const full = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const tickFmt = (v, top) => (top >= 10000 ? compact.format(v) : full.format(v));

/**
 * Barres par jour.
 * opts: { rows: [{ day, …valeurs }], series: [{ key, name, color }], format(v), height, stacked, isKnown(row) }
 */
export function barChart(container, opts) {
  const { rows, series, format = full.format, height = 170, isKnown = () => true } = opts;
  container.classList.add('chart');
  const draw = () => {
    const W = Math.max(240, container.clientWidth);
    const pad = { l: 40, r: 6, t: 8, b: 22 };
    const iw = W - pad.l - pad.r;
    const ih = height - pad.t - pad.b;
    const grouped = !!opts.grouped; // barres côte à côte (mesures différentes) au lieu d'empilées
    const totals = rows.map((r) => series.reduce((s, x) => s + (r[x.key] || 0), 0));
    const peaks = rows.map((r) => Math.max(0, ...series.map((x) => r[x.key] || 0)));
    const { max, step } = niceScale(Math.max(...(grouped ? peaks : totals), 0));
    const band = iw / rows.length;
    const bw = Math.min(24, Math.max(3, band - 2)); // jamais plus de 24 px, 2 px d'air entre deux barres
    const sub = grouped ? Math.max(2, (bw - 2 * (series.length - 1)) / series.length) : bw;
    const y = (v) => pad.t + ih - (v / max) * ih;

    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${height}`, height, role: 'img', tabindex: '0', 'aria-label': opts.label || 'Graphique' });
    for (let v = 0; v <= max + 1e-9; v += step) {
      const yy = Math.round(y(v)) + 0.5;
      if (v > 0) svg.append(svgEl('line', { class: 'gridline', x1: pad.l, x2: W - pad.r, y1: yy, y2: yy }));
      const t = svgEl('text', { class: 'tick', x: pad.l - 8, y: yy + 4, 'text-anchor': 'end' });
      t.textContent = tickFmt(v, max);
      svg.append(t);
    }
    const labelEvery = Math.ceil(rows.length / Math.max(2, Math.floor(iw / 70)));
    rows.forEach((r, i) => {
      if ((rows.length - 1 - i) % labelEvery) return;
      const t = svgEl('text', { class: 'tick', x: pad.l + band * i + band / 2, y: height - 4, 'text-anchor': 'middle' });
      t.textContent = shortDate(r.day);
      svg.append(t);
    });

    const cols = rows.map((r, i) => {
      const g = svgEl('g', { class: 'col' });
      const cx = pad.l + band * i + band / 2;
      // Bout arrondi (4 px) côté valeur, carré côté ligne de base.
      const barPath = (x0, w, yBottom, h, rounded) => {
        const yTop = yBottom - h;
        const rad = rounded ? Math.min(4, h, w / 2) : 0;
        return `M${x0},${yBottom}V${yTop + rad}Q${x0},${yTop} ${x0 + rad},${yTop}H${x0 + w - rad}Q${x0 + w},${yTop} ${x0 + w},${yTop + rad}V${yBottom}Z`;
      };
      if (grouped) {
        series.forEach((s, j) => {
          const hgt = ((r[s.key] || 0) / max) * ih;
          if (hgt < 0.5) return;
          const x0 = cx - bw / 2 + j * (sub + 2);
          g.append(svgEl('path', { class: 'bar', d: barPath(x0, sub, pad.t + ih, hgt, true), fill: s.color }));
        });
      } else {
        let base = pad.t + ih;
        const parts = series.filter((s) => (r[s.key] || 0) > 0);
        parts.forEach((s, j) => {
          const hgt = ((r[s.key] || 0) / max) * ih;
          const gap = j > 0 ? 2 : 0; // 2 px de fond entre deux segments empilés
          const h = hgt - gap;
          if (h >= 0.5) g.append(svgEl('path', { class: 'bar', d: barPath(cx - bw / 2, bw, base - gap, h, j === parts.length - 1), fill: s.color }));
          base -= hgt;
        });
      }
      if (!isKnown(r)) {
        // Jour sans données : un petit tiret sur la ligne de base plutôt qu'un faux zéro.
        g.append(svgEl('line', { x1: cx - 3, x2: cx + 3, y1: pad.t + ih - 3, y2: pad.t + ih - 3, stroke: 'var(--axis)', 'stroke-width': 2, 'stroke-linecap': 'round' }));
      }
      g.append(svgEl('rect', { class: 'hit', x: pad.l + band * i, y: pad.t, width: band, height: ih }));
      svg.append(g);
      return { g, cx, r, total: totals[i] };
    });
    svg.append(svgEl('line', { class: 'baseline', x1: pad.l, x2: W - pad.r, y1: pad.t + ih + 0.5, y2: pad.t + ih + 0.5 }));

    const show = (i, ev) => {
      const c = cols[i];
      const rect = svg.getBoundingClientRect();
      const px = ev?.clientX ?? rect.left + (c.cx / W) * rect.width;
      const py = ev?.clientY ?? rect.top + rect.height * 0.3;
      const lines = isKnown(c.r)
        ? series.map((s) => ({ name: s.name, value: format(c.r[s.key] || 0), color: series.length > 1 ? s.color : null }))
        : [{ name: 'Pas encore de relevé ce jour-là', value: '' }];
      if (isKnown(c.r) && series.length > 1 && !grouped) lines.push({ name: 'Total', value: format(c.total) });
      showTip(px, py, longDate(c.r.day), lines);
    };
    cols.forEach((c, i) => {
      c.g.addEventListener('pointermove', (ev) => show(i, ev));
      c.g.addEventListener('pointerleave', hideTip);
    });
    let active = -1;
    svg.addEventListener('keydown', (ev) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(ev.key)) return;
      ev.preventDefault();
      active = ev.key === 'Home' ? 0 : ev.key === 'End' ? cols.length - 1
        : Math.max(0, Math.min(cols.length - 1, (active < 0 ? cols.length : active) + (ev.key === 'ArrowLeft' ? -1 : 1)));
      show(active);
    });
    svg.addEventListener('blur', hideTip);
    container.replaceChildren(svg);
  };
  draw();
  observe(container, draw);
}

/** Courbe dans le temps. opts: { points: [[t, v]], color, format(v), height, xFormat(t) } */
export function lineChart(container, opts) {
  const { points, color = 'var(--steam)', format = full.format, height = 120, xFormat } = opts;
  container.classList.add('chart');
  const draw = () => {
    const W = Math.max(200, container.clientWidth);
    const pad = { l: 40, r: 10, t: 10, b: 20 };
    const iw = W - pad.l - pad.r;
    const ih = height - pad.t - pad.b;
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${height}`, height, role: 'img', tabindex: '0', 'aria-label': opts.label || 'Courbe' });
    if (points.length < 2) {
      const t = svgEl('text', { class: 'empty-msg', x: W / 2, y: height / 2, 'text-anchor': 'middle' });
      t.textContent = opts.empty || 'Pas encore assez de relevés';
      svg.append(t);
      container.replaceChildren(svg);
      return;
    }
    const vs = points.map((p) => p[1]);
    let lo = Math.min(...vs);
    let hi = Math.max(...vs);
    if (opts.zero) lo = Math.min(0, lo);
    if (hi === lo) { hi += 1; lo -= 1; }
    // Graduations rondes qui encadrent les données.
    const tstep = niceScale(hi - lo, 3).step;
    const ticks = [];
    for (let v = Math.floor(lo / tstep) * tstep; v <= hi + tstep * 0.999; v += tstep) ticks.push(+v.toFixed(10));
    lo = ticks[0]; hi = ticks.at(-1);
    const t0 = points[0][0];
    const t1 = points.at(-1)[0];
    const x = (t) => pad.l + ((t - t0) / (t1 - t0 || 1)) * iw;
    const y = (v) => pad.t + ih - ((v - lo) / (hi - lo)) * ih;

    for (const v of ticks) {
      const yy = Math.round(y(v)) + 0.5;
      svg.append(svgEl('line', { class: 'gridline', x1: pad.l, x2: W - pad.r, y1: yy, y2: yy }));
      const t = svgEl('text', { class: 'tick', x: pad.l - 8, y: yy + 4, 'text-anchor': 'end' });
      t.textContent = tickFmt(v, hi);
      svg.append(t);
    }
    if (xFormat) {
      for (const [t, anchor] of [[t0, 'start'], [t1, 'end']]) {
        const l = svgEl('text', { class: 'tick', x: x(t), y: height - 4, 'text-anchor': anchor });
        l.textContent = xFormat(t);
        svg.append(l);
      }
    }
    const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join('');
    svg.append(svgEl('path', { d: `${line}L${x(t1)},${pad.t + ih}L${x(t0)},${pad.t + ih}Z`, fill: color, 'fill-opacity': 0.1 }));
    svg.append(svgEl('path', { d: line, fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    const last = points.at(-1);
    svg.append(svgEl('circle', { cx: x(last[0]), cy: y(last[1]), r: 4, fill: color, stroke: 'var(--surface)', 'stroke-width': 2 }));

    const cross = svgEl('line', { class: 'crosshair', y1: pad.t, y2: pad.t + ih, visibility: 'hidden' });
    const dot = svgEl('circle', { r: 4, fill: color, stroke: 'var(--surface)', 'stroke-width': 2, visibility: 'hidden', 'pointer-events': 'none' });
    const hit = svgEl('rect', { class: 'hit', x: pad.l, y: pad.t, width: iw, height: ih });
    svg.append(cross, dot, hit);
    const at = (i, ev) => {
      const p = points[i];
      cross.setAttribute('x1', x(p[0])); cross.setAttribute('x2', x(p[0]));
      dot.setAttribute('cx', x(p[0])); dot.setAttribute('cy', y(p[1]));
      cross.setAttribute('visibility', 'visible'); dot.setAttribute('visibility', 'visible');
      const rect = svg.getBoundingClientRect();
      showTip(ev?.clientX ?? rect.left + (x(p[0]) / W) * rect.width, ev?.clientY ?? rect.top + (y(p[1]) / height) * rect.height,
        xFormat ? xFormat(p[0], true) : '', [{ name: opts.name || '', value: format(p[1]) }]);
    };
    const nearest = (px) => {
      let best = 0;
      for (let i = 1; i < points.length; i++) if (Math.abs(x(points[i][0]) - px) < Math.abs(x(points[best][0]) - px)) best = i;
      return best;
    };
    hit.addEventListener('pointermove', (ev) => {
      const rect = svg.getBoundingClientRect();
      at(nearest(((ev.clientX - rect.left) / rect.width) * W), ev);
    });
    const off = () => { hideTip(); cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); };
    hit.addEventListener('pointerleave', off);
    let active = -1;
    svg.addEventListener('keydown', (ev) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(ev.key)) return;
      ev.preventDefault();
      active = Math.max(0, Math.min(points.length - 1, (active < 0 ? points.length : active) + (ev.key === 'ArrowLeft' ? -1 : 1)));
      at(active);
    });
    svg.addEventListener('blur', off);
    container.replaceChildren(svg);
  };
  draw();
  observe(container, draw);
}

const observers = new WeakMap();
function observe(el, draw) {
  observers.get(el)?.disconnect();
  let w = el.clientWidth;
  const ro = new ResizeObserver(() => {
    if (Math.abs(el.clientWidth - w) > 4) { w = el.clientWidth; draw(); }
  });
  ro.observe(el);
  observers.set(el, ro);
}
