// Akwè Biz offline shell. Network first, so a new version shows up at once when online;
// the cached copy opens the app offline. Fonts, icons and the Supabase script are cached as they load.
const cacheName = 'akwe-biz-shell-6';
const shell = [
  '/biz/',
  '/biz/index.html',
  '/biz/app.mjs',
  '/biz/ledger.mjs',
  '/biz/storage.mjs',
  '/biz/biz.css',
  '/shared/akwe-crypto.js',
  '/shared/akwe-streak.js',
  '/shared/akwe-theme.js',
  '/shared/akwe-theme.css',
  '/brand/akwe-biz.svg',
  '/brand/akwe-biz-light.svg',
  '/brand/akwe-biz-mark.svg',
];
const cdn = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com', 'cdn.jsdelivr.net'];
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(cacheName).then((c) => c.addAll(shell)));
});
self.addEventListener('activate', (e) =>
  e.waitUntil(
    Promise.all([
      self.clients.claim(),
      caches
        .keys()
        .then((names) =>
          Promise.all(
            names
              .filter((n) => n.startsWith('akwe-biz-shell-') && n !== cacheName)
              .map((n) => caches.delete(n)),
          ),
        ),
    ]),
  ),
);
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const own = url.origin === self.location.origin && shell.includes(url.pathname);
  const lib = cdn.includes(url.hostname);
  if (!own && !lib) return;
  const key = own ? url.pathname : e.request;
  e.respondWith(
    caches.open(cacheName).then(async (c) => {
      try {
        const res = await fetch(e.request);
        if (res.ok || res.type === 'opaque') c.put(key, res.clone());
        return res;
      } catch (err) {
        const hit = await c.match(key);
        if (hit) return hit;
        throw err;
      }
    }),
  );
});
