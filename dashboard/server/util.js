// Petits outils partagés par toutes les sources.

const UA = 'shady-dashboard/1.0 (self-hosted)';

export class HttpError extends Error {
  constructor(status, url, body) {
    super(`HTTP ${status} sur ${redact(url)}${body ? ` : ${String(body).slice(0, 160)}` : ''}`);
    this.status = status;
  }
}

/** Retire les clés d'une adresse avant de l'écrire dans un message d'erreur. */
export function redact(url) {
  return String(url)
    .replace(/([?&](key|token|access_token)=)[^&]+/gi, '$1***')
    .replace(/(itch\.io\/api\/1\/)[^/]+/i, '$1***');
}

export async function request(url, { timeout = 15000, headers = {}, ...opts } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { ...opts, headers: { 'user-agent': UA, ...headers }, signal: ctrl.signal });
    return res;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error(`Délai dépassé (${timeout / 1000} s) sur ${redact(url)}`);
    throw new Error(`Connexion impossible à ${redact(url)} : ${e.cause?.code || e.message}`);
  } finally {
    clearTimeout(t);
  }
}

export async function getJson(url, opts) {
  const res = await request(url, opts);
  const text = await res.text();
  if (!res.ok) throw new HttpError(res.status, url, text);
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Réponse illisible de ${redact(url)}`);
  }
}

export async function getText(url, opts) {
  const res = await request(url, opts);
  const text = await res.text();
  if (!res.ok) throw new HttpError(res.status, url, text);
  return text;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Date du jour (AAAA-MM-JJ) dans un fuseau horaire donné. */
export function dayIn(tz, d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

export function addDays(day, n) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Les n derniers jours, du plus ancien au plus récent, se terminant à `end` inclus. */
export function lastDays(end, n) {
  return Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));
}

export const num = (v) => {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

/** Lecture d'un CSV simple (guillemets gérés), renvoie des objets clé = en-tête. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x !== '')) rows.push(row);
  const [head, ...body] = rows;
  if (!head) return [];
  const keys = head.map((h) => h.replace(/^\uFEFF/, '').trim());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

/** Prend la première colonne qui existe parmi plusieurs noms possibles. */
export function pick(row, ...names) {
  for (const n of names) if (row[n] !== undefined && row[n] !== '') return row[n];
  return undefined;
}
