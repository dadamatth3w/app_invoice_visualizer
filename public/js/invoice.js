/*
 * KSeF FA(2)/FA(3) invoice parser and renderer.
 * Everything runs in the browser; the file never leaves the user's device.
 * All XML content is inserted with textContent (never innerHTML) to stay XSS-safe.
 * Labels go through I18n.t() (invoice content) or I18n.ui() (page chrome); keys are Polish.
 */
'use strict';

const KsefInvoice = (() => {
  const { t, ui } = I18n;

  // ---------- XML helpers (namespace-agnostic, by localName) ----------
  const kids = (el, name) =>
    el ? Array.from(el.children).filter((c) => !name || c.localName === name) : [];
  const kid = (el, name) => kids(el, name)[0] || null;
  const at = (el, path) => {
    let cur = el;
    for (const part of path.split('/')) {
      cur = kid(cur, part);
      if (!cur) return null;
    }
    return cur;
  };
  const txt = (el, path) => {
    const n = path ? at(el, path) : el;
    return n ? n.textContent.trim() : '';
  };
  const is1 = (el, path) => txt(el, path) === '1';

  // ---------- DOM builder ----------
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    for (const c of children.flat(Infinity)) {
      if (c === null || c === undefined || c === false || c === '') continue;
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }

  // ---------- Formatting (locale follows the invoice language) ----------
  const formatters = {};
  const fmt = (min, max) => {
    const key = `${I18n.locale}|${min}|${max}`;
    return (formatters[key] ||= new Intl.NumberFormat(I18n.locale, { minimumFractionDigits: min, maximumFractionDigits: max }));
  };
  const num = (v) => (v === '' || v === null ? NaN : Number(v));
  const money = (v) => (v === '' ? '' : Number.isFinite(num(v)) ? fmt(2, 6).format(num(v)) : v);
  const qty = (v) => (v === '' ? '' : Number.isFinite(num(v)) ? fmt(0, 6).format(num(v)) : v);
  const date = (v) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(v || '');
    if (!m) return v || '';
    return `${m[3]}.${m[2]}.${m[1]}` + (m[4] ? ` ${m[4]}:${m[5]}` : '');
  };
  const account = (v) => (v || '').replace(/\s+/g, '').replace(/(.{4})/g, '$1 ').trim();

  // ---------- Dictionaries (Polish keys, translated with t()) ----------
  const INVOICE_KIND = {
    VAT: 'Faktura VAT',
    KOR: 'Faktura korygująca',
    ZAL: 'Faktura zaliczkowa',
    ROZ: 'Faktura rozliczeniowa',
    UPR: 'Faktura uproszczona',
    KOR_ZAL: 'Faktura korygująca fakturę zaliczkową',
    KOR_ROZ: 'Faktura korygująca fakturę rozliczeniową',
  };
  const CORRECTION_TYPE = {
    1: 'Korekta skutkująca w dacie ujęcia faktury pierwotnej',
    2: 'Korekta skutkująca w dacie wystawienia faktury korygującej',
    3: 'Korekta skutkująca w innej dacie',
  };
  const PAYMENT_FORM = {
    1: 'Gotówka', 2: 'Karta', 3: 'Bon', 4: 'Czek', 5: 'Kredyt', 6: 'Przelew', 7: 'Płatność mobilna',
  };
  const ROLE = {
    1: 'Faktor',
    2: 'Odbiorca',
    3: 'Podmiot pierwotny',
    4: 'Dodatkowy nabywca',
    5: 'Wystawca faktury',
    6: 'Dokonujący płatności',
    7: 'JST – wystawca',
    8: 'JST – odbiorca',
    9: 'Członek grupy VAT – wystawca',
    10: 'Członek grupy VAT – odbiorca',
    11: 'Pracownik',
  };
  const RATE = {
    '0 KR': '0% (kraj)',
    '0 WDT': '0% WDT',
    '0 EX': '0% eksport',
    zw: 'zw.',
    oo: 'o.o.',
    'np I': 'np.',
    'np II': 'np. (art. 100)',
  };
  const rate = (v) => (RATE[v] ? t(RATE[v]) : /^\d+(\.\d+)?$/.test(v) ? `${v}%` : v);
  const kindLabel = (code) => (INVOICE_KIND[code] ? t(INVOICE_KIND[code]) : code);
  const paymentFormLabel = (p) =>
    is1(p, 'PlatnoscInna')
      ? txt(p, 'OpisPlatnosci')
      : PAYMENT_FORM[txt(p, 'FormaPlatnosci')] ? t(PAYMENT_FORM[txt(p, 'FormaPlatnosci')]) : txt(p, 'FormaPlatnosci');

  // [net field, VAT field, VAT-in-PLN field, label]
  const VAT_ROWS = [
    ['P_13_1', 'P_14_1', 'P_14_1W', '23% lub 22%'],
    ['P_13_2', 'P_14_2', 'P_14_2W', '8% lub 7%'],
    ['P_13_3', 'P_14_3', 'P_14_3W', '5%'],
    ['P_13_4', 'P_14_4', 'P_14_4W', '4% lub 3% (ryczałt taxi)'],
    ['P_13_5', 'P_14_5', null, 'Procedura szczególna (OSS)'],
    ['P_13_6_1', null, null, '0% – dostawa krajowa'],
    ['P_13_6_2', null, null, '0% – WDT'],
    ['P_13_6_3', null, null, '0% – eksport'],
    ['P_13_7', null, null, 'Zwolnione'],
    ['P_13_8', null, null, 'Niepodlegające – poza krajem'],
    ['P_13_9', null, null, 'Niepodlegające – usługi z art. 100 ust. 1 pkt 4'],
    ['P_13_10', null, null, 'Odwrotne obciążenie'],
    ['P_13_11', null, null, 'Procedura marży'],
  ];

  // Friendly labels for the generic renderer (fallback is the XML tag name).
  const LABELS = {
    Rozliczenie: 'Rozliczenie', Obciazenia: 'Obciążenie', Odliczenia: 'Odliczenie', Kwota: 'Kwota',
    Powod: 'Powód', SumaObciazen: 'Suma obciążeń', SumaOdliczen: 'Suma odliczeń', DoZaplaty: 'Do zapłaty',
    DoRozliczenia: 'Do rozliczenia', WarunkiTransakcji: 'Warunki transakcji', Umowy: 'Umowa',
    Zamowienia: 'Zamówienie', DataUmowy: 'Data umowy', NrUmowy: 'Nr umowy', DataZamowienia: 'Data zamówienia',
    NrZamowienia: 'Nr zamówienia', NrPartiiTowaru: 'Nr partii towaru', WarunkiDostawy: 'Warunki dostawy (Incoterms)',
    KursUmowny: 'Kurs umowny', WalutaUmowna: 'Waluta umowna', Transport: 'Transport',
    RodzajTransportu: 'Rodzaj transportu', Przewoznik: 'Przewoźnik', NrZleceniaTransportu: 'Nr zlecenia transportu',
    OpisLadunku: 'Opis ładunku', JednostkaOpakowania: 'Jednostka opakowania', DataGodzRozpTransportu: 'Rozpoczęcie transportu',
    DataGodzZakTransportu: 'Zakończenie transportu', WysylkaZ: 'Wysyłka z', WysylkaDo: 'Wysyłka do',
    WysylkaPrzez: 'Wysyłka przez', PodmiotPosredniczacy: 'Podmiot pośredniczący', ZaliczkaCzesciowa: 'Zaliczka częściowa',
    P_6Z: 'Data otrzymania zapłaty', P_15Z: 'Kwota zapłaty', KursWalutyZW: 'Kurs waluty',
    FakturaZaliczkowa: 'Faktura zaliczkowa', NrKSeFFaZaliczkowej: 'Nr KSeF faktury zaliczkowej',
    NrFaZaliczkowej: 'Nr faktury zaliczkowej', NrKSeFZN: 'Faktura zaliczkowa spoza KSeF', ZwrotAkcyzy: 'Zwrot akcyzy',
    FP: 'Faktura do paragonu', TP: 'Powiązania między nabywcą a dostawcą', Podmiot1K: 'Dane sprzedawcy na fakturze korygowanej',
    Podmiot2K: 'Dane nabywcy na fakturze korygowanej', DaneIdentyfikacyjne: 'Dane identyfikacyjne', Adres: 'Adres',
    NIP: 'NIP', Nazwa: 'Nazwa', KodKraju: 'Kraj', AdresL1: 'Adres', AdresL2: 'Adres (cd.)', KodUE: 'Kod kraju UE',
    NrVatUE: 'Nr VAT UE', NrID: 'Identyfikator', BrakID: 'Brak identyfikatora', IDNabywcy: 'ID nabywcy',
    Zalacznik: 'Załącznik', BlokDanych: 'Blok danych', ZNaglowek: 'Nagłówek', MetaDane: 'Metadane', ZKlucz: 'Klucz',
    ZWartosc: 'Wartość', Tekst: 'Tekst', Akapit: 'Akapit', Tabela: 'Tabela', TMetaDane: 'Metadane tabeli',
    TKlucz: 'Klucz', TWartosc: 'Wartość', Opis: 'Opis', TNaglowek: 'Nagłówek tabeli', Kol: 'Kolumna',
    NKom: 'Nagłówek', Wiersz: 'Wiersz', WKom: 'Komórka', Suma: 'Suma', SKom: 'Suma kolumny',
    OkresFaKorygowanej: 'Okres faktury korygowanej', NrFaKorygowany: 'Poprawny numer faktury korygowanej',
    P_15ZK: 'Kwota przed korektą (zaliczka)', KursWalutyZK: 'Kurs waluty przed korektą',
    PodmiotUpowazniony: 'Podmiot upoważniony', RolaPU: 'Rola', EmailPU: 'E-mail', TelefonPU: 'Telefon',
  };
  const label = (tag) => (LABELS[tag] ? t(LABELS[tag]) : tag);

  // ---------- Generic renderer for anything not handled explicitly ----------
  function generic(el) {
    const children = kids(el);
    if (!children.length) return h('span', null, el.textContent.trim());
    return h(
      'dl',
      { class: 'kv generic' },
      children.map((c) => [h('dt', null, label(c.localName)), h('dd', null, generic(c))])
    );
  }

  // ---------- Section builders ----------
  const section = (title, ...content) => h('section', { class: 'inv-section' }, h('h3', null, title), content);
  const kv = (pairs) => {
    const rows = pairs.filter(([, v]) => v !== '' && v !== null && v !== undefined && !(Array.isArray(v) && !v.length));
    if (!rows.length) return null;
    return h('dl', { class: 'kv' }, rows.map(([k, v]) => [h('dt', null, k), h('dd', null, v)]));
  };

  function partyIds(ids) {
    if (!ids) return [];
    const out = [];
    if (txt(ids, 'NIP')) out.push([t('NIP'), txt(ids, 'NIP')]);
    if (txt(ids, 'NrVatUE')) out.push([t('Nr VAT UE'), `${txt(ids, 'KodUE')}${txt(ids, 'NrVatUE')}`]);
    if (txt(ids, 'NrID')) out.push([t('Identyfikator podatkowy'), `${txt(ids, 'KodKraju')} ${txt(ids, 'NrID')}`.trim()]);
    if (is1(ids, 'BrakID')) out.push([t('Identyfikator'), t('brak')]);
    if (txt(ids, 'IDWew')) out.push([t('Identyfikator wewnętrzny'), txt(ids, 'IDWew')]);
    return out;
  }

  function address(a) {
    if (!a) return '';
    const lines = [txt(a, 'AdresL1'), txt(a, 'AdresL2')].filter(Boolean);
    const cc = txt(a, 'KodKraju');
    if (cc && (cc !== 'PL' || I18n.mode !== 'pl')) lines.push(cc);
    if (txt(a, 'GLN')) lines.push(`GLN: ${txt(a, 'GLN')}`);
    return lines.length ? h('span', { class: 'multiline' }, lines.join('\n')) : '';
  }

  function party(el, title) {
    if (!el) return null;
    const ids = kid(el, 'DaneIdentyfikacyjne');
    const contacts = kids(el, 'DaneKontaktowe').flatMap((c) =>
      [txt(c, 'Email'), txt(c, 'Telefon')].filter(Boolean)
    );
    let roleLabel = '';
    if (txt(el, 'Rola')) roleLabel = ROLE[txt(el, 'Rola')] ? t(ROLE[txt(el, 'Rola')]) : `${t('Rola')} ${txt(el, 'Rola')}`;
    if (is1(el, 'RolaInna')) roleLabel = txt(el, 'OpisRoli') || t('Inna rola');
    if (txt(el, 'RolaPU')) roleLabel = `${t('Rola')} ${txt(el, 'RolaPU')}`;

    const flags = [];
    if (is1(el, 'JST')) flags.push(t('Jednostka podrzędna JST'));
    if (is1(el, 'GV')) flags.push(t('Członek grupy VAT'));

    return h(
      'div',
      { class: 'party' },
      h('h4', null, title),
      h('p', { class: 'party-name' }, txt(ids, 'Nazwa') || '—'),
      kv([
        ...partyIds(ids),
        [t('Prefiks VAT'), txt(el, 'PrefiksPodatnika')],
        [t('EORI'), txt(el, 'NrEORI')],
        [t('Adres'), address(kid(el, 'Adres'))],
        [t('Adres korespondencyjny'), address(kid(el, 'AdresKoresp'))],
        [t('Kontakt'), contacts.join(', ')],
        [t('Nr klienta'), txt(el, 'NrKlienta')],
        [t('ID nabywcy'), txt(el, 'IDNabywcy')],
        [t('Rola'), roleLabel],
        [t('Udział'), txt(el, 'Udzial') ? `${txt(el, 'Udzial')}%` : ''],
        [t('Uwagi'), flags.join(', ')],
      ])
    );
  }

  // Line items: works for FaWiersz (suffix '') and ZamowienieWiersz (suffix 'Z').
  function lineTable(rows, currency, z = '') {
    if (!rows.length) return null;
    const f = (r, n) => txt(r, n + z);
    const has = (n) => rows.some((r) => f(r, n) !== '');
    const netValueField = z ? 'P_11Netto' : 'P_11';
    const cols = [
      { head: t('Lp.'), cls: 'num', cell: (r, i) => txt(r, z ? 'NrWierszaZam' : 'NrWierszaFa') || i + 1 },
      { head: t('Nazwa towaru/usługi'), cls: 'name', cell: (r) => lineName(r, z) },
      has('P_8B') && { head: t('Ilość'), cls: 'num', cell: (r) => qty(f(r, 'P_8B')) },
      has('P_8A') && { head: t('J.m.'), cell: (r) => f(r, 'P_8A') },
      has('P_9A') && { head: t('Cena netto'), cls: 'num', cell: (r) => money(f(r, 'P_9A')) },
      has('P_9B') && { head: t('Cena brutto'), cls: 'num', cell: (r) => money(f(r, 'P_9B')) },
      has('P_10') && { head: t('Rabat'), cls: 'num', cell: (r) => money(f(r, 'P_10')) },
      has('P_12') && {
        head: t('VAT'),
        cls: 'num',
        cell: (r) => (txt(r, 'P_12_XII') ? `${txt(r, 'P_12_XII')}% (OSS)` : rate(f(r, 'P_12'))),
      },
      rows.some((r) => txt(r, netValueField) !== '') && {
        head: t('Wartość netto'), cls: 'num', cell: (r) => money(txt(r, netValueField)),
      },
      has('P_11Vat') && { head: t('Kwota VAT'), cls: 'num', cell: (r) => money(f(r, 'P_11Vat')) },
      has('P_11A') && { head: t('Wartość brutto'), cls: 'num', cell: (r) => money(f(r, 'P_11A')) },
    ].filter(Boolean);

    return h(
      'div',
      { class: 'table-wrap' },
      h(
        'table',
        { class: 'lines' },
        h('caption', { class: 'sr-only' }, t('Pozycje faktury ({0})', currency)),
        h('thead', null, h('tr', null, cols.map((c) => h('th', { class: c.cls, scope: 'col' }, c.head)))),
        h(
          'tbody',
          null,
          rows.map((r, i) =>
            h(
              'tr',
              { class: is1(r, 'StanPrzed' + z) ? 'before' : null },
              cols.map((c) => h('td', { class: c.cls }, c.cell(r, i)))
            )
          )
        )
      )
    );
  }

  function lineName(r, z) {
    const meta = [
      [t('Indeks'), txt(r, 'Indeks' + z)],
      ['GTIN', txt(r, 'GTIN' + z)],
      ['PKWiU', txt(r, 'PKWiU' + z)],
      ['CN', txt(r, 'CN' + z)],
      ['PKOB', txt(r, 'PKOB' + z)],
      ['GTU', txt(r, 'GTU' + z)],
      [t('Procedura'), txt(r, 'Procedura' + z)],
      [t('Data dostawy'), date(txt(r, 'P_6A'))],
      [t('Kurs waluty'), txt(r, 'KursWaluty')],
      [t('Akcyza'), money(txt(r, 'KwotaAkcyzy' + z))],
      ['UU_ID', txt(r, 'UU_ID' + z)],
    ].filter(([, v]) => v);
    return [
      is1(r, 'StanPrzed' + z) ? h('span', { class: 'badge warn' }, t('stan przed korektą')) : null,
      h('span', null, txt(r, 'P_7' + z) || '—'),
      is1(r, 'P_12_Zal_15' + z) ? h('span', { class: 'badge' }, t('zał. 15')) : null,
      meta.length ? h('small', { class: 'line-meta' }, meta.map(([k, v]) => `${k}: ${v}`).join(' · ')) : null,
    ];
  }

  function vatSummary(fa, currency) {
    const rows = VAT_ROWS.filter(([net, vat]) => txt(fa, net) !== '' || (vat && txt(fa, vat) !== ''));
    const showPln = rows.some(([, , w]) => w && txt(fa, w) !== '');
    const body = rows.map(([net, vat, w, rowLabel]) => {
      const n = num(txt(fa, net)) || 0;
      const v = vat ? num(txt(fa, vat)) || 0 : 0;
      return h(
        'tr',
        null,
        h('th', { scope: 'row' }, t(rowLabel)),
        h('td', { class: 'num' }, money(txt(fa, net) || '0')),
        h('td', { class: 'num' }, vat ? money(txt(fa, vat) || '0') : '—'),
        showPln ? h('td', { class: 'num' }, w && txt(fa, w) ? money(txt(fa, w)) : '—') : null,
        h('td', { class: 'num' }, money(String(Math.round((n + v) * 100) / 100)))
      );
    });
    return h(
      'div',
      { class: 'table-wrap' },
      h(
        'table',
        { class: 'vat' },
        h(
          'thead',
          null,
          h(
            'tr',
            null,
            h('th', { scope: 'col' }, t('Stawka')),
            h('th', { class: 'num', scope: 'col' }, t('Netto ({0})', currency)),
            h('th', { class: 'num', scope: 'col' }, t('VAT ({0})', currency)),
            showPln ? h('th', { class: 'num', scope: 'col' }, t('VAT (PLN)')) : null,
            h('th', { class: 'num', scope: 'col' }, t('Brutto ({0})', currency))
          )
        ),
        h('tbody', null, body),
        h(
          'tfoot',
          null,
          h(
            'tr',
            null,
            h('th', { scope: 'row', colspan: showPln ? 4 : 3 }, t('Kwota należności ogółem')),
            h('td', { class: 'num total' }, `${money(txt(fa, 'P_15'))} ${currency}`)
          )
        )
      )
    );
  }

  function annotations(a) {
    if (!a) return h('p', { class: 'muted' }, t('Brak adnotacji w pliku.'));
    const items = [];
    if (is1(a, 'P_16')) items.push(t('Metoda kasowa'));
    if (is1(a, 'P_17')) items.push(t('Samofakturowanie'));
    if (is1(a, 'P_18')) items.push(t('Odwrotne obciążenie'));
    if (is1(a, 'P_18A')) items.push(t('Mechanizm podzielonej płatności'));
    const zw = kid(a, 'Zwolnienie');
    if (is1(zw, 'P_19')) {
      const basis = txt(zw, 'P_19A') || txt(zw, 'P_19B') || txt(zw, 'P_19C');
      items.push(basis ? t('Zwolnienie z VAT – podstawa: {0}', basis) : t('Zwolnienie z VAT'));
    }
    if (is1(a, 'NoweSrodkiTransportu/P_22')) items.push(t('Wewnątrzwspólnotowa dostawa nowych środków transportu'));
    if (is1(a, 'P_23')) items.push(t('Procedura uproszczona – transakcja trójstronna (WE)'));
    const pm = kid(a, 'PMarzy');
    if (is1(pm, 'P_PMarzy')) {
      const kind =
        (is1(pm, 'P_PMarzy_2') && 'biura podróży') ||
        (is1(pm, 'P_PMarzy_3_1') && 'towary używane') ||
        (is1(pm, 'P_PMarzy_3_2') && 'dzieła sztuki') ||
        (is1(pm, 'P_PMarzy_3_3') && 'przedmioty kolekcjonerskie i antyki') ||
        '';
      items.push(kind ? `${t('Procedura marży')} – ${t(kind)}` : t('Procedura marży'));
    }
    return items.length
      ? h('ul', { class: 'tags' }, items.map((i) => h('li', null, i)))
      : h('p', { class: 'muted' }, t('Brak szczególnych adnotacji.'));
  }

  function bankAccounts(list, title) {
    return list.map((rb) =>
      kv([
        [title, h('span', { class: 'mono' }, account(txt(rb, 'NrRB')))],
        [t('SWIFT'), txt(rb, 'SWIFT')],
        [t('Bank'), txt(rb, 'NazwaBanku')],
        [t('Opis rachunku'), txt(rb, 'OpisRachunku')],
        [t('Rachunek własny banku'), is1(rb, 'RachunekWlasnyBanku') ? t('tak') : ''],
      ])
    );
  }

  function payment(p, currency) {
    if (!p) return null;
    const terms = kids(p, 'TerminPlatnosci').map((tp) => {
      const d = txt(tp, 'Termin');
      const opis = kid(tp, 'TerminOpis');
      const desc = opis ? [txt(opis, 'Ilosc'), txt(opis, 'Jednostka'), txt(opis, 'ZdarzeniePoczatkowe')].filter(Boolean).join(' ') : '';
      return [date(d), desc].filter(Boolean).join(' – ');
    });
    const partial = kids(p, 'ZaplataCzesciowa').map(
      (z) => `${money(txt(z, 'KwotaZaplatyCzesciowej'))} ${currency} – ${date(txt(z, 'DataZaplatyCzesciowej'))}`
    );
    const skonto = kid(p, 'Skonto');
    return section(
      t('Płatność'),
      kv([
        [t('Status'), is1(p, 'Zaplacono') ? h('span', { class: 'badge ok' }, `${t('Zapłacono')} ${date(txt(p, 'DataZaplaty'))}`) : ''],
        [t('Zapłaty częściowe'), partial.length ? h('span', { class: 'multiline' }, partial.join('\n')) : ''],
        [t('Termin płatności'), terms.length ? h('span', { class: 'multiline' }, terms.join('\n')) : ''],
        [t('Forma płatności'), paymentFormLabel(p)],
        [t('Skonto'), skonto ? `${txt(skonto, 'WysokoscSkonta')} – ${txt(skonto, 'WarunkiSkonta')}` : ''],
        [t('Link do płatności'), txt(p, 'LinkDoPlatnosci')],
        [t('Identyfikator płatności KSeF'), txt(p, 'IPKSeF')],
      ]),
      bankAccounts(kids(p, 'RachunekBankowy'), t('Rachunek bankowy')),
      bankAccounts(kids(p, 'RachunekBankowyFaktora'), t('Rachunek faktora'))
    );
  }

  function correction(fa) {
    const kind = txt(fa, 'RodzajFaktury');
    if (!kind.startsWith('KOR') && !kid(fa, 'DaneFaKorygowanej')) return null;
    const corrected = kids(fa, 'DaneFaKorygowanej').map((d) =>
      kv([
        [t('Numer faktury korygowanej'), txt(d, 'NrFaKorygowanej')],
        [t('Data wystawienia'), date(txt(d, 'DataWystFaKorygowanej'))],
        [t('Numer KSeF'), is1(d, 'NrKSeF') ? h('span', { class: 'mono' }, txt(d, 'NrKSeFFaKorygowanej')) : t('faktura spoza KSeF')],
      ])
    );
    const ct = CORRECTION_TYPE[txt(fa, 'TypKorekty')];
    return section(
      t('Dane korekty'),
      kv([
        [t('Przyczyna korekty'), txt(fa, 'PrzyczynaKorekty')],
        [t('Typ korekty'), ct ? t(ct) : txt(fa, 'TypKorekty')],
        [t('Okres faktury korygowanej'), txt(fa, 'OkresFaKorygowanej')],
        [t('Poprawny numer faktury korygowanej'), txt(fa, 'NrFaKorygowany')],
      ]),
      corrected
    );
  }

  // ---------- KSeF verification QR code (KOD I) ----------
  // Spec: https://ksef.podatki.gov.pl/informacje-ogolne-ksef-20/kody-weryfikujace-qr/
  // URL: {host}/invoice/{seller NIP}/{P_1 as DD-MM-RRRR}/{SHA-256 of the XML file, Base64URL}
  const QR_HOSTS = {
    prod: 'https://qr.ksef.mf.gov.pl',
    demo: 'https://qr-demo.ksef.mf.gov.pl',
    test: 'https://qr-test.ksef.mf.gov.pl',
  };
  const KSEF_NUMBER_RE = /^\d{10}-\d{8}-[0-9A-F]{12}-[0-9A-F]{2}$/i;

  function verificationUrl(sellerNip, issueDate, sha256, env = 'prod') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(issueDate || '');
    if (!sellerNip || !m || !sha256) return '';
    return `${QR_HOSTS[env] || QR_HOSTS.prod}/invoice/${sellerNip}/${m[3]}-${m[2]}-${m[1]}/${sha256}`;
  }

  // The QR controls are page chrome (not printed), so they use ui(); the printed label is language-neutral.
  function qrBox(root, fa, meta) {
    const nip = txt(root, 'Podmiot1/DaneIdentyfikacyjne/NIP');
    const p1 = txt(fa, 'P_1');
    if (!nip || !p1) return null;
    if (!meta.sha256 || typeof QrCode === 'undefined') {
      return h('div', { class: 'qr-box' }, h('p', { class: 'muted small' }, ui('Kod QR KSeF niedostępny – przeglądarka nie udostępnia funkcji SHA-256 (wymagane HTTPS).')));
    }

    const state = { env: meta.qrEnv || 'prod', ksef: meta.ksefNumber || '' };
    const codeHolder = h('div', { class: 'qr-code' });
    const caption = h('figcaption', { class: 'qr-label mono' });
    const link = h('a', { class: 'qr-link', target: '_blank', rel: 'noopener noreferrer' }, ui('Sprawdź fakturę w KSeF ↗'));
    const warn = h('p', { class: 'qr-warn small', hidden: true }, ui('Nieprawidłowy format numeru KSeF – pod kodem pokazano „OFFLINE”.'));
    const ksefInput = h('input', {
      type: 'text', class: 'qr-input mono', value: state.ksef, spellcheck: 'false', autocomplete: 'off',
      placeholder: '1234567890-20260101-XXXXXXXXXXXX-XX', 'aria-label': ui('Numer KSeF faktury'),
    });
    const envSelect = h(
      'select',
      { class: 'qr-env', 'aria-label': ui('Środowisko KSeF') },
      h('option', { value: 'prod' }, ui('Produkcyjne')),
      h('option', { value: 'demo' }, ui('Demo')),
      h('option', { value: 'test' }, ui('Testowe'))
    );
    envSelect.value = state.env;

    function update() {
      const url = verificationUrl(nip, p1, meta.sha256, state.env);
      const ksef = state.ksef.trim().toUpperCase();
      const valid = KSEF_NUMBER_RE.test(ksef);
      warn.hidden = !ksef || valid;
      caption.textContent = valid ? ksef : 'OFFLINE';
      meta.ksefNumber = valid ? ksef : ''; // shared with exports and re-renders
      meta.qrEnv = state.env;
      link.setAttribute('href', url);
      codeHolder.replaceChildren(QrCode.toSvgElement(QrCode.encodeText(url, 'M'), { border: 4, title: url }));
    }
    ksefInput.addEventListener('input', () => {
      state.ksef = ksefInput.value;
      update();
    });
    envSelect.addEventListener('change', () => {
      state.env = envSelect.value;
      update();
    });
    update();

    return h(
      'div',
      { class: 'qr-box' },
      h('figure', { class: 'qr-figure' }, codeHolder, caption),
      h(
        'div',
        { class: 'qr-controls no-print' },
        h('label', null, h('span', null, ui('Numer KSeF')), ksefInput),
        warn,
        h('label', null, h('span', null, ui('Środowisko')), envSelect),
        link,
        h('p', { class: 'muted small' }, ui('Kod I (weryfikacja faktury) zgodny ze specyfikacją MF. Jest poprawny tylko dla dokładnie tego pliku XML, który trafił do KSeF.'))
      )
    );
  }

  const HANDLED_FA = new Set([
    'KodWaluty', 'P_1', 'P_1M', 'P_2', 'WZ', 'P_6', 'OkresFa', 'P_15', 'KursWalutyZ', 'Adnotacje', 'RodzajFaktury',
    'PrzyczynaKorekty', 'TypKorekty', 'DaneFaKorygowanej', 'OkresFaKorygowanej', 'NrFaKorygowany', 'FaWiersz',
    'Platnosc', 'DodatkowyOpis', 'Zamowienie',
  ]);
  const isVatField = (n) => /^P_1[34]_/.test(n);

  // ---------- Public API ----------
  /** Parse XML text. Returns { ok, error?, doc, root, version }. */
  function parse(xmlText) {
    const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    const err = doc.getElementsByTagName('parsererror')[0];
    if (err) return { ok: false, error: ui('Plik nie jest poprawnym dokumentem XML.') };
    const root = doc.documentElement;
    if (root.localName !== 'Faktura') {
      const hint = root.localName === 'Potwierdzenie' ? ui(' Wygląda na UPO (urzędowe poświadczenie odbioru), a nie na fakturę.') : '';
      return { ok: false, error: ui('To nie jest faktura ustrukturyzowana KSeF (główny element: <{0}>).', root.localName) + hint };
    }
    const code = at(root, 'Naglowek/KodFormularza');
    const version = code ? code.getAttribute('kodSystemowy') || '' : '';
    return { ok: true, doc, root, version, namespace: root.namespaceURI || '' };
  }

  /** Render a parsed invoice into an <article>. meta: { fileName, ksefNumber, sha256 } */
  function render(parsed, meta = {}) {
    const root = parsed.root;
    const fa = kid(root, 'Fa');
    const currency = txt(fa, 'KodWaluty') || 'PLN';
    const kind = txt(fa, 'RodzajFaktury');
    const okres = kid(fa, 'OkresFa');

    const versionNote =
      parsed.version && !/FA \((2|3)\)/.test(parsed.version)
        ? h('p', { class: 'notice' }, t('Nieznana wersja schematu ({0}). Część danych może być pokazana w formie surowej.', parsed.version))
        : null;

    const extraFa = kids(fa).filter((c) => !HANDLED_FA.has(c.localName) && !isVatField(c.localName));
    const extraRoot = kids(root).filter((c) =>
      !['Naglowek', 'Podmiot1', 'Podmiot2', 'Podmiot3', 'PodmiotUpowazniony', 'Fa', 'Stopka', 'Zalacznik'].includes(c.localName));

    const opisy = kids(fa, 'DodatkowyOpis');
    const stopka = kid(root, 'Stopka');
    const rejestry = kid(stopka, 'Rejestry');
    const zamowienie = kid(fa, 'Zamowienie');

    return h(
      'article',
      { class: 'invoice', lang: I18n.mode === 'pl' ? 'pl' : 'en' },
      h(
        'header',
        { class: 'inv-head' },
        h(
          'div',
          null,
          h('p', { class: 'inv-kind' }, kindLabel(kind) || t('Faktura')),
          h('h2', null, `${t('Nr')} ${txt(fa, 'P_2') || '—'}`),
          meta.ksefNumber ? h('p', { class: 'mono ksef-no' }, `${t('Numer KSeF')}: ${meta.ksefNumber}`) : null
        ),
        kv([
          [t('Data wystawienia'), date(txt(fa, 'P_1'))],
          [t('Miejsce wystawienia'), txt(fa, 'P_1M')],
          [t('Data dostawy / wykonania'), date(txt(fa, 'P_6'))],
          [t('Okres'), okres ? `${date(txt(okres, 'P_6_Od'))} – ${date(txt(okres, 'P_6_Do'))}` : ''],
          [t('Waluta'), currency],
          [t('Kurs waluty'), txt(fa, 'KursWalutyZ')],
          [t('Nr WZ'), kids(fa, 'WZ').map((w) => w.textContent.trim()).join(', ')],
        ]),
        qrBox(root, fa, meta)
      ),
      versionNote,
      h(
        'div',
        { class: 'parties' },
        party(kid(root, 'Podmiot1'), t('Sprzedawca')),
        party(kid(root, 'Podmiot2'), t('Nabywca')),
        kids(root, 'Podmiot3').map((p) => party(p, t('Podmiot trzeci'))),
        party(kid(root, 'PodmiotUpowazniony'), t('Podmiot upoważniony'))
      ),
      correction(fa),
      section(t('Pozycje'), lineTable(kids(fa, 'FaWiersz'), currency) || h('p', { class: 'muted' }, t('Faktura nie zawiera pozycji.'))),
      zamowienie
        ? section(
            t('Zamówienie (faktura zaliczkowa)'),
            kv([[t('Wartość zamówienia'), `${money(txt(zamowienie, 'WartoscZamowienia'))} ${currency}`]]),
            lineTable(kids(zamowienie, 'ZamowienieWiersz'), currency, 'Z')
          )
        : null,
      section(t('Podsumowanie VAT'), vatSummary(fa, currency)),
      section(t('Adnotacje'), annotations(kid(fa, 'Adnotacje'))),
      payment(kid(fa, 'Platnosc'), currency),
      opisy.length ? section(t('Dodatkowe informacje'), kv(opisy.map((o) => [txt(o, 'Klucz'), txt(o, 'Wartosc')]))) : null,
      extraFa.length
        ? section(t('Pozostałe dane faktury'), h('dl', { class: 'kv generic' }, extraFa.map((c) => [h('dt', null, label(c.localName)), h('dd', null, generic(c))])))
        : null,
      kids(root, 'Zalacznik').map((z) => section(t('Załącznik'), generic(z))),
      extraRoot.length ? section(t('Inne elementy'), extraRoot.map(generic)) : null,
      stopka
        ? section(
            t('Stopka'),
            kids(stopka, 'Informacje').map((i) => h('p', { class: 'multiline' }, txt(i, 'StopkaFaktury'))),
            kv([
              [t('Pełna nazwa'), txt(rejestry, 'PelnaNazwa')],
              ['KRS', txt(rejestry, 'KRS')],
              ['REGON', txt(rejestry, 'REGON')],
              ['BDO', txt(rejestry, 'BDO')],
            ])
          )
        : null,
      h(
        'footer',
        { class: 'inv-tech' },
        kv([
          [t('Plik'), meta.fileName || ''],
          [t('Schemat'), parsed.version],
          [t('Wytworzono'), date(txt(root, 'Naglowek/DataWytworzeniaFa'))],
          [t('System'), txt(root, 'Naglowek/SystemInfo')],
          [t('SHA-256 pliku'), meta.sha256 ? h('span', { class: 'mono' }, meta.sha256) : ''],
        ]),
        h('p', { class: 'muted small' }, t('Wizualizacja przygotowana w przeglądarce na podstawie pliku XML. Nie jest dokumentem urzędowym – wiążąca jest faktura w KSeF.'))
      )
    );
  }

  /**
   * Flat data for exports. Amounts are Numbers (or null when absent), dates are 'YYYY-MM-DD' strings.
   * Text values follow the current invoice language. Returns { invoice: {...}, lines: [{...}] }
   */
  function extract(parsed, meta = {}) {
    const root = parsed.root;
    const fa = kid(root, 'Fa');
    const n = (v) => (v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
    const sumFields = (re) => {
      const vals = kids(fa).filter((c) => re.test(c.localName)).map((c) => Number(c.textContent.trim())).filter(Number.isFinite);
      return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) * 100) / 100 : null;
    };
    const buyerIds = kid(kid(root, 'Podmiot2'), 'DaneIdentyfikacyjne');
    const buyerId =
      txt(buyerIds, 'NIP') ||
      (txt(buyerIds, 'NrVatUE') ? `${txt(buyerIds, 'KodUE')}${txt(buyerIds, 'NrVatUE')}` : '') ||
      (txt(buyerIds, 'NrID') ? `${txt(buyerIds, 'KodKraju')} ${txt(buyerIds, 'NrID')}`.trim() : '');
    const p = kid(fa, 'Platnosc');
    const okres = kid(fa, 'OkresFa');
    const currency = txt(fa, 'KodWaluty') || 'PLN';
    const fileName = meta.fileName || '';
    const number = txt(fa, 'P_2');
    const sellerNip = txt(root, 'Podmiot1/DaneIdentyfikacyjne/NIP');
    const yesNo = (b) => (b ? t('tak') : t('nie'));

    const invoice = {
      fileName,
      ksefNumber: meta.ksefNumber || '',
      kind: txt(fa, 'RodzajFaktury'),
      kindLabel: kindLabel(txt(fa, 'RodzajFaktury')),
      number,
      issueDate: txt(fa, 'P_1'),
      saleDate: txt(fa, 'P_6') || txt(okres, 'P_6_Do'),
      sellerNip,
      sellerName: txt(root, 'Podmiot1/DaneIdentyfikacyjne/Nazwa'),
      buyerId,
      buyerName: txt(buyerIds, 'Nazwa'),
      currency,
      net: sumFields(/^P_13_/),
      vat: sumFields(/^P_14_\d+(_\d+)?$/),
      gross: n(txt(fa, 'P_15')),
      vatPln: sumFields(/^P_14_\d+W$/),
      exchangeRate: n(txt(fa, 'KursWalutyZ')),
      dueDate: txt(p, 'TerminPlatnosci/Termin'),
      paymentForm: paymentFormLabel(p),
      paid: yesNo(is1(p, 'Zaplacono')),
      paymentDate: txt(p, 'DataZaplaty'),
      bankAccount: txt(p, 'RachunekBankowy/NrRB'),
      splitPayment: yesNo(is1(fa, 'Adnotacje/P_18A')),
      correctedNumber: kids(fa, 'DaneFaKorygowanej').map((d) => txt(d, 'NrFaKorygowanej')).join(', '),
      correctionReason: txt(fa, 'PrzyczynaKorekty'),
      sha256: meta.sha256 || '',
      verificationUrl: verificationUrl(sellerNip, txt(fa, 'P_1'), meta.sha256 || ''),
    };

    const lines = kids(fa, 'FaWiersz').map((r, i) => ({
      fileName,
      number,
      lp: n(txt(r, 'NrWierszaFa')) ?? i + 1,
      name: txt(r, 'P_7'),
      index: txt(r, 'Indeks'),
      gtin: txt(r, 'GTIN'),
      pkwiu: txt(r, 'PKWiU'),
      cn: txt(r, 'CN'),
      gtu: txt(r, 'GTU'),
      quantity: n(txt(r, 'P_8B')),
      unit: txt(r, 'P_8A'),
      unitNet: n(txt(r, 'P_9A')),
      unitGross: n(txt(r, 'P_9B')),
      discount: n(txt(r, 'P_10')),
      rate: txt(r, 'P_12_XII') ? `${txt(r, 'P_12_XII')}% (OSS)` : rate(txt(r, 'P_12')),
      netValue: n(txt(r, 'P_11')),
      grossValue: n(txt(r, 'P_11A')),
      currency,
      beforeCorrection: is1(r, 'StanPrzed') ? t('tak') : '',
    }));

    return { invoice, lines };
  }

  /** Try to find a KSeF number in a file name, e.g. 1234567890-20260101-0A1B2C3D4E5F-7A.xml */
  function ksefNumberFromName(name) {
    const m = /(\d{10}-\d{8}-[0-9A-F]{12}-[0-9A-F]{2})/i.exec(name || '');
    return m ? m[1].toUpperCase() : '';
  }

  return { parse, render, extract, ksefNumberFromName, verificationUrl, h };
})();
