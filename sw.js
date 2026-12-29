// Appka funguje offline. Pri každej zmene súborov zvýšiť číslo verzie.
const CACHE = 'denne-4';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'logic.js', 'gym.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png', 'Figtree-ExtraBold.ttf'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('denne-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method === 'GET') e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
