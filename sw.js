/* غرفة الوكلاء — service worker
   الشبكة الأول دايمًا، والكاش للطوارئ بس. عشان أول تحميل بعد أي نشر يجيب النسخة الجديدة. */
const CACHE = 'ghorfa-v22';
const ASSETS = ['./', './index.html', './app-v11.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).catch(() => {}));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE && k.indexOf('ghorfa-') === 0).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;   /* نداءات الموديلات مش بتلمس */

  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const fresh = await fetch(req, {cache: 'no-store'});
      if (fresh && fresh.ok) c.put(req, fresh.clone());
      return fresh;
    } catch (err) {
      const hit = await c.match(req, {ignoreSearch: true});
      if (hit) return hit;
      const fb = await c.match('./index.html');
      if (fb) return fb;
      throw err;
    }
  })());
});
