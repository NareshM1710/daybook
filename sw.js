'use strict';

const scope = new URL('./', self.location.href).href;
const cachePrefix = `daybook:${scope}:`;
const cacheName = `${cachePrefix}v1`;
const files = [
  './', './index.html', './styles.css', './app.js', './manifest.webmanifest',
  './assets/lucide.min.js', './assets/fonts.css', './assets/dm-sans.ttf',
  './assets/manrope.ttf', './assets/icon-192.png', './assets/icon-512.png'
];
const assetURLs = new Set(files.map(file => new URL(file, scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files.map(file => new URL(file, scope).href))));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(cachePrefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  if (request.mode !== 'navigate' && !assetURLs.has(request.url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const key = request.mode === 'navigate' ? new URL('index.html', scope).href : request;
    const cached = await cache.match(key);
    if (cached) return cached;
    return fetch(request);
  })());
});