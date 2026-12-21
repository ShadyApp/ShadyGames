import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Hors Docker (npm start sur un PC), on lit le fichier .env à côté de package.json.
const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  try { process.loadEnvFile(envFile); } catch { /* .env mal formé : on continue avec l'environnement */ }
}

export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
export const PUBLIC_DIR = path.join(ROOT, 'public');
export const ROOT_DIR = ROOT;

const env = (k) => (process.env[k] || '').trim();

export const secrets = {
  steamKey: env('STEAM_FINANCIAL_KEY'),
  itchKey: env('ITCH_API_KEY'),
  haToken: env('HA_TOKEN'),
  githubToken: env('GITHUB_TOKEN'),
  password: env('DASHBOARD_PASSWORD'),
  googleKeyFile: env('GOOGLE_SERVICE_ACCOUNT_FILE') || path.join(DATA_DIR, 'google-service-account.json'),
};

export const demo = ['1', 'true', 'yes', 'oui'].includes(env('DEMO').toLowerCase());
export const port = parseInt(env('PORT') || '8080', 10);

export function loadConfig() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const file = path.join(DATA_DIR, 'config.yml');
  if (!fs.existsSync(file)) {
    fs.copyFileSync(path.join(ROOT, 'config.example.yml'), file);
    console.log(`[config] Premier lancement : ${file} créé à partir de l'exemple.`);
  }
  let cfg;
  try {
    cfg = YAML.parse(fs.readFileSync(file, 'utf8')) || {};
  } catch (e) {
    console.error(`[config] ${file} contient une erreur (ligne ${e.linePos?.[0]?.line ?? '?'}) : ${e.message}`);
    cfg = { _error: `config.yml illisible : ${e.message.split('\n')[0]}` };
  }
  cfg.title ||= 'Shady Games';
  cfg.currency = String(cfg.currency || 'EUR').toUpperCase();
  cfg.timezone ||= 'Europe/Paris';
  cfg.steam ||= {};
  cfg.steam.apps = (cfg.steam.apps || []).filter((a) => a && a.appid).map((a) => ({ appid: String(a.appid), name: a.name || '' }));
  cfg.sites = (cfg.sites || []).filter((s) => s && s.url);
  cfg.countdown = (cfg.countdown || []).filter((c) => c && c.date);
  cfg.system ||= {};
  cfg.system.disks = (cfg.system.disks || []).filter((d) => d && d.path);
  if (cfg.homeassistant) cfg.homeassistant.entities = (cfg.homeassistant.entities || []).filter((e) => e && e.entity);
  if (cfg.play) cfg.play.packages = (cfg.play.packages || []).filter((p) => p && p.id);
  return cfg;
}
