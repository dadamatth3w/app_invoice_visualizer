/*
 * Translations. Keys are the Polish source strings used in the code.
 *  - I18n.t(key, ...args): invoice content, follows I18n.mode: 'pl' | 'en' | 'en-pl' (bilingual "English / Polski")
 *  - I18n.ui(key, ...args): page chrome, follows the page language (<html lang>), never bilingual
 * Placeholders {0}, {1}… are replaced with args. Missing translations fall back to Polish.
 */
'use strict';

const I18n = (() => {
  const EN = {
    // Invoice kinds
    'Faktura': 'Invoice',
    'Faktura VAT': 'VAT invoice',
    'Faktura korygująca': 'Corrective invoice',
    'Faktura zaliczkowa': 'Advance invoice',
    'Faktura rozliczeniowa': 'Settlement invoice',
    'Faktura uproszczona': 'Simplified invoice',
    'Faktura korygująca fakturę zaliczkową': 'Correction of an advance invoice',
    'Faktura korygująca fakturę rozliczeniową': 'Correction of a settlement invoice',
    // Correction types
    'Korekta skutkująca w dacie ujęcia faktury pierwotnej': 'Correction effective on the date the original invoice was recorded',
    'Korekta skutkująca w dacie wystawienia faktury korygującej': 'Correction effective on the issue date of the corrective invoice',
    'Korekta skutkująca w innej dacie': 'Correction effective on another date',
    // Payment forms
    'Gotówka': 'Cash', 'Karta': 'Card', 'Bon': 'Voucher', 'Czek': 'Cheque', 'Kredyt': 'Credit',
    'Przelew': 'Bank transfer', 'Płatność mobilna': 'Mobile payment',
    // Third-party roles
    'Faktor': 'Factor', 'Odbiorca': 'Recipient', 'Podmiot pierwotny': 'Original entity',
    'Dodatkowy nabywca': 'Additional buyer', 'Wystawca faktury': 'Invoice issuer', 'Dokonujący płatności': 'Payer',
    'JST – wystawca': 'Local government unit – issuer', 'JST – odbiorca': 'Local government unit – recipient',
    'Członek grupy VAT – wystawca': 'VAT group member – issuer', 'Członek grupy VAT – odbiorca': 'VAT group member – recipient',
    'Pracownik': 'Employee', 'Inna rola': 'Other role',
    'GTIN': 'GTIN', 'PKWiU': 'PKWiU', 'CN': 'CN', 'GTU': 'GTU',
    // Rates
    '0% (kraj)': '0% (domestic)', '0% WDT': '0% intra-EU supply', '0% eksport': '0% export',
    'zw.': 'exempt', 'o.o.': 'reverse charge', 'np.': 'out of scope', 'np. (art. 100)': 'out of scope (art. 100)',
    // VAT summary rows
    '23% lub 22%': '23% or 22%', '8% lub 7%': '8% or 7%', '4% lub 3% (ryczałt taxi)': '4% or 3% (taxi flat rate)',
    'Procedura szczególna (OSS)': 'Special scheme (OSS)', '0% – dostawa krajowa': '0% – domestic supply',
    '0% – WDT': '0% – intra-EU supply', '0% – eksport': '0% – export', 'Zwolnione': 'Exempt',
    'Niepodlegające – poza krajem': 'Out of scope – outside Poland',
    'Niepodlegające – usługi z art. 100 ust. 1 pkt 4': 'Out of scope – services under art. 100(1)(4)',
    'Odwrotne obciążenie': 'Reverse charge', 'Procedura marży': 'Margin scheme',
    // Header / sections
    'Nr': 'No.', 'Data wystawienia': 'Issue date',
    'Miejsce wystawienia': 'Place of issue', 'Data dostawy / wykonania': 'Date of supply', 'Okres': 'Period',
    'Waluta': 'Currency', 'Kurs waluty': 'Exchange rate', 'Nr WZ': 'Delivery note no.',
    'Sprzedawca': 'Seller', 'Nabywca': 'Buyer', 'Podmiot trzeci': 'Third party', 'Podmiot upoważniony': 'Authorised entity',
    'Pozycje': 'Items', 'Faktura nie zawiera pozycji.': 'The invoice has no line items.',
    'Zamówienie (faktura zaliczkowa)': 'Order (advance invoice)', 'Wartość zamówienia': 'Order value',
    'Podsumowanie VAT': 'VAT summary', 'Adnotacje': 'Annotations', 'Dodatkowe informacje': 'Additional information',
    'Pozostałe dane faktury': 'Other invoice data', 'Załącznik': 'Attachment', 'Inne elementy': 'Other elements',
    'Stopka': 'Footer', 'Pełna nazwa': 'Full name', 'Plik': 'File', 'Schemat': 'Schema', 'Wytworzono': 'Generated',
    'System': 'System', 'SHA-256 pliku': 'File SHA-256',
    'Wizualizacja przygotowana w przeglądarce na podstawie pliku XML. Nie jest dokumentem urzędowym – wiążąca jest faktura w KSeF.':
      'Visualisation generated in the browser from the XML file. It is not an official document – the invoice stored in KSeF is binding.',
    'Nieznana wersja schematu ({0}). Część danych może być pokazana w formie surowej.':
      'Unknown schema version ({0}). Some data may be shown in raw form.',
    // Parties
    'NIP': 'Tax ID (NIP)', 'Nr VAT UE': 'EU VAT number', 'Identyfikator podatkowy': 'Tax identifier',
    'Identyfikator': 'Identifier', 'brak': 'none', 'Identyfikator wewnętrzny': 'Internal identifier',
    'Prefiks VAT': 'VAT prefix', 'EORI': 'EORI', 'Adres': 'Address', 'Adres korespondencyjny': 'Correspondence address',
    'Kontakt': 'Contact', 'Nr klienta': 'Customer no.', 'ID nabywcy': 'Buyer ID', 'Rola': 'Role', 'Udział': 'Share',
    'Uwagi': 'Notes', 'Jednostka podrzędna JST': 'Subordinate local government unit', 'Członek grupy VAT': 'VAT group member',
    // Line items
    'Lp.': 'No.', 'Nazwa towaru/usługi': 'Description', 'Ilość': 'Qty', 'J.m.': 'Unit', 'Cena netto': 'Unit price (net)',
    'Cena brutto': 'Unit price (gross)', 'Rabat': 'Discount', 'VAT': 'VAT', 'Wartość netto': 'Net amount',
    'Kwota VAT': 'VAT amount', 'Wartość brutto': 'Gross amount', 'Pozycje faktury ({0})': 'Invoice items ({0})',
    'Indeks': 'Index', 'Procedura': 'Procedure', 'Data dostawy': 'Delivery date', 'Akcyza': 'Excise',
    'stan przed korektą': 'before correction', 'zał. 15': 'annex 15',
    // VAT table
    'Stawka': 'Rate', 'Netto ({0})': 'Net ({0})', 'VAT ({0})': 'VAT ({0})', 'VAT (PLN)': 'VAT (PLN)',
    'Brutto ({0})': 'Gross ({0})', 'Kwota należności ogółem': 'Total amount due',
    // Annotations
    'Brak adnotacji w pliku.': 'No annotations in the file.', 'Metoda kasowa': 'Cash accounting',
    'Samofakturowanie': 'Self-billing', 'Mechanizm podzielonej płatności': 'Split payment mechanism',
    'Zwolnienie z VAT': 'VAT exemption', 'Zwolnienie z VAT – podstawa: {0}': 'VAT exemption – legal basis: {0}',
    'Wewnątrzwspólnotowa dostawa nowych środków transportu': 'Intra-EU supply of new means of transport',
    'Procedura uproszczona – transakcja trójstronna (WE)': 'Simplified triangular transaction (EU)', 'biura podróży': 'travel agencies',
    'towary używane': 'second-hand goods', 'dzieła sztuki': 'works of art',
    'przedmioty kolekcjonerskie i antyki': "collectors' items and antiques",
    'Brak szczególnych adnotacji.': 'No special annotations.',
    // Payment
    'Płatność': 'Payment', 'Status': 'Status', 'Zapłaty częściowe': 'Partial payments',
    'Termin płatności': 'Payment due', 'Forma płatności': 'Payment method', 'Skonto': 'Early payment discount',
    'Link do płatności': 'Payment link', 'Identyfikator płatności KSeF': 'KSeF payment ID',
    'Rachunek bankowy': 'Bank account', 'Rachunek faktora': "Factor's account", 'SWIFT': 'SWIFT', 'Bank': 'Bank',
    'Opis rachunku': 'Account description', 'Rachunek własny banku': "Bank's own account", 'tak': 'yes', 'nie': 'no',
    // Correction
    'Dane korekty': 'Correction details', 'Numer faktury korygowanej': 'Corrected invoice no.',
    'Numer KSeF': 'KSeF number', 'faktura spoza KSeF': 'invoice outside KSeF', 'Przyczyna korekty': 'Reason for correction',
    'Typ korekty': 'Correction type', 'Okres faktury korygowanej': 'Period of the corrected invoice',
    'Poprawny numer faktury korygowanej': 'Correct number of the corrected invoice',
    // Generic element labels
    'Rozliczenie': 'Settlement', 'Obciążenie': 'Charge', 'Odliczenie': 'Deduction', 'Kwota': 'Amount', 'Powód': 'Reason',
    'Suma obciążeń': 'Total charges', 'Suma odliczeń': 'Total deductions', 'Do zapłaty': 'Amount to pay',
    'Do rozliczenia': 'To be settled', 'Warunki transakcji': 'Transaction terms', 'Umowa': 'Contract',
    'Zamówienie': 'Order', 'Data umowy': 'Contract date', 'Nr umowy': 'Contract no.', 'Data zamówienia': 'Order date',
    'Nr zamówienia': 'Order no.', 'Nr partii towaru': 'Batch no.', 'Warunki dostawy (Incoterms)': 'Delivery terms (Incoterms)',
    'Kurs umowny': 'Contractual exchange rate', 'Waluta umowna': 'Contractual currency', 'Transport': 'Transport',
    'Rodzaj transportu': 'Transport type', 'Przewoźnik': 'Carrier', 'Nr zlecenia transportu': 'Transport order no.',
    'Opis ładunku': 'Cargo description', 'Jednostka opakowania': 'Packaging unit', 'Rozpoczęcie transportu': 'Transport start',
    'Zakończenie transportu': 'Transport end', 'Wysyłka z': 'Shipped from', 'Wysyłka do': 'Shipped to',
    'Wysyłka przez': 'Shipped via', 'Podmiot pośredniczący': 'Intermediary', 'Zaliczka częściowa': 'Partial advance',
    'Data otrzymania zapłaty': 'Payment received on', 'Kwota zapłaty': 'Payment amount',
    'Nr KSeF faktury zaliczkowej': 'KSeF no. of the advance invoice', 'Nr faktury zaliczkowej': 'Advance invoice no.',
    'Faktura zaliczkowa spoza KSeF': 'Advance invoice outside KSeF', 'Zwrot akcyzy': 'Excise refund',
    'Faktura do paragonu': 'Invoice for a receipt', 'Powiązania między nabywcą a dostawcą': 'Related parties (buyer–supplier)',
    'Dane sprzedawcy na fakturze korygowanej': 'Seller data on the corrected invoice',
    'Dane nabywcy na fakturze korygowanej': 'Buyer data on the corrected invoice',
    'Dane identyfikacyjne': 'Identification data', 'Nazwa': 'Name', 'Kraj': 'Country', 'Adres (cd.)': 'Address (cont.)',
    'Kod kraju UE': 'EU country code', 'Brak identyfikatora': 'No identifier', 'Blok danych': 'Data block',
    'Nagłówek': 'Header', 'Metadane': 'Metadata', 'Klucz': 'Key', 'Wartość': 'Value', 'Tekst': 'Text',
    'Akapit': 'Paragraph', 'Tabela': 'Table', 'Metadane tabeli': 'Table metadata', 'Opis': 'Description',
    'Nagłówek tabeli': 'Table header', 'Kolumna': 'Column', 'Wiersz': 'Row', 'Komórka': 'Cell', 'Suma': 'Total',
    'Suma kolumny': 'Column total', 'Kwota przed korektą (zaliczka)': 'Amount before correction (advance)',
    'Kurs waluty przed korektą': 'Exchange rate before correction', 'E-mail': 'E-mail', 'Telefon': 'Phone',
    // Exports
    'Rodzaj faktury': 'Invoice type', 'Numer faktury': 'Invoice number', 'Data dostawy/wykonania': 'Date of supply',
    'NIP sprzedawcy': 'Seller tax ID (NIP)', 'Identyfikator nabywcy': 'Buyer identifier', 'Netto': 'Net', 'Brutto': 'Gross',
    'VAT w PLN': 'VAT in PLN', 'Zapłacono': 'Paid', 'Data zapłaty': 'Payment date', 'MPP': 'Split payment',
    'Faktura korygowana': 'Corrected invoice', 'Link weryfikacyjny KSeF': 'KSeF verification link',
    'Stawka VAT': 'VAT rate', 'Stan przed korektą': 'Before correction', 'Faktury': 'Invoices',
    // UI (page chrome)
    'Pokaż XML': 'Show XML', 'Ukryj XML': 'Hide XML', 'Drukuj / zapisz PDF': 'Print / save PDF',
    'Zamknij podgląd': 'Close preview', 'Plik jest za duży (limit 10 MB).': 'The file is too large (10 MB limit).',
    'Nie udało się wczytać przykładowej faktury.': 'Could not load the sample invoice.',
    'Plik nie jest poprawnym dokumentem XML.': 'The file is not a valid XML document.',
    'To nie jest faktura ustrukturyzowana KSeF (główny element: <{0}>).': 'This is not a KSeF structured invoice (root element: <{0}>).',
    ' Wygląda na UPO (urzędowe poświadczenie odbioru), a nie na fakturę.': ' It looks like a UPO (official receipt confirmation), not an invoice.',
    'Kod QR KSeF niedostępny – przeglądarka nie udostępnia funkcji SHA-256 (wymagane HTTPS).':
      'KSeF QR code unavailable – the browser does not provide SHA-256 (HTTPS required).',
    'Sprawdź fakturę w KSeF ↗': 'Verify invoice in KSeF ↗',
    'Nieprawidłowy format numeru KSeF – pod kodem pokazano „OFFLINE”.': 'Invalid KSeF number format – "OFFLINE" is shown under the code.',
    'Numer KSeF faktury': 'Invoice KSeF number', 'Środowisko KSeF': 'KSeF environment', 'Środowisko': 'Environment',
    'Produkcyjne': 'Production', 'Demo': 'Demo', 'Testowe': 'Test',
    'Kod I (weryfikacja faktury) zgodny ze specyfikacją MF. Jest poprawny tylko dla dokładnie tego pliku XML, który trafił do KSeF.':
      'Code I (invoice verification) per the Ministry of Finance specification. It is valid only for the exact XML file submitted to KSeF.',
  };

  const BILINGUAL_MAX = 40; // longer texts are shown in English only in bilingual mode
  const pageLang = (document.documentElement.lang || 'pl').slice(0, 2) === 'en' ? 'en' : 'pl';
  let mode = pageLang;

  const fill = (s, args) => s.replace(/\{(\d+)\}/g, (_, i) => (args[i] === undefined ? '' : String(args[i])));

  const missing = new Set(); // dev aid: keys requested in English mode without a translation

  function t(key, ...args) {
    const pl = fill(key, args);
    if (mode !== 'pl' && !(key in EN) && /\p{L}/u.test(key)) missing.add(key);
    if (mode === 'pl' || !(key in EN)) return pl;
    const en = fill(EN[key], args);
    if (mode === 'en' || en === pl || key.length > BILINGUAL_MAX) return en;
    return `${en} / ${pl}`;
  }
  function ui(key, ...args) {
    return pageLang === 'en' && key in EN ? fill(EN[key], args) : fill(key, args);
  }

  return {
    t,
    ui,
    get mode() { return mode; },
    set mode(m) { mode = ['pl', 'en', 'en-pl'].includes(m) ? m : 'pl'; },
    get pageLang() { return pageLang; },
    /** Number formatting locale for invoice content */
    get locale() { return mode === 'pl' ? 'pl-PL' : 'en-GB'; },
    has: (key) => key in EN,
    missing,
  };
})();
