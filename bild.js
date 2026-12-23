/* global CITIES, claimVars, DP, esc, FACTS, fill, measuredText, mlabel, num, pctTxt, ruleText, S, stampSet, T, WIKI_TPL, WIKISTAT */
/* Daumenprobe – Bilder: die Messung im Ergebnis (Messlatte, Balken, Zeitleiste, Windrose, Mond), die Sicherheitskurve und die Weltkarte im Fortschritt.
   Eine Farbregel für alle: Violett ist die Behauptung, Gold ist die Wirklichkeit. Klassisches Skript, wird in der Reihenfolge aus index.html geladen. */
'use strict';

/* Messlatten: Feld mit der Grenze, Einheit, kleinste halbe Spannweite, Seite für „stimmt“ (1 rechts, -1 links) */
const LATTEN = {
  temp: ['T', ' °C', 10, 1], feels: ['T', ' °C', 10, 1], seatemp: ['T', ' °C', 8, 1], wind: ['W', ' km/h', 10, 1], gust: ['W', ' km/h', 20, 1], uv: ['K', '', 3, 1],
  dayrange: ['R', ' °C', 5, 1], rainsum: ['N', ' mm', 3, 1], aqi: ['A', '', 20, -1], pressure: ['P', ' hPa', 15, 1], humidity: ['H', ' %', 30, 1], quake: ['N', '', 10, 1],
  quakemax: ['M', '', 1, 1], aurora: ['K', '', 3, 1], solarwind: ['S', ' km/s', 150, 1], wave: ['M', ' m', 1, 1]
};
const pos = function (v, lo, hi) { return Math.round(Math.max(0, Math.min(1, (v - lo) / (hi - lo))) * 1000) / 10; };
const clockTxt = function (m) { return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

/* Eine Linie: Grenze als Strich, violett die Seite, auf der die Behauptung stimmt, golden der Messwert */
function latte(lo, hi, grenze, wert, seite, grenzTxt, wertTxt) {
  const t = T(), g = pos(grenze, lo, hi), w = pos(wert, lo, hi), rand = Math.min(14, 1 + wertTxt.length * 1.5);
  const links = seite > 0 ? t.no : t.yes, rechts = seite > 0 ? t.yes : t.no;
  return '<div class="latte"><b class="l-wert" style="left:' + Math.max(rand, Math.min(100 - rand, w)) + '%">' + esc(wertTxt) + '</b>' +
    '<div class="l-bahn"><i class="l-ja" style="' + (seite > 0 ? 'left:' + g + '%;right:0' : 'left:0;right:' + (100 - g) + '%') + '"></i><i class="l-grenze" style="left:' + g + '%"></i><i class="l-punkt" style="left:' + w + '%;--von:' + (g - w) + 'cqw"></i></div>' +
    '<div class="l-text"><span>' + (g >= 34 ? esc(links) : '') + '</span><span class="l-g" style="left:' + Math.max(6, Math.min(94, g)) + '%">' + esc(grenzTxt) + '</span><span>' + (g <= 66 ? esc(rechts) : '') + '</span></div></div>';
}

/* Zwei Mengen: Balken ab null. faktor: bei „mehr als 3-mal so oft“ steht ein Strich dort, wo die Behauptung stimmen würde. */
function balken(a, b, faktor) {
  const max = Math.max(a[1], b[1] * (faktor || 1)) || 1;
  const reihe = function (r, strich) {
    return '<div class="b-reihe"><span>' + esc(r[0]) + '</span><div class="b-bahn"><i style="width:' + Math.max(1, pos(r[1], 0, max)) + '%"></i>' + (strich ? '<u style="left:' + Math.min(99, strich) + '%"></u>' : '') + '</div><b>' + esc(r[2]) + '</b></div>';
  };
  return '<div class="balken">' + reihe(a, faktor ? pos(b[1] * faktor, 0, max) : 0) + reihe(b) + (faktor ? '<small class="b-hin">' + esc(fill(T().bild_faktor, { n: faktor, y: b[0] })) + '</small>' : '') + '</div>';
}

/* Zwei Werte auf einer gemeinsamen Linie (Temperaturen, Sonnenhöhe, Jahre): einer oben, einer unten beschriftet */
function linie(a, b, rand) {
  const spanne = Math.max(Math.abs(a[1] - b[1]), rand), lo = Math.min(a[1], b[1]) - spanne * 0.3, hi = Math.max(a[1], b[1]) + spanne * 0.3;
  const punkt = function (r, wo) {
    const p = pos(r[1], lo, hi);
    return '<span class="z-text ' + wo + (p > 50 ? ' rechts' : '') + '" style="' + (p > 50 ? 'right:' + Math.max(0, 100 - p - 3) : 'left:' + Math.max(0, p - 3)) + '%;max-width:' + (p > 50 ? Math.min(100, p + 3) : Math.min(100, 103 - p)) + '%"><span>' + esc(r[0]) + '</span><b>' + esc(r[2]) + '</b></span><i class="z-punkt" style="left:' + p + '%"></i>';
  };
  return '<div class="zeit"><i class="z-bahn"></i>' + punkt(a, 'oben') + punkt(b, 'unten') + '</div>';
}

function windrose(grad, richtung) {
  const t = T(), mitte = { N: 0, E: 90, S: 180, W: 270 }[richtung];
  const ecke = function (w, r) { const x = w * Math.PI / 180; return (Math.sin(x) * r).toFixed(1) + ' ' + (-Math.cos(x) * r).toFixed(1); };
  return '<svg class="rose" viewBox="-60 -60 120 120" aria-hidden="true"><circle r="42" class="r-kreis"/><path class="r-ja" d="M0 0L' + ecke(mitte - 45, 42) + 'A42 42 0 0 1 ' + ecke(mitte + 45, 42) + 'Z"/>' +
    ['N', 'E', 'S', 'W'].map(function (k, i) { const p = ecke(i * 90, 52).split(' '); return '<text x="' + p[0] + '" y="' + (Number(p[1]) + 4.2) + '">' + esc(t.dir_kurz[k]) + '</text>'; }).join('') +
    '<path class="r-pfeil" transform="rotate(' + grad + ')" d="M0 -36V20M-7 9L0 20L7 9"/></svg>';
}

/* Mondscheibe: beleuchteter Anteil als Fläche zwischen Rand und Schattengrenze; zunehmend ist rechts hell (von der Nordhalbkugel aus) */
function mond(anteil, zunehmend) {
  const rx = Math.abs(1 - 2 * anteil) * 40;
  const hell = 'M0 -40A40 40 0 0 1 0 40A' + rx.toFixed(1) + ' 40 0 0 ' + (anteil > 0.5 ? 1 : 0) + ' 0 -40Z';
  return '<svg class="mondbild" viewBox="-44 -44 88 88" aria-hidden="true"><circle r="40" class="m-dunkel"/><path class="m-hell" d="' + hell + '"' + (zunehmend ? '' : ' transform="scale(-1 1)"') + '/><path class="m-halb" d="M0 -40V40"/></svg>';
}

/* Das passende Bild zu einer Messung; leer, wenn ein Bild nichts erklären würde (Tag oder Nacht) */
function messbild(r) {
  const c = r.claim, v = r.shown, lang = S.lang, t = T(), n = claimVars(c, lang), l = LATTEN[c.tpl];
  if (v === null || v === undefined) return '';
  if (l) {
    const grenze = c[l[0]], halb = Math.max(l[2], Math.abs(v - grenze) * 1.2);
    return latte(grenze - halb, grenze + halb, grenze, v, l[3], num(grenze, lang) + l[1], num(v, lang) + l[1]);
  }
  if (c.tpl === 'cloud') return latte(0, 100, 50, v, 1, '50 %', num(v, lang) + ' %');
  if (c.tpl === 'rain') return latte(-1, Math.max(4, v * 1.3), 0, v, 1, '0 mm', num(v, lang) + ' mm');
  if (c.tpl === 'clock') return latte(0, 1440, c.H * 60, v, 1, clockTxt(c.H * 60), clockTxt(v));
  if (c.tpl === 'sunrise') { const h = Math.max(120, Math.abs(v - c.H * 60) * 1.2); return latte(c.H * 60 - h, c.H * 60 + h, c.H * 60, v, -1, clockTxt(c.H * 60), clockTxt(v)); }
  if (c.tpl === 'winddir') return windrose(v, c.D);
  if (c.tpl === 'moon') { const ms = r.measuredAt || r.ts || Date.now(); return mond(v / 100, DP.moonIllum(ms + 36e5) >= DP.moonIllum(ms)); }
  if (c.tpl === 'tomorrow') return linie([t.bild_tag, v.today, num(v.today, lang) + ' °C'], [t.bild_danach, v.tomorrow, num(v.tomorrow, lang) + ' °C'], 4);
  if (c.tpl === 'warmer') return linie([n.city, v.a, num(v.a, lang) + ' °C'], [n.city2, v.b, num(v.b, lang) + ' °C'], 4);
  if (c.tpl === 'sunhigh') return linie([n.city, v.a, num(v.a, lang, 0) + '°'], [n.city2, v.b, num(v.b, lang, 0) + '°'], 10);
  if (c.tpl === 'daylen' || c.tpl === 'windier') { const e = c.tpl === 'daylen' ? ' h' : ' km/h'; return balken([n.city, v.a, num(v.a, lang) + e], [n.city2, v.b, num(v.b, lang) + e]); }
  const f = FACTS[c.tpl];
  if (f && f.year) return linie([n.X, v.a, String(v.a)], [n.Y, v.b, String(v.b)], 10);
  if (f || WIKI_TPL[c.tpl] || WIKISTAT[c.tpl]) { const d = f ? f.dec || 0 : 0; return balken([n.X, v.a, num(v.a, lang, d)], [n.Y, v.b, num(v.b, lang, d)], c.F); }
  return '';
}

/* Messkarte im Ergebnis: Satz, Bild, dazu zum Aufklappen die Messregel und ein belegtes Stück Wissen */
function messkarte(r) {
  const t = T(), w = t.wissen[WISSEN_ZU[r.claim.tpl]];
  return '<div class="measure"><b>' + esc(mlabel(r.claim, 'measured')) + ':</b> ' + esc(measuredText(r.claim, r.shown, S.lang)) + messbild(r) +
    '<details class="regel"><summary>' + esc(w ? t.rule_more : t.rule) + '</summary><p>' + esc(ruleText(r.claim, S.lang)) + '</p>' +
    (w ? '<p><b>' + esc(t.wissen_titel) + ':</b> ' + esc(w[0]) + ' <a href="' + esc(w[1]) + '" target="_blank" rel="noopener">' + esc(t.wissen_quelle) + ': ' + esc(w[2]) + '</a></p>' : '') + '</details></div>';
}
const WISSEN_ZU = { quake: 'beben', quakemax: 'beben', uv: 'uv', wave: 'welle', humidity: 'feuchte', moon: 'mond', aurora: 'kp', aqi: 'staub', funi: 'uni', fberg: 'berg', daylen: 'tag', sunrise: 'tag', seatemp: 'meer', wiki: 'wiki', wikihist: 'wiki', wikisport: 'wiki', wikigeo: 'wiki' };

/* Sicherheitskurve: waagerecht die eigene Sicherheit, senkrecht die Treffer. Auf der Linie = ehrlich eingeschätzt. Hohle Punkte: weniger als 5 Tipps. */
function sicherheitskurve(st) {
  const t = T(), X = function (c) { return 40 + (c - 50) / 50 * 288; }, Y = function (h) { return 176 - h * 160; };
  const da = st.buckets.filter(function (b) { return b.n; });
  let s = '<svg class="kurve" viewBox="0 0 340 210" role="img" aria-label="' + esc(t.cal_help) + '">' +
    '<path class="k-vor" d="M40 16H328L40 96Z"/><path class="k-zu" d="M40 96L328 16V176H40Z"/>';
  [0, 50, 100].forEach(function (p) { s += '<path class="k-netz" d="M40 ' + Y(p / 100) + 'H328"/><text class="k-y" x="34" y="' + (Y(p / 100) + 4) + '">' + p + '</text>'; });
  [50, 60, 70, 80, 90, 100].forEach(function (p) { s += '<text class="k-x" x="' + X(p) + '" y="193">' + p + '</text>'; });
  s += '<text class="k-x k-name" x="184" y="208">' + esc(t.kurve_x) + '</text><path class="k-linie" d="M40 96L328 16"/>' +
    ['k-hof', 'k-zone'].map(function (k) { return '<text class="' + k + '" x="48" y="34">' + esc(t.kurve_vor) + '</text><text class="' + k + ' k-ende" x="320" y="166">' + esc(t.kurve_zu) + '</text>'; }).join('') + /* Hof als eigener Text darunter: Safari legt paint-order je Buchstabe übereinander */
    '<path class="k-weg" d="M' + da.map(function (b) { return X(b.avgConf * 100).toFixed(1) + ' ' + Y(b.hitRate).toFixed(1); }).join('L') + '"/>';
  da.forEach(function (b) {
    s += '<circle class="k-punkt' + (b.n < 5 ? ' wenig' : '') + '" cx="' + X(b.avgConf * 100).toFixed(1) + '" cy="' + Y(b.hitRate).toFixed(1) + '" r="' + Math.min(11, 4 + Math.sqrt(b.n)).toFixed(1) + '"><title>' + esc(kurveZeile(b)) + '</title></circle>';
  });
  return '<section class="karte"><h2>' + esc(t.cal_title) + '</h2><p class="small">' + esc(t.kurve_text) + '</p>' + s + '</svg>' +
    '<details class="regel"><summary>' + esc(t.kurve_zahlen) + '</summary><ul>' + da.map(function (b) { return '<li>' + esc(kurveZeile(b)) + '</li>'; }).join('') + '</ul></details></section>';
}
function kurveZeile(b) { return fill(T().kurve_zeile, { c: pctTxt(Math.round(b.avgConf * 100)), h: Math.round(b.hitRate * b.n), n: b.n, p: pctTxt(Math.round(b.hitRate * 100)) }); }

/* Weltkarte aus Punkten (Landflächen: Natural Earth, gemeinfrei). Violetter Punkt = dort scheint gerade die Sonne; golden = Stadt mit Stempel. */
function weltkarte(ms) {
  const t = T(), hat = stampSet(S.tips);
  let tag = '', nacht = '';
  window.DPX.LAND.forEach(function (zeile, y) {
    for (let x = 0; x < 90; x++) {
      if (!(parseInt(zeile[x >> 2], 16) >> (3 - x % 4) & 1)) continue;
      const p = 'M' + (x * 4 + 2) + ' ' + (y * 4 + 2) + 'h0';
      if (DP.sunElevation(76 - y * 4, x * 4 - 178, ms) > 0) tag += p; else nacht += p;
    }
  });
  const orte = CITIES.map(function (c) { return [c, hat.indexOf(c.id) >= 0]; }).sort(function (a, b) { return a[1] - b[1]; }).map(function (o) {
    return '<circle class="w-ort' + (o[1] ? ' da' : '') + '" cx="' + (o[0].lon + 180).toFixed(1) + '" cy="' + (78 - o[0].lat).toFixed(1) + '" r="' + (o[1] ? 4.2 : 2.4) + '"><title>' + esc(o[0][S.lang]) + '</title></circle>';
  }).join('');
  return '<svg class="welt" viewBox="0 0 360 132" role="img" aria-label="' + esc(fill(t.welt_alt, { n: hat.length, m: CITIES.length })) + '"><path class="w-nacht" d="' + nacht + '"/><path class="w-tag" d="' + tag + '"/>' + orte + '</svg>';
}
