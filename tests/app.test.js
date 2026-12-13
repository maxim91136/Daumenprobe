// App-Hülle (app/): bleibt von der Webseite getrennt und schickt nichts nach außen.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const stamm = path.join(__dirname, '..');
const lies = (p) => fs.readFileSync(path.join(stamm, p), 'utf8');

test('Webseite liefert den App-Ordner nicht aus', () => {
  const zeilen = lies('.assetsignore').split('\n').map((z) => z.trim());
  assert.ok(zeilen.includes('app'));
});

test('App-Brücke ruft kein Netz auf und bleibt auf der Webseite stumm', () => {
  const js = lies('app/nativ/app-nativ.js');
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|https?:\/\//.test(js));
  assert.match(js, /isNativePlatform/);
  assert.ok(!lies('index.html').includes('app-nativ.js'), 'die Webseite selbst bindet die App-Brücke nicht ein');
});

test('App-ID und Name stehen fest', () => {
  const c = JSON.parse(lies('app/capacitor.config.json'));
  assert.strictEqual(c.appId, 'com.dreierlabs.daumenprobe');
  assert.strictEqual(c.appName, 'Daumenprobe');
  assert.strictEqual(c.webDir, 'www');
});
