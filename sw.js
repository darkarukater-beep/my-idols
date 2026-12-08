const V = 'idols-v5';
const SHELL = ['./', 'index.html', 'style.css?v=4', 'app.js?v=4', 'config.js?v=2', 'local.js?v=4', 'icons.js?v=4', 'features.js?v=4', 'manifest.webmanifest', 'data/icgram-media.json', 'icons/icon.svg', 'icons/icon-32.png?v=3', 'icons/icon-180.png?v=3', 'icons/icon-192.png?v=3', 'icons/icon-512.png?v=3', 'img/avatars/wonyoung.jpg', 'img/avatars/natty.jpg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // รูป/Spotify โหลดจากต้นทางตรงๆ
  if (e.request.headers.has('range')) return;                              // วิดีโอ/เสียงแบบแบ่งช่วง (iOS) ปล่อยให้เบราว์เซอร์จัดการ
  if (u.pathname.includes('/icgram/assets/')) return;                       // สื่อจาก ICgram (รูป/คลิป/เพลง) ไม่เก็บในแคชของแอพนี้
  if (/\.(mp4|m4a|mp3|aac|wav|mov|webm)$/i.test(u.pathname)) return;
  const isData = u.pathname.endsWith('.json');
  e.respondWith(isData
    ? fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request))
    : caches.match(e.request).then(m => m || fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; })));
});
