/**
 * Page-leave / page-load transition: an amber curtain sweeps up when leaving
 * to another page on this site (e.g. a future gallery.html) and retracts on load.
 */
import { gsap } from 'gsap';
import { env, $ } from '../utils.js';

export function initTransitions() {
  const curtain = $('.curtain');
  if (!curtain || env.reducedMotion) return;

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const href = a.getAttribute('href');
    if (!href || href.startsWith('#') || a.target === '_blank' || a.hasAttribute('download') || /^(tel|mailto|sms):/i.test(href)) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || (url.pathname === location.pathname && url.hash)) return;
    e.preventDefault();
    gsap.timeline({ onComplete: () => { location.href = url.href; } })
      .set(curtain, { transformOrigin: 'bottom' })
      .to(curtain, { scaleY: 1, duration: 0.7, ease: 'expo.inOut' });
  });

  // Coming back via the back/forward cache: make sure the curtain is gone.
  window.addEventListener('pageshow', (e) => { if (e.persisted) gsap.set(curtain, { scaleY: 0 }); });
}
