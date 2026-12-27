// Service worker simples do "Aventura GBA".
// - HTML/navegação: network-first (cai no cache se offline)
// - assets com hash do Vite (ex.: index-AbC123xy.js): cache-first
// - demais estáticos (png/json/ogg...): stale-while-revalidate
// - nunca intercepta /ws, não-GET ou outras origens
const VERSION = 'v1';
const CACHE = `aventura-gba-${VERSION}`;
const HASHED = /[-.][A-Za-z0-9_-]{8,}\.(js|css|woff2?|png|jpg|svg|webp|ogg|mp3|json)$/;
const STATIC = /\.(png|jpg|jpeg|gif|svg|webp|ico|json|webmanifest|ogg|mp3|wav|woff2?|js|css)$/;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', 'manifest.webmanifest', 'icons/icon-192.png']).catch(() => {})));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('aventura-gba-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

async function put(req, res) {
  if (res && res.ok && res.type === 'basic') { const c = await caches.open(CACHE); c.put(req, res.clone()); }
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/ws') || url.pathname.endsWith('/ws') || req.headers.get('upgrade') === 'websocket') return;
  if (url.pathname.includes('/socket.io') || url.pathname.startsWith('/@vite') || url.pathname.startsWith('/src/')) return; // dev server

  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    e.respondWith(fetch(req).then((r) => put(req, r)).catch(() => caches.match(req).then((m) => m || caches.match('./'))));
    return;
  }
  if (HASHED.test(url.pathname)) {
    e.respondWith(caches.match(req).then((m) => m || fetch(req).then((r) => put(req, r))));
    return;
  }
  if (STATIC.test(url.pathname)) {
    e.respondWith(caches.match(req).then((m) => {
      const net = fetch(req).then((r) => put(req, r)).catch(() => m);
      return m || net;
    }));
  }
});
