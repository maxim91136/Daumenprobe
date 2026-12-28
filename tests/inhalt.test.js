'use strict';
/* Inhalte: Texte vollständig in beiden Sprachen, geteilte Fragen unverändert, jeder Fragetyp von der Behauptung bis zum Ergebnis, Mond gegen bekannte Werte. */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const L = require('../logic.js');
const { spiel, stand } = require('./helfer/spiel.js');
const lies = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

/* Alle Schlüsselwege eines Textbaums, z. B. claims.temp */
function wege(o, vor = '') {
  return Object.keys(o).flatMap((k) => (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? wege(o[k], vor + k + '.') : [vor + k]));
}

test('Texte: Deutsch und Englisch haben dieselben Schlüssel und dieselben Platzhalter', () => {
  const g = spiel();
  const { de, en } = g.lauf('I18N');
  assert.deepEqual(wege(de).sort(), wege(en).sort());
  const hole = (o, w) => w.split('.').reduce((x, k) => x[k], o);
  wege(de).forEach((w) => {
    const a = hole(de, w), b = hole(en, w);
    if (typeof a !== 'string') return;
    const p = (s) => [...new Set(s.match(/\{\w+\}/g) || [])].sort();
    assert.deepEqual(p(a), p(b), w);
    assert.doesNotMatch(a, /spannend|(^|[.!?] )Und /, w);
  });
});

test('Texte: kein Schlüssel steht doppelt auf der obersten Ebene (der zweite würde den ersten still ersetzen)', () => {
  ['i18n-de.js', 'i18n-en.js'].forEach((f) => {
    const namen = [...lies(f).matchAll(/^ {4}(\w+):/gm)].map((m) => m[1]);
    assert.ok(namen.length > 50, f);
    assert.deepEqual(namen.filter((n, i) => namen.indexOf(n) !== i), [], f);
  });
});

test('Tagesfrage und Duelle: dieselben Startworte ergeben für immer dieselben Fragen', () => {
  const g = spiel({ stand: stand(3) });
  const summe = (schub) => {
    g.zeiten.schub = schub;
    const alle = g.lauf("(function () { const o = []; for (let i = 0; i < 500; i++) o.push(claimsFromSeed('duell:s' + i, 5)); for (let i = 0; i < 200; i++) o.push(dailyClaim('tag-' + i)); return JSON.stringify(o); })()");
    return crypto.createHash('sha256').update(alle).digest('hex').slice(0, 20);
  };
  /* Weicht die Summe ab, bekämen zwei Freunde mit verschiedenen Fassungen verschiedene Fragen. */
  assert.equal(summe(0), 'e799a1c35892a39ab320');
  assert.equal(summe(180 * 864e5), 'e799a1c35892a39ab320', 'auch ein halbes Jahr später');
});

test('Eigene Fragen: Temperaturgrenzen liegen nah am Üblichen, keine geschenkten Punkte', () => {
  const g = spiel({ stand: stand(3) });
  for (const [stufe, fern] of [['s', 9], ['m', 7], ['l', 4]]) {
    const max = g.lauf("(function () { S.level = '" + stufe + "'; HARD = " + (stufe === 'l') + "; let m = 0; for (let i = 0; i < 3000; i++) { const c = MAKERS.temp(); m = Math.max(m, Math.abs(c.T - norm(c.city))); } HARD = false; return m; })()");
    assert.ok(max <= fern, stufe + ': ' + max);
  }
});

test('Jeder Fragetyp läuft von der Behauptung bis zum Ergebnis, Deutsch und Englisch', async () => {
  for (const lang of ['de', 'en']) {
    const g = spiel({ stand: stand(3, { lang }) });
    for (const typ of g.lauf('Object.keys(MAKERS)')) {
      g.lauf('S.draws.length = 0; openClaim(MAKERS[' + JSON.stringify(typ) + ']()); render()');
      assert.doesNotMatch(g.text, /undefined|NaN|[{}]/, lang + ' ' + typ);
      await g.tippe(true, 1);
      assert.ok(['result', 'later'].includes(g.ui.view), lang + ' ' + typ + ' endet in ' + g.ui.view + (g.ui.error ? ' (Fehler)' : ''));
      assert.doesNotMatch(g.text, /undefined|NaN|[{}]|null/, lang + ' ' + typ);
    }
  }
});

test('Mond: Neumond, Vollmond und Halbmond zu bekannten Zeiten', () => {
  /* Neumond 6.1.2000 18:14 UTC und Vollmond 21.1.2000 04:41 UTC; Erstes Viertel 14.1.2000 13:34 UTC (Meeus, Astronomical Algorithms) */
  assert.ok(L.moonIllum(Date.UTC(2000, 0, 6, 18, 14)) < 0.003);
  assert.ok(L.moonIllum(Date.UTC(2000, 0, 21, 4, 41)) > 0.997);
  assert.ok(Math.abs(L.moonIllum(Date.UTC(2000, 0, 14, 13, 34)) - 0.5) < 0.01);
});

test('Jede Datei der Seite ist geladen, gemerkt und unter 500 Zeilen', () => {
  const html = lies('index.html'), sw = lies('sw.js');
  [...html.matchAll(/<script src="([\w-]+\.js)"/g)].map((m) => m[1]).forEach((f) => {
    assert.ok(f === 'dl360.js' || sw.includes("'" + f + "'"), f + ' fehlt in sw.js');
    if (!/^(i18n|places|neu)/.test(f)) assert.ok(lies(f).split('\n').length < 500, f);
  });
});

test('Firmengründung und Fläche: belegte Angabe statt Produkt oder Vorgänger', async () => {
  const g = spiel({ stand: stand(3) });
  const werte = (tpl, x, y) => g.lauf('factData(' + JSON.stringify({ tpl, x, y }) + ')');
  assert.equal((await werte('ffirma', 'Netflix', 'Tesla,_Inc.')).a, 1997);
  assert.equal((await werte('ffirma', 'Adidas', 'Coca-Cola')).a, 1949);
  assert.equal((await werte('ffirma', 'Adidas', 'Coca-Cola')).b, 1892);
  assert.equal((await werte('fareal', 'Niederlande', 'Schweiz')).a, 41545);
});

test('Duelle nach Regelstand 2: für immer dieselben Fragen je Startwert und Stufe', () => {
  const g = spiel({ stand: stand(3) });
  const summe = (schub) => {
    g.zeiten.schub = schub;
    const alle = g.lauf("(function () { const o = []; for (let i = 0; i < 300; i++) ['s', 'm', 'l'].forEach(function (lv) { o.push(claimsV2('2va' + String(100000 + i), lv)); }); return JSON.stringify(o); })()");
    return crypto.createHash('sha256').update(alle).digest('hex').slice(0, 20);
  };
  assert.equal(summe(0), 'af1310bb40e72a21a68e');
  assert.equal(summe(200 * 864e5), 'af1310bb40e72a21a68e', 'auch in einem anderen Monat: der Monat steht im Startwert');
});

test('Duelle nach Regelstand 2: fünf Themen, eine Gründungsfrage, auf Schwer nah beieinander und ohne Rekordhalter', () => {
  const g = spiel({ stand: stand(3) });
  const fehler = g.lauf(`(function () {
    const f = [], thema = {};
    Object.keys(THEMES2).forEach(function (n) { THEMES2[n].forEach(function (l) { l.forEach(function (t) { thema[t] = n; }); }); });
    for (let i = 0; i < 3000; i++) ['s', 'm', 'l'].forEach(function (lv) {
      const q = claimsV2('2v' + 'abcdefghijkl'[i % 12] + String(100000 + i), lv);
      if (new Set(q.map(function (c) { return thema[c.tpl]; })).size !== 5) f.push('thema');
      if (q.filter(function (c) { return FOUNDING[c.tpl]; }).length > 1) f.push('gründung');
      q.forEach(function (c) {
        if (!validClaim(c)) f.push('ungültig ' + JSON.stringify(c));
        if (!FACTS[c.tpl]) return;
        const wert = function (t) { return DUEL_DATA[c.tpl].find(function (e) { return e[0] === t; })[1]; };
        if (levelOf(c.tpl, wert(c.x), wert(c.y)) !== lv) f.push('stufe ' + JSON.stringify(c));
        if (lv === 'l' && (REKORD.indexOf(c.x) >= 0 || REKORD.indexOf(c.y) >= 0)) f.push('rekord ' + c.x);
      });
    });
    return f.slice(0, 5).join('; ');
  })()`);
  assert.equal(fehler, '');
});

test('Neues Duell: nichts, was auf dem Gerät schon dran war; alte Links bleiben beim alten Verfahren', () => {
  const g = spiel({ stand: stand(3) });
  const r = g.lauf(`(function () {
    const tips = [], seen = {};
    let doppelt = 0;
    for (let d = 0; d < 30; d++) claimsV2(newDuelSeed('l', tips), 'l').forEach(function (c) { if (seen[claimKey(c)]) doppelt++; seen[claimKey(c)] = 1; tips.push({ claim: c, ts: tips.length }); });
    return { doppelt: doppelt, alt: JSON.stringify(duelClaims('ab12cd')) === JSON.stringify(claimsFromSeed('duell:ab12cd', 5)),
      neu: parseInvite('#d2=2vaabc123&l=m'), falsch: [parseInvite('#d=2vaabc123'), parseInvite('#d2=ab12cd')] };
  })()`);
  assert.equal(r.doppelt, 0);
  assert.equal(r.alt, true);
  assert.equal(r.neu.seed, '2vaabc123');
  assert.equal(r.falsch.filter(Boolean).length, 0);
});

test('Umgedrehter Städtevergleich ist dieselbe Frage, die Behauptung selbst bleibt unverändert', () => {
  const g = spiel({ stand: stand(3) });
  const r = g.lauf(`['warmer', 'windier', 'daylen', 'sunhigh'].map(function (tpl) {
    const a = { tpl: tpl, city: 'kairo', city2: 'berlin' }, b = { tpl: tpl, city: 'berlin', city2: 'kairo' }, vorher = JSON.stringify([a, b]);
    return claimKey(a) === claimKey(b) && JSON.stringify([a, b]) === vorher && claimKey(a) !== claimKey({ tpl: tpl, city: 'berlin', city2: 'rom' });
  })`);
  assert.deepEqual(Array.from(r), [true, true, true, true]);
  assert.equal(g.lauf("claimKey({ tpl: 'warmer', city: 'a', city2: 'b' }) === claimKey({ tpl: 'windier', city: 'a', city2: 'b' })"), false);
});

test('Neues Duell: 80 Versuche, nur bei noch Bekanntem bis 320', () => {
  const g = spiel({ stand: stand(3) });
  const zaehle = (verlauf, angebot) => g.lauf(`(function () {
    const echt = claimsV2; let n = 0;
    claimsV2 = function () { n++; return [${angebot}]; };
    try { newDuelSeed('l', ${verlauf}); } finally { claimsV2 = echt; }
    return n;
  })()`);
  const alt = "[{ claim: { tpl: 'moon' }, ts: 1 }]";
  assert.equal(zaehle('[]', "{ tpl: 'moon' }"), 1, 'ohne Verlauf genügt der erste');
  assert.equal(zaehle(alt, "{ tpl: 'moon' }"), 320, 'Bekanntes: weitersuchen');
  assert.equal(zaehle("[{ claim: { tpl: 'temp', city: 'rom' }, ts: 1 }]", "{ tpl: 'temp', city: 'berlin' }"), 80, 'nur gleiche Sorte: bei 80 Schluss');
});

test('Neues Duell: ist alles bekannt, kommt das lange Zurückliegende vor dem Kürzlichen', () => {
  const g = spiel({ stand: stand(3) });
  const r = g.lauf(`(function () {
    const tips = [];
    for (let i = 0; i < 200; i++) tips.push({ claim: { tpl: 'temp', city: 'ort' + i, T: 1 }, ts: i });
    const echt = claimsV2; let n = 0, wahl = '';
    const angebote = { alt: { tpl: 'temp', city: 'ort1', T: 2 }, neu: { tpl: 'temp', city: 'ort150', T: 2 } };
    claimsV2 = function (seed) { const w = n++ === 1 ? 'alt' : 'neu'; if (w === 'alt') wahl = seed; return [angebote[w]]; };
    try { return newDuelSeed('l', tips) === wahl; } finally { claimsV2 = echt; }
  })()`);
  assert.equal(r, true);
});
