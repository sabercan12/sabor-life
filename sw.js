/* Sabor Life PWA - network-first for the page, cache-first for hashed assets */
const CACHE = 'saborlife-v19';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => Promise.all(SHELL.map(u => fetch(new Request(u, { cache: 'reload' })).then(r => r.ok && cache.put(u, r)).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  if (event.request.mode === 'navigate') {
    // الشبكة الأول، بس لو اتأخرت أكتر من ٢.٥ ثانية بنعرض النسخة المحفوظة على طول
    // بدل ما الشاشة تفضل فاضية.
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match('index.html', { ignoreSearch: true });
      const net = fetch(new Request(event.request.url, { cache: 'no-cache' })).then(response => {
        if (response.ok) cache.put('index.html', response.clone());
        return response;
      });
      if (!cached) return net;
      const winner = await Promise.race([
        net.catch(() => null),
        new Promise(resolve => setTimeout(() => resolve(null), 2500)),
      ]);
      return winner || cached;
    })());
    return;
  }
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(hit => hit || fetch(event.request).then(response => {
      if (response.ok) { const copy = response.clone(); caches.open(CACHE).then(c => c.put(event.request, copy)); }
      return response;
    }))
  );
});

// التنبيهات: لما يدوس على التنبيه يفتح التطبيق (أو يرجّع التاب المفتوح).
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of list) {
      if ('focus' in client) return client.focus();
    }
    if (self.clients.openWindow) return self.clients.openWindow('./');
  })());
});
