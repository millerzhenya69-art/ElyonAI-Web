// Vercel Middleware — relays requests to two upstreams:
//  - /api/tg/*      -> api.telegram.org        (bot's outbound Telegram calls,
//                       bypasses HF Spaces' egress firewall)
//  - /api/relay/*   -> our backend (app/website's calls to our own backend —
//                       some mobile carriers can't reach *.hf.space directly,
//                       but can reach this Vercel domain, so routing through
//                       here fixes connectivity for them too)
//
// Backend address: the HF Space was renamed unkony/elyon-bot -> unkony/elyon-ai-server and its
// *.hf.space subdomain does NOT redirect after a rename, so a hard-coded old address broke every
// request ("bad_response"). Now the address is configurable without code changes:
//   BACKEND_URL          (Vercel env, optional) primary backend, e.g. https://owner-space.hf.space
//   BACKEND_URL_RESERVE  (Vercel env, optional) reserve backend, used when the primary is down
// Env changes need a redeploy to take effect. The built-in default below is used when BACKEND_URL is unset.
//
// Failover: only for GET/HEAD (no body, safe to repeat). If an upstream is unreachable or answers
// 502/503/504, the next one is tried. POST etc. go to the first upstream only (the body stream
// can't be replayed, and a repeated POST could duplicate a payment or a message).
//
// Using middleware instead of a file-system api/*/[...path].js route:
// Vercel's zero-config dynamic segment matching ([...path].js) breaks when
// an intermediate path segment contains a colon (e.g. /bot123:ABC/sendMessage),
// which is exactly the shape of every real Telegram Bot API URL. Middleware
// operates on the raw incoming request before that segment-matching layer,
// so it isn't affected by the same bug.

export const config = {
  matcher: ['/api/tg/:path*', '/api/relay/:path*'],
};

const DEFAULT_BACKEND = 'https://unkony-elyon-ai-server.hf.space';

function cleanBase(value) {
  const v = String(value || '').trim().replace(/\/+$/, '');
  return /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(v) ? v : '';
}

function relayUpstreams() {
  const list = [cleanBase(process.env.BACKEND_URL), cleanBase(process.env.BACKEND_URL_RESERVE)].filter(Boolean);
  if (!list.length) list.push(DEFAULT_BACKEND);
  return [...new Set(list)];
}

function upstreamsFor(prefix) {
  return prefix === '/api/tg' ? ['https://api.telegram.org'] : relayUpstreams();
}

const PREFIXES = ['/api/tg', '/api/relay'];
const RETRY_STATUSES = new Set([502, 503, 504]);

export default async function middleware(req) {
  const url = new URL(req.url);
  const prefix = PREFIXES.find((p) => url.pathname.startsWith(p));
  if (!prefix) return new Response('Not found', { status: 404 });

  const path = url.pathname.slice(prefix.length);
  const idempotent = req.method === 'GET' || req.method === 'HEAD';
  const bases = idempotent ? upstreamsFor(prefix) : upstreamsFor(prefix).slice(0, 1);

  let lastResp = null;
  for (let i = 0; i < bases.length; i++) {
    const last = i === bases.length - 1;
    try {
      const resp = await fetch(bases[i] + path + url.search, {
        method: req.method,
        headers: req.headers,
        body: idempotent ? undefined : req.body,
      });
      if (!last && RETRY_STATUSES.has(resp.status)) {
        lastResp = resp;
        continue;
      }
      return new Response(resp.body, {
        status: resp.status,
        statusText: resp.statusText,
        headers: resp.headers,
      });
    } catch (e) {
      if (last) {
        // Readable JSON instead of an unhandled exception (clients showed it as "bad_response").
        if (lastResp) {
          return new Response(lastResp.body, { status: lastResp.status, headers: lastResp.headers });
        }
        return new Response(JSON.stringify({ ok: false, error: 'upstream_unreachable' }), {
          status: 502,
          headers: { 'content-type': 'application/json' },
        });
      }
    }
  }
  return new Response(JSON.stringify({ ok: false, error: 'upstream_unreachable' }), {
    status: 502,
    headers: { 'content-type': 'application/json' },
  });
}
