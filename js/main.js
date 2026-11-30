/**
 * MacDonald Drywall — app entry.
 * Boot order:
 *   1. Core libs + smooth scroll + header/menu/cursor (cheap, needed immediately)
 *   2. Hero intro plays as soon as fonts are ready (no preloader); the hero WebGL
 *      scene initialises in parallel and starts its build the moment it is ready
 *   3. Section modules initialise
 *   4. Heavy extras (process 3D, image distortion) lazy-load near the viewport / on idle
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger.js';
import { SplitText } from 'gsap/SplitText.js';
import { Flip } from 'gsap/Flip.js';

import { env, $, $$, idle } from './utils.js';
import { initAnalytics } from './modules/analytics.js';
import { initSmoothScroll } from './modules/smooth-scroll.js';
import { initHeader } from './modules/header.js';
import { initCursor } from './modules/cursor.js';
import { prepareHero, playHero } from './modules/hero.js';
import { initReveals } from './modules/reveals.js';
import { initProcess } from './modules/process.js';
import { initServices } from './modules/services-scroller.js';
import { initBeforeAfter } from './modules/before-after.js';
import { initGallery } from './modules/gallery.js';
import { initTrades } from './modules/trades.js';
import { initTestimonials } from './modules/testimonials.js';
import { initForms } from './modules/forms.js';
import { initTransitions } from './modules/transitions.js';

gsap.registerPlugin(ScrollTrigger, SplitText, Flip);
gsap.defaults({ ease: 'power3.out', duration: 1 });
ScrollTrigger.config({ ignoreMobileResize: true });

const html = document.documentElement;
if (env.reducedMotion) html.classList.add('reduced-motion');

/** Run one feature in isolation: if it throws, log it and keep booting the rest. */
function safe(name, fn) {
  try { return fn(); } catch (err) { console.error(`[${name}] failed to initialise:`, err); return undefined; }
}

async function boot() {
  // From here on the animation code is running, so CSS may hide elements that
  // will be revealed on scroll (see `.anim-on` rules). Without this class, e.g.
  // if scripts fail to load, all content simply stays visible.
  if (!env.reducedMotion) html.classList.add('anim-on');

  safe('analytics', initAnalytics);
  const lenis = safe('smooth-scroll', initSmoothScroll) || null;
  safe('header', () => initHeader({ lenis }));
  safe('cursor', initCursor);
  safe('transitions', initTransitions);
  safe('forms', () => initForms({ lenis }));

  const year = $('.js-year');
  if (year) year.textContent = new Date().getFullYear();

  // Fonts must be ready before any text is split into lines.
  const fontsReady = document.fonts ? Promise.race([document.fonts.ready, wait(1200)]) : Promise.resolve();

  // Hero 3D: lazy-imported after first paint so it never blocks LCP.
  const hero = $('.hero');
  if (env.use3D) {
    requestAnimationFrame(() => {
      import('./three/hero-scene.js')
        .then((m) => m.initHeroScene(hero))
        .then((s) => s?.play())
        .catch((err) => { console.warn('[hero] WebGL scene unavailable, showing fallback.', err); });
    });
  }

  await fontsReady;
  safe('hero-prepare', prepareHero);

  html.classList.add('is-loaded', 'hero-ready');
  safe('hero', playHero);

  // Section modules — each isolated so one failure can't take down the others
  // Pinned sections FIRST: ScrollTrigger measures triggers in creation order, so any
  // trigger created before a pin (e.g. reveals and the marquee further down the page)
  // would ignore the pin's extra scroll distance and fire in the wrong place.
  safe('process', initProcess);
  safe('services', initServices);
  safe('reveals', initReveals);
  safe('before-after', initBeforeAfter);
  safe('gallery', () => initGallery({ lenis }));
  safe('trades', initTrades);
  safe('testimonials', initTestimonials);

  // Hover distortion — desktop + WebGL only, after the main thread settles
  if (env.use3D && env.finePointer) {
    idle(async () => {
      try {
        const { initImageDistort } = await import('./three/image-distort.js');
        initImageDistort($$('[data-distort]'));
      } catch (e) { html.classList.add('no-distort'); }
    });
  } else {
    html.classList.add('no-distort');
  }

  // Re-measure scroll positions whenever layout can shift after boot: web fonts that
  // arrive after the 1.2 s race (Cinzel changes heading heights), late images, and a
  // safety pass. Stale positions make pinned sections and reveals fire in the wrong place.
  const refresh = () => ScrollTrigger.refresh();
  document.fonts?.ready.then(refresh);
  if (document.readyState === 'complete') setTimeout(refresh, 100);
  else window.addEventListener('load', refresh, { once: true });
  setTimeout(refresh, 1500);

  const placeholders = $$('[data-placeholder]').length;
  if (placeholders) console.info(`[MacDonald Drywall] ${placeholders} placeholder reviews are still in the page — replace them before launch.`);
}

function wait(ms) { return new Promise((r) => setTimeout(r, ms)); }

boot().catch((err) => {
  console.error(err);
  html.classList.add('is-loaded', 'hero-ready');
});
