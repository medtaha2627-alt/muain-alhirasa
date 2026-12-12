/* Offline-first app shell. Bump CACHE_VERSION whenever shipped assets change. */
const CACHE_VERSION = 'muin-hirasa-pwa-v3-7-9a40a474';
const APP_SHELL = [
  './', './index.html', './manifest.webmanifest',
  './css/main.css', './css/uiplus.css', './css/savebtn.css', './css/notes.css', './css/pwa.css',
  './src/boot-diagnostic.js', './src/encryption.js', './src/storage-bootstrap.js', './src/app.js', './src/pwa.js',
  './vendor/sheetjs/xlsx.full.js', './vendor/pdfjs/pdf.js', './vendor/pdfjs/pdf.worker.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    await cache.addAll(APP_SHELL.map(u => new Request(u, { cache: 'reload' }))); // يتجاوز ذاكرة HTTP حتى لا تُحفظ ملفات قديمة
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('muin-hirasa-pwa-') && key !== CACHE_VERSION).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // External links and sync APIs stay network-only.
  if (url.pathname.endsWith('/version.json') || url.pathname.includes('/downloads/')) return; // التحقق من الإصدار وملفات التنزيل دائما من الشبكة

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request);
        const cache = await caches.open(CACHE_VERSION);
        cache.put('./index.html', fresh.clone());
        return fresh;
      } catch (_) {
        return (await caches.match(request)) || (await caches.match('./index.html'));
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const fresh = await fetch(request);
      if (fresh && fresh.ok) {
        const cache = await caches.open(CACHE_VERSION);
        cache.put(request, fresh.clone());
      }
      return fresh;
    } catch (error) {
      throw error;
    }
  })());
});
