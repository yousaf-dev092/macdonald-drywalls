/**
 * Header: hide on scroll down / show on scroll up, blur backdrop once scrolled,
 * active-section highlighting, full-screen menu (focus-trapped, Esc to close,
 * staggered links, live Barrie time) and the sticky mobile CTA bar.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger.js';
import { CONFIG } from '../config.js';
import { env, $, $$ } from '../utils.js';

export function initHeader({ lenis } = {}) {
  const header = $('.site-header');
  const toggle = $('.menu-toggle');
  const menu = $('#menu');
  const mobileBar = $('.mobile-bar');
  const html = document.documentElement;

  /* ---- Hide / show + scrolled state ---- */
  let lastY = 0;
  const onScroll = (y) => {
    header.classList.toggle('is-scrolled', y > 40);
    const goingDown = y > lastY + 4;
    const goingUp = y < lastY - 4;
    if (goingDown && y > 300 && !html.classList.contains('menu-open')) header.classList.add('is-hidden');
    else if (goingUp || y < 120) header.classList.remove('is-hidden');
    lastY = y;
    mobileBar?.classList.toggle('is-visible', y > window.innerHeight * 0.6);
  };
  if (lenis) lenis.on('scroll', ({ scroll }) => onScroll(scroll));
  else window.addEventListener('scroll', () => onScroll(window.scrollY), { passive: true });
  header.addEventListener('focusin', () => header.classList.remove('is-hidden'));

  /* ---- Active nav link ---- */
  const links = $$('.nav a[href^="#"]');
  const map = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
  const extra = { renovations: 'services', builds: 'services', trades: 'services', why: 'about', area: 'contact', trust: 'home' };
  $$('main > section[id]').forEach((sec) => {
    ScrollTrigger.create({
      trigger: sec, start: 'top 45%', end: 'bottom 45%',
      onToggle: (self) => {
        if (!self.isActive) return;
        const id = map.has(sec.id) ? sec.id : extra[sec.id];
        links.forEach((a) => a.removeAttribute('aria-current'));
        map.get(id)?.setAttribute('aria-current', 'true');
      },
    });
  });

  /* ---- Menu ---- */
  if (!toggle || !menu) return;
  const items = $$('.menu__nav a', menu);
  const foot = $('.menu__foot', menu);
  let open = false, lastFocus = null;

  const tl = gsap.timeline({ paused: true, defaults: { ease: 'expo.inOut' } })
    .set(menu, { visibility: 'visible' })
    .fromTo(menu, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 0.9 })
    .fromTo(items, { yPercent: 110 }, { yPercent: 0, duration: 0.9, stagger: 0.06, ease: 'expo.out' }, '-=0.45')
    .fromTo(foot, { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power3.out' }, '-=0.6');

  function setOpen(v) {
    open = v;
    toggle.setAttribute('aria-expanded', String(v));
    toggle.setAttribute('aria-label', v ? 'Close menu' : 'Open menu');
    html.classList.toggle('menu-open', v);
    if (v) {
      lastFocus = document.activeElement;
      menu.hidden = false;
      menu.classList.add('is-open');
      header.classList.remove('is-hidden');
      lenis?.stop();
      env.reducedMotion ? tl.progress(1) : tl.timeScale(1).play();
      setTimeout(() => items[0]?.focus(), env.reducedMotion ? 0 : 400);
    } else {
      lenis?.start();
      const finish = () => { if (open) return; menu.classList.remove('is-open'); menu.hidden = true; };
      if (env.reducedMotion) { tl.progress(0); finish(); }
      else {
        tl.timeScale(1.6).reverse();
        gsap.delayedCall(tl.time() / 1.6 + 0.05, finish);
      }
      lastFocus?.focus?.();
    }
  }
  toggle.addEventListener('click', () => setOpen(!open));
  items.forEach((a) => a.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') { setOpen(false); return; }
    if (e.key === 'Tab') { // focus trap: menu links + toggle
      const f = [toggle, ...$$('a, button', menu)];
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });
  window.matchMedia('(min-width: 1180px)').addEventListener('change', (e) => { if (e.matches && open) setOpen(false); });

  /* ---- Live local time (Barrie) ---- */
  const timeEl = $('.js-local-time');
  if (timeEl) {
    const fmt = new Intl.DateTimeFormat('en-CA', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: CONFIG.brand.timeZone });
    const tick = () => { timeEl.textContent = fmt.format(new Date()); };
    tick(); setInterval(tick, 1000);
  }
}
