/* Service Worker - الشاعر لايف
   - الصفحات: الشبكة أولاً (تحديثات فورية) ثم الكاش عند انقطاع النت
   - ملفات المكتبات والخطوط: الكاش أولاً (تحميل أسرع)
   - Firebase / البث / TURN: لا يتم اعتراضها إطلاقاً */
const VERSION = 'v2';
const CACHE = 'alshaer-live-' + VERSION;

const SHELL = [
  './', './index.html', './teacher.html', './student.html', './parents.html', './manifest-teacher.json', './manifest-student.json', './logo.png',
  './icon-teacher-192.png', './icon-teacher-512.png', './icon-teacher-maskable-512.png'
];
const LIBS = [
  'https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/umd/react.production.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.2.0/umd/react-dom.production.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/babel-standalone/7.23.9/babel.min.js',
  'https://www.gstatic.com/firebasejs/9.22.1/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/9.22.1/firebase-database-compat.js',
  'https://www.gstatic.com/firebasejs/9.22.1/firebase-storage-compat.js'
];
const STATIC_HOSTS = ['cdnjs.cloudflare.com', 'www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.allSettled([
      ...SHELL.map(u => c.add(u)),
      ...LIBS.map(u => fetch(u, { mode: 'no-cors' }).then(r => c.put(u, r)))
    ]);
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('alshaer-live-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // صفحات التطبيق: الشبكة أولاً
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        const c = await caches.open(CACHE);
        c.put(req, res.clone());
        return res;
      } catch (_) {
        return (await caches.match(req)) || (await caches.match('./index.html')) || Response.error();
      }
    })());
    return;
  }

  // ملفات من نفس الموقع (أيقونات/manifest): الكاش أولاً مع تحديث بالخلفية
  if (url.origin === location.origin) {
    e.respondWith((async () => {
      const cached = await caches.match(req);
      const net = fetch(req).then(res => {
        if (res.ok) caches.open(CACHE).then(c => c.put(req, res.clone()));
        return res;
      }).catch(() => cached);
      return cached || net;
    })());
    return;
  }

  // مكتبات وخطوط خارجية: الكاش أولاً
  if (STATIC_HOSTS.includes(url.hostname)) {
    e.respondWith((async () => {
      const cached = await caches.match(req);
      if (cached) return cached;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') caches.open(CACHE).then(c => c.put(req, res.clone()));
      return res;
    })());
  }
  // أي شيء آخر (Firebase, WebRTC, ...) يمر مباشرة بدون تدخل
});
