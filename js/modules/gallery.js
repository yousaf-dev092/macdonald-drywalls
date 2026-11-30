/**
 * Gallery: category filter animated with GSAP Flip, plus an accessible
 * <dialog> lightbox with prev/next, arrow keys and focus return.
 */
import { gsap } from 'gsap';
import { Flip } from 'gsap/Flip.js';
import { ScrollTrigger } from 'gsap/ScrollTrigger.js';
import { env, $, $$ } from '../utils.js';

export function initGallery({ lenis } = {}) {
  const section = $('#gallery');
  if (!section) return;
  const items = $$('.g-item', section);
  const chips = $$('.chip', section);

  /* ---- Entrance ---- */
  if (!env.reducedMotion) {
    ScrollTrigger.batch(items, {
      start: 'top 92%', once: true,
      onEnter: (els) => gsap.from(els, { clipPath: 'inset(100% 0 0 0)', duration: 1.3, stagger: 0.08, ease: 'expo.inOut', clearProps: 'clipPath' }),
    });
  }

  /* ---- Filter ---- */
  chips.forEach((chip) => chip.addEventListener('click', () => {
    const f = chip.dataset.filter;
    chips.forEach((c) => { const on = c === chip; c.classList.toggle('is-active', on); c.setAttribute('aria-pressed', String(on)); });
    const state = Flip.getState(items);
    items.forEach((it) => it.classList.toggle('is-hidden', f !== 'all' && it.dataset.cat !== f));
    if (env.reducedMotion) { ScrollTrigger.refresh(); return; }
    Flip.from(state, {
      duration: 0.8, ease: 'power3.inOut', scale: true, absolute: true, nested: true,
      onEnter: (els) => gsap.fromTo(els, { autoAlpha: 0, scale: 0.85 }, { autoAlpha: 1, scale: 1, duration: 0.7, ease: 'expo.out' }),
      onLeave: (els) => gsap.to(els, { autoAlpha: 0, scale: 0.85, duration: 0.4 }),
      onComplete: () => ScrollTrigger.refresh(),
    });
  }));

  /* ---- Lightbox ---- */
  const dlg = $('.lightbox', section);
  const img = $('.lightbox__img', dlg);
  const cap = $('.lightbox__cap', dlg);
  let index = 0, opener = null;
  const visible = () => items.filter((i) => !i.classList.contains('is-hidden')).map((i) => $('.g-item__btn', i));

  function show(i) {
    const list = visible();
    index = (i + list.length) % list.length;
    const btn = list[index];
    const thumb = $('img', btn);
    img.src = btn.dataset.full;
    img.alt = thumb.alt;
    const capEl = $('.g-item__cap', btn);
    const kind = $('.mono', capEl)?.textContent.trim() || '';
    const title = capEl.textContent.replace(kind, '').trim();
    cap.textContent = kind ? `${kind} — ${title}` : title;
    if (!env.reducedMotion) gsap.fromTo(img, { autoAlpha: 0, scale: 0.96 }, { autoAlpha: 1, scale: 1, duration: 0.6, ease: 'expo.out' });
  }

  $$('.g-item__btn', section).forEach((btn) => btn.addEventListener('click', () => {
    opener = btn;
    show(visible().indexOf(btn));
    dlg.showModal();
    lenis?.stop();
  }));
  $('.lightbox__close', dlg).addEventListener('click', () => dlg.close());
  $('.lightbox__nav--prev', dlg).addEventListener('click', () => show(index - 1));
  $('.lightbox__nav--next', dlg).addEventListener('click', () => show(index + 1));
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(index - 1);
    if (e.key === 'ArrowRight') show(index + 1);
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { lenis?.start(); opener?.focus(); });
}
