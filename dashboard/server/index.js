import './privileges.js'; // en premier : règle les droits avant d'écrire quoi que ce soit
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { loadConfig, secrets, demo, port, PUBLIC_DIR, ROOT_DIR } from './config.js';
import { loadStore, bucket, saveSoon, saveNow } from './store.js';
import { refreshRates, convert, ratesInfo } from './rates.js';
import { dayIn, lastDays } from './util.js';
import { haAction } from './sources/homeassistant.js';
import { demoWidgets, demoCountdown } from './demo.js';

import steam from './sources/steam.js';
import itch from './sources/itch.js';
import play from './sources/play.js';
import homeassistant from './sources/homeassistant.js';
import system from './sources/system.js';
import weather from './sources/weather.js';
import sites from './sources/sites.js';
import github from './sources/github.js';
import discord from './sources/discord.js';

const SOURCES = [steam, itch, play, homeassistant, system, weather, sites, github, discord];

const cfg = loadConfig();
loadStore();

/** État de chaque module : ok, error (on garde alors les dernières données), off (pas configuré). */
const widgets = {};
const running = new Set();

async function runSource(src) {
  if (running.has(src.id)) return;
  running.add(src.id);
  const w = widgets[src.id];
  const t0 = Date.now();
  try {
    w.data = await src.run({ cfg, secrets, store: bucket(src.id) });
    w.status = 'ok';
    w.error = null;
    w.updatedAt = new Date().toISOString();
  } catch (e) {
    w.status = 'error';
    w.error = e.message;
    console.warn(`[${src.id}] ${e.message}`);
  } finally {
    w.ms = Date.now() - t0;
    running.delete(src.id);
    saveSoon();
  }
}

function start() {
  if (demo) {
    Object.assign(widgets, demoWidgets(cfg));
    console.log('[demo] Mode démonstration : chiffres inventés, aucune clé utilisée.');
  }
  for (const src of SOURCES) {
    if (demo && src.id !== 'system') continue;
    const on = src.enabled(cfg, secrets);
    widgets[src.id] = { id: src.id, status: on ? 'loading' : 'off', data: null, error: null, updatedAt: null };
    if (!on) continue;
    runSource(src);
    setInterval(() => runSource(src), src.every).unref();
  }
  if (!demo) {
    const rates = () => refreshRates().catch((e) => console.warn(`[taux] ${e.message} (taux approximatifs utilisés)`));
    rates();
    setInterval(rates, 6 * 3600 * 1000).unref();
  }
}

/* ---------------- Revenus : toutes les boutiques réunies ---------------- */

function revenue() {
  const cur = cfg.currency;
  const today = dayIn(cfg.timezone);
  const month = today.slice(0, 7);
  const days = lastDays(today, 30);
  const s = widgets.steam?.status !== 'off' ? widgets.steam?.data?.sales : null;
  const i = widgets.itch?.data;
  const p = widgets.play?.data?.sales;
  const sources = [];
  if (s?.hasData || widgets.steam?.data?.financial) sources.push('steam');
  if (i) sources.push('itch');
  if (p) sources.push('play');

  const daily = days.map((day) => ({
    day,
    steam: s ? convert(s.daily[day]?.usd || 0, 'USD', cur) : 0,
    itch: i ? i.daily.find((d) => d.day === day)?.earnings || 0 : 0,
    play: p ? p.daily[day]?.amount || 0 : 0,
  }));
  const steamMonth = s ? convert(Object.values(s.byApp).reduce((a, x) => a + x.monthUsd, 0), 'USD', cur) : 0;
  const steamUnits = s ? Object.values(s.byApp).reduce((a, x) => a + x.monthUnits, 0) : 0;
  const itchMonth = i ? i.daily.filter((d) => d.day.startsWith(month)).reduce((a, d) => a + d.earnings, 0) : 0;
  const itchUnits = i ? i.daily.filter((d) => d.day.startsWith(month)).reduce((a, d) => a + d.purchases, 0) : 0;
  return {
    currency: cur,
    sources,
    daily,
    month: {
      label: new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: cfg.timezone }).format(new Date()),
      total: steamMonth + itchMonth + (p?.monthAmount || 0),
      steam: { amount: steamMonth, units: steamUnits },
      itch: { amount: itchMonth, units: itchUnits, since: i?.trackedSince },
      play: { amount: p?.monthAmount || 0, units: p?.monthUnits || 0 },
    },
    last30: daily.reduce((a, d) => a + d.steam + d.itch + d.play, 0),
  };
}

function payload() {
  return {
    title: cfg.title,
    currency: cfg.currency,
    timezone: cfg.timezone,
    demo,
    configError: cfg._error || null,
    now: new Date().toISOString(),
    rates: ratesInfo(),
    revenue: revenue(),
    countdown: (demo && !cfg.countdown.length ? demoCountdown(cfg) : cfg.countdown).map((c) => ({ name: c.name || 'Événement', date: String(c.date instanceof Date ? c.date.toISOString().slice(0, 10) : c.date) })),
    widgets,
  };
}

/* ---------------- Serveur web ---------------- */

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const FONTS = {
  'inter.woff2': 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  'unbounded.woff2': 'node_modules/@fontsource/unbounded/files/unbounded-latin-800-normal.woff2',
};

function authorized(req) {
  if (!secrets.password) return true;
  const m = (req.headers.authorization || '').match(/^Basic (.+)$/);
  if (!m) return false;
  const pass = Buffer.from(m[1], 'base64').toString().split(':').slice(1).join(':');
  const a = crypto.createHash('sha256').update(pass).digest();
  const b = crypto.createHash('sha256').update(secrets.password).digest();
  return crypto.timingSafeEqual(a, b);
}

function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function serveFile(res, file, cache) {
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, 'Introuvable', 'text/plain; charset=utf-8');
    res.writeHead(200, {
      'content-type': TYPES[path.extname(file)] || 'application/octet-stream',
      'cache-control': cache ? 'public, max-age=604800, immutable' : 'no-cache',
      'x-content-type-options': 'nosniff',
    });
    res.end(buf);
  });
}

function readBody(req) {
  return new Promise((resolve) => {
    let b = '';
    req.on('data', (c) => { b += c; if (b.length > 10000) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch { resolve({}); } });
  });
}

const lastManual = {};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://local');
  if (url.pathname === '/healthz') return send(res, 200, { ok: true });
  if (!authorized(req)) {
    res.writeHead(401, { 'www-authenticate': 'Basic realm="Tableau de bord", charset="UTF-8"' });
    return res.end('Mot de passe requis');
  }

  if (url.pathname === '/api/dashboard' && req.method === 'GET') return send(res, 200, payload());

  if (url.pathname === '/api/ha/action' && req.method === 'POST') {
    if (demo) return send(res, 200, { ok: true, demo: true });
    // Garde-fou : une requête venue d'un autre site ne peut pas commander la maison.
    if (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') return send(res, 403, { error: 'Origine refusée' });
    const { entity } = await readBody(req);
    try {
      await haAction(cfg, secrets.haToken, String(entity || ''));
      setTimeout(() => runSource(homeassistant), 600);
      return send(res, 200, { ok: true });
    } catch (e) {
      return send(res, 400, { error: e.message });
    }
  }

  const refresh = url.pathname.match(/^\/api\/refresh\/([a-z]+)$/);
  if (refresh && req.method === 'POST') {
    const src = SOURCES.find((s) => s.id === refresh[1]);
    if (!src || widgets[src.id]?.status === 'off' || demo) return send(res, 404, { error: 'Module inconnu ou inactif' });
    if (Date.now() - (lastManual[src.id] || 0) < 30000) return send(res, 429, { error: 'Patiente un peu' });
    lastManual[src.id] = Date.now();
    await runSource(src);
    return send(res, 200, widgets[src.id]);
  }

  if (url.pathname.startsWith('/fonts/')) {
    const f = FONTS[url.pathname.slice(7)];
    return f ? serveFile(res, path.join(ROOT_DIR, f), true) : send(res, 404, 'Introuvable', 'text/plain');
  }

  const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '');
  const file = path.resolve(PUBLIC_DIR, rel);
  if (!file.startsWith(PUBLIC_DIR + path.sep)) return send(res, 403, 'Interdit', 'text/plain');
  serveFile(res, file, false);
});

start();
server.listen(port, () => console.log(`Tableau de bord prêt sur http://localhost:${port}${secrets.password ? ' (protégé par mot de passe)' : ''}`));

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { saveNow(); process.exit(0); });
}
