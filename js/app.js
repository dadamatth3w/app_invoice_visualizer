/* UI: file loading (picker, drag & drop, samples), rendering cards, printing. */
'use strict';

(() => {
  const { parse, render, extract, ksefNumberFromName, h } = KsefInvoice;
  const loaded = new WeakMap(); // card element -> { parsed, meta } for exports
  const MAX_SIZE = 10 * 1024 * 1024; // 10 MB – generous for an invoice XML

  const dropzone = document.getElementById('dropzone');
  const input = document.getElementById('file-input');
  const results = document.getElementById('results');
  const toolbar = document.getElementById('results-toolbar');
  const counter = document.getElementById('results-count');

  async function sha256Base64Url(buffer) {
    if (!window.crypto || !crypto.subtle) return '';
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer));
    let bin = '';
    digest.forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function extractedInvoices() {
    return Array.from(results.querySelectorAll('.card'))
      .map((c) => loaded.get(c))
      .filter(Boolean)
      .map(({ parsed, meta }) => extract(parsed, meta));
  }

  function exportAs(kind) {
    const data = extractedInvoices();
    if (!data.length) return;
    const stamp = new Date().toISOString().slice(0, 10);
    if (kind === 'xlsx') InvoiceExport.download(InvoiceExport.xlsxBlob(data), `faktury-ksef-${stamp}.xlsx`);
    if (kind === 'csv') InvoiceExport.download(InvoiceExport.csvInvoicesBlob(data), `faktury-ksef-${stamp}.csv`);
    if (kind === 'csv-lines') InvoiceExport.download(InvoiceExport.csvLinesBlob(data), `pozycje-ksef-${stamp}.csv`);
  }

  function updateToolbar() {
    const n = results.querySelectorAll('.card').length;
    toolbar.hidden = n === 0;
    const valid = results.querySelectorAll('.card:not(.error)').length;
    toolbar.querySelectorAll('[data-export]').forEach((b) => (b.disabled = valid === 0));
    counter.textContent = n === 1 ? '1 plik' : `${n} ${n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'pliki' : 'plików'}`;
  }

  function printCard(card) {
    document.body.classList.add('print-one');
    card.classList.add('print-target');
    const cleanup = () => {
      document.body.classList.remove('print-one');
      card.classList.remove('print-target');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
  }

  function addCard(fileName, xmlText, sha256) {
    const parsed = parse(xmlText);
    let card;
    if (!parsed.ok) {
      card = h(
        'div',
        { class: 'card error', role: 'alert' },
        h('div', { class: 'card-bar' }, h('strong', null, fileName), closeButton()),
        h('p', null, parsed.error)
      );
    } else {
      const meta = { fileName, sha256, ksefNumber: ksefNumberFromName(fileName) };
      const invoice = render(parsed, meta);
      const raw = h('pre', { class: 'raw-xml', hidden: true }, xmlText);
      const toggle = h('button', { type: 'button', class: 'btn ghost', 'aria-expanded': 'false' }, 'Pokaż XML');
      toggle.addEventListener('click', () => {
        raw.hidden = !raw.hidden;
        toggle.setAttribute('aria-expanded', String(!raw.hidden));
        toggle.textContent = raw.hidden ? 'Pokaż XML' : 'Ukryj XML';
      });
      const printBtn = h('button', { type: 'button', class: 'btn' }, 'Drukuj / zapisz PDF');
      card = h(
        'div',
        { class: 'card' },
        h('div', { class: 'card-bar' }, h('strong', { class: 'file-name' }, fileName), h('span', { class: 'spacer' }), printBtn, toggle, closeButton()),
        invoice,
        raw
      );
      printBtn.addEventListener('click', () => printCard(card));
      loaded.set(card, { parsed, meta });
    }
    results.append(card);
    updateToolbar();
    return card;
  }

  function closeButton() {
    const b = h('button', { type: 'button', class: 'btn ghost icon', 'aria-label': 'Zamknij podgląd' }, '×');
    b.addEventListener('click', () => {
      b.closest('.card').remove();
      updateToolbar();
    });
    return b;
  }

  async function handleFiles(fileList) {
    const files = Array.from(fileList);
    let first = null;
    for (const file of files) {
      if (file.size > MAX_SIZE) {
        const c = addCard(file.name, '', '');
        c.querySelector('p').textContent = 'Plik jest za duży (limit 10 MB).';
        first = first || c;
        continue;
      }
      const buffer = await file.arrayBuffer();
      const text = new TextDecoder('utf-8').decode(buffer);
      const c = addCard(file.name, text, await sha256Base64Url(buffer));
      first = first || c;
    }
    if (first) first.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function loadSample(url) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(res.status);
      const buffer = await res.arrayBuffer();
      const name = url.split('/').pop();
      const card = addCard(name, new TextDecoder('utf-8').decode(buffer), await sha256Base64Url(buffer));
      card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch {
      alert('Nie udało się wczytać przykładowej faktury.');
    }
  }

  // ---------- Wiring ----------
  input.addEventListener('change', () => {
    handleFiles(input.files);
    input.value = '';
  });

  ['dragenter', 'dragover'].forEach((ev) =>
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.add('over');
    })
  );
  ['dragleave', 'drop'].forEach((ev) =>
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.remove('over');
    })
  );
  dropzone.addEventListener('drop', (e) => handleFiles(e.dataTransfer.files));
  // Avoid the browser opening a file dropped next to the drop zone.
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => e.preventDefault());

  document.querySelectorAll('[data-sample]').forEach((b) =>
    b.addEventListener('click', () => loadSample(b.getAttribute('data-sample')))
  );
  document.getElementById('print-all').addEventListener('click', () => window.print());
  toolbar.querySelectorAll('[data-export]').forEach((b) =>
    b.addEventListener('click', () => exportAs(b.getAttribute('data-export')))
  );
  document.getElementById('clear-all').addEventListener('click', () => {
    results.replaceChildren();
    updateToolbar();
  });
})();
