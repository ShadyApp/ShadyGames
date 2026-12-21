import { getJson, getText, num, dayIn, addDays, lastDays, sleep, HttpError } from '../util.js';
import { trimDays } from '../store.js';

const PARTNER = 'https://partner.steam-api.com/IPartnerFinancialsService';

/**
 * Steam.
 * - Sans clé : avis, joueurs connectés, abonnés (« followers ») et infos de la page magasin.
 * - Avec la clé de l'API financière (STEAM_FINANCIAL_KEY) : ventes jour par jour et listes de souhaits.
 */
export default {
  id: 'steam',
  every: 30 * 60 * 1000,
  enabled: (cfg) => cfg.steam.apps.length > 0,

  async run({ cfg, store, secrets }) {
    const today = dayIn(cfg.timezone);
    store.followers ||= {};
    const apps = [];

    for (const app of cfg.steam.apps) {
      const [details, reviews, players, followers] = await Promise.allSettled([
        storeDetails(app.appid),
        getJson(`https://store.steampowered.com/appreviews/${app.appid}?json=1&language=all&purchase_type=all&num_per_page=0`),
        getJson(`https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${app.appid}`),
        followerCount(app.appid),
      ]);

      const d = details.value || {};
      const q = reviews.value?.query_summary;
      if (followers.value != null) {
        store.followers[app.appid] ||= {};
        store.followers[app.appid][today] = followers.value;
        trimDays(store.followers[app.appid], 400);
      }
      apps.push({
        appid: app.appid,
        name: app.name || d.name || `App ${app.appid}`,
        image: d.header_image || `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${app.appid}/header.jpg`,
        url: `https://store.steampowered.com/app/${app.appid}/`,
        comingSoon: d.release_date?.coming_soon ?? null,
        releaseDate: d.release_date?.date || null,
        price: d.is_free ? 'Gratuit' : d.price_overview?.final_formatted || null,
        reviews: q && q.total_reviews > 0
          ? { total: q.total_reviews, positive: q.total_positive, desc: q.review_score_desc, pct: Math.round((q.total_positive / q.total_reviews) * 100) }
          : null,
        players: players.value?.response?.result === 1 ? players.value.response.player_count : null,
        followers: followers.value ?? latest(store.followers[app.appid]),
        followersSeries: series(store.followers[app.appid], today, 30),
      });
    }

    let sales = null;
    let wishlists = null;
    let financialError = null;
    if (secrets.steamKey) {
      try {
        await syncSales(secrets.steamKey, store);
        sales = summarizeSales(store, cfg, today);
      } catch (e) {
        financialError = `Ventes : ${explain(e)}`;
        if (store.sales) sales = summarizeSales(store, cfg, today);
      }
      try {
        await syncWishlists(secrets.steamKey, store, cfg.steam.apps);
      } catch (e) {
        financialError = [financialError, `Souhaits : ${explain(e)}`].filter(Boolean).join(' · ');
      }
      wishlists = summarizeWishlists(store, cfg.steam.apps);
      for (const a of apps) {
        a.wishlist = wishlists[a.appid] || null;
        a.sales = sales?.byApp[a.appid] || null;
      }
    }

    return { apps, financial: !!secrets.steamKey, financialError, sales };
  },
};

async function storeDetails(appid) {
  const j = await getJson(`https://store.steampowered.com/api/appdetails?appids=${appid}&cc=fr&l=french`);
  return j?.[appid]?.success ? j[appid].data : null;
}

/** Nombre d'abonnés à la page communautaire du jeu (= « followers » de la page Steam). */
async function followerCount(appid) {
  const xml = await getText(`https://steamcommunity.com/games/${appid}/memberslistxml/?xml=1`);
  const m = xml.match(/<memberCount>(\d+)<\/memberCount>/);
  return m ? parseInt(m[1], 10) : null;
}

function explain(e) {
  if (e instanceof HttpError && (e.status === 401 || e.status === 403)) {
    return "clé refusée par Steam (il faut une clé du groupe « API financière », voir README)";
  }
  return e.message;
}

/* ---------------- Ventes ---------------- */

async function syncSales(key, store) {
  store.sales ||= {};
  const hw = store.salesHw || '0';
  const j = await getJson(`${PARTNER}/GetChangedDatesForPartner/v001/?key=${key}&highwatermark=${hw}`, { timeout: 30000 });
  const r = j.response || {};
  if (!r.dates && Object.keys(r).length === 0 && hw === '0') {
    throw new Error("Steam ne renvoie rien : la clé n'a sans doute pas l'autorisation « Données de ventes »");
  }
  let dates = (r.dates || []).map((d) => String(d));
  const newHw = r.result_highwatermark ?? r.highwatermark;
  // Sans repère renvoyé par Steam, on ne recharge que les nouveaux jours et la dernière semaine.
  if (newHw == null) {
    const recent = addDays(new Date().toISOString().slice(0, 10), -7);
    dates = dates.filter((d) => !store.sales[norm(d)] || norm(d) >= recent);
  }
  for (const date of dates) {
    store.sales[norm(date)] = await salesForDate(key, date);
    await sleep(250);
  }
  if (newHw != null) store.salesHw = String(newHw);
  store.salesSyncedAt = new Date().toISOString();
}

const norm = (d) => d.replaceAll('/', '-');

async function salesForDate(key, date) {
  const byApp = {};
  let mark = '0';
  for (let page = 0; page < 100; page++) {
    const j = await getJson(`${PARTNER}/GetDetailedSales/v001/?key=${key}&date=${encodeURIComponent(date)}&highwatermark_id=${mark}`, { timeout: 30000 });
    const r = j.response || {};
    const rows = r.results || [];
    for (const row of rows) {
      const appid = String(row.primary_appid || row.appid || '0');
      const a = (byApp[appid] ||= { units: 0, usd: 0, gross: 0, returns: 0 });
      a.units += num(row.net_units_sold);
      a.usd += num(row.net_sales_usd);
      a.gross += num(row.gross_sales_usd);
      a.returns += num(row.gross_units_returned);
    }
    const next = r.max_id != null ? String(r.max_id) : mark;
    if (!rows.length || next === mark) break;
    mark = next;
  }
  return byApp;
}

function summarizeSales(store, cfg, today) {
  const days = lastDays(today, 30);
  const month = today.slice(0, 7);
  const daily = {};
  const byApp = {};
  let totalUnits = 0;
  let totalUsd = 0;
  for (const [day, apps] of Object.entries(store.sales || {})) {
    for (const [appid, v] of Object.entries(apps)) {
      const a = (byApp[appid] ||= { units: 0, usd: 0, monthUnits: 0, monthUsd: 0, returns: 0 });
      a.units += v.units; a.usd += v.usd; a.returns += v.returns;
      totalUnits += v.units; totalUsd += v.usd;
      if (day.startsWith(month)) { a.monthUnits += v.units; a.monthUsd += v.usd; }
      if (day >= days[0]) {
        const d = (daily[day] ||= { units: 0, usd: 0 });
        d.units += v.units; d.usd += v.usd;
      }
    }
  }
  return { daily, byApp, totalUnits, totalUsd, syncedAt: store.salesSyncedAt || null, hasData: Object.keys(store.sales || {}).length > 0 };
}

/* ---------------- Listes de souhaits ---------------- */

async function syncWishlists(key, store, apps) {
  store.wish ||= {};
  store.wishMin ||= {};
  const yesterday = addDays(new Date().toISOString().slice(0, 10), -1); // Steam compte en heure GMT
  let budget = 60; // requêtes max par passage : le reste de l'historique se remplit au fil des heures
  for (const { appid } of apps) {
    const w = (store.wish[appid] ||= {});
    const from = store.wishMin[appid] && store.wishMin[appid] > addDays(yesterday, -729) ? store.wishMin[appid] : addDays(yesterday, -729);
    const todo = [];
    for (let d = yesterday; d >= from && todo.length < budget; d = addDays(d, -1)) {
      // Les deux derniers jours sont rechargés : Steam les complète parfois en retard.
      if (!(d in w) || d >= addDays(yesterday, -1)) todo.push(d);
    }
    for (const day of todo) {
      budget--;
      const j = await getJson(`${PARTNER}/GetAppWishlistReporting/v001/?key=${key}&appid=${appid}&date=${day}`, { timeout: 20000 });
      const r = j.response || j;
      if (r.app_min_date) store.wishMin[appid] = norm(String(r.app_min_date)).slice(0, 10);
      const s = r.wishlist_summary;
      w[day] = s ? [num(s.wishlist_adds), num(s.wishlist_deletes), num(s.wishlist_purchases), num(s.wishlist_gifts)] : null;
      if (!s && store.wishMin[appid] && day < store.wishMin[appid]) break;
      await sleep(150);
    }
    if (budget <= 0) break;
  }
}

function summarizeWishlists(store, apps) {
  const out = {};
  const yesterday = addDays(new Date().toISOString().slice(0, 10), -1);
  for (const { appid } of apps) {
    const w = store.wish?.[appid];
    if (!w) continue;
    let outstanding = 0;
    for (const v of Object.values(w)) if (v) outstanding += v[0] - v[1] - v[2] - v[3];
    const days = lastDays(yesterday, 30);
    const daily = days.map((day) => {
      const v = w[day];
      return { day, adds: v ? v[0] : 0, deletes: v ? v[1] : 0, purchases: v ? v[2] : 0 };
    });
    out[appid] = {
      outstanding,
      adds30: daily.reduce((s, x) => s + x.adds, 0),
      deletes30: daily.reduce((s, x) => s + x.deletes, 0),
      yesterday: daily.at(-1)?.adds ?? 0,
      daily,
      complete: !!store.wishMin?.[appid] && store.wishMin[appid] in w,
    };
  }
  return out;
}

/* ---------------- Aides ---------------- */

function latest(obj) {
  if (!obj) return null;
  const k = Object.keys(obj).sort().at(-1);
  return k ? obj[k] : null;
}

function series(obj, today, n) {
  if (!obj) return [];
  return lastDays(today, n).filter((d) => d in obj).map((day) => ({ day, value: obj[day] }));
}
