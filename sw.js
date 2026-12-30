'use strict';
// Cache only the application shell. Imported art/audio stays in IndexedDB.
const SCOPE = self.registration.scope;
const PREFIX = 'toyo-frame-shell:' + SCOPE + ':';
const CACHE = PREFIX + 'v1.1.3';
const home = new URL('./index.html', SCOPE).href;
const root = new URL('./', SCOPE).href;
const urls = [
  './index.html','./gallery.js','./pwa.js','./manifest.json','./manifest.webmanifest',
  './toyo-frame-192.png','./toyo-frame-512.png','./toyo-frame-maskable-512.png'
].map(p => new URL(p, SCOPE).href);
const known = new Set(urls);
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(urls.map(url => new Request(url, {cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
async function networkFirst(request, key) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request, {cache:'no-cache'});
    if (response.ok && response.type !== 'opaque') {
      try { await cache.put(key, response.clone()); } catch {}
      return response;
    }
    if (response.status < 500) return response;
    return (await cache.match(key)) || response;
  } catch {
    return (await cache.match(key)) || new Response('TOYO FRAME — 오프라인', {status:503, headers:{'Content-Type':'text/plain; charset=utf-8'}});
  }
}
self.addEventListener('fetch', event => {
  const r = event.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== new URL(SCOPE).origin) return;
  // Do not intercept other projects, user artwork, audio or arbitrary URLs.
  const clean = new URL(u.href);
  clean.search = ''; clean.hash = '';
  if (r.mode === 'navigate' && (clean.href === root || clean.href === home)) {
    event.respondWith(networkFirst(r, home));
  } else if (known.has(clean.href)) {
    event.respondWith(networkFirst(r, clean.href));
  }
});

self.addEventListener('message', event => {
  if(event.data?.type==='TOYO_FRAME_VERSION' && event.ports?.[0]) {
    event.ports[0].postMessage({version:'1.1.3'});
  }
});
