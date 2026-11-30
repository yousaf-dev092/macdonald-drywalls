/**
 * Site configuration — edit here, not inside the modules.
 * ----------------------------------------------------------------------------
 * colors   : mirrored from css/tokens.css for use inside WebGL scenes
 * form     : estimate form provider + endpoint
 * analytics: GA4 / Meta Pixel event names (scripts themselves are added in index.html)
 */
export const CONFIG = {
  brand: {
    name: 'MacDonald Drywall',
    phone: '+17058967446',
    phoneDisplay: '(705) 896-7446',
    email: 'macdonalddrywall@gmail.com',
    timeZone: 'America/Toronto',
  },

  colors: {
    ink: 0x0e0f11,
    plaster: 0xf4f1ea,
    concrete: 0x8c8f94,
    gold: 0xe2a83a,
    steel: 0xb9bdc3,
    insulation: 0xd4a46a,
    drywall: 0xd2cfc7,
    tape: 0xf6f3ec,
    paintBack: 0xefe9de,   // final paint colour — back wall
    paintSide: 0x34373c,   // final paint colour — accent wall
    floor: 0xa47548,
    debris: 0x6b6e73,
  },

  form: {
    /**
     * provider: 'php' | 'formspree' | 'netlify' | 'custom'
     *  - php      : your own server — api/submit.php saves to MySQL (phpMyAdmin) and emails you.
     *  - formspree: create a form at formspree.io and paste its endpoint below.
     *  - netlify  : deploy on Netlify; the form is detected automatically (data-netlify="true").
     *  - custom   : any endpoint that accepts multipart/form-data POST and returns 2xx.
     * If the endpoint still contains YOUR_FORM_ID the form falls back to opening
     * the visitor's email app with the details pre-filled, so leads are never lost.
     */
    provider: 'php',
    endpoint: 'api/submit.php',
    // Previous Formspree endpoint, if you ever switch back: 'https://formspree.io/f/xnpdoqnj'
    // File uploads need a paid Formspree plan (Personal or higher). Leave false on the
    // free plan: the upload field is hidden so a submission is never rejected.
    fileUploads: false,
    maxFileMB: 10,
  },

  analytics: {
    // Event names sent to GA4 (gtag / dataLayer) and Meta Pixel (fbq) when present.
    leadEvent: 'generate_lead',
    pixelLeadEvent: 'Lead',
    pixelContactEvent: 'Contact',
  },

  motion: {
    heroBuildSeconds: 6.5,
  },
};
