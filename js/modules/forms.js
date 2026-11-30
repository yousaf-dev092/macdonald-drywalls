/**
 * Estimate form: live validation with animated states, file checks, honeypot,
 * async submission to Formspree / Netlify / custom endpoint, success animation,
 * and analytics. "Get estimate" links (data-service) pre-select the project type.
 *
 * Client-side checks are for UX only — the form provider must validate again.
 */
import { CONFIG } from '../config.js';
import { track } from './analytics.js';
import { $, $$ } from '../utils.js';

const MESSAGES = {
  valueMissing: 'This field is required.',
  typeMismatch: 'Please enter a valid email address.',
  patternMismatch: 'Please enter a valid phone number.',
  tooShort: 'Please add a little more detail.',
  tooLong: 'That is a bit too long.',
};

export function initForms({ lenis } = {}) {
  const form = $('form.estimate');
  if (!form) return;
  const status = $('.estimate__status', form);
  const success = $('.estimate__success', form);
  const select = $('#f-type', form);
  const fileInput = $('#f-file', form);
  const fileText = $('.file__text', form);
  // Point the no-JS fallback at the configured endpoint, and hide uploads unless the plan allows them
  if (CONFIG.form.provider !== 'netlify' && !/YOUR_FORM_ID/.test(CONFIG.form.endpoint)) form.action = CONFIG.form.endpoint;
  const shownAt = performance.now(); // for the server's "too fast to be human" spam check
  if (!CONFIG.form.fileUploads) {
    fileInput?.closest('.field')?.remove();
    form.removeAttribute('enctype');
  }
  const fields = $$('input:not([type="hidden"]):not([tabindex="-1"]), select, textarea', form);

  /* Pre-select project type from any "Get estimate" link */
  document.addEventListener('click', (e) => {
    const link = e.target.closest('[data-service]');
    if (!link) return;
    const wanted = link.dataset.service;
    const opt = Array.from(select.options).find((o) => o.text === wanted || o.value === wanted);
    if (opt) { select.value = opt.value || opt.text; validate(select); }
    track('estimate_cta', { location: 'service_card', service: wanted });
  });

  /* Validation */
  function validate(el) {
    const field = el.closest('.field');
    if (!field) return true;
    const err = field.querySelector('.field__err');
    let msg = '';
    if (el.type === 'file') msg = checkFiles(el);
    else if (el.type === 'tel' && el.value && el.value.replace(/\D/g, '').length < 10) msg = MESSAGES.patternMismatch;
    else if (!el.checkValidity()) {
      const v = el.validity;
      msg = Object.keys(MESSAGES).find((k) => v[k]) ? MESSAGES[Object.keys(MESSAGES).find((k) => v[k])] : 'Please check this field.';
    }
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (err) err.textContent = msg;
    field.classList.remove('is-invalid');
    if (msg) { void field.offsetWidth; field.classList.add('is-invalid'); } // restart shake
    field.classList.toggle('is-valid', !msg && !!el.value);
    return !msg;
  }
  function checkFiles(input) {
    const max = CONFIG.form.maxFileMB * 1024 * 1024;
    const total = Array.from(input.files).reduce((s, f) => s + f.size, 0);
    if (total > max) return `Files must total under ${CONFIG.form.maxFileMB} MB.`;
    if (Array.from(input.files).some((f) => !/^image\/|application\/pdf/.test(f.type))) return 'Please attach images or PDFs only.';
    return '';
  }

  fields.forEach((el) => {
    el.addEventListener('blur', () => { if (el.value || el.closest('.field')?.classList.contains('is-invalid')) validate(el); });
    el.addEventListener('input', () => { if (el.closest('.field')?.classList.contains('is-invalid')) validate(el); });
  });
  fileInput?.addEventListener('change', () => {
    const n = fileInput.files.length;
    fileText.textContent = n ? (n === 1 ? fileInput.files[0].name : `${n} files selected`) : 'Add photos or drawings';
    validate(fileInput);
  });

  /* Submit */
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.textContent = ''; status.classList.remove('is-ok');
    const results = fields.map(validate);
    if (results.includes(false)) {
      const firstBad = fields[results.indexOf(false)];
      status.textContent = 'Please fix the highlighted fields.';
      if (lenis) lenis.scrollTo(firstBad, { offset: -140, duration: 0.8, onComplete: () => firstBad.focus() });
      else firstBad.focus();
      return;
    }
    // Honeypot fields are judged on the server (php provider), which still saves the
    // request, so a real visitor whose browser autofilled them is never silently lost.
    if (CONFIG.form.provider !== 'php' && (form.querySelector('[name="bot-field"]').value || form.querySelector('[name="_gotcha"]').value)) { showSuccess(); return; }

    const data = new FormData(form);
    const { provider, endpoint } = CONFIG.form;

    // Not configured yet → open the visitor's email app so the lead is not lost.
    if (provider === 'formspree' && /YOUR_FORM_ID/.test(endpoint)) {
      mailtoFallback(data);
      return;
    }

    // Provider-specific clean-up of the payload
    if (provider !== 'netlify') { data.delete('form-name'); data.delete('bot-field'); }
    // Honeypot `_gotcha` is checked by Formspree and by api/submit.php
    if (provider !== 'formspree' && provider !== 'php') data.delete('_gotcha');
    if (provider === 'php') data.set('_elapsed', String(Math.round(performance.now() - shownAt)));
    // Drop empty file parts (a free Formspree plan rejects any file part, even an empty one)
    const files = data.getAll('attachment').filter((f) => f && f.size > 0);
    data.delete('attachment');
    if (CONFIG.form.fileUploads) files.forEach((f) => data.append('attachment', f));

    form.classList.add('is-sending');
    try {
      const url = provider === 'netlify' ? '/' : endpoint;
      const res = await fetch(url, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
      if (!res.ok) {
        // Formspree returns { errors: [{ field, message }] } — show them on the matching inputs
        let body = null;
        try { body = await res.json(); } catch { /* not JSON */ }
        const errs = Array.isArray(body?.errors) ? body.errors : [];
        let shown = false;
        errs.forEach((er) => {
          const input = er.field && form.querySelector(`[name="${CSS.escape(er.field)}"]`);
          const field = input?.closest('.field');
          if (field) {
            field.querySelector('.field__err').textContent = er.message || 'Please check this field.';
            field.classList.add('is-invalid'); input.setAttribute('aria-invalid', 'true'); shown = true;
          }
        });
        if (shown) { status.textContent = 'Please fix the highlighted fields.'; return; }
        // Server explained the problem (e.g. rate limit): show its message as plain text
        if (errs[0]?.message && res.status < 500) { status.textContent = errs[0].message; return; }
        throw new Error('HTTP ' + res.status + (errs[0]?.message ? ' — ' + errs[0].message : ''));
      }
      showSuccess();
      track(CONFIG.analytics.leadEvent, { form: 'estimate', project_type: data.get('project_type') || '' });
    } catch (err) {
      console.error('[form]', err);
      status.innerHTML = `Sorry — something went wrong sending your request. Please call <a href="tel:${CONFIG.brand.phone}">${CONFIG.brand.phoneDisplay}</a> or email <a href="mailto:${CONFIG.brand.email}">${CONFIG.brand.email}</a>.`;
    } finally {
      form.classList.remove('is-sending');
    }
  });

  function showSuccess() {
    success.hidden = false;
    form.classList.add('is-done'); // collapse the fields so the card shrinks to the message
    requestAnimationFrame(() => success.classList.add('is-shown'));
    success.focus({ preventScroll: true });
    if (lenis) lenis.scrollTo(form, { offset: -140, duration: 0.8 });
    else form.scrollIntoView({ block: 'center' });
    form.reset();
    fileText.textContent = 'Add photos or drawings';
    $$('.field', form).forEach((f) => f.classList.remove('is-valid', 'is-invalid'));
  }

  function mailtoFallback(data) {
    const lines = [
      `Name: ${data.get('name')}`, `Phone: ${data.get('phone')}`, `Email: ${data.get('email')}`,
      `Location: ${data.get('location')}`, `Project type: ${data.get('project_type')}`, '', String(data.get('message') || ''),
    ];
    const href = `mailto:${CONFIG.brand.email}?subject=${encodeURIComponent('Estimate request — ' + (data.get('project_type') || 'project'))}&body=${encodeURIComponent(lines.join('\n'))}`;
    status.classList.add('is-ok');
    status.textContent = 'Opening your email app with your details filled in — just press send. (Attachments can be added there.)';
    track(CONFIG.analytics.leadEvent, { form: 'estimate_mailto', project_type: data.get('project_type') || '' });
    window.location.href = href;
  }
}
