/* ERAKY ADV — Production PWA Service Worker */
const CACHE_SHELL = 'eraky-shell-v1';
const CACHE_MEDIA = 'eraky-media-v1';

const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/img/logo.webp',
  './assets/img/hero-cut.webp',
  './assets/img/favicon.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon-180.png',
  './assets/fonts/ge-ss-two-400.woff',
  './assets/fonts/ge-ss-two-700.woff',
  './assets/fonts/bebas-neue-400.woff',
  './assets/fonts/bebas-neue-700.woff'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_SHELL)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_SHELL && k !== CACHE_MEDIA)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept ranged video streams (.mp4) so iOS/Chrome media streaming works natively
  if (url.pathname.endsWith('.mp4') || req.headers.has('range')) return;

  // Network-first for HTML navigation so site updates always show immediately
  if (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_SHELL).then((c) => c.put('./index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Cache-first with background refresh for fonts, icons, and images
  event.respondWith(
    caches.match(req).then((cached) => {
      const netFetch = fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          const bucket = url.pathname.includes('/assets/fonts/') || url.pathname.includes('/assets/icons/')
            ? CACHE_SHELL
            : CACHE_MEDIA;
          caches.open(bucket).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || netFetch;
    })
  );
});
