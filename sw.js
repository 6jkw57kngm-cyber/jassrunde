/* Versionsgebundener App-Shell-Cache: alle Kernressourcen werden gemeinsam installiert.
   Cache-first hält HTML und Skripte derselben Version auch bei HTTP-Fehlern zusammen. */
// Generiert mit node update-cache-version.js; nicht von Hand ändern.
const C = 'jassrunde-1186f8cd423f7b7b213db92798b49d8cb852b0ed7fc57a49db1256317fe73f0c';
// JSON-Array: dient auch dem Generator als Quelle der App-Shell-Dateien.
const F = ["./", "index.html", "style.css", "engine.js", "cards.js", "net.js", "motion.js", "ui.js", "peerjs.min.js", "icon.png", "icon-192.png", "manifest.json"];
const coreURL = path => new URL(path, self.registration.scope).href;
const files = new Map(F.map(path => [new URL(path, self.registration.scope).pathname, coreURL(path)]));
self.addEventListener('install', e => e.waitUntil(
  caches.open(C).then(cache => cache.addAll(F.map(path => new Request(coreURL(path), { cache: 'reload' })))).then(() => self.skipWaiting())
));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(x => x.startsWith('jassrunde-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin || !files.has(url.pathname)) return;
  const key = files.get(url.pathname);
  e.respondWith((async () => {
    const cache = await caches.open(C);
    const saved = await cache.match(key);
    if (saved) return saved;
    // Nur bekannte App-Ressourcen dürfen in den Cache; niemals fremde URLs oder Fehlerseiten.
    try {
      const res = await fetch(e.request);
      if (res.ok) { await cache.put(key, res.clone()); return res; }
      const retry = await cache.match(key);
      return retry || res;
    } catch {
      return await cache.match(key) || new Response('Karten-Spiel ist noch nicht offline verfügbar. Bitte lade die App einmal online.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
