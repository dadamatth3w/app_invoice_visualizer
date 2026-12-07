/* "Pro" waitlist form: sends the sign-up to /api/waitlist (Cloudflare Pages Function). */
'use strict';

(() => {
  const form = document.getElementById('waitlist-form');
  if (!form) return;
  const status = document.getElementById('waitlist-status');
  const button = form.querySelector('button[type="submit"]');
  const en = document.documentElement.lang === 'en';

  const MSG = en ? {
    sending: 'Sending...',
    ok: 'Thank you! You are on the list. We will e-mail you when Pro is ready.',
    email: 'Please enter a valid e-mail address.',
    consent: 'Please tick the consent box so we can e-mail you.',
    fail: 'Sorry, the sign-up did not go through. Please try again later.',
  } : {
    sending: 'Wysyłanie...',
    ok: 'Dziękujemy! Zapisaliśmy Cię na listę. Napiszemy, gdy wersja Pro będzie gotowa.',
    email: 'Wpisz poprawny adres e-mail.',
    consent: 'Zaznacz zgodę, abyśmy mogli do Ciebie napisać.',
    fail: 'Nie udało się zapisać. Spróbuj ponownie później.',
  };

  function show(text, kind) {
    status.textContent = text;
    status.className = `waitlist-status ${kind || ''}`.trim();
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const payload = {
      email: String(fd.get('email') || '').trim(),
      role: fd.get('role') || '',
      interests: fd.getAll('interests'),
      consent: fd.get('consent') === 'yes',
      interview: fd.get('interview') === 'yes',
      website: fd.get('website') || '',
      lang: en ? 'en' : 'pl',
    };
    if (!form.elements.email.checkValidity() || !payload.email) { show(MSG.email, 'error'); return; }
    if (!payload.consent) { show(MSG.consent, 'error'); return; }

    button.disabled = true;
    show(MSG.sending);
    try {
      const res = await fetch(form.getAttribute('action'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok && body.ok) {
        form.reset();
        form.querySelectorAll('input, select, button').forEach((el) => (el.disabled = true));
        show(MSG.ok, 'ok');
        return;
      }
      show(body.error === 'email' ? MSG.email : body.error === 'consent' ? MSG.consent : MSG.fail, 'error');
    } catch {
      show(MSG.fail, 'error');
    }
    button.disabled = false;
  });
})();
