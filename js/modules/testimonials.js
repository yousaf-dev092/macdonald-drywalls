/**
 * Review slider with drag + inertia + snapping, arrow buttons, keyboard
 * support and a progress bar. Touch keeps native vertical scrolling (pan-y).
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger.js';
import { env, $, $$, clamp, debounce } from '../utils.js';

export function initTestimonials() {
  const slider = $('.reviews__slider');
  if (!slider) return;
  const track = $('.reviews__track', slider);
  const cards = $$('.review', track);
  const bar = $('.reviews__progress span');
  const state = { x: 0 };
  let minX = 0, offsets = [];

  const setX = gsap.quickSetter(track, 'x', 'px');
  const render = () => {
    setX(state.x);
    const shown = (slider.clientWidth - state.x) / track.scrollWidth;
    gsap.set(bar, { scaleX: clamp(shown, 0.1, 1) });
  };
  function measure() {
    const pad = parseFloat(getComputedStyle(track).paddingLeft) || 0;
    minX = Math.min(0, slider.clientWidth - track.scrollWidth);
    offsets = cards.map((c) => clamp(-(c.offsetLeft - pad), minX, 0));
    state.x = clamp(state.x, minX, 0);
    render();
  }
  measure();
  window.addEventListener('resize', debounce(measure, 150));

  const nearest = (x) => offsets.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a), 0);
  const goTo = (x, dur = 1.1) => gsap.to(state, { x: clamp(x, minX, 0), duration: env.reducedMotion ? 0 : dur, ease: 'expo.out', onUpdate: render, overwrite: true });
  const currentIndex = () => offsets.indexOf(nearest(state.x));

  /* Drag with inertia */
  let dragging = false, startX = 0, startTrack = 0, lastX = 0, lastT = 0, vel = 0, moved = false;
  slider.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    dragging = true; moved = false;
    startX = lastX = e.clientX; startTrack = state.x; lastT = performance.now(); vel = 0;
    gsap.killTweensOf(state);
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    if (!moved && Math.abs(dx) > 6) { moved = true; slider.setPointerCapture?.(e.pointerId); }
    if (!moved) return;
    let x = startTrack + dx;
    if (x > 0) x *= 0.35; else if (x < minX) x = minX + (x - minX) * 0.35; // rubber band
    state.x = x; render();
    const now = performance.now();
    vel = (e.clientX - lastX) / Math.max(1, now - lastT);
    lastX = e.clientX; lastT = now;
  });
  const end = () => {
    if (!dragging) return;
    dragging = false;
    if (!moved) return;
    goTo(nearest(state.x + vel * 320), 1.2);
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);

  /* Buttons + keyboard */
  $('.js-rev-prev')?.addEventListener('click', () => goTo(offsets[Math.max(0, currentIndex() - 1)]));
  $('.js-rev-next')?.addEventListener('click', () => goTo(offsets[Math.min(offsets.length - 1, currentIndex() + 1)]));
  slider.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(offsets[Math.min(offsets.length - 1, currentIndex() + 1)]); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(offsets[Math.max(0, currentIndex() - 1)]); }
  });

  /* Entrance */
  if (!env.reducedMotion) {
    gsap.from(cards, { x: 120, autoAlpha: 0, duration: 1.3, stagger: 0.08, ease: 'expo.out', scrollTrigger: { trigger: slider, start: 'top 85%', once: true } });
  }
  ScrollTrigger.addEventListener('refresh', measure);
}
