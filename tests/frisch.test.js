'use strict';
// Tests für frisch.js: Standalone-Erkennung, Zugschwelle, Abwesenheitsschwelle, Vorrang der Seitengesten.
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../frisch.js');

test('isStandalone: iOS-Flag oder display-mode, sonst nein', () => {
  assert.equal(F.isStandalone({ standalone: true }, {}), true);
  assert.equal(F.isStandalone({}, { matchMedia: (q) => ({ matches: q === '(display-mode: standalone)' }) }), true);
  assert.equal(F.isStandalone({ standalone: false }, { matchMedia: () => ({ matches: false }) }), false);
  assert.equal(F.isStandalone({}, {}), false);
  assert.equal(F.isStandalone({}, { matchMedia: () => { throw new Error('x'); } }), false);
});

test('pullStage: Schwellen beim Ziehen', () => {
  assert.equal(F.pullStage(0), 'none');
  assert.equal(F.pullStage(-20), 'none');
  assert.equal(F.pullStage(F.SHOW_AT), 'none');
  assert.equal(F.pullStage(F.SHOW_AT + 1), 'pull');
  assert.equal(F.pullStage(F.PULL_AT - 1), 'pull');
  assert.equal(F.pullStage(F.PULL_AT), 'release');
  assert.equal(F.pullStage(300), 'release');
});

test('pullValid: nur oben, nur nach unten, nur überwiegend senkrecht', () => {
  assert.equal(F.pullValid(0, 5, 60), true);
  assert.equal(F.pullValid(40, 5, 60), false);
  assert.equal(F.pullValid(0, 5, -60), false);
  assert.equal(F.pullValid(0, 80, 60), false);
});

test('awayLongEnough: genau 30 s zählen, weniger nicht', () => {
  assert.equal(F.awayLongEnough(1000, 1000 + 29999), false);
  assert.equal(F.awayLongEnough(1000, 1000 + 30000), true);
  assert.equal(F.awayLongEnough(null, 99999), false);
});

test('blocked: Regler, Eingabefelder und Wischkarte behalten ihre Geste', () => {
  const mk = (hit) => ({ closest: (sel) => (sel.split(',').map((s) => s.trim()).includes(hit) ? {} : null) });
  assert.equal(F.blocked(mk('input')), true);
  assert.equal(F.blocked(mk('.swipe')), true);
  assert.equal(F.blocked(mk('[data-nopull]')), true);
  assert.equal(F.blocked(mk('p')), false);
  assert.equal(F.blocked(null), false);
});

test('start: im normalen Browser kein Zughörer, Rückkehr nach 30 s prüft auf neue Fassung', async () => {
  const listeners = {}, calls = [];
  const reg = { waiting: null, update: () => { calls.push('update'); return Promise.resolve(); } };
  const doc = { visibilityState: 'visible', addEventListener: (t, f) => { listeners[t] = f; }, body: {} };
  const nav = { language: 'de', serviceWorker: { controller: {}, addEventListener() {}, getRegistration: () => Promise.resolve(reg) } };
  const win = { document: doc, navigator: nav, location: { reload() { calls.push('reload'); } } };
  const realNow = Date.now; let t = 1e6; Date.now = () => t;
  try {
    F.start(win);
    assert.equal(listeners.touchstart, undefined); // nicht standalone
    doc.visibilityState = 'hidden'; listeners.visibilitychange();
    t += 10000; doc.visibilityState = 'visible'; listeners.visibilitychange();
    await new Promise((r) => setImmediate(r));
    assert.deepEqual(calls, []); // zu kurz weg
    doc.visibilityState = 'hidden'; listeners.visibilitychange();
    t += 30000; doc.visibilityState = 'visible'; listeners.visibilitychange();
    await new Promise((r) => setImmediate(r));
    assert.deepEqual(calls, ['update']);
  } finally { Date.now = realNow; }
});
