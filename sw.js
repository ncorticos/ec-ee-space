/* EC&EE Space: installable app. Pages and text always come fresh from the network
   (the book changes often); the cached copy is only used when offline. Images,
   audio and video are cached as they are opened. */
const PREFIX = 'ecee-space-', CACHE = PREFIX + 'v9';   /* the other course tools share this origin: only touch our own caches */
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'tools.js?v=44', 'manifest.webmanifest', 'icons/icon-192.png']))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin || r.headers.has('range')) return;
  const text = r.mode === 'navigate' || /\.(html|json|md|txt|js|css|webmanifest)$/.test(new URL(r.url).pathname) || new URL(r.url).pathname.endsWith('/');
  if (text) {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(k => k.put(r, c)); } return res; }).catch(() => caches.match(r).then(hit => hit || (r.mode === 'navigate' ? caches.match('./') : Response.error()))));
  } else if (!/\.(mp3|mp4)$/.test(new URL(r.url).pathname)) {
    e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(k => k.put(r, c)); } return res; })));
  }
});
