/**
 * Generic scroll reveals used across sections:
 *  [data-reveal="lines"]  masked line-by-line heading reveal (SplitText)
 *  [data-reveal="fade"]   fade + rise, batched for natural staggering
 *  [data-reveal="clip"]   clip-path wipe for images
 *  [data-parallax]        image drift inside its frame
 *  [data-highlight]       words light up as you scroll (intro statement)
 * Plus: marquees, star-fill rating, card staggers and the service-area map.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger.js';
import { SplitText } from 'gsap/SplitText.js';
import { env, $, $$ } from '../utils.js';

export function initReveals() {
  if (env.reducedMotion) {
    $$('.rating__stars-fg').forEach((el) => (el.style.clipPath = 'inset(0 0 0 0)'));
    initMarquees(true);
    return;
  }

  /* Headings: masked lines */
  $$('[data-reveal="lines"]').forEach((el) => {
    SplitText.create(el, {
      type: 'lines', mask: 'lines', linesClass: 'split-line', autoSplit: true,
      onSplit: (self) => gsap.from(self.lines, {
        yPercent: 110, duration: 1.2, stagger: 0.1, ease: 'expo.out',
        scrollTrigger: { trigger: el, start: 'top 85%', once: true },
      }),
    });
  });

  /* Fades */
  ScrollTrigger.batch('[data-reveal="fade"]', {
    start: 'top 88%', once: true,
    onEnter: (els) => gsap.to(els, { autoAlpha: 1, y: 0, duration: 1.1, stagger: 0.1, ease: 'power3.out', overwrite: true }),
  });

  /* Image clip wipes */
  $$('[data-reveal="clip"]').forEach((el) => {
    gsap.to(el, { clipPath: 'inset(0% 0 0 0)', duration: 1.5, ease: 'expo.inOut', scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
  });

  /* Parallax images */
  $$('[data-parallax]').forEach((img) => {
    gsap.fromTo(img, { yPercent: -12 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  /* Scroll-highlighted statement */
  $$('[data-highlight]').forEach((el) => {
    const split = new SplitText(el, { type: 'words', wordsClass: 'word' });
    gsap.to(split.words, {
      opacity: 1, stagger: 0.1, ease: 'none',
      scrollTrigger: { trigger: el, start: 'top 78%', end: 'bottom 45%', scrub: 0.6 },
    });
  });

  /* Card staggers */
  ScrollTrigger.batch('.why-card', {
    start: 'top 88%', once: true,
    onEnter: (els) => gsap.from(els, { y: 70, autoAlpha: 0, rotate: 1.5, duration: 1.2, stagger: 0.1, ease: 'expo.out' }),
  });

  /* Star-fill rating + score */
  const stars = $('.rating__stars-fg');
  if (stars) {
    gsap.fromTo(stars, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.6, ease: 'power2.inOut', scrollTrigger: { trigger: stars, start: 'top 88%', once: true } });
  }

  initMarquees(false);
  initMap();
}

/* Infinite marquee whose speed + direction respond to scroll velocity */
function initMarquees(staticOnly) {
  $$('.marquee').forEach((mq) => {
    const track = $('.marquee__track', mq);
    const group = $('.marquee__group', mq);
    // Repeat items until a group is wider than the viewport, then duplicate the group.
    let guard = 0;
    while (group.scrollWidth < window.innerWidth * 1.1 && guard++ < 6) group.innerHTML += group.innerHTML;
    track.appendChild(group.cloneNode(true));
    if (staticOnly) return;

    const dirBase = mq.classList.contains('marquee--dark') ? 1 : -1;
    const tween = gsap.fromTo(track, { xPercent: dirBase < 0 ? 0 : -50 }, { xPercent: dirBase < 0 ? -50 : 0, duration: 38, ease: 'none', repeat: -1 });
    // Play only while actually on screen. An IntersectionObserver reads real layout,
    // so it stays correct regardless of pinned sections or late layout shifts.
    new IntersectionObserver(([e]) => (e.isIntersecting ? tween.play() : tween.pause())).observe(mq);

    // Scroll velocity briefly speeds the marquee up (page-wide, so no position math).
    let resetTimer;
    ScrollTrigger.create({
      trigger: document.body, start: 'top top', end: 'max',
      onUpdate: (self) => {
        const v = gsap.utils.clamp(-4, 4, self.getVelocity() / 300);
        gsap.to(tween, { timeScale: 1 + Math.abs(v), duration: 0.3, overwrite: true });
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => gsap.to(tween, { timeScale: 1, duration: 0.8 }), 120);
      },
    });
  });
}

/* Service-area map: outline + highway draw on, pins drop in */
function initMap() {
  const map = $('.map__svg');
  if (!map) return;
  gsap.set(['.map__county', '.map__road'], { strokeDashoffset: 1 });
  // Animate each pin's children (the <g> itself carries its map position).
  const pins = $$('.pin').map((p) => $$('.pin__dot, text', p));
  pins.forEach((kids) => gsap.set(kids, { autoAlpha: 0, y: -24 }));
  const tl = gsap.timeline({ scrollTrigger: { trigger: map, start: 'top 80%', once: true } })
    .to('.map__county', { strokeDashoffset: 0, duration: 2, ease: 'power2.inOut' })
    .to('.map__road', { strokeDashoffset: 0, duration: 1.4, ease: 'power2.inOut' }, '-=1.4');
  pins.forEach((kids, i) => tl.to(kids, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'bounce.out' }, 1.1 + i * 0.08));
}
