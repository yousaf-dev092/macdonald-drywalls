/**
 * Hero: builds the Greek-key medallion ring (echoing the logo border), then
 * plays the intro — ring draws in, headline lines rise, copy/CTAs/stats follow,
 * counters run — and adds a scroll-linked exit.
 */
import { gsap } from 'gsap';
import { env, $, $$ } from '../utils.js';

const NS = 'http://www.w3.org/2000/svg';
// One meander unit in a 28×28 box; y=0 is the outer edge, y grows toward the centre.
const UNIT = 'M0 25H25V3H7V19H19V9H13V14M25 25H28';

/** Wrap meander units around a circle between radius r and r - band. */
function buildMeander(group, { r = 286, band = 36, count = 52 } = {}) {
  const arc = (2 * Math.PI * (r - band / 2)) / count;
  const sx = arc / 28, sy = band / 28;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', UNIT);
    p.setAttribute('transform', `rotate(${(i * 360) / count}) translate(${-arc / 2} ${-r}) scale(${sx} ${sy})`);
    frag.appendChild(p);
  }
  group.appendChild(frag);
}

export function prepareHero() {
  const g = $('.js-meander');
  if (g && !g.childElementCount) buildMeander(g);

  if (env.reducedMotion) { document.documentElement.classList.add('hero-ready'); return; }
  gsap.set('.hero__line', { yPercent: 110, skewY: 4 });
  gsap.set('[data-hero="fade"]', { autoAlpha: 0, y: 26 });
  gsap.set('[data-hero="stats"] .stat', { autoAlpha: 0, y: 40 });
  // Animate the inner SVG, not .hero__ring: GSAP transforms would override the ring's CSS translate centring.
  gsap.set('.hero__ring-svg', { autoAlpha: 0, scale: 0.86, rotate: -25 });
  gsap.set('.hero__ring-label', { autoAlpha: 0 });
  gsap.set('.scroll-cue', { autoAlpha: 0 });
  document.documentElement.classList.add('hero-ready');
  clearTimeout(window.__mdFailsafe);
}

export function playHero() {
  const counters = $$('.hero [data-count]');
  if (env.reducedMotion) {
    counters.forEach((el) => { el.textContent = Number(el.dataset.count).toFixed(+el.dataset.decimals || 0); });
    return;
  }

  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.to('.hero__ring-svg', { autoAlpha: 1, scale: 1, rotate: 0, duration: 2.2, ease: 'expo.inOut' }, 0)
    .from('.js-meander path', { autoAlpha: 0, duration: 0.6, stagger: { each: 0.012, from: 'start' }, ease: 'none' }, 0.2)
    .to('.hero__ring-label', { autoAlpha: 1, duration: 0.8, stagger: 0.12 }, 1.4)
    .to('[data-hero="fade"]', { autoAlpha: 1, y: 0, duration: 1.1, stagger: 0.08, ease: 'power3.out' }, 0.15)
    .to('.hero__line', { yPercent: 0, skewY: 0, duration: 1.4, stagger: 0.14 }, 0.3)
    .to('[data-hero="stats"] .stat', { autoAlpha: 1, y: 0, duration: 1.1, stagger: 0.07 }, 0.9)
    .add(() => counters.forEach(countUp), 1)
    .to('.scroll-cue', { autoAlpha: 1, duration: 0.8 }, 1.6);

  // Leaving the hero: copy drifts up, medallion scales away
  gsap.fromTo('.hero__content', { yPercent: 0, opacity: 1 }, {
    yPercent: -16, opacity: 0.15, ease: 'none', immediateRender: false,
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
  });
  gsap.fromTo('.hero__ring-svg', { scale: 1, rotate: 0, opacity: 1 }, {
    scale: 1.15, rotate: 30, opacity: 0.3, ease: 'none', immediateRender: false,
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
  });
}

export function countUp(el) {
  const end = Number(el.dataset.count);
  const dec = Number(el.dataset.decimals || 0);
  const o = { v: 0 };
  gsap.to(o, { v: end, duration: 2, ease: 'power2.out', onUpdate: () => { el.textContent = o.v.toFixed(dec); } });
}
