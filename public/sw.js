// Paranoia's service worker: makes the site installable. It always tries the network first so updates show up
// right away, and only falls back to a saved copy if the network is down. The game itself needs a host to play.
const C = 'paranoia-shell-v1';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => { if (res.ok && !/config\.js|\/link$/.test(r.url)) { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)).catch(() => {}); } return res; }).catch(() => caches.match(r)));
});
