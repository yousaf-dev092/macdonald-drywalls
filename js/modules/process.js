/**
 * Turnkey process section: pinned for ~6 viewport heights; scroll scrubs the
 * 3D room through seven stages, swaps the stage captions and draws the SVG rail
 * with nodes lighting up. Without WebGL (or with reduced motion) it becomes a
 * static, readable list of stages.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger.js';
import { env, $, $$, whenNear } from '../utils.js';

const STAGES = 7;

export function initProcess() {
  const section = $('#process');
  if (!section) return;

  if (!env.use3D) { section.classList.add('is-static'); return; }

  const stages = $$('.process__stage', section);
  const nodes = $$('.process__nodes li', section);
  const railFg = $('.process__rail-fg', section);
  let scene = null, current = -1, lastT = 0;

  // Lazy-load the WebGL scene as the section approaches
  whenNear(section, async () => {
    try {
      const { initProcessScene } = await import('../three/process-scene.js');
      scene = await initProcessScene(section);
      scene.jump(lastT);
    } catch (err) {
      console.warn('[process] WebGL unavailable', err);
      section.classList.add('is-static');
      ScrollTrigger.getById('process-pin')?.kill(true);
      ScrollTrigger.refresh();
    }
  }, '800px');

  function setStage(i) {
    if (i === current) return;
    const prev = stages[current];
    const next = stages[i];
    const dir = i > current ? 1 : -1;
    current = i;
    if (prev) gsap.to(prev, { autoAlpha: 0, y: -30 * dir, duration: 0.45, ease: 'power2.in', overwrite: true, onComplete: () => prev.classList.remove('is-active') });
    next.classList.add('is-active');
    gsap.fromTo(next, { autoAlpha: 0, y: 40 * dir }, { autoAlpha: 1, y: 0, duration: 0.8, delay: prev ? 0.2 : 0, ease: 'expo.out', overwrite: true });
    const h = next.querySelector('h3');
    gsap.fromTo(h, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 0.9, delay: prev ? 0.2 : 0, ease: 'expo.out' });
    nodes.forEach((n, k) => { n.classList.toggle('is-lit', k <= i); n.classList.toggle('is-current', k === i); });
  }

  setStage(0);

  ScrollTrigger.create({
    id: 'process-pin',
    trigger: section,
    pin: $('.process__pin', section),
    start: 'top top',
    end: () => '+=' + window.innerHeight * 6,
    scrub: true,
    anticipatePin: 1,
    invalidateOnRefresh: true,
    onUpdate: (self) => {
      const t = self.progress * STAGES;
      lastT = t;
      scene?.setProgress(t);
      setStage(Math.min(STAGES - 1, Math.floor(t)));
      gsap.set(railFg, { strokeDashoffset: 1 - self.progress });
    },
  });
}
