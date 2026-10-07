// Vercel Edge Function — relays requests to api.cloudflare.com (Workers AI, FLUX image generation).
// Same idea as api/tg: HF Spaces' egress firewall drops/mangles TLS to Cloudflare's API
// (SSLEOFError / read timeouts from the Space), while Vercel's edge network reaches it fine.
//
// The Cloudflare path travels in a query parameter, NOT in the URL path: a catch-all file
// (api/cf/[...path].js) was only matched by Vercel for single-segment paths, so the multi-segment
// /client/v4/... calls returned the platform's NOT_FOUND.
//
//   GET/POST https://elyon-ai-web.vercel.app/api/cf?path=/client/v4/user/tokens/verify
//
// Set CF_PROXY_URL in HF Secrets to: https://elyon-ai-web.vercel.app/api/cf
//
// Only /client/v4/... is relayed, and only Authorization/Content-Type/Accept are forwarded —
// the caller's own Cloudflare token does the auth, this proxy stores no secrets.

export const config = { runtime: 'edge' };

export default async function handler(req) {
  const url = new URL(req.url);
  const path = url.searchParams.get('path') || '';

  if (!path.startsWith('/client/v4/') || path.includes('..') || path.includes('//')) {
    return new Response(JSON.stringify({ success: false, errors: [{ message: 'bad path' }] }), {
      status: 400,
      headers: { 'content-type': 'application/json' },
    });
  }

  const headers = new Headers();
  for (const name of ['authorization', 'content-type', 'accept']) {
    const value = req.headers.get(name);
    if (value) headers.set(name, value);
  }

  // Тело (JSON с промптом) маленькое — читаем целиком: так не нужен duplex/стриминг и работает в любом рантайме.
  const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await req.arrayBuffer();

  const resp = await fetch('https://api.cloudflare.com' + path, {
    method: req.method,
    headers,
    body,
  });

  return new Response(resp.body, {
    status: resp.status,
    statusText: resp.statusText,
    headers: { 'content-type': resp.headers.get('content-type') || 'application/json' },
  });
}
