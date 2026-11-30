/**
 * Before/after sliders. A transparent native range input sits over each image
 * pair, so drag, touch, click-to-jump and keyboard (arrow keys) all work and
 * screen readers announce the value. A short "hint" sweep plays on first view.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger.js';
import { env, $$ } from '../utils.js';

export function initBeforeAfter() {
  $$('.ba').forEach((ba) => {
    const range = ba.querySelector('.ba__range');
    const set = (v) => { ba.style.setProperty('--pos', v + '%'); range.value = v; range.setAttribute('aria-valuetext', `${Math.round(v)}% before`); };
    range.addEventListener('input', () => set(Number(range.value)));
    set(50);

    if (env.reducedMotion) return;
    const o = { v: 50 };
    ScrollTrigger.create({
      trigger: ba, start: 'top 70%', once: true,
      onEnter: () => gsap.timeline()
        .to(o, { v: 22, duration: 0.9, ease: 'power3.inOut', onUpdate: () => set(o.v) })
        .to(o, { v: 74, duration: 1.1, ease: 'power3.inOut', onUpdate: () => set(o.v) })
        .to(o, { v: 50, duration: 0.9, ease: 'power3.inOut', onUpdate: () => set(o.v) }),
    });
  });
}
