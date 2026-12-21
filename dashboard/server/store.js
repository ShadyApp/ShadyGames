import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from './config.js';

/**
 * Mémoire du tableau de bord : l'historique (ventes jour par jour, relevés itch.io,
 * disponibilité des sites…) est gardé dans data/history.json pour survivre aux redémarrages.
 */
const FILE = path.join(DATA_DIR, 'history.json');
let state = {};
let timer = null;

export function loadStore() {
  try {
    state = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') console.error(`[store] history.json illisible, on repart de zéro : ${e.message}`);
    state = {};
  }
}

/** Le coin de l'historique réservé à une source (créé au besoin). */
export function bucket(name) {
  state[name] ||= {};
  return state[name];
}

export function saveSoon() {
  clearTimeout(timer);
  timer = setTimeout(saveNow, 2000);
}

export function saveNow() {
  clearTimeout(timer);
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state));
    fs.renameSync(tmp, FILE);
  } catch (e) {
    console.error(`[store] Impossible d'écrire history.json : ${e.message}`);
  }
}

/** Garde seulement les `keep` jours les plus récents d'un objet { 'AAAA-MM-JJ': … }. */
export function trimDays(obj, keep) {
  const days = Object.keys(obj).sort();
  for (const d of days.slice(0, Math.max(0, days.length - keep))) delete obj[d];
}
