// Version 1.2. Keeps the app on the phone so it opens with no signal. Trip data is kept by the page itself, not here.
const CACHE = 'trips-app', EXTRA = 'trips-extra', KEEP = 120;
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'leaflet.js', 'leaflet.css'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE)
  .then(c => Promise.all(FILES.map(f => fetch(f, { cache: 'reload' }).then(r => { if (!r.ok) throw new Error(f); return c.put(f, r); }))))
  .then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(n => n.startsWith('trips-') && n !== CACHE && n !== EXTRA).map(n => caches.delete(n))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.origin === location.origin) {
    if (u.pathname.endsWith('/version.txt')) return;
    // The update button asks for a fresh copy. It must come from the network, not from the saved one.
    if (r.cache === 'reload' && r.destination === '') return;
    e.respondWith(caches.open(CACHE).then(async c => (await c.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' && (await c.match('./'))) || fetch(r)));
    return;
  }
  // Fonts and trip photos: the saved copy first. Only readable answers are saved, because unreadable ones take a lot of space.
  if (/^fonts\.(googleapis|gstatic)\.com$|(^|\.)wikimedia\.org$/.test(u.hostname)) e.respondWith(caches.open(EXTRA).then(async c => {
    const hit = await c.match(u.href);
    if (hit) return hit;
    let ans;
    try { ans = await fetch(u.href, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' }); } catch (x) { return fetch(r); }
    if (ans.ok) {
      const copy = ans.clone();
      e.waitUntil(c.put(u.href, copy).then(() => c.keys()).then(k => Promise.all(k.slice(0, Math.max(0, k.length - KEEP)).map(x => c.delete(x)))).catch(() => {}));
    }
    return ans;
  }));
});
