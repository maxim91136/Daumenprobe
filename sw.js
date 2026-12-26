/* Offline-Hülle: gleiche Herkunft zuerst aus dem Netz (damit Updates sofort da sind), sonst aus dem Speicher. Messdaten laufen nie darüber. */
const CACHE = 'daumenprobe-shell';
const SHELL = ['./', 'style.css', 'logic.js', 'neu.js', 'places.js', 'i18n-de.js', 'i18n-en.js', 'fragen.js', 'wissen.js', 'ziehen-daten.js', 'ziehen.js', 'messung.js', 'zustand.js', 'ansicht-start.js', 'bild.js', 'bild-teilen.js', 'ansicht-tag.js', 'ansicht-pruefung.js', 'ansicht-almanach.js', 'ansicht-reiter.js', 'melden.js', 'selbsttest.js', 'sichern.js', 'app.js', 'frisch.js', 'manifest.webmanifest', 'icon-192.png', 'mode.js'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('message', function (e) { if (e.data === 'skipWaiting') self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) {
    /* nur gelungene Antworten merken; eine Fehlerseite soll offline nie an die Stelle der echten Datei treten */
    if (r.ok && !r.redirected) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(function (c) { return c.put(e.request, copy); })); }
    return r;
  }).catch(function () { return caches.match(e.request).then(function (m) { return m || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()); }); }));
});
