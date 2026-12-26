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
