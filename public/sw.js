const cacheName = 'musigo-recovery';
const fallback = '/offline.html';

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(cacheName).then((cache) => cache.add(fallback)));
});

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.mode !== 'navigate' || request.method !== 'GET' || request.url !== self.registration.scope) return;

    event.respondWith(fetch(request, { cache: 'no-store' }).catch(() => caches.match(fallback, { cacheName })));
});
