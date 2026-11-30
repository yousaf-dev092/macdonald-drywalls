/**
 * Custom cursor (dot + lagging ring with contextual label) and magnetic buttons.
 * Fine pointers only; disabled for touch and reduced motion.
 */
import { gsap } from 'gsap';
import { env, $, $$ } from '../utils.js';

const LABELS = { view: 'View', drag: 'Drag' };

export function initCursor() {
  if (!env.finePointer || env.reducedMotion) return;
  const cursor = $('.cursor');
  if (!cursor) return;
  document.documentElement.classList.add('has-cursor');

  const dot = $('.cursor__dot', cursor);
  const ring = $('.cursor__ring', cursor);
  const label = $('.cursor__label', cursor);
  const dx = gsap.quickTo(dot, 'x', { duration: 0.08, ease: 'power3' });
  const dy = gsap.quickTo(dot, 'y', { duration: 0.08, ease: 'power3' });
  const rx = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' });
  const ry = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY);
    cursor.classList.remove('is-hidden');
  }, { passive: true });
  document.addEventListener('pointerleave', () => cursor.classList.add('is-hidden'));

  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest('[data-cursor], a, button, input[type="range"], label.file, .chip');
    if (!t) { cursor.classList.remove('is-hover', 'is-label'); return; }
    const kind = t.closest('[data-cursor]')?.dataset.cursor;
    if (kind && LABELS[kind]) {
      label.textContent = LABELS[kind];
      cursor.classList.add('is-label'); cursor.classList.remove('is-hover');
    } else {
      cursor.classList.add('is-hover'); cursor.classList.remove('is-label');
    }
  });

  /* ---- Magnetic elements ---- */
  $$('[data-magnetic]').forEach((el) => {
    const inner = el.querySelector('.btn-inner') || el;
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
    const ixTo = inner !== el ? gsap.quickTo(inner, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.4)' }) : null;
    const iyTo = inner !== el ? gsap.quickTo(inner, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.4)' }) : null;
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const mx = e.clientX - (r.left + r.width / 2);
      const my = e.clientY - (r.top + r.height / 2);
      xTo(mx * 0.28); yTo(my * 0.35);
      ixTo?.(mx * 0.12); iyTo?.(my * 0.15);
    });
    el.addEventListener('pointerleave', () => { xTo(0); yTo(0); ixTo?.(0); iyTo?.(0); });
  });
}
