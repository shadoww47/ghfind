// ghfind service worker: app shell works offline. API calls are never cached here.
const VERSION = 'ghfind-v3.0.0';
const SHELL = ['./', 'index.html', 'css/app.css', 'css/game.css', 'manifest.webmanifest', 'assets/icon.svg', 'assets/icon-192.png', 'assets/icon-512.png',
  'js/main.js', 'js/util.js', 'js/md.js', 'js/store.js', 'js/api.js', 'js/charts.js', 'js/fx.js', 'js/ui.js', 'js/router.js', 'js/theme.js',
  'js/cards.js', 'js/exporter.js', 'js/search.js', 'js/trending.js', 'js/alerts.js', 'js/collections.js', 'js/compare.js', 'js/media.js',
  'js/repo.js', 'js/badges.js', 'js/askme.js', 'js/discover.js', 'js/fame.js', 'js/user.js', 'js/palette.js', 'js/settings.js', 'js/game.js', 'js/quests.js', 'js/power.js', 'js/share.js', 'js/analyze.js', 'js/battle.js', 'js/tiers.js', 'js/awesome.js', 'js/reader.js', 'js/dashboard.js', 'js/hub.js', 'js/mascot.js', 'js/music.js'];

self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => null);
    return hit || (await net) || (e.request.mode === 'navigate' ? c.match('index.html') : new Response('', { status: 504 }));
  }));
});
