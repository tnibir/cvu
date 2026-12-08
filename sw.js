/* CareerVault service worker — makes the app installable and usable offline.
 * Network-first: you always get the latest version when online; the cached copy is used offline.
 * It caches only the app's own files. Your career data lives in IndexedDB, never here. */
const CACHE = 'careervault-v2';
const ASSETS = [
  './', './index.html', './manifest.webmanifest',
  './assets/css/style.css',
  './assets/js/utilities.js', './assets/js/database.js', './assets/js/data-manager.js',
  './assets/js/storage-sync.js', './assets/js/form-renderer.js', './assets/js/form-builder.js',
  './assets/js/edit-mode.js', './assets/js/view-renderer.js', './assets/js/app.js',
  './assets/icons/favicon.svg', './assets/icons/icon-192.png', './assets/icons/icon-512.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html')))
  );
});
