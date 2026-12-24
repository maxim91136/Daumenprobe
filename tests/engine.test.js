/* Fragenmotor: lädt die Programmteile wie der Browser (gleiche Reihenfolge, gemeinsamer Gültigkeitsbereich), ohne Netz. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const ORDER = ['logic.js', 'places.js', 'i18n-de.js', 'i18n-en.js', 'fragen.js', 'wissen.js', 'messung.js', 'zustand.js', 'ansicht-start.js', 'bild.js', 'bild-teilen.js', 'ansicht-tag.js', 'ansicht-pruefung.js', 'ansicht-almanach.js', 'ansicht-reiter.js'];

function load() {
  const store = {};
  const win = {};
  const ctx = vm.createContext({
    window: win, console, Math, Date, JSON, Object, Array, String, Number, Promise, Set, Map, RegExp, Error, encodeURIComponent, parseInt, parseFloat,
    localStorage: { getItem: function (k) { return k in store ? store[k] : null; }, setItem: function (k, v) { store[k] = String(v); }, removeItem: function (k) { delete store[k]; } },
    navigator: { language: 'de-DE' },
    fetch: function () { return Promise.reject(new Error('kein Netz im Test')); },
    setTimeout: setTimeout, clearTimeout: clearTimeout, setInterval: function () { return 0; },
    document: { getElementById: function () { return null; }, documentElement: {} }
  });
  win.window = win;
  ORDER.forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f }); });
  return ctx;
}
const ctx = load();
const E = vm.runInContext('({ parseInvite, siteUrl, PERSON_YEAR, MAKERS, POOLS, CAT_OF, SHARED_POOL, FACTS, WIKI_TPL, S, I18N, RECENT_CLAIMS, newClaim, validClaim, claimText, ruleText, claimsFromSeed, familyOf, cityById })', ctx);

test('Jeder Fragetyp liefert eine gültige Behauptung mit vollständigen Texten (de und en)', () => {
  Object.keys(E.MAKERS).forEach(function (tpl) {
    for (let i = 0; i < 20; i++) {
      const c = E.MAKERS[tpl]();
      assert.equal(c.tpl, tpl);
      assert.ok(E.validClaim(c), tpl + ' ungültig: ' + JSON.stringify(c));
      ['de', 'en'].forEach(function (lg) {
        const t = E.claimText(c, lg), r = E.ruleText(c, lg);
        assert.ok(t && !/[{}]|undefined|NaN/.test(t), tpl + ' ' + lg + ' Text: ' + t);
        assert.ok(r && !/[{}]|undefined|NaN/.test(r), tpl + ' ' + lg + ' Regel: ' + r);
      });
    }
  });
});

test('Jeder Typ in den Spielstufen hat einen Maker, eine Kategorie und eine Familie', () => {
  ['s', 'm', 'l'].forEach(function (k) {
    E.POOLS[k].forEach(function (t) {
      assert.equal(typeof E.MAKERS[t], 'function', t + ' ohne Maker');
      assert.ok(E.CAT_OF[t] || E.WIKI_TPL[t], t + ' ohne Kategorie');
      assert.ok(E.familyOf(t), t + ' ohne Familie');
    });
  });
});

test('Abwechslung: nie zwei Fragen derselben Themenfamilie oder Stadt hintereinander', () => {
  ['s', 'm', 'l'].forEach(function (lv) {
    E.S.level = lv;
    let bad = 0;
    for (let day = 0; day < 300; day++) {
      E.RECENT_CLAIMS.length = 0;
      let prev = null;
      for (let q = 0; q < 10; q++) {
        const c = E.newClaim();
        if (prev && (E.familyOf(prev.tpl) === E.familyOf(c.tpl) || (c.city && prev.city === c.city))) bad++;
        prev = c;
      }
    }
    assert.equal(bad, 0, 'Stufe ' + lv);
  });
});

test('Tagesfrage und Duell: gleiches Startwort gibt gleiche Fragen', () => {
  const a = E.claimsFromSeed('test-2026-12-04', 10), b = E.claimsFromSeed('test-2026-12-04', 10), c = E.claimsFromSeed('anderes-wort', 10);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  a.forEach(function (x) { assert.ok(E.SHARED_POOL.indexOf(x.tpl) >= 0); });
});

test('Texte: de und en haben dieselben Fragetypen', () => {
  ['claims', 'rules', 'measure_msg'].forEach(function (k) {
    assert.deepEqual(Object.keys(E.I18N.de[k]).sort(), Object.keys(E.I18N.en[k]).sort(), k);
  });
});

test('Personenfragen: mindestens 10 Jahre Abstand, jede Person hat ein Jahr', () => {
  {
    E.FACTS.fperson.list.forEach(function (p) { assert.ok(E.PERSON_YEAR[p] > 1000, 'Jahr fehlt: ' + p); });
  }
  for (let i = 0; i < 3000; i++) {
    const c = E.MAKERS.fperson();
    assert.ok(Math.abs(E.PERSON_YEAR[c.x] - E.PERSON_YEAR[c.y]) >= 10, c.x + ' / ' + c.y);
  }
});

test('Duell-Einladung wird aus Link, Linkteil und Fremdtext gelesen', () => {
  const a = E.parseInvite('https://daumenprobe.com/#d=ab12cd&o=hmhhm&p=26');
  assert.deepEqual(JSON.parse(JSON.stringify(a)), { seed: 'ab12cd', row: 'hmhhm', pts: 26, secs: null, lv: 'l', re: false });
  assert.equal(E.parseInvite('Daumenprobe-Duell 🟩🟥 https://x.de/#d=ZZ99yy').seed, 'zz99yy');
  assert.equal(E.parseInvite('#d=ab12cd&o=hmhhm&p=-7').pts, -7);
  assert.equal(E.parseInvite('kein Link hier'), null);
  assert.equal(E.parseInvite(''), null);
});

test('ISS-Fragen (Münzwürfe) sind in keiner Stufe mehr im Spiel, die Maker bleiben für alte Spielstände', () => {
  ['s', 'm', 'l'].forEach(function (k) { ['iss', 'isssun', 'isseast'].forEach(function (n) { assert.ok(E.POOLS[k].indexOf(n) < 0, n + ' in ' + k); }); });
  assert.ok(E.MAKERS.iss && E.MAKERS.isssun && E.MAKERS.isseast);
});

test('Reiter: Start, Fortschritt und Einstellungen bauen sich ohne Fehler, Startseite bleibt schlank', () => {
  vm.runInContext("if (typeof pctTxt === 'undefined') globalThis.pctTxt = function (n) { return n + ' %'; };", ctx); /* steht sonst in app.js */
  const V = vm.runInContext('({ viewHome, viewStats, viewSettings, S })', ctx);
  ['de', 'en'].forEach(function (l) {
    V.S.lang = l;
    const home = V.viewHome(), stats = V.viewStats(), set = V.viewSettings();
    [home, stats, set].forEach(function (h) { assert.ok(h.includes('class="tabbar"')); });
    assert.ok(home.includes('data-act="start"'));
    ['data-act="lang"', 'data-act="level"', 'data-act="skin"', 'id="backup"', 'class="story"'].forEach(function (k) { assert.ok(!home.includes(k), 'nicht auf der Startseite: ' + k); });
    ['data-act="lang"', 'data-act="mode-set"', 'data-act="level"', 'data-act="skin"', 'id="backup"', 'data-act="faq"'].forEach(function (k) { assert.ok(set.includes(k), 'in den Einstellungen: ' + k); });
  });
  V.S.lang = 'de';
});

test('Teilen-Adresse ist in der App immer die öffentliche Domain', () => {
  const app = { protocol: 'capacitor:', hostname: 'localhost', origin: 'capacitor://localhost', pathname: '/' };
  assert.equal(E.siteUrl(app), 'https://daumenprobe.com/');
  assert.equal(E.siteUrl({ protocol: 'file:', hostname: '', origin: 'null', pathname: '/x/index.html' }), 'https://daumenprobe.com/');
  assert.equal(E.siteUrl({ protocol: 'http:', hostname: 'localhost', origin: 'http://localhost:8080', pathname: '/' }), 'https://daumenprobe.com/');
  assert.equal(E.siteUrl({ protocol: 'https:', hostname: 'daumenprobe.com', origin: 'https://daumenprobe.com', pathname: '/' }), 'https://daumenprobe.com/');
});

test('Duell-Link: Zeit (&t=) wird gelesen, alte Links ohne Zeit gehen weiter', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(E.parseInvite('#d=abc123&o=hhmhm&p=12&t=41'))), { seed: 'abc123', row: 'hhmhm', pts: 12, secs: 41, lv: 'l', re: false });
  const alt = E.parseInvite('#d=abc123&o=hhmhm&p=12');
  assert.equal(alt.secs, null); assert.equal(alt.pts, 12);
});

test('Zeit abgelaufen ohne Tipp: 0 Punkte, zählt als daneben, fließt nicht in die Auswertung', () => {
  const r = vm.runInContext('(function(){ const rec = { id: "t1", claim: newClaim(), tip: true, conf: 50, level: "l", duel: "x", noTip: true, secs: 20, resolved: false }; finishTip(rec, { outcome: true, shown: null }); S.tips.push(rec); return { rec: rec, n: resolvedTips().length, hit: DP.isHit(rec.tip, rec.outcome) }; })()', ctx);
  assert.equal(r.rec.pts, 0); assert.equal(r.hit, false); assert.equal(r.n, 0);
});

test('Zeit abgelaufen mit Tipp: Punkte wie üblich', () => {
  const rec = vm.runInContext('(function(){ const rec = { id: "t2", claim: newClaim(), tip: true, conf: 50, level: "l", timedOut: true, resolved: false }; finishTip(rec, { outcome: true, shown: null }); return rec; })()', ctx);
  assert.equal(rec.pts, 5);
});

test('Duell-Teilentext: Zeit steht hinter den Punkten (DE und EN)', () => {
  ['de', 'en'].forEach((lg) => {
    const t = E.I18N[lg];
    const s = vm.runInContext('fill', ctx)(t.duel_share_text, { row: 'X', p: '-4', s: ' · ' + vm.runInContext('fill', ctx)(t.in_secs, { s: 48 }) });
    assert.match(s, /-4 (Punkte|points) · in 48 s\n/);
  });
});

test('Duell-Stufe: steckt im Link (&l=), gilt für beide und ersetzt die eigene Einstellung', () => {
  assert.equal(E.parseInvite('#d=abc123&o=hhmhm&p=12&t=41&l=s').lv, 's');
  assert.equal(E.parseInvite('#d=abc123&o=hhmhm&p=12').lv, 'l');
  const r = vm.runInContext('(function(){ S.level = "s"; S.duels.zz = { day: utcKey(), level: "m" }; ui.duel = { seed: "zz", i: 0 }; const a = lvl(), n = steps().length; ui.duel = null; const b = lvl(); S.duels.zz.done = true; return { a: a, n: n, b: b, free: duelFree(), m: duelToday("m"), s: duelToday("s") }; })()', ctx);
  assert.equal(r.a, 'm'); assert.equal(r.n, 6); assert.equal(r.b, 's');
  assert.equal(r.m, true); assert.equal(r.s, false); assert.equal(r.free, true);
});

test('Teilen-Texte: Absätze, Leerzeile vor dem Link, keine Platzhalter übrig (DE und EN)', () => {
  const fillF = vm.runInContext('fill', ctx);
  ['de', 'en'].forEach((lg) => {
    const t = E.I18N[lg];
    const texte = [
      fillF(t.type_share, { n: 'Der Zauderer', d: 'Du triffst öfter, als du dir zutraust.' }),
      fillF(t.status_share_text, { r: 'Neuling', p: '+5', s: '', h: 50 }),
      fillF(t.day_share_text, { d: '20. Dezember', row: '🟩🟥', h: 1, n: 2, p: '+3' }),
      fillF(t.duel_share_text, { l: t.lvl.s, row: '🟩🟥', p: '+3', s: ' · ' + fillF(t.in_secs, { s: 9 }) }),
      fillF(t.share_head, { n: 7 }) + '\n\n🟩\n\nBehauptung\n' + fillF(t.share_pts, { p: '+5' }) + '\n\n' + t.share_cta
    ];
    texte.forEach((x) => { assert.ok(!/[{}]|undefined/.test(x), lg + ': ' + x); assert.ok(/\n\n/.test(x), lg + ' ohne Absatz: ' + x); assert.ok(!/\n\n\n/.test(x)); });
    assert.match(texte[0], /^[^\n]+:\n\n[^\n]+\n[^\n]+\n\n[^\n]+\?$/);
  });
});
