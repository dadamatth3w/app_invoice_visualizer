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
index.html          page + SEO content (Polish)
en/index.html       English page
css/styles.css      styles incl. print layout
js/i18n.js          translations (Polish keys -> English), I18n.t / I18n.ui
js/invoice.js       parser + renderer + data extraction (KsefInvoice module)
js/qr.js            QR code encoder (KOD I)
js/export.js        XLSX / CSV writers (InvoiceExport module)
js/app.js           UI: file loading, drag & drop, printing
przyklady/          fictional sample invoices for testing
```

## Run locally
No build step. Serve the folder with any static server, e.g.:

```
python -m http.server 5500 --bind 127.0.0.1
```

Then open http://localhost:5500.

## Deploy
Upload the folder to any static host (Cloudflare Pages, Netlify, GitHub Pages).
When adding AdSense, relax the Content-Security-Policy in both `index.html` files accordingly.
Make the `hreflang` links absolute once the domain is known.

## Roadmap
- English version of the page
- Other e-invoice formats (Factur-X, Peppol UBL, XRechnung)
