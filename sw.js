/* Offline-Hülle: gleiche Herkunft zuerst aus dem Netz (damit Updates sofort da sind), sonst aus dem Speicher. Messdaten laufen nie darüber. */
const CACHE = 'daumenprobe-shell';
const SHELL = ['./', 'index.html', 'style.css', 'logic.js', 'neu.js', 'places.js', 'i18n-de.js', 'i18n-en.js', 'fragen.js', 'wissen.js', 'messung.js', 'zustand.js', 'ansicht-start.js', 'ansicht-tag.js', 'ansicht-pruefung.js', 'ansicht-almanach.js', 'ansicht-reiter.js', 'melden.js', 'selbsttest.js', 'app.js', 'frisch.js', 'manifest.webmanifest', 'icon-192.png', 'mode.js'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('message', function (e) { if (e.data === 'skipWaiting') self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) {
    const copy = r.clone();
    caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
    return r;
  }).catch(function () { return caches.match(e.request).then(function (m) { return m || caches.match('index.html'); }); }));
});
