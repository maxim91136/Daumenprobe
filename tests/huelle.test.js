'use strict';
/* Hülle um das Spiel: Offline-Speicher (sw.js), Hell/Dunkel (mode.js), Siegel im Fuß (dl360.js), Herunterziehen (frisch.js). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const F = require('../frisch.js');
const { Dokument } = require('./helfer/mini-dom.js');
const ordner = path.join(__dirname, '..');
const lade = (f, welt) => vm.runInContext(fs.readFileSync(path.join(ordner, f), 'utf8'), vm.createContext(welt), { filename: path.join(ordner, f) });
const ruhe = () => new Promise((ok) => setTimeout(ok, 5));

function helfer(netz) {
  const hoerer = {}, speicher = new Map(), rufe = [];
  const self = { addEventListener: (a, f) => { hoerer[a] = f; }, skipWaiting: () => rufe.push('skip'), clients: { claim: () => rufe.push('claim') }, location: { origin: 'https://daumenprobe.com' } };
  const c = { addAll: (l) => { rufe.push(l); return Promise.resolve(); }, put: (r, a) => { speicher.set(r.url, a); return Promise.resolve(); } };
  lade('sw.js', { self, URL, Promise, caches: { open: () => Promise.resolve(c), match: (r) => Promise.resolve(speicher.get(r.url || r)) }, fetch: (r) => netz(r), Response: { error: () => 'netzfehler' } });
  const hole = async (url, mode = 'no-cors', method = 'GET') => { let antwort; hoerer.fetch({ request: { url, mode, method }, respondWith: (p) => { antwort = p; }, waitUntil() {} }); const r = await antwort; await ruhe(); return r; };
  return { hoerer, speicher, rufe, hole };
}

test('sw.js: merkt nur gelungene Antworten, fremde Adressen und Messdaten laufen vorbei', async () => {
  let antwort = { ok: true, clone: () => 'kopie' };
  const h = helfer(() => (antwort ? Promise.resolve(antwort) : Promise.reject(new Error('offline'))));
  await h.hole('https://daumenprobe.com/app.js');
  assert.equal(h.speicher.get('https://daumenprobe.com/app.js'), 'kopie');
  antwort = { ok: false, status: 502, clone: () => 'fehlerseite' };
  await h.hole('https://daumenprobe.com/app.js');
  assert.equal(h.speicher.get('https://daumenprobe.com/app.js'), 'kopie', 'eine Fehlerseite ersetzt nie die gute Datei');
  assert.equal(await h.hole('https://api.open-meteo.com/v1/forecast'), undefined);
  assert.equal(await h.hole('https://daumenprobe.com/app.js', 'no-cors', 'POST'), undefined);
  antwort = null;
  h.speicher.set('./', 'startseite');
  assert.equal(await h.hole('https://daumenprobe.com/app.js'), 'kopie');
  assert.equal(await h.hole('https://daumenprobe.com/duell', 'navigate'), 'startseite');
  assert.equal(await h.hole('https://daumenprobe.com/fehlt.js'), 'netzfehler', 'nie HTML statt eines Skripts');
});

test('sw.js: Hülle wird beim Einrichten geladen, jede Datei darin gibt es', async () => {
  const h = helfer(() => Promise.reject(new Error('offline')));
  h.hoerer.install({ waitUntil() {} }); h.hoerer.activate({ waitUntil() {} }); h.hoerer.message({ data: 'skipWaiting' });
  await ruhe();
  h.rufe.find(Array.isArray).filter((f) => f !== './').forEach((f) => assert.ok(fs.existsSync(path.join(ordner, f)), f));
  assert.ok(h.rufe.includes('skip') && h.rufe.includes('claim'));
});

test('mode.js: Auto folgt dem Gerät, eigene Wahl bleibt gespeichert', () => {
  const document = new Dokument(), speicher = {}, mq = { matches: true, addEventListener(a, f) { mq.f = f; } };
  const window = { matchMedia: () => mq };
  lade('mode.js', { window, document, localStorage: { getItem: (k) => speicher[k] || null, setItem: (k, v) => { speicher[k] = v; }, removeItem: (k) => { delete speicher[k]; } } });
  const jetzt = () => document.documentElement.getAttribute('data-mode');
  assert.equal(jetzt(), 'light');
  mq.matches = false; mq.f();
  assert.equal(jetzt(), 'dark');
  window.dpMode.set('light');
  assert.deepEqual([jetzt(), speicher['daumenprobe.mode'], window.dpMode.get()], ['light', 'light', 'light']);
  window.dpMode.set('auto');
  assert.deepEqual([jetzt(), Object.keys(speicher).length], ['dark', 0]);
});

test('dl360.js: Siegel hängt einmal im Fuß und wechselt mit der Sprache', () => {
  const document = new Dokument();
  document.documentElement.innerHTML = '<body><footer></footer></body>';
  document.documentElement.lang = 'de';
  document.currentScript = { getAttribute: (n) => (n === 'data-domain' ? 'daumenprobe.com' : null) };
  let melde;
  lade('dl360.js', { document, window: { requestAnimationFrame: (f) => f() }, location: { hostname: 'daumenprobe.com' }, MutationObserver: class { constructor(f) { melde = f; } observe() {} } });
  const a = () => document.querySelector('footer').querySelectorAll('a');
  assert.equal(a().length, 1);
  assert.equal(a()[0].href, 'https://dreierlabs.com/audit/#dl360-daumenprobe.com');
  document.documentElement.lang = 'en'; melde();
  assert.equal(a()[0].href, 'https://dreierlabs.com/en/audit/#dl360-daumenprobe.com');
});

test('frisch.js: in der Web-App lädt langes Ziehen neu, kurzes nicht', () => {
  const h = {}, rufe = [], doc = new Dokument();
  doc.documentElement.innerHTML = '<body></body>'; doc.body = doc.querySelector('body');
  doc.addEventListener = (a, f) => { h[a] = f; };
  const nav = { standalone: true, language: 'de', vibrate: () => rufe.push('haptik') };
  F.start({ document: doc, navigator: nav, pageYOffset: 0, setTimeout: (f) => f(), location: { reload: () => rufe.push('neu') } });
  const zieh = (dy) => {
    h.touchstart({ touches: [{ clientX: 0, clientY: 0 }], target: null });
    h.touchmove({ touches: [{ clientX: 0, clientY: dy }] });
    h.touchend();
  };
  zieh(F.PULL_AT - 5);
  assert.deepEqual(rufe, []);
  zieh(-30);
  h.touchstart({ touches: [{ clientX: 0, clientY: 0 }], target: null }); h.touchcancel();
  zieh(F.PULL_AT + 5);
  assert.deepEqual(rufe, ['haptik', 'neu']);
});
