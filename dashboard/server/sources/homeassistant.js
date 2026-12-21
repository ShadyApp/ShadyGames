import { getJson, request, HttpError } from '../util.js';

/** Domaines qu'on peut allumer / éteindre d'un clic, et ceux qu'on « lance ». */
export const TOGGLE = new Set(['light', 'switch', 'fan', 'input_boolean', 'automation', 'siren', 'humidifier']);
export const PRESS = { scene: 'turn_on', script: 'turn_on', button: 'press', input_button: 'press' };

/** Home Assistant : capteurs, interrupteurs, scènes, et la courbe 24 h des capteurs choisis. */
export default {
  id: 'homeassistant',
  every: 30 * 1000,
  enabled: (cfg) => !!(cfg.homeassistant?.url && cfg.homeassistant.entities.length),

  async run({ cfg, secrets, store }) {
    if (!secrets.haToken) throw new Error('Il manque HA_TOKEN dans le fichier .env');
    const ha = cfg.homeassistant;
    const states = await call(ha.url, secrets.haToken, '/api/states');
    const byId = new Map(states.map((s) => [s.entity_id, s]));

    // Les courbes changent lentement : rechargées toutes les 10 minutes seulement.
    const graphs = ha.entities.filter((e) => e.graph).map((e) => e.entity);
    if (graphs.length && Date.now() - (store.historyAt || 0) > 10 * 60 * 1000) {
      try {
        const start = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
        const hist = await call(ha.url, secrets.haToken,
          `/api/history/period/${start}?filter_entity_id=${graphs.join(',')}&minimal_response&no_attributes`);
        store.history = {};
        for (const list of hist) {
          const id = list[0]?.entity_id;
          if (!id) continue;
          store.history[id] = list
            .map((p) => [Date.parse(p.last_changed || p.last_updated), parseFloat(p.state)])
            .filter(([t, v]) => Number.isFinite(t) && Number.isFinite(v));
        }
        store.historyAt = Date.now();
      } catch (e) {
        console.warn(`[homeassistant] Historique indisponible : ${e.message}`);
      }
    }

    const entities = ha.entities.map((e) => {
      const s = byId.get(e.entity);
      const domain = e.entity.split('.')[0];
      if (!s) return { id: e.entity, name: e.name || e.entity, missing: true };
      return {
        id: e.entity,
        domain,
        name: e.name || s.attributes.friendly_name || e.entity,
        state: s.state,
        unit: s.attributes.unit_of_measurement || '',
        deviceClass: s.attributes.device_class || '',
        action: TOGGLE.has(domain) ? 'toggle' : PRESS[domain] ? 'press' : null,
        changed: s.last_changed,
        history: e.graph ? thin(store.history?.[e.entity] || [], 96) : null,
      };
    });
    return { entities, url: ha.url };
  },
};

export async function call(base, token, path, opts = {}) {
  const url = base.replace(/\/+$/, '') + path;
  try {
    return await getJson(url, { ...opts, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' } });
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) throw new Error('Home Assistant refuse le jeton (HA_TOKEN)');
    throw e;
  }
}

/** Action depuis le tableau de bord : seulement sur une entité listée dans config.yml. */
export async function haAction(cfg, token, entityId) {
  const allowed = cfg.homeassistant?.entities?.some((e) => e.entity === entityId);
  if (!allowed) throw new Error('Entité non autorisée');
  const domain = entityId.split('.')[0];
  const service = TOGGLE.has(domain) ? `${domain}/toggle` : PRESS[domain] ? `${domain}/${PRESS[domain]}` : null;
  if (!service) throw new Error('Cette entité ne se commande pas');
  const res = await request(`${cfg.homeassistant.url.replace(/\/+$/, '')}/api/services/${service}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ entity_id: entityId }),
  });
  if (!res.ok) throw new HttpError(res.status, 'Home Assistant', await res.text());
}

/** Réduit une longue série à environ n points (moyenne par tranche de temps). */
function thin(points, n) {
  if (points.length <= n) return points;
  const t0 = points[0][0];
  const span = points.at(-1)[0] - t0 || 1;
  const bins = Array.from({ length: n }, () => [0, 0]);
  for (const [t, v] of points) {
    const i = Math.min(n - 1, Math.floor(((t - t0) / span) * n));
    bins[i][0] += v; bins[i][1]++;
  }
  return bins.map(([s, c], i) => (c ? [Math.round(t0 + ((i + 0.5) / n) * span), s / c] : null)).filter(Boolean);
}
