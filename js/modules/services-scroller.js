/**
 * Services: pinned horizontal scroll on desktop (cards slide sideways with
 * image parallax + a progress bar and counter); simple vertical stagger on
 * mobile and for reduced motion. gsap.matchMedia handles switching + cleanup.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger.js';
import { $, $$ } from '../utils.js';

export function initServices() {
  const section = $('#services');
  if (!section) return;
  const track = $('.services__track', section);
  const cards = $$('.svc-card', section);
  const bar = $('.services__progress-bar', section);
  const counter = $('.js-svc-current', section);
  const total = cards.length;

  const mm = gsap.matchMedia();

  mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
    const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
    // Cards sit far off-screen (translated), so native lazy-loading would fire late.
    ScrollTrigger.create({ trigger: section, start: 'top 150%', once: true, onEnter: () => cards.forEach((c) => { const i = c.querySelector('img'); if (i) i.loading = 'eager'; }) });

    const tween = gsap.to(track, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: section,
        pin: true,
        start: 'top top',
        end: () => '+=' + distance(),
        scrub: 0.8,
        invalidateOnRefresh: true,
        anticipatePin: 1,
        onUpdate: (self) => {
          gsap.set(bar, { scaleX: Math.max(1 / total, self.progress) });
          const idx = Math.min(total, Math.max(1, Math.round(self.progress * (total - 1)) + 1));
          counter.textContent = String(idx).padStart(2, '0');
        },
      },
    });

    // Parallax inside each card + a gentle tilt as cards travel across
    cards.forEach((card) => {
      const img = card.querySelector('img');
      gsap.fromTo(img, { xPercent: -6 }, {
        xPercent: 6, ease: 'none',
        scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true },
      });
      gsap.fromTo(card, { rotate: 2.5, y: 40 }, {
        rotate: 0, y: 0, ease: 'power2.out',
        scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left 100%', end: 'left 60%', scrub: true },
      });
    });

    return () => gsap.set([track, ...cards], { clearProps: 'all' });
  });

  mm.add('(max-width: 899.98px) and (prefers-reduced-motion: no-preference)', () => {
    ScrollTrigger.batch(cards, {
      start: 'top 90%', once: true,
      onEnter: (els) => gsap.from(els, { y: 60, autoAlpha: 0, duration: 1, stagger: 0.08, ease: 'expo.out' }),
    });
  });
}
