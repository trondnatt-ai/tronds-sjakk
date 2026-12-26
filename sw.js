const CACHE_NAME = 'tronds-sjakk-v2';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.png',
  './dronning.jpg',
  './konge.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      return cachedResponse || fetch(event.request);
    })
  );
});
