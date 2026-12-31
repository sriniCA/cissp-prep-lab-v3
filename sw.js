// Offline-first service worker: precache the app shell, then cache-first with background refresh.
const VERSION = 'v3.6.0';
const CACHE = 'cpl-' + VERSION;
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'css/styles.css',
  'js/main.js', 'js/util.js', 'js/store.js', 'js/data.js',
  'js/views/home.js', 'js/views/setup.js', 'js/views/quiz.js', 'js/views/concepts.js', 'js/views/acronyms.js', 'js/views/progress.js', 'js/views/jobs.js', 'js/views/tracker.js', 'js/views/mockinterview.js', 'js/skills.js', 'js/skills-java.js', 'js/docs.js', 'js/resume.js',
  'data/questions.json', 'data/concepts.json', 'data/acronyms.json'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('cpl-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(res => { if (res.ok) caches.open(CACHE).then(c => c.put(req, res.clone())); return res; }).catch(() => hit);
    return hit || net;
  }));
});
