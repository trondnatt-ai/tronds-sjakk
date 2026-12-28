const CACHE_NAME = 'tronds-sjakk-v3';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.png',
  './dronning.jpg',
  './konge.jpg'
const CACHE_NAME = 'tronds-sjakk-v2';

const FILES = [
  './',
  './index.html',
  './manifest.json',
  './icon.png',
  './dronning.jpg',
  './konge.jpg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(FILES))
  );

  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request)
      .then(cached => cached || fetch(event.request))
  );
});