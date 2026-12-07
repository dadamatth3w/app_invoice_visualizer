# Podgląd faktury KSeF – invoice visualizer

A free, browser-only viewer for Polish KSeF structured invoices (FA(3) and FA(2) XML).
Drop an XML file and get a readable invoice that can be printed or saved as PDF.
The file never leaves the user's device.

## Features
- FA(3) / FA(2) parsing, namespace-agnostic (works with and without prefixes)
- Sellers, buyers, third parties, corrections (incl. "before correction" lines), line items,
  VAT summary per rate, annotations, payment, footer/registries
- Unknown elements are shown in a generic "Pozostałe dane" section, so no data is lost
- Multiple files at once, print one / print all, raw XML view
- KSeF number read from the file name, SHA-256 (Base64URL) of the file
- KSeF verification QR code (KOD I) with the KSeF number or "OFFLINE" under it
- Batch export: Excel .xlsx (sheets "Faktury" and "Pozycje") and CSV (';' + decimal comma, UTF-8 BOM),
  built in the browser without libraries; formula-like text is neutralised
- Polish page (`/`) and English page (`/en/`, hreflang-linked); invoice language switch: Polski,
  English, or bilingual "English / Polski" labels – exports follow the chosen language
  (English CSV uses ',' and a decimal point)
- XSS-safe rendering (text only, strict Content-Security-Policy)

## Project structure
```
public/                     everything that is served as static assets
  index.html                Polish page + SEO content
  en/index.html             English page
  polityka-prywatnosci/     privacy policy (PL)    en/privacy/   privacy policy (EN)
  404.html, favicon.svg, robots.txt, sitemap.xml, og/ (link-preview images)
  _headers                  Cloudflare security + cache headers (keep CSP in sync with the <meta> tags)
  css/styles.css            design tokens (light + dark theme), page styles, print layout
  js/theme-init.js          sets the saved / system theme in <head> before first paint
  js/site.js                theme toggle, header, mobile menu, hero and scroll-story animations
  js/i18n.js                translations (Polish keys -> English), I18n.t / I18n.ui
  js/invoice.js             parser + renderer + data extraction (KsefInvoice module)
  js/qr.js                  QR code encoder (KOD I)
  js/export.js              XLSX / CSV writers (InvoiceExport module)
  js/app.js                 UI: file loading, drag & drop, printing, exports, language switch
  przyklady/                fictional sample invoices
src/worker.js, waitlist.js  Worker code for /api/* (Pro waitlist -> KV)
wrangler.jsonc              Worker name, static assets, KV binding
scripts/set-site-url.py     change the public address everywhere (canonical, hreflang, sitemap, robots)
scripts/og/                 link-preview images: og.html template + render-og.py -> public/og/og-pl.png, og-en.png
                            (re-run `python scripts/og/render-og.py` after changing the headline)
```

## Run locally
No build step:

```
python -m http.server 5500 --bind 127.0.0.1 --directory public
```

Then open http://localhost:5500.

## Deploy (Cloudflare Workers + static assets)
The GitHub repo is connected to a Cloudflare Worker (Workers Builds); every push to `main` runs
`npx wrangler deploy` with [wrangler.jsonc](wrangler.jsonc):
- `public/` is served as static assets (`_headers` and `404.html` are honoured).
- Only `/api/*` runs code: [src/worker.js](src/worker.js) → [src/waitlist.js](src/waitlist.js).
- `name` in `wrangler.jsonc` must match the Worker's name in the dashboard.
- Site address: after a change (workers.dev or a custom domain), run
  `python scripts/set-site-url.py https://new-address` and push, so canonical, hreflang and sitemap are right.
- Before adding AdSense: add a consent banner (TCF-compliant CMP) and allow Google's ad domains in the CSP
  (`_headers` and the `<meta>` tags).

## Pro waitlist and analytics
The "Pro – coming soon" section (`#pro` on both pages) posts to `/api/waitlist`. Sign-ups are stored in Workers KV
(binding `WAITLIST`) under `signup:<email>`; no IP addresses are kept.
1. **Privacy policies:** fill in the controller name and contact e-mail placeholders *before* collecting sign-ups –
   people withdraw consent by writing to that address.
2. **KV:** Workers & Pages → KV → create namespace `ksef-waitlist`, put its ID in `wrangler.jsonc`, push.
   (Bindings are declared in the config file; the dashboard does not allow adding them to an assets-only Worker.)
3. **Analytics:** Cloudflare Web Analytics (cookieless). For a `*.workers.dev` address add the site manually under
   Analytics & Logs → Web Analytics and paste the beacon `<script>` tag before `</body>` on the pages; on a custom
   domain proxied by Cloudflare it can be injected automatically. The CSP already allows
   `static.cloudflareinsights.com` and `cloudflareinsights.com`.
4. **Reading sign-ups:** KV namespace → "KV Pairs" in the dashboard, or `npx wrangler kv key list --namespace-id <id>`.

The local `python -m http.server` preview has no Worker, so the form shows its error message there
(`npx wrangler dev` runs the real thing if Node.js is installed).

## Roadmap
- English version of the page
- Other e-invoice formats (Factur-X, Peppol UBL, XRechnung)
