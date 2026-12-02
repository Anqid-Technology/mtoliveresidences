/**
 * Motion runtime. Every effect runs once, is driven by IntersectionObserver,
 * and is skipped entirely under prefers-reduced-motion (content is simply visible).
 * Nothing here runs before the hero image has decoded.
 */
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function countUp(el: HTMLElement) {
  const target = Number(el.dataset.count ?? '0');
  const duration = 1200;
  const start = performance.now();
  const ease = (t: number) => 1 - Math.pow(1 - t, 3);
  const tick = (now: number) => {
    const p = Math.min(1, (now - start) / duration);
    el.textContent = Math.round(ease(p) * target).toLocaleString('en-US');
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function observe(selector: string, threshold: number, onEnter: (el: HTMLElement) => void) {
  const els = document.querySelectorAll<HTMLElement>(selector);
  if (!els.length) return;
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        onEnter(entry.target as HTMLElement);
        io.unobserve(entry.target);
      }
    },
    { threshold, rootMargin: '0px 0px -4% 0px' },
  );
  els.forEach((el) => io.observe(el));
}

function initHero() {
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  if (!hero) return;
  const img = hero.querySelector('img');
  // Hero text enters via CSS at first paint; the frame draw and scroll cue wait for the image.
  const start = () => {
    hero.classList.add('is-ready');
    hero.querySelectorAll('[data-frame="load"]').forEach((f) => f.classList.add('is-drawn'));
  };
  if (reduced()) return start();
  const ready = img && 'decode' in img ? img.decode().catch(() => undefined) : Promise.resolve();
  ready.then(() => requestAnimationFrame(() => requestAnimationFrame(start)));
}

const idle = (fn: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1200 }) : setTimeout(fn, 200));

function initProgress() {
  const bar = document.querySelector<HTMLElement>('.progress__bar');
  const label = document.querySelector<HTMLElement>('.progress__label');
  if (bar && !CSS.supports('animation-timeline: scroll()')) {
    let ticking = false;
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.setProperty('--progress', String(max > 0 ? Math.min(1, window.scrollY / max) : 0));
      ticking = false;
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }
  if (label) {
    const chapters = document.querySelectorAll<HTMLElement>('[data-chapter]');
    if (!chapters.length) { label.textContent = ''; return; }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) label.textContent = (entry.target as HTMLElement).dataset.chapter ?? '';
        }
      },
      { rootMargin: '-45% 0px -50% 0px', threshold: 0 },
    );
    chapters.forEach((c) => io.observe(c));
  }
}

function init() {
  if (reduced()) {
    document.querySelectorAll('[data-frame]').forEach((el) => el.classList.add('is-drawn'));
    document.querySelectorAll('[data-panes]').forEach((el) => el.classList.add('is-revealed'));
    document.querySelectorAll('[data-rise], [data-lines]').forEach((el) => el.classList.add('is-in'));
    document.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => { el.textContent = Number(el.dataset.count).toLocaleString('en-US'); });
    initHero();
    initProgress();
    return;
  }
  initHero();
  // Everything below the hero is observed once the browser is idle, off the critical path.
  idle(() => {
    observe('[data-frame="scroll"]', 0.3, (el) => el.classList.add('is-drawn'));
    observe('[data-panes]', 0.25, (el) => el.classList.add('is-revealed'));
    observe('[data-lines]:not([data-hero] [data-lines])', 0.4, (el) => el.classList.add('is-in'));
    observe('[data-rise]:not([data-hero] [data-rise])', 0.2, (el) => el.classList.add('is-in'));
    observe('[data-count]', 0.5, countUp);
    initProgress();
  });
}

document.addEventListener('astro:page-load', init);
