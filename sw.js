/* Wash and Carry PWA Service Worker
 * Network-first for same-origin files so GitHub Pages updates show immediately
 * when online, with cached fallback offline. Cross-origin requests (Google Apps
 * Script, html5-qrcode CDN) and non-GET requests always bypass the cache so
 * stamps, PIN logins, and lookups stay live.
 *
 * Bump CACHE_VERSION whenever you deploy a breaking UI update.
 */
const CACHE_VERSION = 'v4';
const CACHE_NAME = `wash-carry-pwa-${CACHE_VERSION}`;

const APP_SHELL = [
  './',
  './index.html',
  './staff.html',
  './print-qr.html',
  './styles.css',
  './config.js',
  './api.js',
  './app.js',
  './games.js',
  './staff.js',
  './logo.png',
  './manifest.json',
  './staff-manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];

// Pre-cache app shell resiliently (missing optional files won't break install)
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        APP_SHELL.map((url) =>
          fetch(url, { cache: 'reload' })
            .then((res) => (res && res.ok ? cache.put(url, res) : null))
            .catch(() => null)
        )
      )
    )
  );
  self.skipWaiting();
});

// Remove old Wash and Carry caches and take control silently
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('wash-carry-pwa-') && key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Bypass non-GET & cross-origin (Apps Script API, CDNs, etc.)
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navigation requests (preserves deep links like ./index.html?id=WC-DEMO01)
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(async () => {
          const cachedExact = await caches.match(req);
          if (cachedExact) return cachedExact;
          if (url.pathname.endsWith('/staff.html') || url.pathname.endsWith('/staff')) {
            return (await caches.match('./staff.html')) || caches.match('./index.html');
          }
          return (await caches.match('./index.html')) || caches.match('./');
        })
    );
    return;
  }

  // Same-origin assets: network-first, update cache on success, fallback offline
  const isCodeOrConfig = /\.(html|js|css|json)$/i.test(url.pathname);
  event.respondWith(
    fetch(req, isCodeOrConfig ? { cache: 'no-cache' } : undefined)
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
