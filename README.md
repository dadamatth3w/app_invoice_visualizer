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
public/                     everything that is deployed (Cloudflare Pages output directory)
  index.html                Polish page + SEO content
  en/index.html             English page
  polityka-prywatnosci/     privacy policy (PL)    en/privacy/   privacy policy (EN)
  404.html, favicon.svg, robots.txt, sitemap.xml
  _headers                  Cloudflare security + cache headers (keep CSP in sync with the <meta> tags)
  css/styles.css            styles incl. print layout
  js/i18n.js                translations (Polish keys -> English), I18n.t / I18n.ui
  js/invoice.js             parser + renderer + data extraction (KsefInvoice module)
  js/qr.js                  QR code encoder (KOD I)
  js/export.js              XLSX / CSV writers (InvoiceExport module)
  js/app.js                 UI: file loading, drag & drop, printing, exports, language switch
  przyklady/                fictional sample invoices
scripts/set-site-url.py     change the public address everywhere (canonical, hreflang, sitemap, robots)
```

## Run locally
No build step:

```
python -m http.server 5500 --bind 127.0.0.1 --directory public
```

Then open http://localhost:5500.

## Deploy (Cloudflare Pages)
Connected to this GitHub repo; every push to `main` is deployed automatically.
- Framework preset: None · Build command: (empty) · Build output directory: `public`
- Current address: https://podglad-ksef.pages.dev (if Cloudflare assigns a different one, or when a
  custom domain is added, run `python scripts/set-site-url.py https://new-address` and push)
- Before adding AdSense: fill in the privacy policies (placeholders in brackets), add a consent banner
  (TCF-compliant CMP) and allow Google's ad domains in the CSP (`_headers` and the `<meta>` tags).

## Pro waitlist and analytics (one-time dashboard setup)
The "Pro – coming soon" section (`#pro` on both pages) posts to `/api/waitlist`, a Cloudflare Pages Function in
`functions/api/waitlist.js` (the `functions/` folder sits next to `public/`, not inside it). Sign-ups are stored in
Workers KV under `signup:<email>`; no IP addresses are kept.
1. **KV:** Workers & Pages → KV → create namespace `ksef-waitlist`. Pages project → Settings → Bindings → add a
   KV namespace binding named `WAITLIST` (Production and Preview). Redeploy. Without it the form answers "try again later".
2. **Analytics:** Pages project → Metrics → enable Web Analytics (cookieless, injected automatically; the CSP already
   allows `static.cloudflareinsights.com` and `cloudflareinsights.com`).
3. **Privacy policies:** fill in the controller name and contact e-mail placeholders *before* collecting sign-ups –
   people withdraw consent by writing to that address.
4. **Reading sign-ups:** KV namespace → "KV Pairs" in the dashboard, or `npx wrangler kv key list --namespace-id <id>`.

The local `python -m http.server` preview has no Functions, so the form shows the error message there.

## Roadmap
- English version of the page
- Other e-invoice formats (Factur-X, Peppol UBL, XRechnung)
