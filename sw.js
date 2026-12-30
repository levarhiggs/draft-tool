const CACHE = 'csbc-draft-v120';
const SHELL = [
  '/draft-tool/',
  '/draft-tool/index.html',
  '/draft-tool/schedules.html',
  '/draft-tool/practice-schedule.html',
  '/draft-tool/practice-schedule.js',
  '/draft-tool/practice-schedule.css',
  '/draft-tool/directory.html',
  '/draft-tool/player.html',
  '/draft-tool/rotations.html',
  '/draft-tool/gameboard.html',
  '/draft-tool/draft-board.html',
  '/draft-tool/draft-board.js',
  '/draft-tool/draft-results.html',
  '/draft-tool/standings.html',
  '/draft-tool/playoffs.html',
  '/draft-tool/playoffs-26.2.html',
  '/draft-tool/playoffs-26.3.html',
  '/draft-tool/app.js',
  '/draft-tool/player.js',
  '/draft-tool/player-list-controls.js',
  '/draft-tool/rotations.js',
  '/draft-tool/rotations-engine.js',
  '/draft-tool/defense.js',
  '/draft-tool/primer.html',
  '/draft-tool/primer.js',
  '/draft-tool/defense-primer.html',
  '/draft-tool/assets/primer-top.png',
  '/draft-tool/assets/primer-bottom.png',
  '/draft-tool/assets/primer-options.png',
  '/draft-tool/players-data.js',
  '/draft-tool/season-config.js',
  '/draft-tool/player-identity.js',
  '/draft-tool/player-contacts.js',
  '/draft-tool/schedule.js',
  '/draft-tool/schedule-data.js',
  '/draft-tool/gameboard.js',
  '/draft-tool/standings.js',
  '/draft-tool/playoffs-26.3.js',
  '/draft-tool/playoffs-summary.js',
  '/draft-tool/playoffs-summary.css',
  '/draft-tool/playoffs-26.2.js',
  '/draft-tool/playoffs-seasons.js',
  '/draft-tool/media-admin.html',
  '/draft-tool/media-gallery.html',
  '/draft-tool/media-permissions.js',
  '/draft-tool/media-gallery.js',
  '/draft-tool/prior-clips.js',
  '/draft-tool/media-page.js',
  '/draft-tool/media-admin.js',
  '/draft-tool/media-config.js',
  '/draft-tool/media-data.js',
  '/draft-tool/media-promotions.js',
  '/draft-tool/media-submit.js',
  '/draft-tool/media-upload.js',
  '/draft-tool/side-menu.js',
  '/draft-tool/coach-login.js',
  '/draft-tool/coaches-config.js',
  '/draft-tool/firebase.js',
  '/draft-tool/firebase-config.js',
  '/draft-tool/jersey-picker.js',
  '/draft-tool/style.css',
  '/draft-tool/manifest.json',
  '/draft-tool/icon-192.png',
  '/draft-tool/icon-512.png',
  '/draft-tool/favicon.png',
  '/draft-tool/assets/26.2-champions.jpg',
  '/draft-tool/assets/26.3-champions.jpg',
  '/draft-tool/winter-2026-roster.csv',
  '/draft-tool/winter-2026-schedule.csv',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Network-first for everything — fall back to cache only when offline
self.addEventListener('fetch', e => {
  e.respondWith(
    fetch(e.request)
      .then(res => {
        // Update cache with fresh response for shell files
        if (res.ok && e.request.method === 'GET') {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
