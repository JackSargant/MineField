// Saves the whole app on the phone, so it opens with no signal.
// Each file opens from the phone straight away, then its newest copy downloads in
// the background, so a change shows the next time the app opens. There is no build
// step or version number. Only edit this list if you add or remove a file.
const CACHE = 'last-orders-quick';
const FILES = [
  'index.html', 'manifest.webmanifest',
  'fonts/alfa-slab-one-latin-400-normal.woff2', 'fonts/figtree-latin-wght-normal.woff2',
  'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'classic/index.html', 'classic/app.js',
  'classic/fonts/big-shoulders-stencil-display-latin-700-normal.woff2',
  'classic/fonts/big-shoulders-stencil-display-latin-800-normal.woff2',
  'classic/fonts/big-shoulders-stencil-display-latin-900-normal.woff2',
  'classic/fonts/space-mono-latin-400-normal.woff2', 'classic/fonts/space-mono-latin-700-normal.woff2',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('last-orders-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const key = url.origin + url.pathname.replace(/\/$/, '/index.html');
  const saved = caches.open(CACHE).then(c => c.match(key));
  e.respondWith(saved.then(hit => hit || fetch(e.request)));
  e.waitUntil(saved.then(async hit => {
    if (!hit) return;
    const fresh = await fetch(key, { cache: 'no-cache' });
    if (fresh.ok && !fresh.redirected) await (await caches.open(CACHE)).put(key, fresh);
  }).catch(() => {}));
});
