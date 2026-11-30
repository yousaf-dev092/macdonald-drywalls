/**
 * Analytics hooks — works with GA4 (gtag or GTM dataLayer) and Meta Pixel (fbq)
 * if their snippets are added to index.html. Without them, events are no-ops.
 *
 * Tag any element with data-track="event_name" (+ optional data-track-location).
 */
import { CONFIG } from '../config.js';

const PIXEL_MAP = {
  call_click: CONFIG.analytics.pixelContactEvent,
  email_click: CONFIG.analytics.pixelContactEvent,
  [CONFIG.analytics.leadEvent]: CONFIG.analytics.pixelLeadEvent,
};

export function track(name, params = {}) {
  try {
    if (typeof window.gtag === 'function') window.gtag('event', name, params);
    else if (Array.isArray(window.dataLayer)) window.dataLayer.push({ event: name, ...params });
    if (typeof window.fbq === 'function' && PIXEL_MAP[name]) window.fbq('track', PIXEL_MAP[name], params);
  } catch (e) { /* never let analytics break the page */ }
}

export function initAnalytics() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-track]');
    if (!el) return;
    track(el.dataset.track, { location: el.dataset.trackLocation || 'page', link_url: el.getAttribute('href') || '' });
  });
}
