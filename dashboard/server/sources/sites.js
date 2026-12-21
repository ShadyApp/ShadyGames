import { request } from '../util.js';

/** Vérifie toutes les 5 minutes que les sites répondent, et garde 24 h de relevés. */
export default {
  id: 'sites',
  every: 5 * 60 * 1000,
  enabled: (cfg) => cfg.sites.length > 0,

  async run({ cfg, store }) {
    store.checks ||= {};
    const cutoff = Date.now() - 24 * 3600 * 1000;
    const sites = await Promise.all(cfg.sites.map(async (s) => {
      const t0 = performance.now();
      let status = 0;
      let error = null;
      try {
        const res = await request(s.url, { timeout: 10000, redirect: 'follow' });
        status = res.status;
        await res.body?.cancel();
      } catch (e) {
        error = e.message;
      }
      const ms = Math.round(performance.now() - t0);
      const up = status >= 200 && status < 400;
      const list = (store.checks[s.url] ||= []);
      list.push([Date.now(), up ? ms : -1]);
      while (list.length && list[0][0] < cutoff) list.shift();
      const ok = list.filter(([, v]) => v >= 0).length;
      return {
        name: s.name || s.url,
        url: s.url,
        up,
        status,
        ms: up ? ms : null,
        error: up ? null : error || `HTTP ${status}`,
        uptime: list.length ? (ok / list.length) * 100 : null,
        history: list.map(([t, v]) => [t, v]),
      };
    }));
    // Les adresses retirées de config.yml sont oubliées.
    for (const url of Object.keys(store.checks)) if (!cfg.sites.some((s) => s.url === url)) delete store.checks[url];
    return { sites };
  },
};
