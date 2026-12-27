/* Zuerst das Netz, sonst der Zwischenspeicher: so läuft «Allein spielen» auch ohne Internet. */
const C = 'jassrunde-3', F = ['./', 'style.css', 'engine.js', 'cards.js', 'net.js', 'motion.js', 'ui.js', 'peerjs.min.js', 'icon.png', 'manifest.json', ...Array.from({ length: 37 }, (_, i) => `karten/${String(i).padStart(2, '0')}.webp`)];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('jassrunde-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
