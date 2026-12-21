import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { request, getJson, HttpError, parseCsv, pick, num, dayIn, lastDays } from '../util.js';
import { convert } from '../rates.js';

/**
 * Google Play : la Play Console dépose chaque jour ses rapports (installations, notes, ventes)
 * dans un espace de stockage Google Cloud. On les lit avec un compte de service.
 */
export default {
  id: 'play',
  every: 3 * 60 * 60 * 1000,
  enabled: (cfg) => !!(cfg.play?.bucket && cfg.play.packages.length),

  async run({ cfg, secrets }) {
    const token = await accessToken(secrets.googleKeyFile);
    const bucket = cfg.play.bucket.replace(/^gs:\/\//, '').replace(/\/.*$/, '');
    const today = dayIn(cfg.timezone);
    const months = [today.slice(0, 7), prevMonth(today.slice(0, 7))].map((m) => m.replace('-', ''));
    const days = lastDays(today, 30);

    const apps = [];
    for (const pkg of cfg.play.packages) {
      const rows = [];
      const ratings = [];
      for (const m of months) {
        rows.push(...(await csv(token, bucket, `stats/installs/installs_${pkg.id}_${m}_overview.csv`)));
        ratings.push(...(await csv(token, bucket, `stats/ratings/ratings_${pkg.id}_${m}_overview.csv`)));
      }
      const byDay = {};
      for (const r of rows) {
        const day = pick(r, 'Date');
        if (!day) continue;
        byDay[day] = {
          installs: num(pick(r, 'Daily User Installs', 'Daily Device Installs', 'Install events')),
          uninstalls: num(pick(r, 'Daily User Uninstalls', 'Daily Device Uninstalls', 'Uninstall events')),
          active: num(pick(r, 'Active Device Installs', 'Total User Installs')),
          total: num(pick(r, 'Total User Installs', 'Active Device Installs')),
        };
      }
      const known = Object.keys(byDay).sort();
      const last = byDay[known.at(-1)] || null;
      const rating = ratings.map((r) => num(pick(r, 'Total Average Rating'))).filter(Boolean).at(-1) || null;
      apps.push({
        id: pkg.id,
        name: pkg.name || pkg.id,
        url: `https://play.google.com/store/apps/details?id=${pkg.id}`,
        total: last?.total ?? null,
        active: last?.active ?? null,
        rating,
        lastReport: known.at(-1) || null,
        daily: days.map((day) => ({ day, installs: byDay[day]?.installs ?? 0, uninstalls: byDay[day]?.uninstalls ?? 0, known: !!byDay[day] })),
      });
    }

    // Ventes (jeux payants et achats intégrés) : rapport mensuel compressé, mis à jour chaque jour.
    const ids = new Set(cfg.play.packages.map((p) => p.id));
    const salesDaily = {};
    let monthUnits = 0;
    let monthAmount = 0;
    for (const m of months) {
      const list = await getJson(`https://storage.googleapis.com/storage/v1/b/${bucket}/o?prefix=${encodeURIComponent(`sales/salesreport_${m}`)}`, auth(token));
      for (const obj of list.items || []) {
        const buf = await download(token, bucket, obj.name);
        const text = obj.name.endsWith('.zip') ? unzipFirst(buf) : decode(buf);
        for (const r of parseCsv(text)) {
          const pkgId = pick(r, 'Product ID', 'Package ID');
          if (ids.size && pkgId && !ids.has(pkgId)) continue;
          const status = (pick(r, 'Financial Status') || '').toLowerCase();
          if (status && !['charged', 'complete', 'charged (complete)'].includes(status)) continue;
          const day = (pick(r, 'Order Charged Date', 'Transaction Date') || '').slice(0, 10);
          const amount = convert(num(pick(r, 'Charged Amount', 'Item Price')), pick(r, 'Currency of Sale', 'Buyer Currency'), cfg.currency);
          const d = (salesDaily[day] ||= { units: 0, amount: 0 });
          d.units += 1; d.amount += amount;
          if (day.startsWith(today.slice(0, 7))) { monthUnits += 1; monthAmount += amount; }
        }
      }
    }
    return { apps, sales: { daily: salesDaily, monthUnits, monthAmount } };
  },
};

const prevMonth = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
};

const auth = (token) => ({ headers: { authorization: `Bearer ${token}` } });

async function download(token, bucket, name) {
  const res = await request(`https://storage.googleapis.com/storage/v1/b/${bucket}/o/${encodeURIComponent(name)}?alt=media`, { ...auth(token), timeout: 60000 });
  if (res.status === 404) return null;
  if (!res.ok) {
    const body = await res.text();
    if (res.status === 403) throw new Error("Accès refusé au rapport : invite le compte de service dans la Play Console (voir README)");
    throw new HttpError(res.status, name, body);
  }
  return Buffer.from(await res.arrayBuffer());
}

async function csv(token, bucket, name) {
  const buf = await download(token, bucket, name);
  return buf ? parseCsv(decode(buf)) : [];
}

/** Les rapports Play sont en UTF-16 (avec BOM) ou en UTF-8 selon leur type. */
function decode(buf) {
  if (!buf) return '';
  if (buf[0] === 0xff && buf[1] === 0xfe) return buf.subarray(2).toString('utf16le');
  if (buf[0] === 0xfe && buf[1] === 0xff) return Buffer.from(buf.subarray(2)).swap16().toString('utf16le');
  return buf.toString('utf8');
}

/** Lit le premier fichier d'une archive .zip (assez pour les rapports Google). */
function unzipFirst(buf) {
  if (!buf) return '';
  // On part du répertoire central (fin du fichier) : il donne les vraies tailles.
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error('Archive zip illisible');
  const cd = buf.readUInt32LE(eocd + 16);
  const method = buf.readUInt16LE(cd + 10);
  const size = buf.readUInt32LE(cd + 20);
  const local = buf.readUInt32LE(cd + 42);
  const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
  const data = buf.subarray(start, start + size);
  return decode(method === 8 ? zlib.inflateRawSync(data) : data);
}

/* ---------- Connexion Google avec un compte de service (jeton signé RS256) ---------- */

let cached = { token: null, exp: 0 };

async function accessToken(file) {
  if (cached.token && Date.now() < cached.exp - 60000) return cached.token;
  let sa;
  try {
    sa = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    throw new Error(`Compte de service Google introuvable : dépose le fichier JSON dans ${file}`);
  }
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/devstorage.read_only',
    aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })}`;
  const sig = crypto.createSign('RSA-SHA256').update(unsigned).sign(sa.private_key).toString('base64url');
  const res = await request(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${sig}` }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.access_token) throw new Error(`Google refuse le compte de service : ${j.error_description || j.error || res.status}`);
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return cached.token;
}
