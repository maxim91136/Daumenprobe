/* global FACTS, hashStr, S, WIKI_LANGS */
/* Daumenprobe – Fragen: Vorlagen, Themenfamilien, Auswahl mit Abwechslung. Klassisches Skript, wird in der Reihenfolge aus index.html geladen und teilt sich den Gültigkeitsbereich mit den anderen Teilen. */
'use strict';

const DP = window.DP;
const STORAGE_ID = 'daumenprobe.v1';
const DAILY_LIMIT = 10;

const CITIES = window.DPX.CITIES, SEA = window.DPX.SEA, NORMS = window.DPX.NORMS;
const I18N = window.DPX.I18N;

/* ---------- Behauptungen ---------- */
let RNG = null;
function rnd() { return RNG ? RNG() : Math.random(); }
function pick(a) { return a[Math.floor(rnd() * a.length)]; }
function mulberry(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
/* Gleiche Zufallsfolge für alle mit demselben Startwort: Tagesfrage und Duell. Nur sofort messbare Themen. */
/* Wikipedia-Statistik je Sprachausgabe (siteinfo): Fragetyp -> Zählwert */
const WIKISTAT = { wikisize: 'articles', wikiusers: 'activeusers', wikiedits: 'edits', wikipages: 'pages' };
function wikiLangPair(tpl) {
  const x = pick(WIKI_LANGS); let y = pick(WIKI_LANGS);
  while (y === x) y = pick(WIKI_LANGS);
  return { tpl: tpl, x: x, y: y };
}
const SHARED_POOL = ['temp', 'isday', 'rain', 'wind', 'iss', 'quake', 'quakemax', 'aqi', 'winddir', 'daylen', 'moon', 'pressure', 'humidity', 'cloud', 'warmer', 'sunhigh', 'aurora', 'wiki', 'wikihist', 'wikisport', 'isssun', 'isseast', 'solarwind', 'wikisize'];
/* Erst die Kategorie, dann das Thema: Wetter, Luft, Erde, Weltraum, Himmel, Zeit wechseln sich ab. */
const CAT_OF = { temp: 'w', isday: 'w', rain: 'w', wind: 'w', cloud: 'w', humidity: 'w', pressure: 'w', winddir: 'w', warmer: 'w', tomorrow: 'w', aqi: 'w', quake: 'erde', quakemax: 'erde', iss: 'raum', aurora: 'raum', isssun: 'raum', isseast: 'raum', solarwind: 'raum', wikisize: 'wissen', wikiusers: 'wissen', wikiedits: 'wissen', wikipages: 'wissen', moon: 'himmel', daylen: 'himmel', sunhigh: 'himmel', clock: 'zeit', feels: 'w', gust: 'w', uv: 'w', dayrange: 'w', rainsum: 'w', sunrise: 'w', windier: 'w', wave: 'meer', seatemp: 'meer' };
/* one = true: alle Wikipedia-Fragen zählen als ein Thema, sonst kämen sie über drei Kategorien zu oft. Feste Reihen (Tagesfrage, Duell, Prüfung) bleiben beim alten Verfahren, damit sie für alle gleich bleiben. */
/* Themenfamilien: Fragen derselben Familie dürfen nicht direkt aufeinander folgen (zwei Mondfragen, zwei Sonnenfragen, zwei Temperaturfragen). */
const FACT_GEO = ['fberg', 'ffluss', 'fland', 'fstadt'];
const FAMILY = { feels: 'temperatur', dayrange: 'temperatur', gust: 'wind', windier: 'wind', rainsum: 'niederschlag', uv: 'uv', sunrise: 'sonne', wave: 'meer', seatemp: 'meer', temp: 'temperatur', warmer: 'temperatur', tomorrow: 'temperatur', rain: 'niederschlag', cloud: 'niederschlag', humidity: 'niederschlag', wind: 'wind', winddir: 'wind', aqi: 'luft', pressure: 'druck',
  isday: 'sonne', sunhigh: 'sonne', daylen: 'sonne', aurora: 'sonne', solarwind: 'sonne', moon: 'mond', iss: 'iss', isseast: 'iss', isssun: 'iss', quake: 'erdbeben', quakemax: 'erdbeben', clock: 'zeit', wikisize: 'sprachen', wikiusers: 'sprachen', wikiedits: 'sprachen', wikipages: 'sprachen' };
function familyOf(t) {
  if (WIKI_TPL[t]) return 'wiki-' + WIKI_TPL[t].theme;
  if (FACTS[t]) return FACTS[t].fam || (FACT_GEO.indexOf(t) >= 0 ? 'geo' : t === 'fbau' ? 'bau' : t);
  return FAMILY[t] || t;
}
/* last = die Frage davor, recent = die letzten drei. Erst streng (andere Kategorie und andere Familie als die letzte), dann weich (Familie nicht in den letzten drei). */
function balanced(pool, used, one, last, recent) {
  const cats = {};
  const wikiLike = function (t) { return one && (WIKI_TPL[t] || WIKISTAT[t]); };
  /* Zufallsmodus (recent gesetzt): jede Themenfamilie zählt gleich, alle Wikipedia-Fragen zusammen als eine. Sonst die feste Kategorie-Reihe (Tagesfrage, Duell, Prüfung). */
  const catOf = recent !== undefined ? function (t) { return wikiLike(t) ? 'wiki' : familyOf(t); } : function (t) { return wikiLike(t) ? 'wiki' : CAT_OF[t]; };
  const bigCat = function (t) { return wikiLike(t) ? 'wiki' : CAT_OF[t]; };
  if (last) {
    const strict = pool.filter(function (t) { return bigCat(t) !== bigCat(last) && familyOf(t) !== familyOf(last); });
    if (strict.length) pool = strict;
    const soft = pool.filter(function (t) { return (recent || []).every(function (r) { return familyOf(t) !== familyOf(r); }); });
    if (soft.length) pool = soft;
  }
  pool.forEach(function (t) { (cats[catOf(t)] = cats[catOf(t)] || []).push(t); });
  const names = Object.keys(cats);
  const cnt = function (c) { return used.filter(function (t) { return catOf(t) === c; }).length; };
  const min = Math.min.apply(null, names.map(cnt));
  const cat = pick(names.filter(function (c) { return cnt(c) === min; }));
  const fresh = cats[cat].filter(function (t) { return used.indexOf(t) < 0; });
  return pick(fresh.length ? fresh : cats[cat]);
}
function claimsFromSeed(seed, n) {
  RNG = mulberry(hashStr(seed));
  try {
    const out = [];
    const used = [];
    for (let i = 0; i < n; i++) { const t = balanced(SHARED_POOL, used); used.push(t); out.push(MAKERS[t]()); }
    return out;
  } finally { RNG = null; }
}
function utcKey(offset) { return new Date(Date.now() + (offset || 0) * 86400000).toISOString().slice(0, 10); }
function dailyNumber(key) {
  const p = key.split('-').map(Number);
  return Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - Date.UTC(2026, 10, 24)) / 86400000) + 1;
}
function dailyClaim(key) { return claimsFromSeed('tag:' + key, 1)[0]; }
function dailyTip(key) { return S.tips.filter(function (t) { return t.daily === key; })[0]; }
function cityById(id) { return CITIES.filter(function (c) { return c.id === id; })[0]; }

/* Schwer: Grenzen liegen nahe am Üblichen (Monatsmittel der Stadt). Wer das Klima kennt, hat einen Vorteil, geraten wird es knapp. */
let HARD = false;
/* Städte in einer anderen Zeitzone als der eigenen: nach der Uhrzeit oder dem Tageslicht zuhause zu fragen, wäre sinnlos. Geteilte Fragen (Tagesfrage, Duell) bleiben für alle gleich. */
function foreign() {
  if (RNG !== null) return CITIES;
  let zone = '';
  try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { /* egal */ }
  const far = CITIES.filter(function (c) { return c.tz !== zone; });
  return far.length ? far : CITIES;
}
/* Eigene Fragen (RNG === null) liegen immer in der Nähe des Üblichen, damit keine Schwelle lächerlich weit weg ist („Dubai über 0 °C“).
   Je leichter die Stufe, desto größer der Abstand zur Mitte. Gemeinsame Fragen (Tagesfrage, Duell, Prüfung) behalten ihr altes Verfahren: Alle ziehen dieselben. */
function own() { return RNG === null; }
function gap() { return pick(HARD ? [-2, -1, 0, 1, 2] : S.level === 'm' ? [-4, -3, 3, 4] : [-6, -5, 5, 6]); }
function norm(id) { return NORMS[id][new Date().getUTCMonth()]; }
/* Meer vor der Küste: träger als die Luft, darum Jahresmittel plus halbe Abweichung des Monats. Nur zum Bilden der Schwelle, nie als Ergebnis gezeigt. */
function seaNorm(id) { const m = NORMS[id].reduce(function (a, b) { return a + b; }, 0) / 12; return m + (norm(id) - m) / 2; }
/* Üblicher höchster UV-Index am klaren Tag aus dem Sonnenstand am Mittag (Näherung), ebenfalls nur für die Schwelle */
function uvNorm(id, month) {
  const c = cityById(id), noon = new Date(); if (month !== undefined) noon.setUTCFullYear(2026, month, 15); noon.setUTCHours(12, 0, 0, 0);
  const el = DP.sunElevation(c.lat, 0, noon.getTime());
  return el > 0 ? 12.5 * Math.pow(Math.sin(el * Math.PI / 180), 2.42) : 0;
}
/* Zwei Städte, deren Monatsmittel nicht zu weit auseinanderliegen */
function closePair(max) {
  for (let i = 0; i < 60; i++) { const a = pick(CITIES), b = pick(CITIES); if (a.id !== b.id && Math.abs(norm(a.id) - norm(b.id)) <= max) return [a.id, b.id]; }
  return ['berlin', 'hamburg'];
}
const MAKERS = {
  temp: function () {
    const id = pick(CITIES).id;
    if (own()) return { tpl: 'temp', city: id, T: Math.round(norm(id)) + gap() };
    return { tpl: 'temp', city: id, T: pick([0, 5, 10, 15, 20, 25]) };
  },
  isday: function () {
    return { tpl: 'isday', city: pick(foreign()).id };
  },
  rain: function () { return { tpl: 'rain', city: pick(CITIES).id }; },
  wind: function () { return { tpl: 'wind', city: pick(CITIES).id, W: HARD ? pick([12, 15, 18]) : pick([10, 15, 20, 30]) }; },
  iss: function () { return { tpl: 'iss' }; },
  quake: function () { return { tpl: 'quake', N: HARD ? pick([16, 18, 20, 22]) : pick([10, 15, 20, 25]) }; },
  quakemax: function () { return { tpl: 'quakemax', M: HARD ? pick([5.3, 5.5, 5.7]) : pick([5, 5.5, 6]) }; },
  aqi: function () { return { tpl: 'aqi', city: pick(CITIES.filter(function (c) { return c.eu; })).id, A: HARD ? pick([25, 30, 35]) : pick([20, 40]) }; },
  winddir: function () { return { tpl: 'winddir', city: pick(CITIES).id, D: pick(['N', 'E', 'S', 'W']) }; },
  daylen: function () {
    const a = pick(CITIES);
    let b = pick(CITIES);
    while (b.id === a.id) b = pick(CITIES);
    return { tpl: 'daylen', city: a.id, city2: b.id };
  },
  pressure: function () { return { tpl: 'pressure', city: pick(CITIES).id, P: HARD ? pick([1008, 1013, 1018]) : pick([1000, 1010, 1020]) }; },
  humidity: function () { return { tpl: 'humidity', city: pick(CITIES).id, H: pick([50, 65, 80]) }; },
  cloud: function () { return { tpl: 'cloud', city: pick(CITIES).id }; },
  warmer: function () {
    if (own()) { const p = closePair(HARD ? 6 : S.level === 'm' ? 10 : 16); return { tpl: 'warmer', city: p[0], city2: p[1] }; }
    const a = pick(CITIES);
    let b = pick(CITIES);
    while (b.id === a.id) b = pick(CITIES);
    return { tpl: 'warmer', city: a.id, city2: b.id };
  },
  feels: function () {
    const id = pick(CITIES).id;
    if (own()) return { tpl: 'feels', city: id, T: Math.round(norm(id)) + gap() };
    return { tpl: 'feels', city: id, T: pick([0, 5, 10, 15, 20, 25]) };
  },
  gust: function () { return { tpl: 'gust', city: pick(CITIES).id, W: HARD ? pick([25, 30, 35]) : pick([20, 30, 40, 50]) }; },
  uv: function () {
    if (own()) {
      const list = CITIES.filter(function (c) { return uvNorm(c.id) >= 2; }), id = pick(list).id;
      return { tpl: 'uv', city: id, K: Math.max(1, Math.round(uvNorm(id) * 0.75) + pick(HARD ? [-1, 0, 1] : [-2, -1, 1, 2])) };
    }
    return { tpl: 'uv', city: pick(CITIES).id, K: pick([2, 4, 6, 8]) };
  },
  dayrange: function () { return { tpl: 'dayrange', city: pick(CITIES).id, R: HARD ? pick([5, 6, 7]) : pick([4, 6, 8, 10]) }; },
  rainsum: function () { return { tpl: 'rainsum', city: pick(CITIES).id, N: HARD ? pick([1, 2, 3]) : pick([1, 3, 5]) }; },
  sunrise: function () { return { tpl: 'sunrise', city: pick(CITIES).id, H: pick(own() ? [6, 7, 8] : [6, 7, 8, 9]) }; },
  wave: function () { return { tpl: 'wave', city: pick(Object.keys(SEA)), M: HARD ? pick([0.8, 1, 1.2]) : pick([0.5, 1, 1.5, 2]) }; },
  seatemp: function () {
    const id = pick(Object.keys(SEA));
    return { tpl: 'seatemp', city: id, T: own() ? Math.max(3, Math.round(seaNorm(id)) + gap()) : pick([10, 15, 20, 25]) };
  },
  windier: function () {
    const a = pick(CITIES);
    let b = pick(CITIES);
    while (b.id === a.id) b = pick(CITIES);
    return { tpl: 'windier', city: a.id, city2: b.id };
  },
  sunhigh: function () {
    const a = pick(CITIES);
    let b = pick(CITIES);
    while (b.id === a.id) b = pick(CITIES);
    return { tpl: 'sunhigh', city: a.id, city2: b.id };
  },
  aurora: function () { return { tpl: 'aurora', K: pick([1, 2, 3]) }; },
  isssun: function () { return { tpl: 'isssun' }; },
  isseast: function () { return { tpl: 'isseast' }; },
  solarwind: function () { return { tpl: 'solarwind', S: HARD ? pick([380, 420, 460]) : pick([350, 400, 450]) }; },
  wikisize: function () { return wikiLangPair('wikisize'); },
  wikiusers: function () { return wikiLangPair('wikiusers'); },
  wikiedits: function () { return wikiLangPair('wikiedits'); },
  wikipages: function () { return wikiLangPair('wikipages'); },
  clock: function () { return { tpl: 'clock', city: pick(foreign()).id, H: pick([6, 12, 18, 21]) }; },
  moon: function () { return { tpl: 'moon' }; },
  tomorrow: function () {
    const today = DP.dayKey();
    const eu = CITIES.filter(function (c) { return c.eu; });
    return { tpl: 'tomorrow', city: pick(eu).id, created: today, due: DP.addDays(today, 1) };
  }
};
const POOLS = {
  s: ['temp', 'isday', 'rain', 'wind', 'cloud', 'warmer', 'humidity', 'daylen', 'moon', 'sunhigh', 'clock', 'aurora', 'wiki', 'wikihist', 'wikisport', 'solarwind', 'wikisize'],
  m: ['temp', 'isday', 'rain', 'wind', 'cloud', 'warmer', 'humidity', 'tomorrow', 'quake', 'quakemax', 'aqi', 'winddir', 'daylen', 'moon', 'sunhigh', 'clock', 'aurora', 'wiki', 'wikihist', 'wikisport', 'solarwind', 'wikisize', 'wikiusers', 'wikiedits', 'wikipages'],
  l: ['temp', 'isday', 'rain', 'wind', 'cloud', 'warmer', 'humidity', 'pressure', 'tomorrow', 'quake', 'quakemax', 'aqi', 'winddir', 'daylen', 'moon', 'sunhigh', 'aurora', 'wiki', 'wikihist', 'wikisport', 'solarwind', 'wikisize', 'wikiusers', 'wikiedits', 'wikipages']
};
/* Wikipedia-Vergleich: feste, kinderfreundliche Liste (deutsche Titel, Unterstrich statt Leerzeichen). Nur diese Titel werden abgefragt. */
const WIKI_GROUPS = [
  ['Hauskatze', 'Haushund', 'Hauspferd', 'Löwe', 'Eisbär', 'Braunbär', 'Pinguine', 'Blauwal', 'Weißer_Hai', 'Elefanten', 'Tiger', 'Rotfuchs', 'Gorillas', 'Westliche_Honigbiene'],
  ['Mond', 'Sonne', 'Mars_(Planet)', 'Venus_(Planet)', 'Jupiter_(Planet)', 'Saturn_(Planet)', 'Erde', 'Merkur_(Planet)', 'Milchstraße', 'Komet'],
  ['Mount_Everest', 'Alpen', 'Rhein', 'Donau', 'Nordsee', 'Ostsee', 'Sahara', 'Vulkan', 'Regenwald'],
  ['Pizza', 'Schokolade', 'Kaffee', 'Tee', 'Brot', 'Kulturapfel', 'Dessertbanane', 'Käse', 'Honig', 'Speiseeis']
];
/* Themen für die Wikipedia-Vergleiche: je Thema mehrere Gruppen; verglichen wird nur innerhalb einer Gruppe. Nur diese Titel werden abgefragt. */
const WIKI_THEMES = {
  natur: { cat: 'wissen', tpl: ['wiki', 'wikixnatur', 'wikilnatur'], groups: WIKI_GROUPS },
  hist: { cat: 'geschichte', tpl: ['wikihist', 'wikixhist', 'wikilhist'], groups: [['Römisches_Reich', 'Mittelalter', 'Steinzeit', 'Wikinger', 'Dinosaurier', 'Pharao', 'Apollo_11', 'Berliner_Mauer', 'Albert_Einstein', 'Leonardo_da_Vinci', 'Isaac_Newton', 'Marie_Curie', 'Christoph_Kolumbus', 'Johannes_Gutenberg', 'Olympische_Spiele', 'Pyramiden_von_Gizeh', 'Alexander_der_Große', 'Napoleon_Bonaparte', 'Ritter', 'Kolosseum', 'Eiszeitalter', 'Dampfmaschine', 'Buchdruck', 'Mumie', 'Piraterie', 'Antike', 'Renaissance', 'Industrielle_Revolution']] },
  sport: { cat: 'sport', tpl: ['wikisport', 'wikixsport', 'wikilsport'], groups: [['Fußball-Weltmeisterschaft', 'UEFA_Champions_League', 'FC_Bayern_München', 'Borussia_Dortmund', 'Real_Madrid', 'FC_Barcelona', 'Formel_1', 'Tour_de_France', 'Wimbledon_Championships', 'Eishockey', 'Skispringen', 'Biathlon', 'Tischtennis', 'Rugby', 'Judo', 'Basketball', 'Handball', 'Radsport', 'Leichtathletik', 'Volleyball', 'Badminton', 'Rudern', 'Segeln', 'Turnen', 'Skateboard', 'Wellenreiten', 'Bogenschießen', 'Olympische_Sommerspiele', 'Olympische_Winterspiele']] },
  geo: { cat: 'geografie', tpl: ['wikigeo', 'wikixgeo', 'wikilgeo'], groups: [
    ['Deutschland', 'Frankreich', 'Italien', 'Spanien', 'Portugal', 'Österreich', 'Schweiz', 'Polen', 'Norwegen', 'Schweden', 'Finnland', 'Island', 'Irland', 'Griechenland', 'Türkei', 'Ägypten', 'Marokko', 'Kenia', 'Südafrika', 'Brasilien', 'Argentinien', 'Chile', 'Mexiko', 'Kanada', 'Japan', 'China', 'Indien', 'Thailand', 'Indonesien', 'Australien', 'Neuseeland', 'Peru', 'Kuba', 'Niederlande', 'Belgien', 'Dänemark'],
    ['Berlin', 'Hamburg', 'München', 'Köln', 'Frankfurt_am_Main', 'Stuttgart', 'Wien', 'Zürich', 'Paris', 'London', 'Rom', 'Madrid', 'Barcelona', 'Amsterdam', 'Prag', 'Budapest', 'Athen', 'Istanbul', 'Moskau', 'Tokio', 'Peking', 'Kairo', 'Sydney', 'New_York_City', 'Rio_de_Janeiro', 'Venedig', 'Lissabon', 'Kopenhagen', 'Oslo', 'Stockholm']] }
};
/* tpl-Name -> { theme, mode: 'v' Aufrufe, 'x' Verhältnis, 'l' Länge } */
const WIKI_TPL = {};
Object.keys(WIKI_THEMES).forEach(function (th) {
  WIKI_THEMES[th].tpl.forEach(function (name, mi) { WIKI_TPL[name] = { theme: th, mode: ['v', 'x', 'l'][mi] }; });
});
['de', 'en'].forEach(function (lg) {
  ['claims', 'rules', 'measure_msg'].forEach(function (k) {
    Object.keys(WIKI_TPL).forEach(function (n) {
      const mode = WIKI_TPL[n].mode;
      I18N[lg][k][n] = I18N[lg][k][mode === 'v' ? 'wiki' : mode === 'x' ? 'wikix' : 'wikilen'] || I18N[lg][k].wiki;
    });
  });
});
Object.keys(WIKI_TPL).forEach(function (n) {
  CAT_OF[n] = WIKI_THEMES[WIKI_TPL[n].theme].cat;
  const lv = WIKI_TPL[n].mode === 'v' ? ['s', 'm', 'l'] : ['m', 'l'];
  lv.forEach(function (k) { if (POOLS[k].indexOf(n) < 0) POOLS[k].push(n); });
  if (SHARED_POOL.indexOf(n) < 0) SHARED_POOL.push(n);
});
const WIKI_ALL = [];
Object.keys(WIKI_THEMES).forEach(function (th) { WIKI_THEMES[th].groups.forEach(function (g) { g.forEach(function (t) { if (WIKI_ALL.indexOf(t) < 0) WIKI_ALL.push(t); }); }); });
function wikiGroupOf(theme, x, y) {
  if (theme === 'natur') { const all = [].concat.apply([], WIKI_THEMES.natur.groups); return all.indexOf(x) >= 0 && all.indexOf(y) >= 0; }
  return WIKI_THEMES[theme].groups.some(function (g) { return g.indexOf(x) >= 0 && g.indexOf(y) >= 0; }); }
function wikiMaker(name) {
  const m = WIKI_TPL[name];
  return function () {
    const gs = WIKI_THEMES[m.theme].groups;
    const g0 = m.theme === 'natur' && !HARD ? [].concat.apply([], gs) : gs.length > 1 ? pick(gs) : gs[0];
    const g = RNG !== null ? g0 : g0.filter(function (t) { return !(S.badTitles && S.badTitles[t]); }); /* gemeinsame Fragen: nie nach dem eigenen Gerät filtern, sonst bekommt jeder andere */
    const x = pick(g); let y = pick(g);
    while (y === x) y = pick(g);
    const c = { tpl: name, x: x, y: y };
    if (m.mode === 'x') c.F = pick([2, 3, 5]);
    return c;
  };
}
Object.keys(WIKI_TPL).forEach(function (n) { MAKERS[n] = wikiMaker(n); });
