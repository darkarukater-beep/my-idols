const V = 'idols-v3';
const SHELL = ['./', 'index.html', 'style.css?v=2', 'app.js?v=2', 'config.js?v=2', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-32.png?v=3', 'icons/icon-180.png?v=3', 'icons/icon-192.png?v=3', 'icons/icon-512.png?v=3'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // รูป/Spotify โหลดจากต้นทางตรงๆ
  const isData = u.pathname.endsWith('.json');
  e.respondWith(isData
    ? fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request))
    : caches.match(e.request).then(m => m || fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; })));
});
