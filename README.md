`# MacDonald Drywall — website
`
`Custom static website for **MacDonald Drywall**, a general contractor in Barrie, Simcoe County, Ontario.
`Plain HTML, CSS and ES modules. No build step and no framework.
`
`- **3D:** Three.js. A procedural room cutaway assembles in the hero, and a scroll-scrubbed version tells the 7-stage turnkey process. Post-processing (bloom, vignette, chromatic aberration) runs on desktop only.
`- **Motion:** GSAP 3.13 (ScrollTrigger, SplitText, Flip) and Lenis smooth scroll, synced to GSAP's ticker.
`- **Hover effect:** WebGL ripple/RGB-split distortion on service, build and gallery images. It runs on desktop with a fine pointer only.
`- **Lead generation:** estimate form (Formspree / Netlify / custom endpoint), sticky mobile Call/Estimate bar, click-to-call, and GA4 / Meta Pixel event hooks.
`- **Accessibility:** reduced-motion support, no-WebGL fallbacks, a keyboard-operable menu, sliders, lightbox and form, and a skip link.
`
`Libraries load from jsDelivr through the import map in `index.html`, so there is nothing to install.
`
`## Brand identity
`
`The design follows the MacDonald Drywall logo (`assets/img/logo-source.jpg` is the original):
`- **Colours:** badge black `#0c0c0d`, warm charcoal `#232220`, logo gold `#E2A83A` (highlight `#F6D88A`, shadow `#A8741E`) and chrome silver. Metallic gradients are `--g-gold` and `--g-chrome` in `css/tokens.css`.
`- **Type:** Cinzel, for the serif capitals in "MACDONALD", is used on display headings. Montserrat, for the wide-tracked "DRYWALL", is used on body text, labels and buttons. Both load from Google Fonts (SIL Open Font License).
`- **Motif:** the Greek-key (meander) border. It appears as the rotating hero medallion (generated in `js/modules/hero.js`), the `.meander` strip and the gold marquee borders.
`- **Logo files:** to swap the logo, replace `assets/img/logo-source.jpg` and regenerate the circular PNG/WebP and icon sizes. Any image tool works; keep the same file names.
`
`---
`
`## Run locally
`
`**Easiest:** double-click `start-preview.bat`. It starts a local server and opens http://localhost:3000.

ES modules need an HTTP server. Opening `index.html` directly as a file (`file://`) blocks every script, so animations, 3D, sliders and the scrolled header won't work. The page shows a notice when this happens.
`
````powershell
`npx serve .
````
`
`Then open the URL it prints (usually http://localhost:3000). Any static server works, for example `python -m http.server 8080`.
`
`## Project structure
`
````
`index.html            All content (crawlable), meta, JSON-LD, import map
`404.html
`css/
`  tokens.css          Colours, type scale, spacing, radii (CSS custom properties)
`  base.css            Reset, utilities, buttons, header, menu, cursor, preloader, marquee
`  sections.css        One block per page section
`js/
`  config.js           ← Edit here: brand contact, 3D colours, form provider/endpoint, analytics names
`  main.js             Boot order + lazy loading
`  utils.js            Helpers + device/motion/WebGL detection
`  modules/            One file per feature: smooth-scroll, header, cursor, hero (incl. Greek-key ring),
`                      reveals, process, services-scroller, before-after, gallery, trades,
`                      testimonials, forms, analytics, transitions
`  three/
`    stage.js          Renderer, lights, environment, post-processing, off-screen pausing, disposal
`    room-model.js     Procedural room: debris → studs → insulation → drywall → tape → paint → floor
`    hero-scene.js     Hero build animation, mouse parallax, cursor-reactive dust particles
`    process-scene.js  Scroll-linked camera key-frames per stage
`    image-distort.js  Shared WebGL hover-distortion overlay
`assets/img/           logo.png + logo-128/256/512.webp (circular badge), favicon-32.png, icon-192/512.png, apple-touch-icon.png
`robots.txt  sitemap.xml  site.webmanifest  netlify.toml
````
`
`## Editing content
`
`| What | Where |
`|---|---|
`| Headlines, copy, services, reviews, service areas | `index.html`. Each section is labelled with a `<!-- ===== N. NAME ===== -->` comment |
`| Phone / email | `index.html` (search `705` and `macdonalddrywall@`) and `js/config.js` → `brand` |
`| Colours / fonts / spacing | `css/tokens.css`. For the 3D materials, also edit `js/config.js` → `colors` |
`| Form destination | `js/config.js` → `form` |
`| Hero 3D build speed | `js/config.js` → `motion.heroBuildSeconds` |
`| Structured data (Google) | The `application/ld+json` block in `index.html` `<head>` |
`
`### Swapping images
`
`Every placeholder image is an Unsplash URL marked with a `TODO` comment. To use real photos:
`1. Export WebP or AVIF at about 1600px on the long edge (800px for cards) and place them in `assets/img/`.
`2. Replace the `src` (and `srcset` where present) with `assets/img/your-file.webp`, and keep `width`/`height` set to the real pixel size to avoid layout shift.
`3. Write a real `alt` description.
`4. For gallery items, also update `data-full` (the large lightbox image).
`5. Keep `crossorigin="anonymous"` on images that have `data-distort`. Local files work without it.
`
`### Swapping 3D assets
`
`The room is generated in code (`js/three/room-model.js`), so there is no model file to host. To use a modelled GLTF instead, load it with `GLTFLoader` plus `DRACOLoader` or `MeshoptDecoder` in `hero-scene.js`, add it to `scene`, and map your stage animation onto the `t` value (0–7). The rest of the pipeline (lights, post-processing, scroll pinning, disposal) stays the same.
`
`## Estimate form → your own MySQL database (phpMyAdmin)
`
`The form posts to `api/submit.php` on your own hosting. That script checks every field again on the server, filters spam, saves the request to MySQL and emails you a notification. You browse and manage the leads in phpMyAdmin. No third-party form service is involved.
`
`**Requirements:** PHP 7.4+ with PDO MySQL, plus MySQL 5.7+ or MariaDB 10.3+. Any cPanel host meets these. *Netlify and Vercel can't run PHP*, so use cPanel (or similar) hosting for this setup.
`
`**One-time setup (about 10 minutes in cPanel):**
`1. **cPanel → MySQL® Databases:**
`   1. Create a database, e.g. `cpaneluser_macdonald`.
`   2. Create a user with a strong password.
`   3. Add the user to the database with only **SELECT, INSERT, UPDATE** privileges.
`2. **cPanel → phpMyAdmin:** select the new database, open **Import**, choose `database/schema.sql` and click **Go**. This creates the `estimate_requests` table.
`3. **Settings:** copy `api/config.sample.php` to `api/config.php` and fill in:
`   - the database name, user and password
`   - `notify_to`: where leads are emailed
`   - `notify_from`: an address **on your own domain**, e.g. website@macdonalddrywall.ca, otherwise inboxes may reject the mail
`   - your live domain in `allowed_origins`
`   - a long random `ip_salt`
`
`   Safer still, put the file one level *above* `public_html` as `private/md-config.php`; `submit.php` looks there first. `api/.htaccess` already blocks web access to `config.php`.
`4. **Upload the site** (including the `api/` folder), then send one test request from the live site.
`
`**Where leads arrive**
`- **Email:** each request arrives as "New estimate request #N — <project type>". Press Reply to answer the customer directly.
`- **phpMyAdmin:** your database → `estimate_requests`, newest last (sort by `created_at`). Use the `status` column (new / contacted / quoted / won / lost / spam) and `notes` to track each lead.
`- If an email ever fails, the lead is still saved, with `notified = 0`.
`
`**Built-in protection**
`- Server-side validation that mirrors the browser rules.
`- Prepared SQL statements, so SQL injection is stored as harmless text.
`- Spam traps: a hidden honeypot field, and submissions faster than 2.5 s are silently dropped.
`- Only your own domain may post to the endpoint.
`- A per-visitor rate limit: 5 requests per 15 minutes by default. Visitors are identified by a salted hash of their IP; raw IPs are never stored.
`- Email header-injection protection.
`
`**Tested before handover** in a throwaway sandbox (PHP 8.2, MySQL 8.4 and a local mail catcher):
`- `schema.sql` imported cleanly.
`- A valid request was saved and emailed, with Reply-To set to the customer.
`- The no-JS form post redirects to the thank-you URL.
`- Invalid fields return per-field errors.
`- Honeypot, too-fast and foreign-origin requests were rejected.
`- The 6th request in 15 minutes was blocked.
`- The real website form saved a row end-to-end.
`
`It hasn't been run on your actual host yet, so do one live test after upload.
`
`To switch back to Formspree later, set `form.provider` to `'formspree'` and `form.endpoint` to `'https://formspree.io/f/xnpdoqnj'` in `js/config.js`.
`
`## Connecting the estimate form (alternative services)
`
`Choose one option in `js/config.js`:
`
`- **Formspree (recommended):** open this claim link, sign in or create a free account, and Formspree creates a form with these exact fields:
`  `https://formspree.io/claim?name=Estimate+Request&field.name=text,required,maxlength:100&field.phone=text,required,minlength:10,maxlength:20&field.email=email,required&field.location=text,required,maxlength:120&field.project_type=text,required,maxlength:120&field.message=text,required,minlength:10,maxlength:2000`
`  Copy the endpoint it gives you (`https://formspree.io/f/xxxxxxxx`) into `js/config.js` → `form.endpoint`. The form's no-JS `action` is updated automatically. Notifications go to the email address on the Formspree account; you can change recipients in the form's Settings. Spam: a `_gotcha` honeypot is built in, and reCAPTCHA can be switched on per form in Formspree's settings. File uploads need a paid plan: set `form.fileUploads: true` once the plan allows it (the upload field stays hidden until then).
`- **Netlify Forms:** set `provider: 'netlify'` and deploy on Netlify. The form is already marked `data-netlify="true"` with a honeypot. Enable form notifications in Netlify → Forms.
`- **Custom:** set `provider: 'custom'` and an `endpoint` that accepts `multipart/form-data` POST and returns 2xx.
`
`Until an endpoint is configured, submitting opens the visitor's email app with the details pre-filled, so no lead is lost. The server or provider must still validate input. The client-side checks are for user experience only.
`
`## Analytics (GA4 / Meta Pixel)
`
`Paste your GA4 (or GTM) and Meta Pixel snippets into `<head>`. These events then fire automatically:
`- `call_click`, `email_click` (Pixel: `Contact`)
`- `estimate_cta`
`- `generate_lead` on a successful form submit (Pixel: `Lead`)
`
`Add `data-track="event_name"` to any element to track it.
`
`## Deploy
`
`- **Netlify:** drag the folder into app.netlify.com/drop, or connect the Git repo. `netlify.toml` sets headers and the 404 page. No build command is needed.
`- **Vercel:** import the repo and choose framework "Other" with no build command. The output directory is the root.
`- **cPanel / any host:** upload everything (except `.claude/` and `README.md`) to `public_html/`. Make sure `.mjs`/`.js` files are served as `text/javascript`.
`
`After deploying, submit `https://macdonalddrywall.ca/sitemap.xml` in Google Search Console and test the page with the Rich Results Test.
`
`## Performance & accessibility notes
`
`- There is no preloader. The hero text renders immediately after web fonts load (or after 1.2 s at most), and the 3D scene starts building as soon as it is ready.
`- Three.js loads after the first paint. Post-processing loads only on desktop, and the process scene loads only as it approaches the viewport. Render loops pause when off-screen or when the tab is hidden, the pixel ratio is capped at 2 (1.5 on mobile), and everything is disposed on `pagehide`.
`- Low-power devices (Save-Data, ≤2 cores or ≤2 GB memory), browsers without WebGL and users who prefer reduced motion get the static SVG hero and a static process list. Lenis, the custom cursor and heavy motion are also disabled for reduced motion.
`- Lighthouse and Core Web Vitals scores have **not** been measured yet. Run Lighthouse (mobile) on the deployed URL. The biggest wins will come from self-hosting optimised images and fonts.
`
`---
`
`## Placeholder checklist — replace before launch
`
`| Item | Location | Notes |
`|---|---|---|
`| **6 testimonials** | `index.html` → `#testimonials`, marked `<!-- PLACEHOLDER -->` and `data-placeholder="true"` | Use real Google reviews, word for word, with permission. The console warns while any remain. |
`| **All photos** (about, 16 service cards, 3 before/after pairs, 4 build cards, 10 gallery items) | `index.html`, `TODO` comments | Currently Unsplash placeholders. Before/after pairs must be the **same room from the same angle**. |
`| **OG / social image** | `assets/img/og-image.jpg` (1200×630) | Referenced in meta tags and JSON-LD but not yet created. |
`| **Google review count** | JSON-LD `aggregateRating` | Add `"reviewCount": <real number>` or remove the block. Note: Google doesn't show star snippets for a business's self-published reviews, so this is optional. |
`| **Facebook / Instagram URLs** | Footer + JSON-LD `sameAs` | Currently generic placeholders. |
`| **Form database** | `api/config.php` (copy of `api/config.sample.php`) | Create the MySQL database and user, import `database/schema.sql` in phpMyAdmin, fill in `config.php`. See "Estimate form → your own MySQL database". |
`| **Service-area towns** | `#area` list, map pins, JSON-LD `areaServed` | Confirm with the client. |
`| **Trade partner abbreviations** (ESA, TSSA…) | `#trades` | These name the Ontario licensing bodies; confirm the wording with the client. |
`| **Analytics IDs** | `<head>` | Add the GA4 / Pixel snippets. |
`| **Map** | `#area` SVG | Stylised and approximate. It's not a survey-accurate map. |
