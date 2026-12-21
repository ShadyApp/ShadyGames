import { getJson, dayIn, lastDays, addDays, num } from '../util.js';
import { trimDays } from '../store.js';
import { convert } from '../rates.js';

/**
 * itch.io : vues, téléchargements, achats et revenus de chaque jeu du compte.
 * L'API ne donne que des totaux : le tableau de bord en garde un relevé par jour
 * pour en tirer les chiffres quotidiens (ils apparaissent donc à partir du 2e jour).
 */
export default {
  id: 'itch',
  every: 30 * 60 * 1000,
  enabled: (cfg, secrets) => cfg.itch?.enabled !== false && !!secrets.itchKey,

  async run({ cfg, store, secrets }) {
    const j = await getJson(`https://itch.io/api/1/${encodeURIComponent(secrets.itchKey)}/my-games`);
    if (j.errors) throw new Error(`itch.io refuse la clé : ${[].concat(j.errors).join(', ')}`);
    const today = dayIn(cfg.timezone);
    store.snap ||= {};
    const snap = {};
    const games = (j.games || []).map((g) => {
      const earnings = {};
      for (const e of g.earnings || []) earnings[e.currency || 'USD'] = num(e.amount) / 100;
      snap[g.id] = { v: num(g.views_count), d: num(g.downloads_count), p: num(g.purchases_count), e: earnings };
      return {
        id: g.id,
        title: g.title,
        url: g.url,
        cover: g.cover_url || g.still_cover_url || null,
        published: !!g.published,
        free: !g.min_price,
        views: num(g.views_count),
        downloads: num(g.downloads_count),
        purchases: num(g.purchases_count),
        earnings: money(earnings, cfg.currency),
      };
    });
    store.snap[today] = snap;
    trimDays(store.snap, 400);

    // Différence entre deux relevés consécutifs = activité de la journée.
    const days = lastDays(today, 30);
    const daily = days.map((day) => {
      const cur = store.snap[day];
      // Pas de relevé la veille (NAS éteint…) : la journée reste « inconnue » plutôt que fausse.
      const prev = store.snap[addDays(day, -1)];
      const out = { day, views: 0, downloads: 0, purchases: 0, earnings: 0, known: !!(cur && prev) };
      if (!out.known) return out;
      for (const [id, c] of Object.entries(cur)) {
        const p = prev[id] || { v: c.v, d: c.d, p: c.p, e: c.e }; // jeu ajouté ce jour-là : pas de saut
        out.views += Math.max(0, c.v - p.v);
        out.downloads += Math.max(0, c.d - p.d);
        out.purchases += Math.max(0, c.p - p.p);
        out.earnings += Math.max(0, money(c.e, cfg.currency) - money(p.e, cfg.currency));
      }
      return out;
    });

    games.sort((a, b) => b.views - a.views);
    return {
      games,
      daily,
      totals: {
        views: games.reduce((s, g) => s + g.views, 0),
        downloads: games.reduce((s, g) => s + g.downloads, 0),
        purchases: games.reduce((s, g) => s + g.purchases, 0),
        earnings: games.reduce((s, g) => s + g.earnings, 0),
      },
      trackedSince: Object.keys(store.snap).sort()[0],
    };
  },
};

function money(byCurrency, to) {
  return Object.entries(byCurrency || {}).reduce((s, [cur, amount]) => s + convert(amount, cur, to), 0);
}
