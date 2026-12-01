// Elyon AI — Service Worker
// Оболочка сайта кэшируется для быстрого старта и офлайн-режима.
// Не кэшируются: API (/api/*), крупные файлы приложений (/downloads/*), частичные (Range) запросы и ответы с ошибкой.

const CACHE = 'elyon-v4';
const SHELL = [
  '/',
  '/index.html',
  '/auth.html',
  '/app.html',
  '/offline.html',
  '/manifest.json',
  '/i18n.js',
  '/i18n/index.js',
  '/assets/fx/elyon-fx.css',
  '/assets/fx/elyon-fx.js',
  '/assets/fx/landing.css',
  '/assets/fx/elyon3d.js',
  '/assets/fx/landing.js',
  '/assets/fx/logo3d-auto.js',
  '/assets/vendor/three.min.js',
  '/pay.js',
  '/assets/fx/pages.css',
  '/assets/fx/app.css',
  '/assets/fx/app-fx.js',
  '/assets/elyonai_logo_white_with_back.png',
  '/assets/elyonai_logo_white_free_back.png',
];

self.addEventListener('install', event => {
  event.waitUntil(
    // Один недоступный файл не должен ломать установку всей оболочки
    caches.open(CACHE)
      .then(cache => Promise.allSettled(SHELL.map(u => cache.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/downloads/')) return;

  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then(hit => {
          if (hit) return hit;
          // Страница без сети и без копии в кэше: показываем офлайн-экран
          if (req.mode === 'navigate') return caches.match('/offline.html');
          return Response.error();
        })
      )
  );
});
