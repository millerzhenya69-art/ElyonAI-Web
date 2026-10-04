// Vercel Edge Function — relays requests to api.cloudflare.com (Workers AI, FLUX image generation).
// Same idea as api/tg: HF Spaces' egress firewall drops/mangles TLS to Cloudflare's API
// (SSLEOFError / read timeouts from the Space), while Vercel's edge network reaches it fine.
//
// Public URL:  https://elyon-ai-web.vercel.app/api/cf/<rest of cloudflare path>
// Set CF_PROXY_URL in HF Secrets to: https://elyon-ai-web.vercel.app/api/cf
//
// Only /client/v4/... is relayed, and only Authorization/Content-Type are forwarded —
// the caller's own Cloudflare token does the auth, this proxy stores no secrets.

export const config = { runtime: 'edge' };

export default async function handler(req) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/cf/, '');

  if (!path.startsWith('/client/v4/')) {
    return new Response('Not found', { status: 404 });
  }

  const headers = new Headers();
  for (const name of ['authorization', 'content-type', 'accept']) {
    const value = req.headers.get(name);
    if (value) headers.set(name, value);
  }

  const resp = await fetch('https://api.cloudflare.com' + path + url.search, {
    method: req.method,
    headers,
    body: ['GET', 'HEAD'].includes(req.method) ? undefined : req.body,
  });

  return new Response(resp.body, {
    status: resp.status,
    statusText: resp.statusText,
    headers: { 'content-type': resp.headers.get('content-type') || 'application/json' },
  });
}
