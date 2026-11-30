/** Shared helpers + environment detection. */

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

const mq = (q) => window.matchMedia(q).matches;

export const env = {
  reducedMotion: mq('(prefers-reduced-motion: reduce)'),
  finePointer: mq('(hover: hover) and (pointer: fine)'),
  get isMobile() { return mq('(max-width: 899.98px)'); },
  saveData: !!(navigator.connection && navigator.connection.saveData),
  webgl: (() => {
    try {
      const c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch { return false; }
  })(),
};

/** Low-power heuristic: Save-Data, very few cores, or very little memory. */
env.lowPower = env.saveData ||
  (navigator.hardwareConcurrency || 8) <= 2 ||
  (navigator.deviceMemory || 8) <= 2;

/** Can we run the WebGL experiences at all? */
env.use3D = env.webgl && !env.reducedMotion && !env.lowPower;

/** Debounce for resize / orientation handlers. */
export function debounce(fn, ms = 150) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

/** Run callback once an element nears the viewport (used to lazy-init heavy modules). */
export function whenNear(el, cb, rootMargin = '400px') {
  if (!el) return;
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); cb(); }
  }, { rootMargin });
  io.observe(el);
}

/** Track visibility to pause render loops when off-screen. */
export function observeVisibility(el, onChange, rootMargin = '100px') {
  const io = new IntersectionObserver(([e]) => onChange(e.isIntersecting), { rootMargin });
  io.observe(el);
  return () => io.disconnect();
}

export const idle = (cb) => ('requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 1500 }) : setTimeout(cb, 200));
