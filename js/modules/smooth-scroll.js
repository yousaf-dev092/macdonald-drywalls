/**
 * Lenis smooth scrolling synced to GSAP's ticker + ScrollTrigger.
 * Disabled for reduced-motion users (native scrolling is used instead).
 * Also handles in-page anchor links for both modes, moving focus for a11y.
 */
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger.js';
import { env } from '../utils.js';

export function initSmoothScroll() {
  let lenis = null;

  if (!env.reducedMotion) {
    lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.4,
    });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    window.__lenis = lenis;
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const target = document.querySelector(id === '#top' ? 'body' : id);
    if (!target) return;
    e.preventDefault();
    const done = () => {
      if (target !== document.body) {
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      }
      history.replaceState(null, '', id === '#top' ? location.pathname : id);
    };
    if (lenis) lenis.scrollTo(target === document.body ? 0 : target, { duration: 1.6, onComplete: done });
    else { target.scrollIntoView({ behavior: env.reducedMotion ? 'auto' : 'smooth' }); done(); }
  });

  return lenis;
}
