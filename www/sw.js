const CACHE_NAME = 'ruta5-ns-android-v17';
const TILE_CACHE = 'ruta5ns-tiles-v1';
let MAX_TILE_ENTRIES = 1000;
const ASSETS = [
  './','./index.html','./manifest.json','./css/styles.css','./js/app.js','./js/enhancements.js',
  './js/utils.js','./js/storage.js','./js/pois.js','./js/navigation.js','./js/gps.js','./js/firebase.js',
  './icons/icon-192.png','./icons/icon-512.png','./icons/icon-maskable-512.png',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css','https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css',
  'https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.Default.css',
  'https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js'
];
self.addEventListener('message', e => { if (e.data?.type === 'SET_TILE_LIMIT') MAX_TILE_ENTRIES = Math.max(100, Math.min(5000, Number(e.data.maxEntries) || 1000)); });
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => ![CACHE_NAME,TILE_CACHE].includes(k)).map(k => caches.delete(k))))); self.clients.claim(); });
function isTile(url) { return /tile\.openstreetmap\.org|arcgisonline\.com|cartocdn\.com|opentopomap\.org/.test(url); }
self.addEventListener('fetch', e => {
  const url=e.request.url;
  if (url.includes('firebaseio.com') || url.includes('firebasedatabase.app') || url.includes('googleapis.com')) return;
  if (isTile(url) && e.request.method === 'GET') {
    e.respondWith(caches.open(TILE_CACHE).then(async cache => {
      const cached=await cache.match(e.request);
      if (cached) { e.waitUntil(fetch(e.request).then(r => { if(r.ok || r.type === 'opaque') cache.put(e.request,r.clone()); }).catch(()=>{})); return cached; }
      try { const response=await fetch(e.request); if(response.ok || response.type === 'opaque') { await cache.put(e.request,response.clone()); const keys=await cache.keys(); if(keys.length>MAX_TILE_ENTRIES) await cache.delete(keys[0]); } return response; }
      catch(err) { return new Response('',{status:504,statusText:'Tile no disponible offline'}); }
    })); return;
  }
  if (e.request.mode==='navigate' || url.endsWith('.html')) {
    e.respondWith(fetch(e.request).then(r=>{const copy=r.clone();caches.open(CACHE_NAME).then(c=>c.put(e.request,copy));return r;}).catch(()=>caches.match(e.request))); return;
  }
  e.respondWith(caches.match(e.request).then(c=>c||fetch(e.request)));
});
