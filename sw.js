// Residency Log service worker — offline app shell + cached PDF libraries.
// Updates: every release bumps VERSION. The browser then installs this worker in the background;
// it WAITS (no automatic takeover) until the app asks it to activate, so the user is prompted
// "New version available — Refresh" instead of getting a half-updated page.
const VERSION = '2.5.2';
const CACHE = 'rlog-' + VERSION;
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png',
  './css/skins.css', './css/base.css', './css/motion.css', './css/cats.css',
  './js/app.js', './js/icons.js', './js/i18n.js', './js/db.js', './js/pdf.js', './js/cats.js', './js/sync.js',
  './sounds/meow1.wav', './sounds/meow2.wav', './sounds/meow3.wav', './sounds/yelp.wav', './sounds/mew.wav', './sounds/purr.wav'];
const LIBS = [
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // bypass the HTTP cache so the new version really gets the new files
    await c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
    await Promise.all(LIBS.map(u => fetch(u, { mode: 'cors' }).then(r => r.ok && c.put(u, r)).catch(() => {})));
  })());
});

self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
  if (e.data === 'VERSION') e.source?.postMessage({ type: 'VERSION', version: VERSION });
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    // remove this app's older caches only; Design 1 (/v1/) keeps its own
    for (const k of await caches.keys()) if (k !== CACHE && (k.startsWith('rlog-') || k === 'residency-log-v1')) await caches.delete(k);
    await self.clients.claim();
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
    // app files come from this version's cache, so the page stays consistent until the user accepts an update
    const hit = await c.match(req, { ignoreSearch: url.origin === location.origin });
    if (hit) return hit;
    try {
      const r = await fetch(req);
      if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone());   // fonts and other extras
      return r;
    } catch {
      if (req.mode === 'navigate') return (await c.match('./index.html')) || Response.error();
      return Response.error();
    }
  })());
});
