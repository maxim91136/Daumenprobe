'use strict';
/* Bilder: Messlatte, Balken, Linie, Windrose, Mond, Sicherheitskurve, Weltkarte, Tagesbild. Geprüft wird, dass das Bild dasselbe sagt wie die Messung. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { spiel, stand } = require('./helfer/spiel.js');
const g = spiel({ stand: stand(40) });
const bild = (claim, shown, mehr) => g.lauf('messbild(' + JSON.stringify(Object.assign({ claim, shown, measuredAt: Date.UTC(2026, 11, 23) }, mehr)) + ')');
const zahl = (h, re) => Number(re.exec(h)[1]);

test('Messlatte: der goldene Punkt liegt genau dann auf der violetten Seite, wenn die Behauptung stimmt', () => {
  const faelle = [
    [{ tpl: 'temp', city: 'rom', T: 10 }, [-20, 9.9, 10.1, 45], (v) => v > 10], [{ tpl: 'aqi', city: 'rom', A: 30 }, [5, 29, 31, 200], (v) => v < 30],
    [{ tpl: 'cloud', city: 'rom' }, [0, 49, 51, 100], (v) => v > 50], [{ tpl: 'rain', city: 'rom' }, [0.1, 12], (v) => v > 0],
    [{ tpl: 'clock', city: 'rom', H: 21 }, [0, 1200, 1300], (v) => v > 1260], [{ tpl: 'sunrise', city: 'rom', H: 7 }, [300, 419, 425, 700], (v) => v < 420],
    [{ tpl: 'quake', N: 20 }, [3, 19, 22, 90], (v) => v > 20], [{ tpl: 'pressure', city: 'rom', P: 1013 }, [960, 1012, 1015, 1050], (v) => v > 1013]
  ];
  faelle.forEach(([c, werte, wahr]) => werte.forEach((v) => {
    const h = bild(c, v), punkt = zahl(h, /l-punkt" style="left:([\d.]+)%/), grenze = zahl(h, /l-grenze" style="left:([\d.]+)%/), rechts = /l-ja" style="left:[\d.]+%;right:0/.test(h);
    assert.ok(punkt >= 0 && punkt <= 100);
    assert.equal(rechts ? punkt > grenze : punkt < grenze, wahr(v), c.tpl + ' ' + v);
  }));
});

test('Balken: Längen im Verhältnis der Werte, Strich beim Vielfachen', () => {
  const h = bild({ tpl: 'wikixgeo', x: 'Frankreich', y: 'Italien', F: 3 }, { a: 400, b: 100 });
  const breit = [...h.matchAll(/width:([\d.]+)%/g)].map((m) => Number(m[1]));
  assert.deepEqual(breit, [100, 25]);
  assert.equal(zahl(h, /<u style="left:([\d.]+)%/), 75);
});

test('Linie: das frühere Jahr und der kleinere Wert liegen links', () => {
  const orte = (h) => [...h.matchAll(/z-punkt" style="left:([\d.]+)%/g)].map((m) => Number(m[1]));
  let [a, b] = orte(bild({ tpl: 'funi', x: 'Universität_Wien', y: 'Universität_Leipzig' }, { a: 1365, b: 1409 }));
  assert.ok(a < b);
  [a, b] = orte(bild({ tpl: 'warmer', city: 'rom', city2: 'berlin' }, { a: 14, b: -3 }));
  assert.ok(a > b);
});

test('Windrose zeigt die Richtung, aus der der Wind kommt; Mond: mehr als halb ist bauchig, weniger ist eine Sichel', () => {
  assert.match(bild({ tpl: 'winddir', city: 'rom', D: 'W' }, 240), /rotate\(240\)/);
  assert.match(g.lauf('mond(0.8, true)'), /A24.0 40 0 0 1 0 -40Z"\/>/);
  assert.match(g.lauf('mond(0.2, false)'), /A24.0 40 0 0 0 0 -40Z" transform="scale\(-1 1\)"/);
});

test('Fakten: jeder hat Satz, https-Adresse und Quelle, beide Sprachen dieselbe Adresse', () => {
  const { de, en } = g.lauf('I18N');
  Object.keys(de.wissen).forEach((k) => {
    assert.equal(de.wissen[k][1], en.wissen[k][1], k);
    assert.match(de.wissen[k][1], /^https:\/\//);
    [de, en].forEach((s) => assert.ok(s.wissen[k][0].length > 20 && s.wissen[k][2].length > 1, k));
  });
  Object.entries(g.lauf('WISSEN_ZU')).forEach(([typ, k]) => { assert.ok(g.lauf('MAKERS')[typ], typ); assert.ok(de.wissen[k], k); });
});

test('Sicherheitskurve: ein Punkt je benutzter Stufe, wenige Tipps hohl, Zahlen zum Nachlesen', () => {
  const h = g.lauf('sicherheitskurve(DP.stats(resolvedTips()))');
  assert.equal((h.match(/<circle/g) || []).length, 5);
  assert.match(h, /Bei 50 % Sicherheit: \d von 8 richtig/);
  assert.match(spiel({ stand: stand(6) }).lauf('sicherheitskurve(DP.stats(resolvedTips()))'), /k-punkt wenig/);
});

test('Weltkarte: alle Städte, goldene mit Stempel, Tag und Nacht nach dem Sonnenstand', () => {
  const zu = (ms) => g.lauf('weltkarte(' + ms + ')');
  const tagX = (h) => { const xs = [.../w-tag" d="([^"]*)"/.exec(h)[1].matchAll(/M(\d+) /g)].map((m) => Number(m[1])); return xs.reduce((a, b) => a + b, 0) / xs.length; };
  const h = zu(Date.UTC(2026, 2, 20, 12));
  assert.equal((h.match(/<circle/g) || []).length, 20);
  assert.equal((h.match(/w-ort da/g) || []).length, g.lauf('stampSet(S.tips).length'));
  assert.ok(Math.abs(tagX(h) - 200) < 25, 'mittags UTC scheint die Sonne über Europa und Afrika');
  assert.ok(tagX(zu(Date.UTC(2026, 2, 20, 4))) > 260, 'früh um vier UTC über Asien und Australien');
  g.lauf('window.DPX.LAND').forEach((z) => assert.match(z, /^[0-9a-f]{23}$/));
});

/* Zeichenfläche, die nur mitschreibt */
function mitLeinwand(o) {
  const s = stand(10); s.tips.forEach((t, i) => { t.ts = Date.now() - 1000 * (20 - i); });
  const h = spiel(Object.assign({ stand: s }, o)), texte = [], original = h.document.createElement.bind(h.document);
  h.document.createElement = (tag) => {
    const el = original(tag);
    if (tag !== 'canvas') return el;
    el.getContext = () => new Proxy({}, { get: (x, k) => (k === 'fillText' ? (t) => texte.push(t) : k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
    el.toBlob = (f) => f('blob');
    return el;
  };
  h.texte = texte;
  return h;
}

test('Tagesbild: zeigt Punkte, Treffer und Einschätzung; am Rechner wird es gespeichert, auf dem Handy geteilt', () => {
  const h = mitLeinwand();
  h.klick('[data-act="tab"][data-v="stats"]');
  h.klick('share-pic');
  for (const soll of ['6 von 10 richtig', '70 % sicher', '60 % richtig', 'daumenprobe.com']) {
    assert.ok(h.texte.some((t) => t === soll), soll + ' fehlt: ' + h.texte.join('|'));
  }
  assert.match(h.document.getElementById('toast').textContent, /Bild gespeichert/);
  let geteilt;
  const m = mitLeinwand({ navigator: { maxTouchPoints: 5, canShare: () => true, share: (d) => { geteilt = d; return Promise.resolve(); } } });
  m.umgebung.File = function (teile, name) { this.name = name; };
  m.klick('[data-act="tab"][data-v="stats"]');
  m.klick('share-pic');
  assert.match(geteilt.files[0].name, /^daumenprobe-\d{4}-\d\d-\d\d\.png$/);
});

test('Zahl und Einheit stehen immer in einer Zeile', () => {
  const g = spiel({ stand: stand(2) });
  const text = g.lauf("claimText({ tpl: 'temp', city: 'berlin', T: 5 }, 'de') + measuredText({ tpl: 'temp', city: 'berlin', T: 5 }, 6.2, 'de')");
  assert.match(text, /5\u00a0°C/);
  assert.match(text, /6,2\u00a0°C/);
  assert.doesNotMatch(text, /\d °C/);
});

test('Zeitstrahl: lange Namen stehen ganz da, nichts wird mit Pünktchen gekürzt', () => {
  const css = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'style.css'), 'utf8');
  const regel = css.match(/\.z-text \{[^}]*\}/)[0];
  assert.doesNotMatch(css, /\.z-text[^{]*\{[^}]*(ellipsis|nowrap)/);
  assert.match(regel, /max-width: 100%/);
});

test('Unterer Rand: jede Straffungsstufe hält den Bereich des Home-Balkens frei', () => {
  const css = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'style.css'), 'utf8');
  for (const s of ['tight', 'tightest']) assert.match(css, new RegExp('#app\\.' + s + ' \\{[^}]*padding-bottom: max\\(\\d+px, env\\(safe-area-inset-bottom'));
  assert.match(css, /\n#app \{[^}]*padding: [^;]*max\(12px, env\(safe-area-inset-bottom/);
});
