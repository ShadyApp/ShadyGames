import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';

/**
 * Le NAS : processeur, mémoire, disques, température, et les conteneurs Docker (si autorisé).
 * Dans un conteneur, /proc donne les chiffres de toute la machine (même noyau).
 */
let lastCpu = null;

export default {
  id: 'system',
  every: 15 * 1000,
  enabled: () => true,

  async run({ cfg }) {
    if (!lastCpu) { cpuPercent(); await new Promise((r) => setTimeout(r, 500)); } // premier relevé : il en faut deux
    const mem = meminfo();
    const disks = cfg.system.disks.map((d) => {
      try {
        const s = fs.statfsSync(d.path);
        const total = s.blocks * s.bsize;
        const free = s.bavail * s.bsize;
        return { name: d.name || d.path, path: d.path, total, used: total - free, pct: total ? ((total - free) / total) * 100 : 0 };
      } catch {
        return { name: d.name || d.path, path: d.path, error: 'dossier introuvable dans le conteneur' };
      }
    });
    let docker = null;
    if (cfg.system.docker) {
      try { docker = await containers(); } catch (e) { docker = { error: e.message }; }
    }
    return {
      host: process.env.NAS_NAME || os.hostname(),
      cpu: cpuPercent(),
      cores: os.cpus().length,
      load: os.loadavg(),
      mem,
      uptime: os.uptime(),
      temp: temperature(),
      disks,
      docker,
    };
  },
};

function meminfo() {
  try {
    const txt = fs.readFileSync('/proc/meminfo', 'utf8');
    const get = (k) => parseInt(txt.match(new RegExp(`^${k}:\\s+(\\d+)`, 'm'))?.[1] || '0', 10) * 1024;
    const total = get('MemTotal');
    const avail = get('MemAvailable') || get('MemFree');
    return { total, used: total - avail, pct: total ? ((total - avail) / total) * 100 : 0 };
  } catch {
    const total = os.totalmem();
    return { total, used: total - os.freemem(), pct: ((total - os.freemem()) / total) * 100 };
  }
}

function cpuPercent() {
  try {
    const f = fs.readFileSync('/proc/stat', 'utf8').split('\n')[0].trim().split(/\s+/).slice(1).map(Number);
    const idle = f[3] + (f[4] || 0);
    const total = f.reduce((a, b) => a + b, 0);
    const prev = lastCpu;
    lastCpu = { idle, total };
    if (!prev || total === prev.total) return null;
    return Math.max(0, Math.min(100, (1 - (idle - prev.idle) / (total - prev.total)) * 100));
  } catch {
    return null;
  }
}

function temperature() {
  for (const p of ['/sys/class/thermal/thermal_zone0/temp', '/sys/class/hwmon/hwmon0/temp1_input', '/sys/class/hwmon/hwmon1/temp1_input']) {
    try {
      const v = parseInt(fs.readFileSync(p, 'utf8'), 10);
      if (v > 1000 && v < 150000) return v / 1000;
    } catch { /* capteur absent */ }
  }
  return null;
}

function containers() {
  return new Promise((resolve, reject) => {
    const req = http.get({ socketPath: '/var/run/docker.sock', path: '/containers/json?all=1', timeout: 5000 }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        try {
          const list = JSON.parse(body).map((c) => ({
            name: (c.Names?.[0] || c.Id).replace(/^\//, ''),
            state: c.State,
            status: c.Status,
            image: c.Image,
          }));
          list.sort((a, b) => (a.state === 'running') - (b.state === 'running') || a.name.localeCompare(b.name));
          resolve({ list, running: list.filter((c) => c.state === 'running').length, total: list.length });
        } catch (e) { reject(new Error('Réponse Docker illisible')); }
      });
    });
    req.on('error', () => reject(new Error('docker.sock non monté (voir docker-compose.yml)')));
    req.on('timeout', () => req.destroy(new Error('Docker ne répond pas')));
  });
}
