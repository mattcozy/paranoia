// Paranoia's service worker: makes the site installable. It asks the site "is this still current?" for every file, so
// updates show up right away (GitHub lets browsers keep old files for 10 minutes otherwise), and only falls back to a
// saved copy if the network is down. The game itself needs a host to play.
const C = 'paranoia-shell-v1';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  // big files that never change keep their normal caching
  const fresh = () => /\/(vendor|fonts)\//.test(r.url) ? fetch(r) : fetch(new Request(r.url, { cache: 'no-cache', credentials: 'same-origin' })).then(q => q.redirected ? fetch(r) : q);
  e.respondWith(fresh().then(res => { if (res.ok && !/config\.js|\/link$/.test(r.url)) { const cp = res.clone(); caches.open(C).then(async c => { await c.put(r, cp); const v = (r.url.match(/\/v-[\w-]+\//) || [])[0]; if (v && /main\.js$/.test(r.url)) for (const k of await c.keys()) { const o = (k.url.match(/\/v-[\w-]+\//) || [])[0]; if (o && o !== v) c.delete(k); } }).catch(() => {}); } return res; }).catch(() => caches.match(r)));
});
