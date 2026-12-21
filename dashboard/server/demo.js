import { dayIn, lastDays, addDays } from './util.js';

/**
 * Mode démonstration (DEMO=1) : des chiffres inventés pour voir le tableau de bord
 * avant d'avoir branché les vraies clés. Rien n'est envoyé nulle part.
 */
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

export function demoCountdown(cfg) {
  const today = dayIn(cfg.timezone);
  return [
    { name: 'Démo de La Troupe des Cendres (exemple)', date: addDays(today, 12) },
    { name: 'Festival Steam (exemple)', date: addDays(today, 61) },
    { name: 'Accès anticipé Aedilis (exemple)', date: addDays(today, 140) },
  ];
}

export function demoWidgets(cfg) {
  const r = rng(42);
  const today = dayIn(cfg.timezone);
  const days = lastDays(today, 30);
  const ok = (id, data) => ({ id, status: 'ok', error: null, updatedAt: new Date().toISOString(), data });

  // Steam : Aedilis pas encore sorti (souhaits), un 2e jeu fictif en vente.
  const salesDaily = {};
  let monthUnits = 0;
  let monthUsd = 0;
  for (const day of days) {
    const units = Math.round(2 + r() * 9 + (day.endsWith('0') ? 8 : 0));
    const usd = units * 7.4;
    salesDaily[day] = { units, usd };
    if (day.startsWith(today.slice(0, 7))) { monthUnits += units; monthUsd += usd; }
  }
  const wish = days.map((day) => ({ day, adds: Math.round(18 + r() * 40), deletes: Math.round(2 + r() * 6), purchases: 0 }));
  const steam = ok('steam', {
    financial: true,
    financialError: null,
    sales: {
      daily: salesDaily,
      byApp: { 2000001: { units: 1840, usd: 13616, monthUnits, monthUsd, returns: 41 } },
      totalUnits: 1840,
      totalUsd: 13616,
      hasData: true,
      syncedAt: new Date().toISOString(),
    },
    apps: [
      {
        appid: '2000000', name: 'Aedilis', image: null, url: '#', comingSoon: true, releaseDate: 'Bientôt', price: null,
        reviews: null, players: null, followers: 1284,
        followersSeries: days.map((day, i) => ({ day, value: 940 + i * 11 + Math.round(r() * 6) })),
        wishlist: { outstanding: 6842, adds30: wish.reduce((s, x) => s + x.adds, 0), deletes30: wish.reduce((s, x) => s + x.deletes, 0), yesterday: wish.at(-1).adds, daily: wish, complete: true },
        sales: null,
      },
      {
        appid: '2000001', name: 'Jeu exemple', image: null, url: '#', comingSoon: false, releaseDate: '12 mars 2026', price: '7,99€',
        reviews: { total: 212, positive: 189, desc: 'Très positives', pct: 89 }, players: 37, followers: 3310,
        followersSeries: days.map((day, i) => ({ day, value: 3100 + i * 7 })),
        wishlist: { outstanding: 2210, adds30: 640, deletes30: 88, yesterday: 19, daily: wish.map((w) => ({ ...w, adds: Math.round(w.adds / 2), purchases: Math.round(r() * 5) })), complete: true },
        sales: { units: 1840, usd: 13616, monthUnits, monthUsd, returns: 41 },
      },
    ],
  });

  const itchDaily = days.map((day) => {
    const views = Math.round(60 + r() * 140);
    const downloads = Math.round(views * (0.18 + r() * 0.1));
    const purchases = r() > 0.6 ? 1 : 0;
    return { day, views, downloads, purchases, earnings: purchases * 3.5 + (r() > 0.85 ? 2 : 0), known: true };
  });
  const itch = ok('itch', {
    games: [
      { id: 1, title: 'Esport Manager', url: 'https://shady-games1.itch.io/esport-manager', cover: null, published: true, free: true, views: 5321, downloads: 1204, purchases: 31, earnings: 96.5 },
      { id: 2, title: 'La Troupe des Cendres (démo)', url: '#', cover: null, published: false, free: true, views: 412, downloads: 0, purchases: 0, earnings: 0 },
    ],
    daily: itchDaily,
    totals: { views: 5733, downloads: 1204, purchases: 31, earnings: 96.5 },
    trackedSince: days[0],
  });

  const playSales = {};
  let pUnits = 0;
  let pAmount = 0;
  for (const day of days) {
    const units = r() > 0.5 ? Math.round(1 + r() * 3) : 0;
    playSales[day] = { units, amount: units * 1.99 };
    if (day.startsWith(today.slice(0, 7))) { pUnits += units; pAmount += units * 1.99; }
  }
  const play = ok('play', {
    apps: [{
      id: 'fr.shadygames.exemple', name: 'Jeu mobile exemple', url: '#', total: 8420, active: 2930, rating: 4.4, lastReport: addDays(today, -2),
      daily: days.map((day) => ({ day, installs: Math.round(40 + r() * 60), uninstalls: Math.round(10 + r() * 15), known: true })),
    }],
    sales: { daily: playSales, monthUnits: pUnits, monthAmount: pAmount },
  });

  const t0 = Date.now() - 24 * 3600 * 1000;
  const homeassistant = ok('homeassistant', {
    url: '#',
    entities: [
      { id: 'sensor.salon', domain: 'sensor', name: 'Salon', state: '20.8', unit: '°C', deviceClass: 'temperature', action: null },
      { id: 'sensor.bureau', domain: 'sensor', name: 'Bureau', state: '22.4', unit: '°C', deviceClass: 'temperature', action: null },
      { id: 'sensor.humidite', domain: 'sensor', name: 'Humidité bureau', state: '46', unit: '%', deviceClass: 'humidity', action: null },
      {
        id: 'sensor.conso', domain: 'sensor', name: 'Conso maison', state: '612', unit: 'W', deviceClass: 'power', action: null,
        history: Array.from({ length: 96 }, (_, i) => [t0 + i * 15 * 60000, 300 + 250 * Math.max(0, Math.sin((i / 96) * Math.PI * 2 - 1.5)) + r() * 120 + (i > 70 && i < 80 ? 900 : 0)]),
      },
      { id: 'light.bureau', domain: 'light', name: 'Lumière du bureau', state: 'on', unit: '', action: 'toggle' },
      { id: 'switch.pc', domain: 'switch', name: 'PC de dev', state: 'on', unit: '', action: 'toggle' },
      { id: 'light.salon', domain: 'light', name: 'Salon', state: 'off', unit: '', action: 'toggle' },
      { id: 'binary_sensor.porte', domain: 'binary_sensor', name: 'Porte d’entrée', state: 'off', unit: '', deviceClass: 'door', action: null },
      { id: 'scene.stream', domain: 'scene', name: 'Mode stream', state: 'scening', unit: '', action: 'press' },
    ],
  });

  const weather = ok('weather', {
    city: cfg.weather?.city || 'Paris',
    now: { temp: 6.2, feels: 3.9, humidity: 81, wind: 14, code: 3, day: true },
    days: Array.from({ length: 5 }, (_, i) => ({ day: addDays(today, i), code: [3, 61, 2, 0, 80][i], max: [8, 7, 9, 10, 6][i], min: [2, 4, 3, 1, 2][i], rain: [20, 80, 10, 0, 60][i] })),
  });

  const now = Date.now();
  const hist = (fail) => Array.from({ length: 288 }, (_, i) => [now - (287 - i) * 300000, fail && i > 200 && i < 206 ? -1 : Math.round(120 + r() * 90)]);
  const sites = ok('sites', {
    sites: [
      { name: 'Site du studio', url: 'https://shadyapp.github.io/ShadyGames/', up: true, status: 200, ms: 143, error: null, uptime: 100, history: hist(false) },
      { name: 'Page itch.io', url: 'https://shady-games1.itch.io', up: true, status: 200, ms: 211, error: null, uptime: 98.3, history: hist(true) },
      { name: 'Home Assistant', url: 'http://192.168.1.20:8123', up: false, status: 0, ms: null, error: 'Délai dépassé (10 s)', uptime: 91.2, history: hist(true).map((p, i) => (i > 280 ? [p[0], -1] : p)) },
    ],
  });

  const github = ok('github', {
    repo: 'ShadyApp/ShadyGames', url: 'https://github.com/ShadyApp/ShadyGames', stars: 3, issues: 1,
    deploy: { name: 'Mettre le site en ligne', status: 'completed', conclusion: 'success', date: new Date(now - 3 * 3600e3).toISOString(), url: '#' },
    commits: [
      ['Kit presse, SEO, communauté, sons et easter egg', 3], ['Intros du studio sur l’accueil', 27], ['Lien itch.io d’Esport Manager', 51], ['Statuts des jeux', 75], ['Site du studio Shady Games', 99],
    ].map(([message, h], i) => ({ sha: (0x458cfab + i * 977).toString(16).slice(0, 7), message, author: 'Nicolas', date: new Date(now - h * 3600e3).toISOString(), url: '#' })),
  });

  const discord = ok('discord', { name: 'Shady Games', members: 214, online: 38, url: '#' });

  return { steam, itch, play, homeassistant, weather, sites, github, discord };
}
