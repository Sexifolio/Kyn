// Update the cache name whenever the offline app shell changes.
const cacheName = 'akwe-biz-shell-1';
const shell = [
  '/biz/',
  '/biz/index.html',
  '/biz/app.mjs',
  '/biz/ledger.mjs',
  '/biz/storage.mjs',
  '/biz/biz.css',
  '/brand/akwe-biz.svg',
  '/brand/akwe-biz-mark.svg',
];
self.addEventListener('install', (e) =>
  e.waitUntil(caches.open(cacheName).then((c) => c.addAll(shell))),
);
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
  if (
    e.request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    !shell.includes(url.pathname)
  )
    return;
  e.respondWith(
    caches.open(cacheName).then(async (c) => (await c.match(url.pathname)) || fetch(e.request)),
  );
});
