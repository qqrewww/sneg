const CACHE_NAME = 'snegoschetchik-pwa-v3.3';
const ASSETS = ['./', './index.html'];
const NETWORK_TIMEOUT_MS = 3000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (!event.request.url.startsWith(self.location.origin)) return;

  const networkFetch = fetch(event.request).then((res) => {
    if (res && res.status === 200) {
      const copy = res.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
    }
    return res;
  });

  const fallbackFromCache = () =>
    caches.match(event.request).then((r) => r || caches.match('./index.html'));

  event.respondWith(
    new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        fallbackFromCache().then((cached) => {
          if (cached && !settled) {
            settled = true;
            resolve(cached);
          }
        });
      }, NETWORK_TIMEOUT_MS);

      networkFetch
        .then((res) => {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            resolve(res);
          }
        })
        .catch(() => {
          clearTimeout(timer);
          if (!settled) {
            fallbackFromCache().then((cached) => {
              settled = true;
              if (cached) resolve(cached);
              else reject(new Error('Offline and not cached'));
            });
          }
        });
    })
  );
});
