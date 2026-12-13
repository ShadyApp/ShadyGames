import gsap from 'gsap';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];

/* ============================================================
   Sons d'interface, synthétisés (aucun fichier à charger).
   Coupés par défaut ; le choix est gardé d'une visite à l'autre.
   ============================================================ */
let ctx: AudioContext | null = null;
let soundOn = localStorage.getItem('sg-sound') === '1';
const audio = () => (ctx ??= new AudioContext());

function tone(freq: number, dur: number, { type = 'sine', vol = 0.05, at = 0, slide = 0 }: { type?: OscillatorType; vol?: number; at?: number; slide?: number } = {}) {
  if (!soundOn) return;
  const a = audio();
  const t = a.currentTime + at;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}
function whoosh() {
  if (!soundOn) return;
  const a = audio();
  const len = 0.45;
  const buf = a.createBuffer(1, a.sampleRate * len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(300, a.currentTime);
  f.frequency.exponentialRampToValueAtTime(2600, a.currentTime + len);
  const g = a.createGain();
  g.gain.value = 0.08;
  src.connect(f).connect(g).connect(a.destination);
  src.start();
}
export const sfx = {
  hover: () => tone(1320, 0.05, { vol: 0.025 }),
  click: () => { tone(660, 0.08, { type: 'triangle', vol: 0.05 }); tone(990, 0.12, { type: 'triangle', vol: 0.04, at: 0.05 }); },
  whoosh,
  jingle: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.22, { type: 'square', vol: 0.025, at: i * 0.09 })),
};

const toggle = $<HTMLButtonElement>('[data-sound-toggle]');
function paintToggle() {
  if (!toggle) return;
  toggle.setAttribute('aria-pressed', String(soundOn));
  const label = soundOn ? toggle.dataset.labelOn! : toggle.dataset.labelOff!;
  toggle.setAttribute('aria-label', label);
  toggle.title = label;
}
paintToggle();
toggle?.addEventListener('click', () => {
  soundOn = !soundOn;
  localStorage.setItem('sg-sound', soundOn ? '1' : '0');
  paintToggle();
  sfx.click();
});
let lastHover = 0;
document.addEventListener('pointerover', (e) => {
  const el = (e.target as Element).closest('a, button, [data-tilt]');
  if (!el || el.contains(e.relatedTarget as Node)) return;
  const now = performance.now();
  if (now - lastHover > 70) { sfx.hover(); lastHover = now; }
});
document.addEventListener('click', (e) => { if ((e.target as Element).closest('button, .btn')) sfx.click(); });

/* ============================================================
   Rideau entre les pages : les lunettes balaient l'écran
   ============================================================ */
const curtain = $('[data-curtain]');
const html = document.documentElement;
if (curtain) {
  const glasses = $('.curtain__g', curtain);
  // Arrivée : le rideau se lève
  if (html.classList.contains('is-entering')) {
    sessionStorage.removeItem('sg-nav');
    gsap.timeline({ delay: 0.05, onComplete: () => html.classList.remove('is-entering') })
      .fromTo(glasses, { x: 0 }, { x: '60vw', rotate: 15, opacity: 0, duration: 0.6, ease: 'power3.in' })
      .fromTo(curtain, { clipPath: 'inset(0% 0 0 0)' }, { clipPath: 'inset(0 0 100% 0)', duration: 0.8, ease: 'expo.inOut' }, 0.15);
  }
  // Départ : le rideau tombe, puis on change de page
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target === '_blank' || a.hasAttribute('download') || a.dataset.shot !== undefined) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin) return;
    if (u.pathname === location.pathname && u.hash) return; // ancre sur la même page
    if (u.pathname === location.pathname && u.search === location.search) return;
    if (/\.(zip|png|jpe?g|webp|svg|mp4|xml)$/i.test(u.pathname)) return;
    e.preventDefault();
    if (reduced) { location.href = u.href; return; }
    sessionStorage.setItem('sg-nav', '1');
    sfx.whoosh();
    gsap.timeline({ onComplete: () => { location.href = u.href; } })
      .set(curtain, { clipPath: 'inset(100% 0 0 0)' })
      .set(glasses, { x: '-60vw', rotate: -15, opacity: 1 })
      .to(curtain, { clipPath: 'inset(0% 0 0 0)', duration: 0.6, ease: 'expo.inOut' })
      .to(glasses, { x: 0, rotate: 0, duration: 0.55, ease: 'back.out(1.6)' }, 0.2);
  });
  // Retour arrière depuis le cache du navigateur : on enlève le rideau
  addEventListener('pageshow', (e) => {
    if (e.persisted) { gsap.set(curtain, { clipPath: 'inset(100% 0 0 0)' }); html.classList.remove('is-entering'); }
  });
}

/* ============================================================
   Code secret : ↑ ↑ ↓ ↓ ← → ← → B A (ou 7 clics sur le logo)
   ============================================================ */
const egg = $('[data-egg]');
const code = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
let pos = 0;
function shadyMode() {
  if (!egg) return;
  html.classList.add('shady-mode');
  sessionStorage.setItem('sg-shady', '1');
  const wasOn = soundOn;
  soundOn = true; sfx.jingle(); soundOn = wasOn;
  egg.hidden = false;
  const g = $('.egg__g', egg);
  gsap.fromTo(egg, { y: 120, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, ease: 'back.out(1.4)' });
  gsap.fromTo(g, { y: -400, rotate: -30 }, { y: 0, rotate: 0, duration: 1.2, ease: 'bounce.out', delay: 0.15 });
  if (!reduced) {
    const colors = ['#ff4a6b', '#3cc8ff', '#ffc21a', '#56e07a'];
    for (let i = 0; i < 70; i++) {
      const c = document.createElement('i');
      c.className = 'confetti';
      c.style.left = `${Math.random() * 100}vw`;
      c.style.background = colors[i % colors.length];
      document.body.append(c);
      gsap.to(c, {
        y: innerHeight + 60, x: (Math.random() - 0.5) * 300, rotate: Math.random() * 720,
        duration: 1.8 + Math.random() * 1.6, delay: Math.random() * 0.5, ease: 'power1.in',
        onComplete: () => c.remove(),
      });
    }
  }
  $('[data-egg-close]', egg)?.focus();
}
addEventListener('keydown', (e) => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  pos = k === code[pos] ? pos + 1 : k === code[0] ? 1 : 0;
  if (pos === code.length) { pos = 0; shadyMode(); }
});
let taps = 0;
let tapTimer = 0;
$('.nav .logo')?.addEventListener('click', (e) => {
  const samePage = new URL((e.currentTarget as HTMLAnchorElement).href).pathname === location.pathname;
  if (samePage) {
    e.preventDefault();
    const lenis = (window as unknown as { __lenis?: { scrollTo: (y: number) => void } }).__lenis;
    lenis ? lenis.scrollTo(0) : scrollTo({ top: 0, behavior: 'smooth' });
  }
  taps++;
  clearTimeout(tapTimer);
  tapTimer = window.setTimeout(() => (taps = 0), 1200);
  if (taps >= 7) { e.preventDefault(); taps = 0; shadyMode(); }
});
$('[data-egg-close]')?.addEventListener('click', () => {
  if (egg) gsap.to(egg, { y: 120, opacity: 0, duration: 0.5, ease: 'power3.in', onComplete: () => { egg.hidden = true; } });
});

/* ============================================================
   Particules en haut des pages de jeu (braises, poussière dorée)
   ============================================================ */
export function initParticles(canvas: HTMLCanvasElement) {
  const kind = canvas.dataset.particles as 'embers' | 'dust';
  const c2 = canvas.getContext('2d');
  if (!c2 || reduced) return;
  const palette = kind === 'embers' ? ['#ffb15c', '#f5975a', '#ff6a3d', '#ffd27a'] : ['#ffd27a', '#f2b544', '#fff3cf'];
  const N = kind === 'embers' ? 70 : 45;
  let w = 0, h = 0;
  const dpr = Math.min(devicePixelRatio, 2);
  const resize = () => {
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    c2.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  new ResizeObserver(resize).observe(canvas);
  const ps = Array.from({ length: N }, () => spawn(true));
  function spawn(anywhere = false) {
    return {
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : h + 10,
      r: kind === 'embers' ? 0.8 + Math.random() * 2.2 : 0.6 + Math.random() * 1.6,
      vy: kind === 'embers' ? 0.4 + Math.random() * 1.1 : 0.1 + Math.random() * 0.3,
      vx: (Math.random() - 0.5) * 0.4,
      ph: Math.random() * Math.PI * 2,
      c: palette[Math.floor(Math.random() * palette.length)],
      life: 0.4 + Math.random() * 0.6,
    };
  }
  let mx = -999, my = -999;
  canvas.parentElement?.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mx = e.clientX - r.left; my = e.clientY - r.top;
  });
  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(canvas);
  const loop = (t: number) => {
    if (visible) {
      c2.clearRect(0, 0, w, h);
      c2.globalCompositeOperation = 'lighter';
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        p.y -= p.vy;
        p.x += p.vx + Math.sin(t / 900 + p.ph) * (kind === 'embers' ? 0.5 : 0.25);
        const dx = p.x - mx, dy = p.y - my, d = Math.hypot(dx, dy);
        if (d < 120) { p.x += (dx / d) * 1.5; p.y += (dy / d) * 1.5; }
        const fade = Math.min(1, p.y / (h * 0.6)) * p.life * (0.6 + 0.4 * Math.sin(t / 200 + p.ph));
        if (p.y < -10 || fade <= 0.01) { ps[i] = spawn(); continue; }
        c2.globalAlpha = Math.max(0, fade);
        c2.fillStyle = p.c;
        c2.shadowColor = p.c;
        c2.shadowBlur = p.r * 6;
        c2.beginPath();
        c2.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c2.fill();
      }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
$$<HTMLCanvasElement>('canvas[data-particles]').forEach(initParticles);
