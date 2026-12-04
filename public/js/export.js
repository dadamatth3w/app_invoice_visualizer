/*
 * Exports for many invoices: Excel (.xlsx, two sheets) and CSV (Polish Excel style: ';' and decimal comma).
 * The .xlsx file is built in the browser: a minimal Office Open XML workbook packed in an uncompressed ZIP.
 */
'use strict';

const InvoiceExport = (() => {
  // Column definitions: [key, header, type] — type: 'text' | 'money' | 'number' | 'date'
  const INVOICE_COLUMNS = [
    ['fileName', 'Plik', 'text'],
    ['ksefNumber', 'Numer KSeF', 'text'],
    ['kindLabel', 'Rodzaj faktury', 'text'],
    ['number', 'Numer faktury', 'text'],
    ['issueDate', 'Data wystawienia', 'date'],
    ['saleDate', 'Data dostawy/wykonania', 'date'],
    ['sellerNip', 'NIP sprzedawcy', 'text'],
    ['sellerName', 'Sprzedawca', 'text'],
    ['buyerId', 'Identyfikator nabywcy', 'text'],
    ['buyerName', 'Nabywca', 'text'],
    ['currency', 'Waluta', 'text'],
    ['net', 'Netto', 'money'],
    ['vat', 'VAT', 'money'],
    ['gross', 'Brutto', 'money'],
    ['vatPln', 'VAT w PLN', 'money'],
    ['exchangeRate', 'Kurs waluty', 'number'],
    ['dueDate', 'Termin płatności', 'date'],
    ['paymentForm', 'Forma płatności', 'text'],
    ['paid', 'Zapłacono', 'text'],
    ['paymentDate', 'Data zapłaty', 'date'],
    ['bankAccount', 'Rachunek bankowy', 'text'],
    ['splitPayment', 'MPP', 'text'],
    ['correctedNumber', 'Faktura korygowana', 'text'],
    ['correctionReason', 'Przyczyna korekty', 'text'],
    ['verificationUrl', 'Link weryfikacyjny KSeF', 'text'],
    ['sha256', 'SHA-256 pliku', 'text'],
  ];
  const LINE_COLUMNS = [
    ['fileName', 'Plik', 'text'],
    ['number', 'Numer faktury', 'text'],
    ['lp', 'Lp.', 'number'],
    ['name', 'Nazwa towaru/usługi', 'text'],
    ['index', 'Indeks', 'text'],
    ['gtin', 'GTIN', 'text'],
    ['pkwiu', 'PKWiU', 'text'],
    ['cn', 'CN', 'text'],
    ['gtu', 'GTU', 'text'],
    ['quantity', 'Ilość', 'number'],
    ['unit', 'J.m.', 'text'],
    ['unitNet', 'Cena netto', 'money'],
    ['unitGross', 'Cena brutto', 'money'],
    ['discount', 'Rabat', 'money'],
    ['rate', 'Stawka VAT', 'text'],
    ['netValue', 'Wartość netto', 'money'],
    ['grossValue', 'Wartość brutto', 'money'],
    ['currency', 'Waluta', 'text'],
    ['beforeCorrection', 'Stan przed korektą', 'text'],
  ];

  // ---------- CSV ----------
  // Polish mode: ';' + decimal comma (Polish Excel). English modes: ',' + decimal point.
  const csvStyle = () => (I18n.mode === 'pl' ? { sep: ';', dec: ',' } : { sep: ',', dec: '.' });

  function csvCell(value, type, style) {
    if (value === null || value === undefined) return '';
    let s = typeof value === 'number' ? String(value).replace('.', style.dec) : String(value);
    if (type === 'text' && /^[=+\-@]/.test(s)) s = `'${s}`; // avoid formula injection in spreadsheet apps
    return /[;,"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }
  function toCsv(rows, columns) {
    const style = csvStyle();
    const lines = [columns.map(([, head]) => csvCell(I18n.t(head), 'text', style)).join(style.sep)];
    for (const r of rows) lines.push(columns.map(([key, , type]) => csvCell(r[key], type, style)).join(style.sep));
    return '﻿' + lines.join('\r\n') + '\r\n';
  }

  // ---------- XLSX ----------
  const esc = (s) =>
    String(s)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const colName = (i) => {
    let s = '';
    for (i += 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
    return s;
  };
  const excelDate = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
    return m ? (Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 86400000 : null;
  };
  // Style indexes in styles.xml: 0 default, 1 header (bold), 2 money (#,##0.00), 3 date (yyyy-mm-dd), 4 number (general)
  const STYLE = { header: 1, money: 2, date: 3, number: 4 };

  function sheetXml(rows, columns) {
    const heads = columns.map(([, head]) => I18n.t(head));
    const widths = columns.map(([, , type], i) => Math.max(12, Math.min(type === 'text' ? 48 : 30, heads[i].length + 2)));
    const cell = (ref, value, type) => {
      if (value === null || value === undefined || value === '') return '';
      if (type === 'date') {
        const d = excelDate(value);
        if (d !== null) return `<c r="${ref}" s="${STYLE.date}"><v>${d}</v></c>`;
      }
      if ((type === 'money' || type === 'number') && typeof value === 'number') {
        return `<c r="${ref}" s="${STYLE[type]}"><v>${value}</v></c>`;
      }
      return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${esc(value)}</t></is></c>`;
    };
    const header = heads.map((head, i) => `<c r="${colName(i)}1" s="${STYLE.header}" t="inlineStr"><is><t>${esc(head)}</t></is></c>`).join('');
    const body = rows
      .map((r, ri) => {
        const rowNo = ri + 2;
        return `<row r="${rowNo}">${columns.map(([key, , type], ci) => cell(`${colName(ci)}${rowNo}`, r[key], type)).join('')}</row>`;
      })
      .join('');
    const lastRef = `${colName(columns.length - 1)}${Math.max(1, rows.length + 1)}`;
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` +
      `<sheetData><row r="1">${header}</row>${body}</sheetData>` +
      `<autoFilter ref="A1:${lastRef}"/>` +
      '</worksheet>'
    );
  }

  function workbookFiles(sheets) {
    const files = {
      '[Content_Types].xml':
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') +
        '</Types>',
      '_rels/.rels':
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        '</Relationships>',
      'xl/workbook.xml':
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        `<sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>` +
        '<definedNames>' +
        sheets.map((s, i) => `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${esc(s.name)}'!$A$1:$${colName(s.columns.length - 1)}$${Math.max(1, s.rows.length + 1)}</definedName>`).join('') +
        '</definedNames></workbook>',
      'xl/_rels/workbook.xml.rels':
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
        `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
        '</Relationships>',
      'xl/styles.xml':
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/></numFmts>' +
        '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
        '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        '<cellXfs count="5">' +
        '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
        '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
        '<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
        '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
        '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
        '</cellXfs>' +
        '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
        '</styleSheet>',
    };
    sheets.forEach((s, i) => (files[`xl/worksheets/sheet${i + 1}.xml`] = sheetXml(s.rows, s.columns)));
    return files;
  }

  // ---------- ZIP (store, no compression) ----------
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function zip(files) {
    const enc = new TextEncoder();
    const chunks = [];
    const central = [];
    let offset = 0;
    // DOS date/time: fixed 2026-01-01 00:00 keeps output deterministic
    const dosTime = 0;
    const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;
    for (const [name, content] of Object.entries(files)) {
      const nameBytes = enc.encode(name);
      const data = typeof content === 'string' ? enc.encode(content) : content;
      const crc = crc32(data);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true); // version needed
      local.setUint16(6, 0x0800, true); // UTF-8 names
      local.setUint16(8, 0, true); // stored
      local.setUint16(10, dosTime, true);
      local.setUint16(12, dosDate, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, data.length, true);
      local.setUint32(22, data.length, true);
      local.setUint16(26, nameBytes.length, true);
      local.setUint16(28, 0, true);
      chunks.push(new Uint8Array(local.buffer), nameBytes, data);

      const cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true);
      cen.setUint16(4, 20, true);
      cen.setUint16(6, 20, true);
      cen.setUint16(8, 0x0800, true);
      cen.setUint16(10, 0, true);
      cen.setUint16(12, dosTime, true);
      cen.setUint16(14, dosDate, true);
      cen.setUint32(16, crc, true);
      cen.setUint32(20, data.length, true);
      cen.setUint32(24, data.length, true);
      cen.setUint16(28, nameBytes.length, true);
      cen.setUint32(42, offset, true);
      central.push(new Uint8Array(cen.buffer), nameBytes);
      offset += 30 + nameBytes.length + data.length;
    }
    const centralSize = central.reduce((a, c) => a + c.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, Object.keys(files).length, true);
    end.setUint16(10, Object.keys(files).length, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, offset, true);
    return new Blob([...chunks, ...central, new Uint8Array(end.buffer)], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
  }

  // ---------- Public ----------
  function xlsxBlob(extracted) {
    const invoices = extracted.map((e) => e.invoice);
    const lines = extracted.flatMap((e) => e.lines);
    return zip(
      workbookFiles([
        // Sheet names may not contain '/', so they are never bilingual.
        { name: I18n.mode === 'pl' ? 'Faktury' : 'Invoices', rows: invoices, columns: INVOICE_COLUMNS },
        { name: I18n.mode === 'pl' ? 'Pozycje' : 'Items', rows: lines, columns: LINE_COLUMNS },
      ])
    );
  }
  const csvInvoicesBlob = (extracted) =>
    new Blob([toCsv(extracted.map((e) => e.invoice), INVOICE_COLUMNS)], { type: 'text/csv;charset=utf-8' });
  const csvLinesBlob = (extracted) =>
    new Blob([toCsv(extracted.flatMap((e) => e.lines), LINE_COLUMNS)], { type: 'text/csv;charset=utf-8' });

  function download(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  return { xlsxBlob, csvInvoicesBlob, csvLinesBlob, download, INVOICE_COLUMNS, LINE_COLUMNS };
})();
