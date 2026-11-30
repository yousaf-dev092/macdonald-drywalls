/**
 * Licensed trade coordination diagram: draws dashed spokes from the contractor
 * hub to each orbiting trade, and animates the diagram in on scroll.
 */
import { gsap } from 'gsap';
import { env, $, $$ } from '../utils.js';

export function initTrades() {
  const orbit = $('.orbit');
  if (!orbit) return;
  const spokes = $('.orbit__spokes', orbit);
  const nodes = $$('.orbit__node', orbit);
  const NS = 'http://www.w3.org/2000/svg';
  nodes.forEach((n) => {
    const a = (parseFloat(getComputedStyle(n).getPropertyValue('--a')) || 0) * Math.PI / 180;
    const line = document.createElementNS(NS, 'line');
    line.setAttribute('x1', 300); line.setAttribute('y1', 300);
    line.setAttribute('x2', 300 + Math.sin(a) * 230);
    line.setAttribute('y2', 300 - Math.cos(a) * 230);
    spokes.appendChild(line);
  });

  if (env.reducedMotion) return;
  gsap.timeline({ scrollTrigger: { trigger: orbit, start: 'top 75%', once: true } })
    .from('.orbit__ring', { scale: 0.6, autoAlpha: 0, transformOrigin: '50% 50%', duration: 1.4, stagger: 0.15, ease: 'expo.out' })
    .from('.orbit__center', { scale: 0.5, autoAlpha: 0, duration: 1.2, ease: 'expo.out' }, '<0.2')
    .from('.orbit__spokes line', { autoAlpha: 0, duration: 0.6, stagger: 0.08 }, '<0.3')
    // Fade only: the labels' transforms are owned by the CSS counter-rotation.
    .from('.orbit__node', { autoAlpha: 0, duration: 0.9, stagger: 0.1 }, '<');
}
