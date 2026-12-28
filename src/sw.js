// The build supplies files and version. Let existing tabs finish on their current version.
const prefix = 'jamhub-shell-';
const cacheName = prefix + version;
const urls = new Set(Object.keys(files).map(path => new URL(path, self.location.origin).href));

self.addEventListener('install', event => {
  const requests = Object.entries(files).map(([path, hash]) => new Request(new URL(path, self.location.origin), {
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    integrity: 'sha256-' + hash,
  }));
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(requests)));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(prefix) && key !== cacheName)
    .map(key => caches.delete(key)))));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !urls.has(request.url) || request.headers.has('authorization') ||
      request.headers.has('range')) return;
  event.respondWith(caches.match(request, {cacheName}).then(hit => hit || fetch(request)));
});
