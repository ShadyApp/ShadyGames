import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { initHeroGL } from './hero-gl';
import './fun';

gsap.registerPlugin(ScrollTrigger, SplitText);

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];

/* ---------- Défilement fluide ---------- */
let lenis: Lenis | null = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis!.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  (window as unknown as { __lenis: Lenis }).__lenis = lenis;
}
const scrollTo_ = (y: number) => window.scrollTo({ top: y, behavior: 'smooth' });

// Ancres internes (#jeux, #studio) avec le défilement fluide
$$<HTMLAnchorElement>('a[href*="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const u = new URL(a.href);
    if (u.pathname !== location.pathname || !u.hash) return;
    const el = $(u.hash);
    if (!el) return;
    e.preventDefault();
    closeMenu();
    lenis ? lenis.scrollTo(el, { duration: 1.4 }) : el.scrollIntoView({ behavior: 'smooth' });
    history.replaceState(null, '', u.hash);
  });
});
$('[data-to-top]')?.addEventListener('click', () => (lenis ? lenis.scrollTo(0, { duration: 2 }) : scrollTo_(0)));

/* ---------- Barre de progression et barre de navigation ---------- */
const progress = $('[data-progress]');
const nav = $('[data-nav]');
let lastY = 0;
ScrollTrigger.create({
  start: 0,
  end: 'max',
  onUpdate: (self) => {
    if (progress) progress.style.transform = `scaleX(${self.progress})`;
    const y = self.scroll();
    nav?.classList.toggle('is-scrolled', y > 40);
    if (!menuOpen) nav?.classList.toggle('is-hidden', y > 300 && y > lastY);
    lastY = y;
  },
});

/* ---------- Menu plein écran (mobile) ---------- */
const menu = $('[data-menu]');
const toggle = $<HTMLButtonElement>('[data-menu-toggle]');
let menuOpen = false;
function openMenu() {
  if (!menu || !toggle) return;
  menuOpen = true;
  menu.hidden = false;
  toggle.setAttribute('aria-expanded', 'true');
  lenis?.stop();
  gsap.timeline()
    .fromTo($('.menu__bg', menu), { clipPath: 'circle(0% at calc(100% - 48px) 42px)' }, { clipPath: 'circle(150% at calc(100% - 48px) 42px)', duration: 0.9, ease: 'expo.inOut' })
    .fromTo($$('[data-menu-link]', menu), { y: 60, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.05, duration: 0.8, ease: 'expo.out' }, '-=0.4');
}
function closeMenu() {
  if (!menuOpen || !menu || !toggle) return;
  menuOpen = false;
  toggle.setAttribute('aria-expanded', 'false');
  lenis?.start();
  gsap.to($('.menu__bg', menu), {
    clipPath: 'circle(0% at calc(100% - 48px) 42px)', duration: 0.7, ease: 'expo.inOut',
    onComplete: () => { menu.hidden = true; },
  });
  gsap.to($$('[data-menu-link]', menu), { opacity: 0, duration: 0.3 });
}
toggle?.addEventListener('click', () => (menuOpen ? closeMenu() : openMenu()));
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
$$('[data-menu-link]').forEach((a) => a.addEventListener('click', closeMenu));

/* ---------- Curseur ---------- */
const cursor = $('[data-cursor]');
if (cursor && finePointer && !reduced) {
  document.documentElement.classList.add('has-cursor');
  const ring = $('.cursor__ring', cursor)!;
  const dot = $('.cursor__dot', cursor)!;
  const label = $('[data-cursor-label]', cursor)!;
  const rx = gsap.quickTo(ring, 'x', { duration: 0.5, ease: 'power3' });
  const ry = gsap.quickTo(ring, 'y', { duration: 0.5, ease: 'power3' });
  const dx = gsap.quickTo(dot, 'x', { duration: 0.08 });
  const dy = gsap.quickTo(dot, 'y', { duration: 0.08 });
  addEventListener('pointermove', (e) => { rx(e.clientX); ry(e.clientY); dx(e.clientX); dy(e.clientY); }, { passive: true });
  document.addEventListener('pointerover', (e) => {
    const el = (e.target as Element).closest<HTMLElement>('a, button, [data-hover], [data-cursor-text]');
    const text = el?.closest<HTMLElement>('[data-cursor-text]')?.dataset.cursorText;
    cursor.classList.toggle('is-label', !!text);
    cursor.classList.toggle('is-hover', !!el && !text);
    if (text) label.textContent = text;
  });
  document.addEventListener('pointerleave', () => gsap.to(cursor, { opacity: 0, duration: 0.3 }));
  document.addEventListener('pointerenter', () => gsap.to(cursor, { opacity: 1, duration: 0.3 }));
}

/* ---------- Éléments magnétiques ---------- */
if (finePointer && !reduced) {
  $$('[data-magnetic]').forEach((el) => {
    const x = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
    const y = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      x((e.clientX - r.left - r.width / 2) * 0.35);
      y((e.clientY - r.top - r.height / 2) * 0.35);
    });
    el.addEventListener('pointerleave', () => { x(0); y(0); });
  });

  /* Cartes qui s'inclinent en 3D */
  $$('[data-tilt]').forEach((el) => {
    const inner = $('[data-tilt-inner]', el) ?? el;
    const glare = $('[data-glare]', el);
    const rx = gsap.quickTo(inner, 'rotationX', { duration: 0.8, ease: 'power3' });
    const ry = gsap.quickTo(inner, 'rotationY', { duration: 0.8, ease: 'power3' });
    gsap.set(inner, { transformPerspective: 1000 });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      rx(-py * 8); ry(px * 10);
      if (glare) glare.style.background = `radial-gradient(circle at ${(px + 0.5) * 100}% ${(py + 0.5) * 100}%, rgba(255,255,255,.18), transparent 50%)`;
    });
    el.addEventListener('pointerleave', () => { rx(0); ry(0); if (glare) glare.style.background = 'transparent'; });
  });

  /* Parallaxe à la souris sur les illustrations */
  $$('[data-parallax-scene]').forEach((scene) => {
    const layers = $$<SVGGElement>('[data-depth]', scene).map((l) => ({
      x: gsap.quickTo(l, 'x', { duration: 1.2, ease: 'power3' }),
      y: gsap.quickTo(l, 'y', { duration: 1.2, ease: 'power3' }),
      d: parseFloat(l.dataset.depth || '0'),
    }));
    scene.addEventListener('pointermove', (e) => {
      const r = scene.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      layers.forEach((l) => { l.x(-px * 60 * l.d); l.y(-py * 30 * l.d); });
    });
    scene.addEventListener('pointerleave', () => layers.forEach((l) => { l.x(0); l.y(0); }));
  });
}

/* ---------- Haut de page : fond WebGL ---------- */
const gl = $<HTMLCanvasElement>('[data-hero-gl]');
if (gl) initHeroGL(gl);

/* ---------- Animations d'entrée ---------- */
function splitLines(el: HTMLElement) {
  return SplitText.create(el, { type: 'lines,words', linesClass: 'split-line', mask: 'lines' });
}

function heroIntro() {
  const hero = $('[data-hero]');
  if (!hero) return;
  const letters = $$('[data-hero-letter]', hero);
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.from(letters, { yPercent: 120, rotate: 8, duration: 1.4, stagger: 0.045 })
    .from('[data-hero-glasses]', { y: -260, rotate: -25, opacity: 0, duration: 1.3, ease: 'bounce.out' }, 0.15)
    .from('[data-hero-fade]', { y: 30, opacity: 0, duration: 1.1, stagger: 0.1 }, 0.6);
  const glasses = $('[data-hero-glasses]');
  if (glasses) {
    gsap.to($('.glasses__shine', glasses), { x: 330, duration: 1.4, ease: 'power2.inOut', repeat: -1, repeatDelay: 3.5, delay: 2 });
  }
  // Le titre se disperse quand on descend
  gsap.to('[data-hero-title]', {
    yPercent: 30, opacity: 0.1, ease: 'none',
    scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
  });
  gsap.to('[data-hero-glasses]', {
    yPercent: -80, rotate: 12, scale: 0.8, ease: 'none',
    scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
  });
}

function reveals() {
  $$('[data-split]').forEach((el) => {
    const s = splitLines(el);
    gsap.from(s.lines, {
      yPercent: 110, duration: 1.2, ease: 'expo.out', stagger: 0.08,
      scrollTrigger: { trigger: el, start: 'top 88%' },
    });
  });
  $$('[data-reveal]').forEach((el) => {
    const clip = el.dataset.reveal === 'clip';
    gsap.to(el, {
      ...(clip ? { clipPath: 'inset(0% 0 0 0)' } : { opacity: 1, y: 0 }),
      duration: clip ? 1.4 : 1.1, ease: 'expo.out', delay: parseFloat(el.dataset.delay || '0'),
      scrollTrigger: { trigger: el, start: 'top 90%' },
    });
  });
  // Texte du studio : les mots s'allument au fil du défilement
  $$('[data-scrub-words]').forEach((el) => {
    const s = SplitText.create(el, { type: 'words' });
    gsap.fromTo(s.words, { opacity: 0.14 }, {
      opacity: 1, stagger: 0.1, ease: 'none',
      scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true },
    });
  });
  // Compteurs
  $$('[data-count]').forEach((el) => {
    const end = parseFloat(el.dataset.count || '0');
    const o = { v: 0 };
    gsap.to(o, {
      v: end, duration: 2, ease: 'power3.out',
      onUpdate: () => (el.textContent = String(Math.round(o.v))),
      scrollTrigger: { trigger: el, start: 'top 90%' },
    });
  });
  // Images qui glissent dans leur cadre
  $$('[data-parallax]').forEach((el) => {
    gsap.fromTo(el, { yPercent: -8 }, {
      yPercent: 8, ease: 'none',
      scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });
  // Géant du pied de page
  const giant = $('[data-footer-giant]');
  if (giant) {
    gsap.from(giant.children, {
      yPercent: 60, opacity: 0, stagger: 0.12, ease: 'expo.out', duration: 1.6,
      scrollTrigger: { trigger: giant, start: 'top 95%' },
    });
  }
}

/* Les jeux défilent à l'horizontale sur grand écran */
function horizontalGames() {
  const section = $('[data-hscroll]');
  const track = $('[data-hscroll-track]');
  if (!section || !track) return;
  const mm = gsap.matchMedia();
  mm.add('(min-width: 900px)', () => {
    const dist = () => track.scrollWidth - innerWidth;
    const tween = gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: {
        trigger: section, start: 'top top', end: () => `+=${dist()}`,
        pin: true, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1,
      },
    });
    $$('[data-hcard]', track).forEach((card) => {
      const media = $('[data-hcard-media]', card);
      if (media) {
        gsap.fromTo(media, { xPercent: 12 }, {
          xPercent: -12, ease: 'none',
          scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true },
        });
      }
    });
    const bar = $('[data-hscroll-bar]');
    if (bar) gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: section, start: 'top top', end: () => `+=${dist()}`, scrub: true } });
  });
}

/* Le bandeau défile plus vite quand on fait défiler la page */
function marqueeBoost() {
  const tracks = $$('.marquee__track');
  if (!tracks.length || !lenis) return;
  lenis.on('scroll', ({ velocity }: { velocity: number }) => {
    const rate = 1 + Math.min(Math.abs(velocity) / 8, 4);
    tracks.forEach((t) => t.getAnimations().forEach((a) => (a.playbackRate = rate)));
  });
}

/* Préchargement, puis tout le reste */
function start() {
  if (reduced) {
    document.documentElement.classList.add('no-anim');
    return;
  }
  heroIntro();
  reveals();
  horizontalGames();
  marqueeBoost();
  ScrollTrigger.refresh();
}

const pre = $('[data-preloader]');
if (pre && !document.documentElement.classList.contains('no-preloader')) {
  lenis?.stop();
  const count = $('[data-preloader-count]', pre)!;
  const o = { v: 0 };
  const tl = gsap.timeline({
    onComplete: () => {
      sessionStorage.setItem('sg-seen', '1');
      pre.remove();
      lenis?.start();
    },
  });
  tl.to($('.glasses__frame', pre), { strokeDashoffset: 0, duration: 1.3, ease: 'power2.inOut' })
    .to($$('.preloader__word span', pre), { y: 0, duration: 0.8, stagger: 0.05, ease: 'expo.out' }, 0.4)
    .to(o, { v: 100, duration: 1.6, ease: 'power2.inOut', onUpdate: () => (count.textContent = String(Math.round(o.v))) }, 0)
    .to($('.preloader__center', pre), { scale: 0.9, opacity: 0, duration: 0.5, ease: 'power2.in' }, '+=0.15')
    .to($('.preloader__count', pre), { opacity: 0, duration: 0.3 }, '<')
    .to($('.preloader__panel--top', pre), { yPercent: -100, duration: 1, ease: 'expo.inOut' })
    .to($('.preloader__panel--bottom', pre), { yPercent: 100, duration: 1, ease: 'expo.inOut' }, '<')
    .add(start, '-=0.75');
} else {
  pre?.remove();
  start();
}

/* Les vidéos ne tournent que lorsqu'elles sont visibles */
const io = new IntersectionObserver((entries) =>
  entries.forEach((e) => {
    const v = e.target as HTMLVideoElement;
    if (e.isIntersecting && !reduced) v.play().catch(() => {});
    else v.pause();
  }), { threshold: 0.2 });
$$<HTMLVideoElement>('video[data-autoplay]').forEach((v) => io.observe(v));

/* Visionneuse d'images */
const lb = $<HTMLDialogElement>('[data-lightbox]');
if (lb) {
  const img = $<HTMLImageElement>('img', lb)!;
  const shots = $$<HTMLAnchorElement>('[data-shot]');
  let idx = 0;
  const show = (i: number) => {
    idx = (i + shots.length) % shots.length;
    img.src = shots[idx].href;
    img.alt = shots[idx].dataset.alt || '';
  };
  shots.forEach((a, i) => a.addEventListener('click', (e) => {
    e.preventDefault();
    show(i);
    lb.showModal();
    lenis?.stop();
    gsap.fromTo(img, { scale: 0.92, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.6, ease: 'expo.out' });
  }));
  lb.addEventListener('close', () => lenis?.start());
  $('[data-lb-prev]', lb)?.addEventListener('click', () => show(idx - 1));
  $('[data-lb-next]', lb)?.addEventListener('click', () => show(idx + 1));
  $('[data-lb-close]', lb)?.addEventListener('click', () => lb.close());
  lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
  lb.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(idx - 1);
    if (e.key === 'ArrowRight') show(idx + 1);
  });
}
