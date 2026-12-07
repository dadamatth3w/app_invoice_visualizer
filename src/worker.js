// Worker entry. Static files in public/ are served by Workers static assets; only /api/* reaches this
// code (assets.run_worker_first in wrangler.jsonc).
import { handleWaitlist } from './waitlist.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/waitlist') return handleWaitlist(request, env);
    return env.ASSETS.fetch(request);
  },
};
