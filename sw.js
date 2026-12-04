// Residency Log service worker — offline app shell + cached PDF libraries
const CACHE = 'rlog-main-6';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png',
  './css/skins.css', './css/base.css', './css/motion.css', './css/cats.css', './js/cats.js', './sounds/meow1.m4a', './sounds/meow2.m4a', './sounds/mew5.m4a', './sounds/purr.wav', './js/app.js', './js/icons.js', './js/i18n.js', './js/db.js', './js/pdf.js'];
const LIBS = [
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(SHELL);
    await Promise.all(LIBS.map(u => fetch(u, { mode: 'cors' }).then(r => r.ok && c.put(u, r)).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    // only remove this app's own old caches; Design 1 (/v1/) keeps its own
    for (const k of await caches.keys()) if (k !== CACHE && (k.startsWith('rlog-main-') || k === 'residency-log-v1')) await caches.delete(k);
    self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin && url.pathname.includes('/v1/')) return; // Design 1 has its own worker
  const cacheable = url.origin === location.origin || url.host === 'cdnjs.cloudflare.com' || url.host.endsWith('gstatic.com') || url.host === 'fonts.googleapis.com';
  if (!cacheable) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req, { ignoreSearch: url.origin === location.origin });
    const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const r = await net;
    if (r) return r;
    if (req.mode === 'navigate') return (await c.match('./index.html')) || Response.error();
    return Response.error();
  })());
});
