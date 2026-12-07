// Cloudflare Pages Function: POST /api/waitlist – stores a "Pro" waitlist sign-up in Workers KV.
//
// Setup (Cloudflare dashboard): Workers & Pages -> KV -> create a namespace (e.g. "ksef-waitlist"),
// then Pages project -> Settings -> Bindings -> add KV namespace binding named WAITLIST. Redeploy.
//
// Stored per sign-up (key "signup:<email>"): email, role, interests, opt-in to a short call, page language, consent text
// version and time. No IP address, no invoice data. Re-submitting the same e-mail overwrites the entry.

const ROLES = new Set(['firma', 'biuro', 'inne']);
const INTERESTS = new Set(['bulk', 'presets', 'pdf', 'search', 'api', 'multi']);
const CONSENT_VERSION = '2026-12-07';
const MAX_BODY = 4096;
const EMAIL_RE = /^[^\s@<>"',;]{1,64}@[^\s@<>"',;]{1,190}\.[a-z]{2,24}$/i;

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export async function onRequestPost({ request, env }) {
  if (!env.WAITLIST) return json(503, { ok: false, error: 'not-configured' });

  const type = request.headers.get('Content-Type') || '';
  if (!type.startsWith('application/json')) return json(415, { ok: false, error: 'bad-type' });

  // Same-origin check: the form only lives on this site.
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return json(403, { ok: false, error: 'origin' });

  const text = await request.text();
  if (text.length > MAX_BODY) return json(413, { ok: false, error: 'too-large' });

  let data;
  try { data = JSON.parse(text); } catch { return json(400, { ok: false, error: 'bad-json' }); }
  if (!data || typeof data !== 'object') return json(400, { ok: false, error: 'bad-json' });

  // Honeypot: real users never see or fill this field. Pretend success so bots learn nothing.
  if (data.website) return json(200, { ok: true });

  const email = String(data.email || '').trim().toLowerCase();
  if (email.length > 254 || !EMAIL_RE.test(email)) return json(400, { ok: false, error: 'email' });
  if (data.consent !== true) return json(400, { ok: false, error: 'consent' });

  const role = ROLES.has(data.role) ? data.role : 'inne';
  const interests = Array.isArray(data.interests)
    ? [...new Set(data.interests.filter((i) => INTERESTS.has(i)))]
    : [];
  const lang = data.lang === 'en' ? 'en' : 'pl';
  const interview = data.interview === true;

  await env.WAITLIST.put(`signup:${email}`, JSON.stringify({
    email, role, interests, interview, lang, consent: CONSENT_VERSION, at: new Date().toISOString(),
  }));
  return json(200, { ok: true });
}

export function onRequest() {
  return json(405, { ok: false, error: 'method' });
}
