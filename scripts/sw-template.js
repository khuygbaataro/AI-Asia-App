// Service worker: аппын файлуудыг төхөөрөмжид хадгалж, интернэтгүй үед нээнэ.
// Хувилбар, файлын жагсаалтыг scripts/make-sw.mjs бөглөнө. Хэрэглэгчийн өгөгдөл, /api/ хариуг ХЭЗЭЭ Ч хадгалахгүй.
const CACHE = 'amar-__VERSION__';
const FILES = __FILES__;
// Хөтөч «[id]», «+» зэргийг кодлохгүй илгээдэг тул тайлсан нэрээр нь тулгана.
const plain = (path) => {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
};
const KNOWN = new Map(FILES.map((url) => [plain(url), url]));

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        FILES.map(async (url) => {
          const res = await fetch(new Request(url, { cache: 'reload' }));
          const html = (res.headers.get('content-type') || '').includes('text/html');
          // Байхгүй файлд сервер index.html буцаадаг: буруу хуулбарыг хадгалахгүй, суулгацыг зогсооно.
          if (!res.ok || (html && url !== '/')) throw new Error('precache ' + url);
          await cache.put(url, res);
        }),
      ),
    ),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'amar-activate') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('amar-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname === '/api' || url.pathname.startsWith('/api/')) return;
  const key = KNOWN.get(plain(url.pathname)) || (req.mode === 'navigate' ? '/' : null);
  if (!key) return;
  // Админ панел үргэлж шинэ хувилбараараа нээгдэнэ. Интернэтгүй бол хадгалсныг харуулна.
  if (req.mode === 'navigate' && /^\/admin(\/|$)/.test(url.pathname)) {
    event.respondWith(fetch(req).catch(async () => (await (await caches.open(CACHE)).match(key)) || Response.error()));
    return;
  }
  event.respondWith(caches.open(CACHE).then(async (cache) => (await cache.match(key)) || fetch(req)));
});
