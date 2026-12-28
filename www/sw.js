/**
 * Ruta5-NS (Capacitor / Leaflet) - Service Worker con caché offline de tiles y app shell
 */

const APP_CACHE = 'ruta5-ns-app-v16.8';
const TILE_CACHE = 'ruta5-ns-tiles-v1';
const MAX_TILES = 800;

const APP_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './css/poi-state.css',
  './js/app.js',
  './js/firebase.js',
  './js/gps.js',
  './js/navigation.js',
  './js/pois.js',
  './js/storage.js',
  './js/utils.js',
  './js/ruta5-geometry.js',
  './js/sentido-auto.js',
  './js/proximity-alerts.js',
  './js/poi-state.js',
  './js/poi-state-ui.js',
  './js/nearby-and-list.js',
  './js/fullscreen-mode.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(APP_CACHE).then((cache) => cache.addAll(APP_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== APP_CACHE && k !== TILE_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const reqUrl = event.request.url;
  const isTile = /tile\.openstreetmap\.org|arcgisonline\.com|opentopomap\.org/.test(reqUrl);

  if (isTile) {
    event.respondWith(
      caches.open(TILE_CACHE).then(async (cache) => {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        try {
          const res = await fetch(event.request);
          if (res.ok) {
            cache.put(event.request, res.clone());
            const keys = await cache.keys();
            if (keys.length > MAX_TILES) {
              await cache.delete(keys[0]);
            }
          }
          return res;
        } catch {
          return new Response('', { status: 504 });
        }
      })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
