/* Daumenprobe: Tipp vorher, Wirklichkeit danach gemessen. Spielstand nur im Browser. */
(function () {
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
  const SHARED_POOL = ['temp', 'isday', 'rain', 'wind', 'iss', 'quake', 'quakemax', 'aqi', 'winddir', 'daylen', 'moon', 'pressure', 'humidity', 'cloud', 'warmer', 'sunhigh', 'aurora', 'wiki', 'wikihist', 'wikisport', 'isssun', 'isseast', 'solarwind', 'wikisize'];
  /* Erst die Kategorie, dann das Thema: Wetter, Luft, Erde, Weltraum, Himmel, Zeit wechseln sich ab. */
  const CAT_OF = { temp: 'w', isday: 'w', rain: 'w', wind: 'w', cloud: 'w', humidity: 'w', pressure: 'w', winddir: 'w', warmer: 'w', tomorrow: 'w', aqi: 'w', quake: 'erde', quakemax: 'erde', iss: 'raum', aurora: 'raum', isssun: 'raum', isseast: 'raum', solarwind: 'raum', wikisize: 'wissen', moon: 'himmel', daylen: 'himmel', sunhigh: 'himmel', clock: 'zeit', feels: 'w', gust: 'w', uv: 'w', dayrange: 'w', rainsum: 'w', sunrise: 'w', windier: 'w', wave: 'meer', seatemp: 'meer' };
  /* one = true: alle Wikipedia-Fragen zählen als ein Thema, sonst kämen sie über drei Kategorien zu oft. Feste Reihen (Tagesfrage, Duell, Prüfung) bleiben beim alten Verfahren, damit sie für alle gleich bleiben. */
  /* Themenfamilien: Fragen derselben Familie dürfen nicht direkt aufeinander folgen (zwei Mondfragen, zwei Sonnenfragen, zwei Temperaturfragen). */
  const FACT_GEO = ['fberg', 'ffluss', 'fland', 'fstadt'];
  const FAMILY = { feels: 'temperatur', dayrange: 'temperatur', gust: 'wind', windier: 'wind', rainsum: 'niederschlag', uv: 'uv', sunrise: 'sonne', wave: 'meer', seatemp: 'meer', temp: 'temperatur', warmer: 'temperatur', tomorrow: 'temperatur', rain: 'niederschlag', cloud: 'niederschlag', humidity: 'niederschlag', wind: 'wind', winddir: 'wind', aqi: 'luft', pressure: 'druck',
    isday: 'sonne', sunhigh: 'sonne', daylen: 'sonne', aurora: 'sonne', solarwind: 'sonne', moon: 'mond', iss: 'iss', isseast: 'iss', isssun: 'iss', quake: 'erdbeben', quakemax: 'erdbeben', clock: 'zeit', wikisize: 'sprachen' };
  function familyOf(t) {
    if (WIKI_TPL[t]) return 'wiki-' + WIKI_TPL[t].theme;
    if (FACTS[t]) return FACTS[t].fam || (FACT_GEO.indexOf(t) >= 0 ? 'geo' : t === 'fbau' ? 'bau' : t);
    return FAMILY[t] || t;
  }
  /* last = die Frage davor, recent = die letzten drei. Erst streng (andere Kategorie und andere Familie als die letzte), dann weich (Familie nicht in den letzten drei). */
  function balanced(pool, used, one, last, recent) {
    const cats = {};
    const wikiLike = function (t) { return one && (WIKI_TPL[t] || t === 'wikisize'); };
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
    let own = '';
    try { own = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { /* egal */ }
    const far = CITIES.filter(function (c) { return c.tz !== own; });
    return far.length ? far : CITIES;
  }
  const MAKERS = {
    temp: function () {
      const id = pick(CITIES).id;
      if (HARD) return { tpl: 'temp', city: id, T: Math.round(NORMS[id][new Date().getUTCMonth()]) + pick([-2, -1, 0, 1, 2]) };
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
      const a = pick(CITIES);
      let b = pick(CITIES);
      while (b.id === a.id) b = pick(CITIES);
      return { tpl: 'warmer', city: a.id, city2: b.id };
    },
    feels: function () {
      const id = pick(CITIES).id;
      if (HARD) return { tpl: 'feels', city: id, T: Math.round(NORMS[id][new Date().getUTCMonth()]) + pick([-2, -1, 0, 1, 2]) };
      return { tpl: 'feels', city: id, T: pick([0, 5, 10, 15, 20, 25]) };
    },
    gust: function () { return { tpl: 'gust', city: pick(CITIES).id, W: HARD ? pick([25, 30, 35]) : pick([20, 30, 40, 50]) }; },
    uv: function () { return { tpl: 'uv', city: pick(CITIES).id, K: HARD ? pick([3, 4, 5]) : pick([2, 4, 6, 8]) }; },
    dayrange: function () { return { tpl: 'dayrange', city: pick(CITIES).id, R: HARD ? pick([5, 6, 7]) : pick([4, 6, 8, 10]) }; },
    rainsum: function () { return { tpl: 'rainsum', city: pick(CITIES).id, N: HARD ? pick([1, 2, 3]) : pick([1, 3, 5]) }; },
    sunrise: function () { return { tpl: 'sunrise', city: pick(CITIES).id, H: pick([6, 7, 8, 9]) }; },
    wave: function () { return { tpl: 'wave', city: pick(Object.keys(SEA)), M: HARD ? pick([0.8, 1, 1.2]) : pick([0.5, 1, 1.5, 2]) }; },
    seatemp: function () { return { tpl: 'seatemp', city: pick(Object.keys(SEA)), T: HARD ? pick([14, 16, 18]) : pick([10, 15, 20, 25]) }; },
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
    wikisize: function () {
      const x = pick(WIKI_LANGS); let y = pick(WIKI_LANGS);
      while (y === x) y = pick(WIKI_LANGS);
      return { tpl: 'wikisize', x: x, y: y };
    },
    clock: function () { return { tpl: 'clock', city: pick(foreign()).id, H: pick([6, 12, 18, 21]) }; },
    moon: function () { return { tpl: 'moon' }; },
    tomorrow: function () {
      const today = DP.dayKey();
      const eu = CITIES.filter(function (c) { return c.eu; });
      return { tpl: 'tomorrow', city: pick(eu).id, created: today, due: DP.addDays(today, 1) };
    }
  };
  const POOLS = {
    s: ['temp', 'isday', 'rain', 'wind', 'cloud', 'warmer', 'humidity', 'daylen', 'moon', 'sunhigh', 'clock', 'aurora', 'wiki', 'wikihist', 'wikisport', 'isssun', 'isseast', 'solarwind', 'wikisize'],
    m: ['temp', 'isday', 'rain', 'wind', 'cloud', 'warmer', 'humidity', 'iss', 'tomorrow', 'quake', 'quakemax', 'aqi', 'winddir', 'daylen', 'moon', 'sunhigh', 'clock', 'aurora', 'wiki', 'wikihist', 'wikisport', 'isssun', 'isseast', 'solarwind', 'wikisize'],
    l: ['temp', 'isday', 'rain', 'wind', 'cloud', 'warmer', 'humidity', 'pressure', 'iss', 'tomorrow', 'quake', 'quakemax', 'aqi', 'winddir', 'daylen', 'moon', 'sunhigh', 'aurora', 'wiki', 'wikihist', 'wikisport', 'isssun', 'isseast', 'solarwind', 'wikisize']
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
      const g = g0.filter(function (t) { return !(S.badTitles && S.badTitles[t]); });
      const x = pick(g); let y = pick(g);
      while (y === x) y = pick(g);
      const c = { tpl: name, x: x, y: y };
      if (m.mode === 'x') c.F = pick([2, 3, 5]);
      return c;
    };
  }
  Object.keys(WIKI_TPL).forEach(function (n) { MAKERS[n] = wikiMaker(n); });

  /* ---------- Schätzfragen aus Wikidata (offene Datenbank hinter Wikipedia): Höhe, Länge, Einwohner.
     Feste Listen deutscher Wikipedia-Titel; verglichen wird nur innerhalb einer Liste. Der Wert kommt live aus Wikidata.
     Noch nicht in den POOLS: erst nach der Werteprüfung im Selbsttest (#selftest) freischalten. ---------- */
  const FACTS = {
    fberg: { prop: 'P2044', kind: 'len', div: 1, list: ['Mount_Everest', 'K2', 'Mont_Blanc', 'Matterhorn', 'Zugspitze', 'Großglockner', 'Watzmann', 'Brocken', 'Eiger', 'Aconcagua', 'Denali', 'Elbrus', 'Ätna', 'Vesuv', 'Ben_Nevis', 'Kilimandscharo'] },
    fbau: { prop: 'P2048', kind: 'len', div: 1, list: ['Eiffelturm', 'Kölner_Dom', 'Burj_Khalifa', 'Berliner_Fernsehturm', 'Empire_State_Building', 'Ulmer_Münster', 'Freiheitsstatue', 'Schiefer_Turm_von_Pisa', 'Elbphilharmonie', 'Cheops-Pyramide', 'Petersdom', 'Brandenburger_Tor'] },
    ffluss: { prop: 'P2043', kind: 'len', div: 1000, list: ['Rhein', 'Donau', 'Elbe', 'Nil', 'Amazonas', 'Wolga', 'Themse', 'Seine', 'Main', 'Mosel', 'Weser', 'Oder', 'Ganges', 'Mississippi_River', 'Jangtsekiang', 'Loire', 'Tiber', 'Rhone', 'Inn'] },
    fland: { prop: 'P1082', kind: 'count', div: 1, list: WIKI_THEMES.geo.groups[0] },
    fstadt: { prop: 'P1082', kind: 'count', div: 1, list: WIKI_THEMES.geo.groups[1] }
  };

  /* Weitere Schätzfragen aus Wikidata. Jede Zeile: Eigenschaft, Art, Anzeige-Einheit, Kategorie, Themenfamilie, Liste deutscher Wikipedia-Titel.
     Neue Typen sind erst im Spiel, wenn sie in FACT_LIVE stehen (nach dem Selbsttest „Wissens-Werte prüfen“). */
  const FACT_DEFS = [
    { id: 'fsee', prop: 'P2046', kind: 'area', div: 1, dec: 0, cat: 'geografie', fam: 'geo', cmp: 'gt', unit: 'km²', extra: [],
      list: ['Bodensee', 'Müritz', 'Starnberger_See', 'Chiemsee', 'Gardasee', 'Genfersee', 'Baikalsee', 'Kaspisches_Meer', 'Victoriasee', 'Michigansee', 'Ammersee', 'Neusiedler_See', 'Lago_Maggiore', 'Comer_See', 'Titicacasee', 'Ladogasee', 'Balaton'],
      de: ['Der See „{X}“ hat eine größere Fläche als der See „{Y}“.', 'eine größere Fläche'], en: ['The lake “{X}” has a larger area than the lake “{Y}”.', 'a larger area'] },
    { id: 'finsel', prop: 'P2046', kind: 'area', div: 1, dec: 0, cat: 'geografie', fam: 'geo', cmp: 'gt', unit: 'km²',
      list: ['Grönland', 'Madagaskar', 'Borneo', 'Sumatra', 'Sizilien', 'Sardinien', 'Korsika', 'Mallorca', 'Rügen', 'Sylt', 'Island', 'Irland_(Insel)', 'Kuba', 'Kreta', 'Zypern', 'Teneriffa', 'Honshū', 'Neuguinea', 'Baffininsel'],
      de: ['Die Insel „{X}“ ist größer als die Insel „{Y}“.', 'eine größere Fläche'], en: ['The island “{X}” is larger than the island “{Y}”.', 'a larger area'] },
    { id: 'fareal', prop: 'P2046', kind: 'area', div: 1, dec: 0, cat: 'geografie', fam: 'geo', cmp: 'gt', unit: 'km²', listOf: 'fland', skip: ['China', 'Tokio'],
      list: [],
      de: ['Das Land „{X}“ ist flächenmäßig größer als das Land „{Y}“.', 'eine größere Fläche'], en: ['The country “{X}” has a larger area than the country “{Y}”.', 'a larger area'] },
    { id: 'fplanet', prop: 'P2120', kind: 'len', div: 1000, dec: 0, cat: 'raum', fam: 'planeten', cmp: 'gt', unit: 'km',
      list: ['Merkur_(Planet)', 'Venus_(Planet)', 'Erde', 'Mars_(Planet)', 'Jupiter_(Planet)', 'Saturn_(Planet)', 'Uranus_(Planet)', 'Neptun_(Planet)', 'Mond', 'Sonne'],
      de: ['Der Himmelskörper „{X}“ hat einen größeren Radius als „{Y}“.', 'einen größeren Radius'], en: ['The body “{X}” has a larger radius than “{Y}”.', 'a larger radius'] },
    { id: 'fdist', prop: 'P2233', kind: 'len', div: 1e9, dec: 1, cat: 'raum', fam: 'planeten', cmp: 'gt', unit: 'Mio. km',
      list: ['Merkur_(Planet)', 'Venus_(Planet)', 'Erde', 'Mars_(Planet)', 'Jupiter_(Planet)', 'Saturn_(Planet)', 'Uranus_(Planet)', 'Neptun_(Planet)'],
      de: ['Der Planet „{X}“ ist weiter von der Sonne entfernt als der Planet „{Y}“.', 'eine größere mittlere Entfernung zur Sonne'], en: ['The planet “{X}” is farther from the Sun than the planet “{Y}”.', 'a greater average distance from the Sun'] },
    { id: 'fbruecke', prop: 'P2043', kind: 'len', div: 1, dec: 0, cat: 'technik', fam: 'bau', cmp: 'gt', unit: 'm',
      list: ['Golden_Gate_Bridge', 'Tower_Bridge', 'Brooklyn_Bridge', 'Akashi-Kaikyō-Brücke', 'Öresundbrücke', 'Köhlbrandbrücke', 'Viaduc_de_Millau', 'Rialtobrücke', 'Karlsbrücke', 'Gotthard-Basistunnel', 'Eurotunnel', 'Seikan-Tunnel', 'Mont-Blanc-Tunnel'],
      de: ['Das Bauwerk „{X}“ ist länger als das Bauwerk „{Y}“.', 'eine größere Länge'], en: ['The structure “{X}” is longer than the structure “{Y}”.', 'a greater length'] },
    { id: 'ffall', prop: 'P2048', kind: 'len', div: 1, dec: 0, cat: 'geografie', fam: 'geo', cmp: 'gt', unit: 'm',
      list: ['Salto_Ángel', 'Niagarafälle', 'Victoriafälle', 'Rheinfall', 'Iguazú-Wasserfälle', 'Krimmler_Wasserfälle', 'Yosemite_Falls'],
      de: ['Der Wasserfall „{X}“ ist höher als der Wasserfall „{Y}“.', 'eine größere Höhe'], en: ['The waterfall “{X}” is higher than the waterfall “{Y}”.', 'a greater height'] },
    { id: 'funi', prop: 'P571', kind: 'year', div: 1, dec: 0, cat: 'geschichte', fam: 'gruendung', cmp: 'lt', unit: '', extra: [],
      list: ['Universität_Wien', 'Universität_Leipzig', 'Humboldt-Universität_zu_Berlin', 'Ludwig-Maximilians-Universität_München', 'University_of_Cambridge', 'Harvard_University', 'Yale_University', 'Stanford_University', 'ETH_Zürich', 'Universität_Bologna', 'Universität_zu_Köln', 'Ruprecht-Karls-Universität_Heidelberg', 'University_of_Oxford'],
      de: ['„{X}“ wurde früher gegründet als „{Y}“.', 'ein früheres Gründungsjahr'], en: ['“{X}” was founded earlier than “{Y}”.', 'an earlier founding year'] },
    { id: 'ffirma', prop: 'P571', kind: 'year', div: 1, dec: 0, cat: 'wirtschaft', fam: 'gruendung', cmp: 'lt', unit: '', extra: [],
      list: ['Apple', 'Microsoft', 'Siemens', 'BMW', 'Volkswagen', 'Adidas', 'Coca-Cola', 'IKEA', 'Lego', 'Nintendo', 'Sony', 'Toyota', 'Tesla,_Inc.', 'Netflix'],
      de: ['Das Unternehmen „{X}“ wurde früher gegründet als „{Y}“.', 'ein früheres Gründungsjahr'], en: ['The company “{X}” was founded earlier than the company “{Y}”.', 'an earlier founding year'] },
    { id: 'fverein', prop: 'P571', kind: 'year', div: 1, dec: 0, cat: 'sport', fam: 'gruendung', cmp: 'lt', unit: '',
      list: ['FC_Bayern_München', 'Borussia_Dortmund', 'Real_Madrid', 'FC_Barcelona', 'FC_Liverpool', 'Manchester_United', 'Juventus_Turin', 'AC_Mailand', 'Ajax_Amsterdam', 'FC_Schalke_04', 'Hamburger_SV', 'Werder_Bremen', 'Bayer_04_Leverkusen', 'Eintracht_Frankfurt', 'VfB_Stuttgart', 'Borussia_Mönchengladbach', '1._FC_Köln', 'FC_Chelsea', 'FC_Arsenal'],
      de: ['Der Verein „{X}“ wurde früher gegründet als der Verein „{Y}“.', 'ein früheres Gründungsjahr'], en: ['The club “{X}” was founded earlier than the club “{Y}”.', 'an earlier founding year'] },
    { id: 'fperson', prop: 'P569', kind: 'year', div: 1, dec: 0, cat: 'geschichte', fam: 'person', cmp: 'lt', unit: '',
      list: ['Albert_Einstein', 'Isaac_Newton', 'Leonardo_da_Vinci', 'Wolfgang_Amadeus_Mozart', 'Ludwig_van_Beethoven', 'Johann_Wolfgang_von_Goethe', 'Friedrich_Schiller', 'Johann_Sebastian_Bach', 'Marie_Curie', 'Mohandas_Karamchand_Gandhi', 'Napoleon_Bonaparte', 'Christoph_Kolumbus', 'Galileo_Galilei', 'Charles_Darwin', 'Nikola_Tesla', 'Thomas_Alva_Edison', 'Sigmund_Freud', 'Martin_Luther', 'Michelangelo', 'Rembrandt_van_Rijn', 'Vincent_van_Gogh', 'Pablo_Picasso', 'Walt_Disney', 'Charlie_Chaplin', 'Nelson_Mandela', 'Anne_Frank', 'Stephen_Hawking', 'Neil_Armstrong', 'Steve_Jobs', 'Elvis_Presley'],
      de: ['„{X}“ wurde früher geboren als „{Y}“.', 'ein früheres Geburtsjahr'], en: ['“{X}” was born earlier than “{Y}”.', 'an earlier birth year'] }
  ];
  FACT_DEFS.forEach(function (d) { FACTS[d.id] = { prop: d.prop, kind: d.kind, div: d.div, dec: d.dec, cat: d.cat, fam: d.fam, cmp: d.cmp, year: d.kind === 'year', unit: d.unit, list: (d.listOf ? FACTS[d.listOf].list.slice() : d.list.slice()).filter(function (t) { return (d.skip || []).indexOf(t) < 0; }), extra: d.extra || [], isNew: true }; });
  /* Messfragen: erst im Spiel, wenn der Selbsttest sie bestätigt hat (MEAS_LIVE). */
  const MEAS_LIVE = ['feels', 'gust', 'uv', 'dayrange', 'rainsum', 'sunrise', 'wave', 'seatemp', 'windier'];
  const MEAS_LEVELS = { feels: 'sml', gust: 'ml', uv: 'ml', dayrange: 'ml', rainsum: 'ml', sunrise: 'ml', wave: 'ml', seatemp: 'ml', windier: 'ml' };
  /* Im Spiel freigeschaltet: die fünf ersten Typen (Selbsttest 01.12.2026). Neue Typen erst nach ihrem eigenen Selbsttest hier eintragen. */
  const FACT_LIVE = ['fberg', 'fbau', 'ffluss', 'fland', 'fstadt', 'fsee', 'finsel', 'fareal', 'fplanet', 'fdist', 'fbruecke', 'ffall', 'funi', 'ffirma', 'fverein', 'fperson'];
  /* Aus dem Selbsttest 01.12.2026: Einträge mit unklarer oder veralteter Messung bleiben draußen (Höhe mit oder ohne Sockel, umstrittene Flusslängen, Stadt oder Großraum, kein Wert). */
  const FACT_SKIP = ['Freiheitsstatue', 'Cheops-Pyramide', 'Empire_State_Building', 'Amazonas', 'Weser', 'China', 'Tokio'];
  Object.keys(FACTS).forEach(function (n) { if (!FACTS[n].isNew) FACTS[n].list = FACTS[n].list.filter(function (t) { return FACT_SKIP.indexOf(t) < 0; }); });
  const FACT_TXT = {
    de: {
      claims: { fberg: 'Der Berg „{X}“ ist höher als der Berg „{Y}“.', fbau: 'Das Bauwerk „{X}“ ist höher als das Bauwerk „{Y}“.', ffluss: 'Der Fluss „{X}“ ist länger als der Fluss „{Y}“.', fland: 'Das Land „{X}“ hat mehr Einwohner als das Land „{Y}“.', fstadt: 'Die Stadt „{X}“ hat mehr Einwohner als die Stadt „{Y}“.' },
      rules: { fberg: 'Stimmt, wenn Wikidata (die offene Datenbank hinter Wikipedia) für „{X}“ jetzt eine größere Höhe über dem Meer angibt als für „{Y}“. Gleichstand zählt als nein.', fbau: 'Stimmt, wenn Wikidata (die offene Datenbank hinter Wikipedia) für „{X}“ jetzt eine größere Höhe angibt als für „{Y}“. Gleichstand zählt als nein.', ffluss: 'Stimmt, wenn Wikidata (die offene Datenbank hinter Wikipedia) für „{X}“ jetzt eine größere Länge angibt als für „{Y}“. Gleichstand zählt als nein.', fland: 'Stimmt, wenn Wikidata (die offene Datenbank hinter Wikipedia) für „{X}“ jetzt eine höhere Einwohnerzahl angibt als für „{Y}“. Gleichstand zählt als nein.', fstadt: 'Stimmt, wenn Wikidata (die offene Datenbank hinter Wikipedia) für „{X}“ jetzt eine höhere Einwohnerzahl angibt als für „{Y}“. Gleichstand zählt als nein.' },
      measure_msg: { fberg: 'Laut Wikidata: „{X}“ {a} m, „{Y}“ {b} m.', fbau: 'Laut Wikidata: „{X}“ {a} m, „{Y}“ {b} m.', ffluss: 'Laut Wikidata: „{X}“ {a} km, „{Y}“ {b} km.', fland: 'Laut Wikidata: „{X}“ {a} Einwohner, „{Y}“ {b} Einwohner.', fstadt: 'Laut Wikidata: „{X}“ {a} Einwohner, „{Y}“ {b} Einwohner.' }
    },
    en: {
      claims: { fberg: 'The mountain “{X}” is higher than the mountain “{Y}”.', fbau: 'The structure “{X}” is taller than the structure “{Y}”.', ffluss: 'The river “{X}” is longer than the river “{Y}”.', fland: 'The country “{X}” has more inhabitants than the country “{Y}”.', fstadt: 'The city “{X}” has more inhabitants than the city “{Y}”.' },
      rules: { fberg: 'True if Wikidata (the open database behind Wikipedia) currently gives a greater elevation above sea level for “{X}” than for “{Y}”. A tie counts as false.', fbau: 'True if Wikidata (the open database behind Wikipedia) currently gives a greater height for “{X}” than for “{Y}”. A tie counts as false.', ffluss: 'True if Wikidata (the open database behind Wikipedia) currently gives a greater length for “{X}” than for “{Y}”. A tie counts as false.', fland: 'True if Wikidata (the open database behind Wikipedia) currently gives a higher population for “{X}” than for “{Y}”. A tie counts as false.', fstadt: 'True if Wikidata (the open database behind Wikipedia) currently gives a higher population for “{X}” than for “{Y}”. A tie counts as false.' },
      measure_msg: { fberg: 'According to Wikidata: “{X}” {a} m, “{Y}” {b} m.', fbau: 'According to Wikidata: “{X}” {a} m, “{Y}” {b} m.', ffluss: 'According to Wikidata: “{X}” {a} km, “{Y}” {b} km.', fland: 'According to Wikidata: “{X}” {a} inhabitants, “{Y}” {b} inhabitants.', fstadt: 'According to Wikidata: “{X}” {a} inhabitants, “{Y}” {b} inhabitants.' }
    }
  };
  FACT_DEFS.forEach(function (d) {
    FACT_TXT.de.claims[d.id] = d.de[0]; FACT_TXT.en.claims[d.id] = d.en[0];
    FACT_TXT.de.rules[d.id] = 'Stimmt, wenn Wikidata (die offene Datenbank hinter Wikipedia) für „{X}“ jetzt ' + d.de[1] + ' angibt als für „{Y}“. Gleichstand zählt als nein.';
    FACT_TXT.en.rules[d.id] = 'True if Wikidata (the open database behind Wikipedia) currently gives ' + d.en[1] + ' for “{X}” than for “{Y}”. A tie counts as false.';
    const u = d.unit ? ' ' + d.unit : '';
    FACT_TXT.de.measure_msg[d.id] = 'Laut Wikidata: „{X}“ {a}' + u + ', „{Y}“ {b}' + u + '.';
    FACT_TXT.en.measure_msg[d.id] = 'According to Wikidata: “{X}” {a}' + u + ', “{Y}” {b}' + u + '.';
  });
  ['de', 'en'].forEach(function (lg) { ['claims', 'rules', 'measure_msg'].forEach(function (k) { Object.keys(FACTS).forEach(function (n) { I18N[lg][k][n] = FACT_TXT[lg][k][n]; }); }); });
  Object.keys(FACTS).forEach(function (n) {
    CAT_OF[n] = FACTS[n].cat || 'geografie';
    MAKERS[n] = function () {
      const g = FACTS[n].list.filter(function (t) { return !(S.badFacts && S.badFacts[n + ':' + t]); });
      const x = pick(g); let y = pick(g);
      while (y === x) y = pick(g);
      return { tpl: n, x: x, y: y };
    };
  });
  /* freigeschaltet nach dem Selbsttest vom 01.12.2026 (111 von 113 Werten ok); Tagesfrage, Duell und Prüfung (SHARED_POOL) folgen, damit die Tagesfrage heute für alle gleich bleibt */
  { const easy = ['fberg', 'fland', 'fstadt', 'fplanet', 'finsel', 'fsee'];
    FACT_LIVE.forEach(function (n) { ['m', 'l'].concat(easy.indexOf(n) >= 0 ? ['s'] : []).forEach(function (k) { if (POOLS[k].indexOf(n) < 0) POOLS[k].push(n); }); }); }
  MEAS_LIVE.forEach(function (n) { MEAS_LEVELS[n].split('').forEach(function (k) { if (POOLS[k].indexOf(n) < 0) POOLS[k].push(n); }); });
  /* Tagesfrage, Duell und Prüfung: die neuen Typen erst ab dem 03.12.2026 (UTC), damit die heutige Tagesfrage für alle gleich bleibt */
  if (Date.now() >= Date.UTC(2026, 11, 3)) FACT_LIVE.concat(MEAS_LIVE).forEach(function (n) { if (SHARED_POOL.indexOf(n) < 0) SHARED_POOL.push(n); });
  const WD_API = 'https://www.wikidata.org/w/api.php?format=json&origin=*';
  /* Titel der deutschen Wikipedia -> Wikidata-Kennung (höchstens 50 Titel je Abruf) */
  function wdIds(titles) {
    return fetchJson(WD_API + '&action=wbgetentities&sites=dewiki&props=sitelinks&sitefilter=dewiki&titles=' + encodeURIComponent(titles.map(function (t) { return t.replace(/_/g, ' '); }).join('|'))).then(function (j) {
      const map = {};
      Object.keys(j && j.entities || {}).forEach(function (id) {
        const e = j.entities[id], sl = e && e.sitelinks && e.sitelinks.dewiki;
        if (sl && /^Q\d+$/.test(id)) map[String(sl.title).replace(/ /g, '_')] = id;
      });
      return map;
    });
  }
  function wdValue(id, f) {
    return fetchJson(WD_API + '&action=wbgetclaims&entity=' + id + '&property=' + f.prop).then(function (j) { return DP.factValue(j && j.claims && j.claims[f.prop], f.kind); });
  }
  function factData(claim) {
    const f = FACTS[claim.tpl];
    const bad = function (t) { S.badFacts = S.badFacts || {}; S.badFacts[claim.tpl + ':' + t] = 1; save(S); throw new Error('Kein Wert in Wikidata: ' + t); };
    return wdIds([claim.x, claim.y]).then(function (ids) {
      if (!ids[claim.x]) bad(claim.x);
      if (!ids[claim.y]) bad(claim.y);
      return Promise.all([wdValue(ids[claim.x], f), wdValue(ids[claim.y], f)]);
    }).then(function (r) {
      if (r[0] === null) bad(claim.x);
      if (r[1] === null) bad(claim.y);
      return { a: r[0] / f.div, b: r[1] / f.div };
    });
  }
  const WIKILANG = {
    de: { en: 'Englisch', de: 'Deutsch', fr: 'Französisch', es: 'Spanisch', it: 'Italienisch', nl: 'Niederländisch', sv: 'Schwedisch', pl: 'Polnisch', ru: 'Russisch', ja: 'Japanisch', pt: 'Portugiesisch', ar: 'Arabisch', uk: 'Ukrainisch', zh: 'Chinesisch', fi: 'Finnisch', da: 'Dänisch', cs: 'Tschechisch', hu: 'Ungarisch', tr: 'Türkisch', ko: 'Koreanisch', id: 'Indonesisch', vi: 'Vietnamesisch' },
    en: { en: 'English', de: 'German', fr: 'French', es: 'Spanish', it: 'Italian', nl: 'Dutch', sv: 'Swedish', pl: 'Polish', ru: 'Russian', ja: 'Japanese', pt: 'Portuguese', ar: 'Arabic', uk: 'Ukrainian', zh: 'Chinese', fi: 'Finnish', da: 'Danish', cs: 'Czech', hu: 'Hungarian', tr: 'Turkish', ko: 'Korean', id: 'Indonesian', vi: 'Vietnamese' }
  };
  const WIKI_LANGS = Object.keys(WIKILANG.en);
  function wikiDay() { const d = new Date(Date.now() - 2 * 864e5); return d.getUTCFullYear() + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0'); }
  const NOCITY = { wikisize: 1, isssun: 1, isseast: 1, solarwind: 1, iss: 1, quake: 1, quakemax: 1, moon: 1, aurora: 1 };
  Object.keys(WIKI_TPL).forEach(function (n) { NOCITY[n] = 1; });
  Object.keys(FACTS).forEach(function (n) { NOCITY[n] = 1; });

  /* Abwechslung: heute noch nicht gespielte Themen zuerst, und keine Stadt aus den letzten drei Behauptungen. */
  const RECENT_CLAIMS = [];
  function firstRun() { return !S.onbDone && !S.tips.length; }
  function newClaim() {
    const pool = POOLS[S.level] || POOLS.l;
    const k = DP.dayKey();
    const todays = S.tips.filter(function (x) { return !x.daily && !x.duel && !x.exam && DP.dayKey(new Date(x.ts)) === k && x.claim; }).sort(function (a, b) { return a.ts - b.ts; });
    const seen = {};
    todays.forEach(function (x) { seen[JSON.stringify(x.claim)] = 1; });
    const tpls = todays.map(function (x) { return x.claim.tpl; });
    /* Reihenfolge: die zuletzt gestellten Fragen dieser Sitzung (zählt auch im freien Spiel), sonst die von heute */
    const mem = RECENT_CLAIMS.length ? RECENT_CLAIMS : todays.map(function (x) { return x.claim; });
    const last = mem.length ? mem[mem.length - 1].tpl : undefined, lastThree = mem.slice(-3).map(function (x) { return x.tpl; });
    const recent = mem.slice(-3).reduce(function (a, x) { return a.concat([x.city, x.city2]); }, []);
    /* dieselben Titel (Berg, Land, Person …) nicht in den letzten sechs Fragen noch einmal */
    const titles = mem.slice(-6).reduce(function (a, x) { return a.concat([x.x, x.y]); }, []);
    let c;
    for (let i = 0; i < 24; i++) {
      HARD = S.level === 'l';
      try { c = MAKERS[balanced(pool, S.free ? mem.map(function (x) { return x.tpl; }) : tpls, true, last, lastThree)](); } finally { HARD = false; }
      /* nicht dieselbe Behauptung zweimal am Tag (z. B. die Mondfrage), keine Stadt aus den letzten drei, keine Titel aus den letzten sechs */
      if (!seen[JSON.stringify(c)] && (!c.city || recent.indexOf(c.city) < 0) && !(c.x && (titles.indexOf(c.x) >= 0 || titles.indexOf(c.y) >= 0))) break;
    }
    RECENT_CLAIMS.push(c); if (RECENT_CLAIMS.length > 8) RECENT_CLAIMS.shift();
    return c;
  }
  function isLater(claim) { return claim.tpl === 'tomorrow'; }
  function validClaim(c) {
    if (!c || !MAKERS[c.tpl]) return false;
    if (!NOCITY[c.tpl] && !cityById(c.city)) return false;
    if ((c.tpl === 'daylen' || c.tpl === 'warmer' || c.tpl === 'windier' || c.tpl === 'sunhigh') && !cityById(c.city2)) return false;
    if ((c.tpl === 'wave' || c.tpl === 'seatemp') && !SEA[c.city]) return false;
    if (c.tpl === 'wikisize' && (WIKI_LANGS.indexOf(c.x) < 0 || WIKI_LANGS.indexOf(c.y) < 0 || c.x === c.y)) return false;
    if (c.tpl === 'solarwind' && !(c.S > 0 && c.S < 2000)) return false;
    if (WIKI_TPL[c.tpl] && (!wikiGroupOf(WIKI_TPL[c.tpl].theme, c.x, c.y) || c.x === c.y || (WIKI_TPL[c.tpl].mode === 'x' && [2, 3, 5].indexOf(c.F) < 0))) return false;
    if (FACTS[c.tpl] && (FACTS[c.tpl].list.indexOf(c.x) < 0 || FACTS[c.tpl].list.indexOf(c.y) < 0 || c.x === c.y)) return false;
    if (c.tpl === 'winddir' && ['N', 'E', 'S', 'W'].indexOf(c.D) < 0) return false;
    if (c.tpl === 'tomorrow' && !(/^\d{4}-\d{2}-\d{2}$/.test(c.created) && /^\d{4}-\d{2}-\d{2}$/.test(c.due))) return false;
    return true;
  }

  function fill(str, vars) {
    return str.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] === undefined ? m : vars[k]; });
  }
  function claimVars(claim, lang) {
    const c = claim.city ? cityById(claim.city) : null;
    const c2 = claim.city2 ? cityById(claim.city2) : null;
    return { city: c ? c[lang] : '', city2: c2 ? c2[lang] : '', T: claim.T, W: claim.W, N: claim.N, A: claim.A, P: claim.P, H: claim.H, K: claim.K, R: claim.R, S: claim.S, F: claim.F, P: claim.P, H: claim.H,
      X: claim.tpl === 'wikisize' ? WIKILANG[lang][claim.x] : claim.x ? String(claim.x).replace(/_\([^)]*\)/, '').replace(/_/g, ' ') : undefined, Y: claim.tpl === 'wikisize' ? WIKILANG[lang][claim.y] : claim.y ? String(claim.y).replace(/_\([^)]*\)/, '').replace(/_/g, ' ') : undefined,
      M: claim.M === undefined ? undefined : num(claim.M, lang, 1), D: claim.D ? I18N[lang].dir[claim.D] : undefined };
  }
  function claimText(claim, lang) { return fill(I18N[lang].claims[claim.tpl], claimVars(claim, lang)); }
  function ruleText(claim, lang) { return fill(I18N[lang].rules[claim.tpl], claimVars(claim, lang)); }
  function num(v, lang, d) {
    return Number(v).toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB', { maximumFractionDigits: d === undefined ? 1 : d });
  }
  function measuredText(claim, shown, lang) {
    const t = I18N[lang];
    const vars = claimVars(claim, lang);
    if (claim.tpl === 'tomorrow') { vars.a = num(shown.today, lang); vars.b = num(shown.tomorrow, lang); }
    else if (claim.tpl === 'daylen' || claim.tpl === 'warmer' || claim.tpl === 'windier') { vars.a = num(shown.a, lang); vars.b = num(shown.b, lang); }
    else if (WIKI_TPL[claim.tpl] || claim.tpl === 'wikisize') { vars.a = num(shown.a, lang, 0); vars.b = num(shown.b, lang, 0); }
    else if (FACTS[claim.tpl]) {
      const f = FACTS[claim.tpl], yr = function (y) { return y < 0 ? (lang === 'de' ? (-y) + ' v. Chr.' : (-y) + ' BC') : String(y); };
      vars.a = f.year ? yr(shown.a) : num(shown.a, lang, f.dec || 0); vars.b = f.year ? yr(shown.b) : num(shown.b, lang, f.dec || 0);
    }
    else if (claim.tpl === 'isssun') vars.v = t.iss_vis[shown] || shown;
    else if (claim.tpl === 'solarwind') vars.v = num(shown, lang, 0);
    else if (claim.tpl === 'sunhigh') { vars.a = num(shown.a, lang, 0); vars.b = num(shown.b, lang, 0); }
    else if (claim.tpl === 'clock' || claim.tpl === 'sunrise') { vars.v = String(Math.floor(shown / 60)).padStart(2, '0') + ':' + String(shown % 60).padStart(2, '0'); }
    else if (claim.tpl === 'winddir') { vars.v = Math.round(shown); vars.dir = t.dir[['N', 'E', 'S', 'W'].filter(function (k) { return DP.inSector(shown, k); })[0]]; }
    else if (claim.tpl === 'isday') vars.v = shown === 1 ? t.day : t.night;
    else vars.v = num(shown, lang, claim.tpl === 'iss' || claim.tpl === 'isseast' ? 2 : 1);
    return fill(t.measure_msg[claim.tpl], vars);
  }

  /* ---------- Messung ---------- */
  function fetchJson(url) {
    const ctl = new AbortController();
    const timer = setTimeout(function () { ctl.abort(); }, 10000);
    return fetch(url, { signal: ctl.signal }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).finally(function () { clearTimeout(timer); });
  }
  function getData(claim) {
    if (claim.tpl === 'iss' || claim.tpl === 'isssun' || claim.tpl === 'isseast') return fetchJson('https://api.wheretheiss.at/v1/satellites/25544');
    if (FACTS[claim.tpl]) return factData(claim);
    if (claim.tpl === 'solarwind') return fetchJson('https://services.swpc.noaa.gov/products/summary/solar-wind-speed.json');
    if (claim.tpl === 'wikisize') {
      const arts = function (code) {
        return fetchJson('https://' + code + '.wikipedia.org/w/api.php?action=query&meta=siteinfo&siprop=statistics&format=json&origin=*')
          .then(function (j) { return j && j.query && j.query.statistics ? j.query.statistics.articles : null; });
      };
      return Promise.all([arts(claim.x), arts(claim.y)]).then(function (r) { return { a: r[0], b: r[1] }; });
    }
    if (claim.tpl === 'quake' || claim.tpl === 'quakemax') return fetchJson('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson');
    if (claim.tpl === 'aurora') return fetchJson('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json');
    if (WIKI_TPL[claim.tpl]) {
      const isLen = WIKI_TPL[claim.tpl].mode === 'l';
      const day = wikiDay();
      const bad = function (t, e) { S.badTitles = S.badTitles || {}; S.badTitles[t] = 1; save(S); throw e; };
      const views = function (t) {
        return fetchJson('https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/de.wikipedia/all-access/user/' + encodeURIComponent(t) + '/daily/' + day + '/' + day)
          .then(function (j) { return j && j.items && j.items[0] ? j.items[0].views : null; }, function (e) { if (/404/.test(String(e && e.message))) bad(t, e); throw e; });
      };
      const len = function (t) {
        return fetchJson('https://de.wikipedia.org/w/api.php?action=query&prop=info&redirects=1&format=json&origin=*&titles=' + encodeURIComponent(t))
          .then(function (j) {
            const pg = j && j.query && j.query.pages ? Object.keys(j.query.pages).map(function (k) { return j.query.pages[k]; })[0] : null;
            if (!pg || pg.missing !== undefined) bad(t, new Error('missing'));
            return typeof pg.length === 'number' ? pg.length : null;
          });
      };
      const f = isLen ? len : views;
      return Promise.all([f(claim.x), f(claim.y)]).then(function (r) { return { a: r[0], b: r[1] }; });
    }
    if (claim.tpl === 'moon') return Promise.resolve({ now: Date.now() });
    if (claim.tpl === 'sunhigh') { const a = cityById(claim.city), b = cityById(claim.city2); return Promise.resolve({ now: Date.now(), a: { lat: a.lat, lon: a.lon }, b: { lat: b.lat, lon: b.lon } }); }
    if (claim.tpl === 'clock') {
      try {
        const p = {};
        new Intl.DateTimeFormat('en-GB', { timeZone: cityById(claim.city).tz, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date()).forEach(function (x) { p[x.type] = Number(x.value); });
        return Promise.resolve({ hour: p.hour, minute: p.minute });
      } catch (e) { return Promise.reject(e); }
    }
    if (claim.tpl === 'aqi') {
      const ca = cityById(claim.city);
      return fetchJson('https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + ca.lat + '&longitude=' + ca.lon + '&current=european_aqi&timezone=auto');
    }
    if (claim.tpl === 'warmer' || claim.tpl === 'windier') {
      const a = cityById(claim.city), b = cityById(claim.city2);
      return fetchJson('https://api.open-meteo.com/v1/forecast?latitude=' + a.lat + ',' + b.lat + '&longitude=' + a.lon + ',' + b.lon + '&current=' + (claim.tpl === 'windier' ? 'wind_speed_10m' : 'temperature_2m') + '&timezone=auto');
    }
    if (claim.tpl === 'wave' || claim.tpl === 'seatemp') {
      const p = SEA[claim.city];
      return fetchJson('https://marine-api.open-meteo.com/v1/marine?latitude=' + p[0] + '&longitude=' + p[1] + '&current=wave_height,sea_surface_temperature&timezone=auto');
    }
    if (claim.tpl === 'daylen') {
      const a = cityById(claim.city), b = cityById(claim.city2);
      return fetchJson('https://api.open-meteo.com/v1/forecast?latitude=' + a.lat + ',' + b.lat + '&longitude=' + a.lon + ',' + b.lon + '&daily=daylight_duration&forecast_days=1&timezone=auto');
    }
    const c = cityById(claim.city);
    let url = 'https://api.open-meteo.com/v1/forecast?latitude=' + c.lat + '&longitude=' + c.lon + '&timezone=auto';
    if (claim.tpl === 'tomorrow') url += '&daily=temperature_2m_max&past_days=5&forecast_days=2';
    else if (['uv', 'dayrange', 'rainsum', 'sunrise'].indexOf(claim.tpl) >= 0) url += '&daily=uv_index_max,temperature_2m_max,temperature_2m_min,precipitation_sum,sunrise&forecast_days=1';
    else url += '&current=temperature_2m,apparent_temperature,is_day,precipitation,wind_speed_10m,wind_gusts_10m,wind_direction_10m,pressure_msl,relative_humidity_2m,cloud_cover';
    return fetchJson(url);
  }
  function measure(claim) {
    return getData(claim).then(function (data) {
      const m = DP.measure[claim.tpl](claim, data);
      if (!m) throw new Error('no data');
      return m;
    });
  }

  /* ---------- Speicher ---------- */
  let memory = null;
  /* Einmalig: alte Tipps nach der neuen Punktetabelle umrechnen (Punkte-Version 2). */
  function rescore(st, raw) {
    if (raw && raw.scoreV >= 3) return;
    st.tips.forEach(function (t) {
      if (t && t.resolved && typeof t.pts === 'number' && typeof t.conf === 'number') t.pts = t.free ? 0 : DP.points(t.tip, t.conf, t.outcome, t.level || 'l');
    });
    Object.keys(st.duels || {}).forEach(function (k) {
      const recs = st.tips.filter(function (t) { return t.duel === k && t.resolved; });
      if (recs.length && typeof st.duels[k].pts === 'number') st.duels[k].pts = recs.reduce(function (a, r) { return a + (r.pts || 0); }, 0);
    });
    st.scoreV = 3;
  }
  function blank() { return { v: 1, skin: 'night', exams: [], examActive: null, examDay: null, duels: {}, duelActive: null, level: 's', scoreV: 3, lang: null, tips: [], reports: [], lastExport: null, draws: [], alm: { pts: 0, days: {} }, current: null }; }
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_ID);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && Array.isArray(s.tips)) { if (s.beta) { s.free = true; s.freeBackup = s.godBackup; s.freeStart = Date.now(); } delete s.beta; delete s.godBackup; const st = Object.assign(blank(), s); rescore(st, s); return st; }
      }
    } catch (e) { /* Speicher gesperrt */ }
    return memory || blank();
  }
  function save(s) {
    memory = s;
    try { localStorage.setItem(STORAGE_ID, JSON.stringify(s)); } catch (e) { /* nur im Speicher weiter */ }
  }

  let S = load();
  if (!S.lang) S.lang = (navigator.language || 'de').toLowerCase().indexOf('de') === 0 ? 'de' : 'en';
  const ui = { exam: null, duel: null, duelEnd: null, invite: null, daily: null, view: 'home', claim: null, tip: null, conf: null, result: null, error: false, busy: false, msg: '' };

  function T() { return I18N[S.lang]; }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c];
    });
  }
  /* Gezogene Behauptungen heute: Wegwerfen und Neuladen zählen mit, damit man sich keine leichten aussucht. */
  /* Beta-Modus: unbegrenzt Fragen, Lösung ansehen. Kommt vor dem Start raus. */
  function dailyLimit() { return DAILY_LIMIT; }
  /* Freies Spiel: ohne Punkte, höchstens 100 Fragen am Tag; der Spielstand von vorher wird beim Beenden zurückgeholt */
  const FREE_LIMIT = 100;
  function freeUsed() { const f = S.freeCount; return f && f.day === DP.dayKey() ? f.n : 0; }
  function freeLeft() { return Math.max(0, FREE_LIMIT - freeUsed()); }
  function canNext() { return S.free ? freeLeft() > 0 : todayCount() < dailyLimit(); }
  function todayCount() {
    const k = DP.dayKey();
    const drawn = (S.draws || []).filter(function (ts) { return DP.dayKey(new Date(ts)) === k; }).length;
    const tipped = S.tips.filter(function (t) { return !t.daily && !t.duel && !t.exam && DP.dayKey(new Date(t.ts)) === k; }).length;
    return Math.max(drawn, tipped);
  }
  function resolvedTips() { return S.tips.filter(function (t) { return t.resolved; }); }
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---------- Ablauf ---------- */
  function finishTip(rec, m) {
    rec.resolved = true;
    rec.outcome = m.outcome;
    rec.shown = m.shown;
    rec.pts = DP.points(rec.tip, rec.conf, m.outcome, rec.level);
    rec.measuredAt = Date.now();
    if (rec.pts < 0 && !rec.daily && !rec.duel && !rec.exam) {
      const today = DP.dayKey(new Date(rec.measuredAt));
      const earlier = S.tips.some(function (x) { return x !== rec && x.resolved && !x.daily && !x.duel && !x.exam && !DP.isHit(x.tip, x.outcome) && DP.dayKey(new Date(x.measuredAt || x.ts)) === today; });
      if (!earlier) { rec.pts = 0; rec.free = true; }
    }
  }

  function submitInstant() {
    ui.busy = true; ui.error = false; render();
    measure(ui.claim).then(function (m) {
      const rec = { id: newId(), claim: ui.claim, tip: ui.tip, conf: ui.conf, level: (ui.duel || ui.exam) ? 'l' : S.level, daily: ui.daily || undefined, duel: ui.duel ? ui.duel.seed : undefined, exam: ui.exam ? ui.exam.key : undefined, ts: Date.now(), resolved: false };
      if (S.free) rec.free = true;
      finishTip(rec, m);
      S.tips.push(rec); S.current = null; save(S);
      ui.result = rec; ui.view = 'result'; ui.busy = false; render();
    }).catch(function () {
      ui.busy = false; ui.error = true; render();
    });
  }

  function submitLater() {
    const rec = { id: newId(), claim: ui.claim, tip: ui.tip, conf: ui.conf, level: (ui.duel || ui.exam) ? 'l' : S.level, daily: ui.daily || undefined, duel: ui.duel ? ui.duel.seed : undefined, exam: ui.exam ? ui.exam.key : undefined, ts: Date.now(), resolved: false };
    S.tips.push(rec); S.current = null; save(S);
    ui.result = rec; ui.view = 'later'; render();
  }

  function resolveLater(id) {
    const rec = S.tips.filter(function (t) { return t.id === id; })[0];
    if (!rec) return;
    ui.busy = true; ui.msg = ''; render();
    measure(rec.claim).then(function (m) {
      finishTip(rec, m); save(S);
      ui.result = rec; ui.view = 'result'; ui.busy = false; render();
    }).catch(function () {
      ui.busy = false; ui.msg = T().err; render();
    });
  }

  /* ---------- Ansichten ---------- */
  const THEME_HEX = { home: '#070a1c', c0: '#070a1c', c1: '#070a1c', c2: '#070a1c', c3: '#070a1c', yes: '#0c7a4a', no: '#a5231d', hit: '#0c7a4a', miss: '#a5231d', wait: '#070a1c' };
  function hashStr(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function claimTheme(claim) { return 'c' + (hashStr(JSON.stringify(claim)) % 4); }
  function themeFor() {
    if (ui.view === 'tip') return claimTheme(ui.claim);
    if (ui.view === 'conf') return ui.tip ? 'yes' : 'no';
    if (ui.view === 'result') return DP.isHit(ui.result.tip, ui.result.outcome) ? 'hit' : 'miss';
    if (ui.view === 'alm') return ui.almRes ? (ui.almRes.ok ? 'hit' : 'wait') : 'home';
    if (ui.view === 'later') return 'wait';
    if (ui.view === 'duelend' || ui.view === 'examend') return 'wait';
    return 'home';
  }
  const STEPS = { s: [50, 75, 100], m: [50, 60, 70, 80, 90, 100], l: [50, 60, 70, 80, 90, 100] };
  function lvl() { return STEPS[S.level] ? S.level : 'l'; }
  function steps() { return STEPS[lvl()]; }
  function confWord(c, level) {
    const L2 = level || lvl();
    if (L2 === 'l') return null;
    const st = STEPS[L2];
    const i = st.indexOf(c);
    return T().words[L2][i < 0 ? 0 : i];
  }
  const EXAM_GATES = [4, 6, 8, 10];
  const RANK_AT = [0, 10, 40, 80, 140, 220, 320, 450, 650, 900, 1300, 2000];
  function rankFor(pts) {
    let i = 0, pending = null;
    RANK_AT.forEach(function (v, k) { if (pts >= v) i = k; });
    for (let q = 0; q < EXAM_GATES.length; q++) {
      const g = EXAM_GATES[q];
      if (i >= g && (S.exams || []).indexOf(g) < 0) { i = g - 1; pending = g; break; }
    }
    const next = i < RANK_AT.length - 1 ? RANK_AT[i + 1] : null;
    return { i: i, name: T().ranks[i], next: next, nextName: next === null ? null : T().ranks[i + 1], toNext: next === null || pending ? 0 : next - pts, pending: pending,
      pct: pending || next === null ? 100 : Math.max(0, Math.round((pts - RANK_AT[i]) / (next - RANK_AT[i]) * 100)) };
  }
  function streakDays() {
    const days = {};
    resolvedTips().forEach(function (r) { days[DP.dayKey(new Date(r.ts))] = 1; });
    let k = DP.dayKey();
    if (!days[k]) k = DP.addDays(k, -1);
    let n = 0, joker = true;
    for (;;) {
      if (days[k]) { n++; k = DP.addDays(k, -1); }
      else if (joker && n > 0 && days[DP.addDays(k, -1)]) { joker = false; k = DP.addDays(k, -1); } /* ein freier Tag verzeiht */
      else break;
    }
    return n;
  }
  function comboCount() {
    const rs = resolvedTips().slice().sort(function (a, b) { return a.ts - b.ts; });
    let n = 0;
    for (let i = rs.length - 1; i >= 0 && DP.isHit(rs[i].tip, rs[i].outcome); i--) n++;
    return n;
  }
  function todaySlots() {
    const k = DP.dayKey();
    const todays = S.tips.filter(function (x) { return !x.daily && !x.duel && !x.exam && DP.dayKey(new Date(x.ts)) === k; }).sort(function (a, b) { return a.ts - b.ts; });
    const out = [];
    for (let i = 0; i < DAILY_LIMIT; i++) {
      const x = todays[i];
      out.push(!x ? '' : !x.resolved ? 'open' : DP.isHit(x.tip, x.outcome) ? 'hit' : 'miss');
    }
    return out;
  }
  /* Abzeichen: alles aus den gemessenen Tipps berechnet, nichts extra gespeichert. */
  /* Daumen-Typen als Sternbilder: Sterne (x, y), Linien als Indexpaare, Farben je Typ */
  const CONSTEL = {
    coin: ['#d99bff', '#7b3fc2', [[48, 16], [69, 25], [78, 46], [70, 68], [48, 78], [26, 68], [18, 46], [27, 25], [48, 36], [48, 58]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [8, 9]]],
    wolf: ['#ffb35a', '#e8402a', [[22, 72], [28, 44], [32, 16], [46, 34], [62, 16], [68, 44], [76, 72], [50, 86], [40, 56], [58, 56]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [8, 9]]],
    turtle: ['#7ff0e2', '#0f8f9a', [[14, 64], [24, 44], [48, 32], [72, 44], [82, 64], [92, 54], [24, 76], [72, 76], [48, 50]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [4, 5], [0, 6], [4, 7], [1, 8], [8, 3]]],
    falcon: ['#7fd4ff', '#1a5adf', [[6, 36], [26, 46], [48, 56], [70, 46], [90, 36], [48, 32], [48, 20], [40, 80], [56, 80]], [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [2, 7], [2, 8]]],
    fox: ['#ffe58a', '#e89a1a', [[18, 14], [34, 38], [48, 34], [62, 38], [78, 14], [78, 52], [48, 84], [18, 52], [38, 56], [58, 56]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0]]]
  };
  function creature(key) {
    const k = CONSTEL[key] || CONSTEL.fox, c1 = k[0], c2 = k[1], pts = k[2], u = 'cst-' + key;
    const lines = k[3].map(function (e) { return '<path d="M' + pts[e[0]][0] + ' ' + pts[e[0]][1] + 'L' + pts[e[1]][0] + ' ' + pts[e[1]][1] + '"/>'; }).join('');
    const halos = pts.map(function (p, i) { return '<circle class="tw" style="animation-delay:' + (i * 0.37).toFixed(2) + 's" cx="' + p[0] + '" cy="' + p[1] + '" r="7" fill="url(#' + u + 'h)"/>'; }).join('');
    const stars = pts.map(function (p, i) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i % 3 ? 2.3 : 3.2) + '" fill="#fff"/>'; }).join('');
    return '<svg class="cr" viewBox="0 0 96 96" aria-hidden="true" focusable="false"><defs><radialGradient id="' + u + 'b" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="' + c2 + '" stop-opacity=".5"/><stop offset="1" stop-color="#070a1c"/></radialGradient>' +
      '<radialGradient id="' + u + 'h"><stop offset="0" stop-color="' + c1 + '" stop-opacity=".9"/><stop offset="1" stop-color="' + c1 + '" stop-opacity="0"/></radialGradient></defs>' +
      '<circle cx="48" cy="48" r="46" fill="url(#' + u + 'b)" stroke="#fff" stroke-opacity=".14"/><g stroke="' + c1 + '" stroke-opacity=".55" stroke-width="1.2" stroke-linecap="round">' + lines + '</g>' + halos + stars + '</svg>';
  }
  /* Kleine Symbole im Stil der Abzeichen (24er Raster, Strich) */
  const ICONS = {
    up: '<path d="M7 11V21H4V11Z"/><path d="M7 11L11 3C13 3 14 4.5 13.5 6.5L13 9H19C20.5 9 21.5 10.5 21 12L19 19C18.6 20.3 17.5 21 16.3 21H7"/>',
    sound: '<path d="M4 9V15H8L13 19V5L8 9Z"/><path d="M16.5 9C18 10.5 18 13.5 16.5 15M19 6.5C22 9.5 22 14.5 19 17.5"/>',
    mute: '<path d="M4 9V15H8L13 19V5L8 9Z"/><path d="M17 9L22 15M22 9L17 15"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8A4 4 0 0 1 16 8V11"/>',
    gift: '<rect x="4" y="9" width="16" height="12" rx="2"/><path d="M12 9V21M3 9H21V12"/><path d="M12 9C12 9 10 3 7.5 4.5C5 6 8 9 12 9ZM12 9C12 9 14 3 16.5 4.5C19 6 16 9 12 9Z"/>',
    save: '<path d="M12 4V15M7 11L12 16L17 11M5 20H19"/>',
    star: '<path d="M12 3L14.8 9L21 9.8L16.5 14.2L17.7 20.5L12 17.4L6.3 20.5L7.5 14.2L3 9.8L9.2 9Z"/>',
    flame: '<path d="M12 3C13 8 18 10 18 15A6 6 0 0 1 6 15C6 12 8 10.5 9 8C10.5 9.5 11 10.5 12 11C12.5 8 11.5 6 12 3Z"/>',
    swords: '<path d="M5 5L17 17M19 5L7 17"/><path d="M15 19L20 14M4 14L9 19"/>',
    point: '<path d="M9 11V5A1.5 1.5 0 0 1 12 5V11M12 10V9A1.5 1.5 0 0 1 15 9V11M15 11A1.5 1.5 0 0 1 18 11V16C18 19 16 21 13 21H11C8 21 6 19 5 17L3 13C2.5 12 4 11 5 12L9 15"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7V12L15 14"/>',
    alert: '<path d="M12 3L22 20H2Z"/><path d="M12 10V14M12 17.5V17.6"/>'
  };
  function ico(n, cls) { return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[n] + '</svg>'; }
  function rowDots(row) { return '<span class="sqs">' + row.split('').map(function (c) { return '<i class="sq ' + (c === 'h' ? 'h' : 'm') + '"></i>'; }).join('') + '</span>'; }

  /* Abzeichen-Grafiken: eigene Strichbilder im einheitlichen Stil (64er Raster, runde Enden, eine Strichstärke, Farbe nach Familie). */
  const BADGE_ART = {
    first: ['green', '<path d="M32 52V30"/><path d="M32 36C32 26 25 21 15 22C15 32 22 37 32 36Z"/><path d="M32 30C32 20 40 15 50 16C50 26 43 31 32 30Z"/>'],
    hit1: ['green', '<circle cx="30" cy="34" r="18"/><circle cx="30" cy="34" r="8"/><path d="M32 32L52 12M44 12H52V20"/>'],
    combo3: ['orange', '<path d="M32 10C34 21 45 25 45 38A13 13 0 0 1 19 38C19 31 24 28 26 21C29 25 30 27 33 28C34 22 31 16 32 10Z"/>'],
    combo5: ['orange', '<path d="M37 9L19 36H31L27 55L45 27H33L37 9Z"/>'],
    combo10: ['orange', '<path d="M18 26L32 12L46 26"/><path d="M18 38L32 24L46 38"/><path d="M18 50L32 36L46 50"/>'],
    bold: ['blue', '<path d="M20 14H44L54 26L32 52L10 26Z"/><path d="M10 26H54"/><path d="M26 14L22 26L32 52L42 26L38 14"/>'],
    ouch: ['red', '<g transform="rotate(-35 32 32)"><rect x="8" y="22" width="48" height="20" rx="10"/><rect x="24" y="22" width="16" height="20"/></g>'],
    honest: ['blue', '<circle cx="32" cy="32" r="21"/><path d="M42 22L36 36L22 42L28 28Z"/>'],
    t10: ['purple', '<circle cx="32" cy="32" r="21"/><text x="32" y="39" text-anchor="middle" font-size="21" font-weight="700" fill="currentColor" stroke="none">10</text>'],
    t50: ['purple', '<circle cx="32" cy="32" r="21"/><circle cx="32" cy="32" r="15"/><text x="32" y="38" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor" stroke="none">50</text>'],
    t100: ['purple', '<circle cx="32" cy="32" r="21"/><circle cx="32" cy="32" r="15"/><text x="32" y="37" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor" stroke="none">100</text>'],
    d3: ['pink', '<rect x="11" y="15" width="42" height="38" rx="9"/><path d="M11 27H53M23 10V19M41 10V19"/><text x="32" y="47" text-anchor="middle" font-size="16" font-weight="700" fill="currentColor" stroke="none">3</text>'],
    d7: ['pink', '<path d="M11 45L15 21L26 33L32 16L38 33L49 21L53 45Z"/><path d="M11 53H53"/>'],
    full: ['purple', '<rect x="13" y="22" width="28" height="34" rx="6" transform="rotate(-12 27 39)"/><rect x="24" y="10" width="28" height="34" rx="6" transform="rotate(10 38 27)" class="fillt"/>'],
    world: ['teal', '<circle cx="32" cy="32" r="21"/><ellipse cx="32" cy="32" rx="9" ry="21"/><path d="M11 32H53M15 21H49M15 43H49"/>'],
    exam: ['blue', '<path d="M32 15L57 28L32 41L7 28Z"/><path d="M17 34V45C17 50 47 50 47 45V34"/><path d="M57 28V42"/>'],
    pass: ['teal', '<rect x="11" y="22" width="42" height="29" rx="7"/><path d="M24 22V17C24 15 25 14 27 14H37C39 14 40 15 40 17V22"/><path d="M11 35H53"/>'],
    alm: ['orange', '<path d="M18 14H46M18 50H46M22 14C22 30 40 30 40 50M40 14C40 30 22 30 22 50"/>'],
    duel: ['red', '<path d="M15 15L46 46M49 15L18 46"/><path d="M38 51L51 38M13 38L26 51"/>'],
    better: ['blue', '<path d="M11 12V52H53"/><path d="M18 42L29 31L37 37L52 20"/><path d="M43 20H52V29"/>'],
    comeback: ['red', '<path d="M17 14V32C17 47 47 47 47 32V20"/><path d="M38 28L47 17L56 28"/>']
  };
  /* Abzeichen als Fingerabdruck-Siegel: Ringe in der Familienfarbe, Symbol im Siegel. Muster je Abzeichen fest (aus der Kennung). */
  const SEAL = { green: ['#5af08a', '#0e8f4a'], orange: ['#ffc35a', '#ff6a00'], blue: ['#7fd4ff', '#1a5adf'], purple: ['#d99bff', '#7b3fc2'], pink: ['#ff8aa6', '#c8164a'], red: ['#ff8a7a', '#c42a20'], teal: ['#7ff0e2', '#0f8f9a'] };
  const SEAL_OFF = ['#4a4d66', '#2a2c40'];
  function seal(key, fam, on, inner, small) {
    const c = on ? SEAL[fam] || SEAL.green : SEAL_OFF, u = 'sl-' + key + (on ? '' : '-o') + (small ? '-s' : '');
    let seed = hashStr(key) % 2147483646 + 1;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    let rings = '';
    if (!small) {
      for (let k = 1; k <= 5; k++) {
        const rx = 22 + k * 4.6, ry = rx * 1.16, L = 6.9 * rx, gap = 3 + rnd() * 4;
        rings += '<ellipse cx="48" cy="49" rx="' + rx.toFixed(1) + '" ry="' + ry.toFixed(1) + '" stroke-dasharray="' + Math.round((0.3 + rnd() * 0.3) * L) + ' ' + Math.round(gap) + ' ' + Math.round(L * 0.2) + ' ' + Math.round(gap) +
          '" stroke-dashoffset="' + Math.round(rnd() * L) + '" opacity="' + (1 - k * 0.12).toFixed(2) + '"/>';
      }
    }
    return '<svg class="seal" viewBox="0 0 96 96" focusable="false"><defs><linearGradient id="' + u + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c[0] + '"/><stop offset="1" stop-color="' + c[1] + '"/></linearGradient>' +
      '<clipPath id="' + u + 'c"><circle cx="48" cy="48" r="46"/></clipPath></defs>' +
      (small ? '' : '<circle cx="48" cy="48" r="46" fill="#0b0d24"/><g clip-path="url(#' + u + 'c)" fill="none" stroke="url(#' + u + ')" stroke-width="2.6" stroke-linecap="round">' + rings + '</g>') +
      '<circle cx="48" cy="48" r="' + (small ? 46 : 22) + '" fill="url(#' + u + ')"/><circle cx="48" cy="48" r="' + (small ? 43 : 20.5) + '" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.2"/>' +
      '<g opacity="' + (on ? 1 : 0.5) + '">' + inner + '</g></svg>';
  }
  function bIcon(id, on, small) {
    const a = BADGE_ART[id] || ['green', ''];
    const sc = small ? 0.95 : 0.47, off = 48 - 32 * sc;
    const inner = '<g transform="translate(' + off + ' ' + off + ') scale(' + sc + ')" fill="none" stroke="#fff" stroke-width="' + (small ? 5 : 5.2) + '" stroke-linecap="round" stroke-linejoin="round" color="#fff">' + a[1] + '</g>';
    return '<span class="bf' + (on ? '' : ' off') + (small ? ' sm' : '') + '" aria-hidden="true">' + seal(id, a[0], on, inner, small) + '</span>';
  }
  const LOCK_SVG = '<g transform="translate(39 39) scale(.75)" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></g>';
  const SEAL_FAMS = ['teal', 'blue', 'purple', 'pink', 'orange', 'green'];
  const BADGE_DEFS = [
    ['first', '', function (c) { return c.n >= 1; }],
    ['hit1', '', function (c) { return c.hits >= 1; }],
    ['combo3', '', function (c) { return c.maxCombo >= 3; }],
    ['combo5', '', function (c) { return c.maxCombo >= 5; }],
    ['combo10', '', function (c) { return c.maxCombo >= 10; }],
    ['bold', '', function (c) { return c.bold; }],
    ['ouch', '', function (c) { return c.ouch; }],
    ['honest', '', function (c) { return c.n >= 10 && c.cal !== null && c.cal >= 85; }],
    ['t10', '', function (c) { return c.n >= 10; }],
    ['t50', '', function (c) { return c.n >= 50; }],
    ['t100', '', function (c) { return c.n >= 100; }],
    ['d3', '', function (c) { return c.maxDays >= 3; }],
    ['d7', '', function (c) { return c.maxDays >= 7; }],
    ['full', '', function (c) { return c.maxPerDay >= DAILY_LIMIT; }],
    ['world', '', function (c) { return c.topics >= 5; }],
    ['exam', '', function (c) { return c.exams >= 1; }],
    ['pass', '', function (c) { return c.stamps >= 12; }],
    ['duel', '', function (c) { return c.duelsDone >= 1; }],
    ['better', '', function (c) { return c.better; }],
    ['comeback', '', function (c) { return c.comeback; }],
    ['alm', '', function (c) { return c.alm >= 1; }]
  ];
  const SKINS = [['night', 0, '#6a5cff'], ['dawn', 2, '#ff7a1a'], ['aurora', 4, '#19e0a0'], ['storm', 6, '#43c7ff'], ['gold', 8, '#ffd24a']];
  function rankIndex() { return rankFor(DP.peak(S.tips)).i; }
  function skinOk(id) { const k = SKINS.filter(function (x) { return x[0] === id; })[0]; return !!k && rankIndex() >= k[1]; }
  function activeSkin() { return skinOk(S.skin) ? S.skin : 'night'; }
  function skinRow() {
    const t = T(), ri = rankIndex();
    return '<div class="levels skins" role="group" aria-label="' + esc(t.skin_title) + '"><span>' + esc(t.skin_title) + '</span>' + SKINS.map(function (k) {
      const ok = ri >= k[1];
      return '<button class="chip skin" data-act="skin" data-v="' + k[0] + '" aria-pressed="' + (activeSkin() === k[0]) + '"' + (ok ? '' : ' disabled title="' + esc(fill(t.skin_locked, { r: t.ranks[k[1]] })) + '"') + '>' +
        '<i style="background:' + k[2] + '"></i>' + (ok ? esc(t.skins[k[0]]) : ico('lock')) + '</button>';
    }).join('') + '</div>';
  }
  function stampSet(list) {
    const got = {};
    list.forEach(function (r) { if (r.resolved && r.claim && r.claim.city && DP.isHit(r.tip, r.outcome)) got[r.claim.city] = 1; });
    return Object.keys(got);
  }
  function passShelf() {
    const t = T(), got = stampSet(S.tips);
    let h = '<details class="dark shelf"' + (got.length ? ' open' : '') + '><summary>' + esc(t.pass_title) + ' <span class="count">' + got.length + ' / ' + CITIES.length + '</span></summary><div class="grid stamps">';
    CITIES.forEach(function (c) {
      const on = got.indexOf(c.id) >= 0;
      h += '<div class="bdg' + (on ? ' on' : '') + '">' + '<span class="bf" aria-hidden="true">' + seal('c-' + c.id, SEAL_FAMS[hashStr(c.id) % SEAL_FAMS.length], on, on ? '<text x="48" y="53" text-anchor="middle" font-size="14" font-weight="800" letter-spacing=".5" fill="#fff">' + c.code + '</text>' : LOCK_SVG) + '</span><b>' + esc(c[S.lang]) + '</b></div>';
    });
    return h + '</div><p class="small" style="margin-top:10px">' + esc(t.pass_help) + '</p></details>';
  }
  function badgeCtx(list) {
    const rs = list.filter(function (r) { return r.resolved; }).sort(function (a, b) { return a.ts - b.ts; });
    let combo = 0, maxCombo = 0, bold = false, ouch = false;
    const perDay = {}, topics = {};
    rs.forEach(function (r) {
      const hit = DP.isHit(r.tip, r.outcome);
      combo = hit ? combo + 1 : 0; if (combo > maxCombo) maxCombo = combo;
      if (hit && r.conf === 100 && (r.level || 'l') === 'l') bold = true;
      if (!hit && r.conf >= 90) ouch = true;
      const k = DP.dayKey(new Date(r.ts)); perDay[k] = (perDay[k] || 0) + 1;
      topics[r.claim.tpl] = 1;
    });
    const days = Object.keys(perDay).sort();
    let maxDays = 0, run = 0, prev = null;
    days.forEach(function (d) { run = prev && DP.addDays(prev, 1) === d ? run + 1 : 1; if (run > maxDays) maxDays = run; prev = d; });
    const st = DP.stats(rs);
    let run2 = 0, low = 0;
    rs.forEach(function (r) { run2 += r.pts || 0; if (run2 < low) low = run2; });
    const comeback = low <= -10 && run2 >= 0;
    let better = false;
    if (rs.length >= 20) {
      const a = DP.stats(rs.slice(0, 10)).calibration, b = DP.stats(rs.slice(-10)).calibration;
      better = a !== null && b !== null && b >= a + 10;
    }
    return { alm: Object.keys(almS().days).filter(function (k) { return almS().days[k].length >= ALM_N; }).length, better: better, comeback: comeback, n: rs.length, hits: st.hits, cal: st.calibration, maxCombo: maxCombo, bold: bold, ouch: ouch, maxDays: maxDays,
      exams: (S.exams || []).length, stamps: stampSet(list).length, duelsDone: Object.keys(S.duels || {}).filter(function (k) { return S.duels[k].done; }).length, maxPerDay: Math.max(0, Math.max.apply(null, days.map(function (d) { return perDay[d]; }).concat([0]))), topics: Object.keys(topics).length };
  }
  function earnedBadges(list) {
    const c = badgeCtx(list);
    return BADGE_DEFS.filter(function (b) { return b[2](c); }).map(function (b) { return b[0]; });
  }
  function badgeShelf() {
    const t = T();
    const have = earnedBadges(S.tips);
    let h = '<details class="dark shelf"' + (have.length ? ' open' : '') + '><summary>' + esc(t.badges_title) + ' <span class="count">' + have.length + ' / ' + BADGE_DEFS.length + '</span></summary><div class="grid">';
    BADGE_DEFS.forEach(function (b) {
      const on = have.indexOf(b[0]) >= 0, txt = t.badges[b[0]];
      h += '<div class="bdg' + (on ? ' on' : '') + '" title="' + esc(txt[1]) + '">' + bIcon(b[0], on) + '<b>' + esc(txt[0]) + '</b><small>' + esc(txt[1]) + '</small></div>';
    });
    return h + '</div></details>';
  }
  function newBadges(r) {
    const before = earnedBadges(S.tips.filter(function (x) { return x.id !== r.id; }));
    return earnedBadges(S.tips).filter(function (id) { return before.indexOf(id) < 0; });
  }

  function signed(n) { return n > 0 ? '+' + n : String(n).replace('-', '−'); }

  const MODE_ICON = {
    auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor" stroke="none"/>',
    light: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/>',
    dark: '<path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2z" fill="currentColor" stroke="none"/>'
  };
  function modeChip() {
    const t = T(), m = window.dpMode ? window.dpMode.get() : 'auto';
    const name = m === 'light' ? t.mode_light : m === 'dark' ? t.mode_dark : t.mode_auto;
    return '<button class="chip mode" data-act="mode" aria-label="' + esc(t.mode_label + ': ' + name) + '" title="' + esc(t.mode_label + ': ' + name) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false">' + MODE_ICON[m === 'light' || m === 'dark' ? m : 'auto'] + '</svg></button>';
  }
  function langs(withFaq) {
    return '<div class="langs">' +
      (withFaq ? '<button class="chip faq" data-act="faq" aria-label="' + esc(T().faq_btn + ': ' + T().faq_title) + '">' + '<span class="f-long">' + esc(T().faq_btn) + '</span><span class="f-short" aria-hidden="true">?</span></button>' : '') +
      '<button class="chip" data-act="lang" data-v="de" aria-pressed="' + (S.lang === 'de') + '">DE</button>' +
      '<button class="chip" data-act="lang" data-v="en" aria-pressed="' + (S.lang === 'en') + '">EN</button>' +
      modeChip() +
      '</div>';
  }
  const THUMB = '<svg class="print-logo" viewBox="-50 -50 100 100" aria-hidden="true" focusable="false"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b3a6ff"/><stop offset=".5" stop-color="#ffd36e"/><stop offset="1" stop-color="#ff6a8a"/></linearGradient><radialGradient id="ls"><stop offset="0" stop-color="#fff3c4"/><stop offset=".35" stop-color="#ffc35a"/><stop offset="1" stop-color="#ff7a5a" stop-opacity="0"/></radialGradient></defs><circle r="16" fill="url(#ls)"/><g fill="none" stroke="url(#lg)" stroke-width="5.5" stroke-linecap="round" transform="rotate(-10)"><ellipse rx="8.0" ry="9.8" stroke-dasharray="26 3 16 3" stroke-dashoffset="26"/><ellipse rx="15.4" ry="18.8" stroke-dasharray="51 5 19 5" stroke-dashoffset="55"/><ellipse rx="22.8" ry="27.8" stroke-dasharray="81 9 26 9" stroke-dashoffset="48"/><ellipse rx="30.2" ry="36.8" stroke-dasharray="79 11 54 11" stroke-dashoffset="9"/><ellipse rx="37.6" ry="45.9" stroke-dasharray="157 16 65 16" stroke-dashoffset="162"/></g><circle r="4.5" fill="#fff6d6"/></svg>';
  function weekPts() {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const a = d.getTime(), p = a - 7 * 864e5; let now = 0, prev = 0, n = 0;
    S.tips.forEach(function (x) { if (!x.resolved || typeof x.pts !== 'number' || x.exam) return; if (x.ts >= a) { now += x.pts; n++; } else if (x.ts >= p) prev += x.pts; });
    return { now: now, prev: prev, n: n };
  }
  function header() { return '<header class="top"><div><div class="brand">' + THUMB + '<h1 class="mark">' + esc(T().title) + '</h1></div><p class="tagline">' + esc(T().tagline) + ' <span class="beta">Beta</span></p></div>' + langs(true) + '</header>'; }
  function topbar() {
    if (S.free) return '<header class="top"><span class="freetag">' + esc(T().free_title) + '</span>' + langs() + '</header>';
    const n = Math.min(DAILY_LIMIT, todayCount());
    let d = '<div class="dots" role="img" aria-label="' + n + ' / ' + DAILY_LIMIT + '">';
    for (let i = 0; i < DAILY_LIMIT; i++) d += '<i class="' + (i < n ? 'on' : '') + '"></i>';
    return '<header class="top">' + d + '</div>' + langs() + '</header>';
  }

  function rulesSheet() {
    const t = T();
    let h = '<details class="sheet"' + '><summary>' + esc(t.rules_title) + '</summary><ol class="howto">';
    const lv = t.lv[lvl()];
    t.howto.forEach(function (r, i) { h += '<li>' + esc(i === 2 && lv ? lv.how3 : r) + '</li>'; });
    h += '</ol><p class="goal">' + esc(lv ? lv.goal : t.rules_goal) + '</p>';
    h += '<table class="scale"><thead><tr><th>' + esc(t.rules_cols[0]) + '</th><th>' + esc(t.rules_cols[1]) + '</th><th>' + esc(t.rules_cols[2]) + '</th></tr></thead><tbody>';
    (lvl() === 's' ? [50, 75, 100] : [50, 60, 70, 80, 90, 100]).forEach(function (c) {
      const w = lvl() === 's' ? confWord(c) : null;
      const label = w ? w : c + ' %' + (c === 50 ? ' (' + t.conf50 + ')' : c === 100 ? ' (' + t.conf100 + ')' : '');
      h += '<tr><td>' + esc(label) + '</td><td class="hit">' + signed(DP.points(true, c, true, lvl())) + '</td><td class="miss">' + signed(DP.points(true, c, false, lvl())) + '</td></tr>';
    });
    h += '</tbody></table><p class="small">' + esc(t.rules_foot) + '</p><ul class="howto more">' + t.rules_more.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul></details>';
    return h;
  }

  /* ---------- Tagesbilanz: erscheint, wenn die zehn Behauptungen des Tages gespielt sind ---------- */
  function todayTips() {
    const k = DP.dayKey();
    return S.tips.filter(function (x) { return !x.daily && !x.duel && !x.exam && !x.practice && DP.dayKey(new Date(x.ts)) === k; }).sort(function (a, b) { return a.ts - b.ts; });
  }
  function untilMidnight() {
    const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
    const min = Math.max(1, Math.ceil((m - n) / 60000));
    return { h: Math.floor(min / 60), m: min % 60 };
  }
  function countdownText() {
    const u = untilMidnight(), t = T();
    return u.h ? fill(t.day_cd_hm, { h: u.h, m: u.m }) : fill(t.day_cd_m, { m: u.m });
  }
  function dayRow(list) {
    return list.map(function (x) { return !x.resolved ? '⬜' : DP.isHit(x.tip, x.outcome) ? '🟩' : '🟥'; }).join('');
  }
  function dayCard() {
    const t = T(), list = todayTips(), done = list.filter(function (x) { return x.resolved; });
    const pts = done.reduce(function (a, x) { return a + (x.pts || 0); }, 0);
    const hits = done.filter(function (x) { return DP.isHit(x.tip, x.outcome); }).length;
    const avg = done.length ? Math.round(done.reduce(function (a, x) { return a + x.conf; }, 0) / done.length) : 0;
    const rate = done.length ? Math.round(hits / done.length * 100) : 0;
    const open = S.tips.filter(function (x) { return !x.resolved; }).length;
    let lesson = '';
    if (done.length >= 3) lesson = avg - rate >= 15 ? t.day_l_over : rate - avg >= 15 ? t.day_l_under : t.day_l_good;
    let h = '<section class="dayc"><div class="dayc-top"><div><small>' + esc(t.day_title) + '</small><b class="dayc-pts ' + (pts >= 0 ? 'pts-pos' : 'pts-neg') + '">' + signed(pts) + '</b></div>' +
      '<div class="dayc-hits"><b>' + hits + '/' + done.length + '</b><small>' + esc(t.day_hits) + '</small></div></div>' +
      '<div class="dayc-row" aria-hidden="true">' + list.map(function (x) { return '<i class="' + (!x.resolved ? 'open' : DP.isHit(x.tip, x.outcome) ? 'hit' : 'miss') + '"></i>'; }).join('') + '</div>' +
      (done.length ? '<p class="dayc-stat">' + esc(fill(t.day_stat, { c: avg, h: rate })) + (lesson ? ' ' + esc(lesson) : '') + '</p>' : '') +
      '<button class="btn" data-act="share-day">' + esc(t.day_share) + '</button>' +
      '<p class="dayc-next">' + ico('clock') + ' <span id="daycd">' + esc(countdownText()) + '</span>' + (open ? '<br>' + esc(fill(open === 1 ? t.day_open1 : t.day_open, { n: open })) : '') + '</p>';
    if (list.length) {
      h += '<details class="dayc-rev"><summary>' + esc(t.day_review) + '</summary>';
      list.forEach(function (x) {
        const hit = x.resolved && DP.isHit(x.tip, x.outcome);
        let tag = '';
        if (x.resolved && !hit && x.conf >= 80) tag = '<span class="tag over">' + esc(t.day_tag_over) + '</span>';
        else if (x.resolved && hit && x.conf >= 90) tag = '<span class="tag bold">' + esc(t.day_tag_bold) + '</span>';
        else if (x.resolved && hit && x.conf <= 60) tag = '<span class="tag shy">' + esc(t.day_tag_shy) + '</span>';
        h += '<div class="rev"><i class="' + (!x.resolved ? 'open' : hit ? 'hit' : 'miss') + '"></i><div><p>' + esc(claimText(x.claim, S.lang)) + '</p>' +
          '<small>' + esc(fill(t.day_you, { tip: x.tip ? t.yes : t.no, c: x.conf })) + (x.resolved ? ' · ' + esc(measuredText(x.claim, x.shown, S.lang)) : ' · ' + esc(t.waiting)) + '</small>' + tag + '</div>' +
          '<b class="' + ((x.pts || 0) >= 0 ? 'pts-pos' : 'pts-neg') + '">' + (x.resolved ? signed(x.pts || 0) : '…') + '</b></div>';
      });
      h += '</details>';
    }
    return h + '</section>';
  }
  function shareDay() {
    const t = T(), list = todayTips(), done = list.filter(function (x) { return x.resolved; });
    const pts = done.reduce(function (a, x) { return a + (x.pts || 0); }, 0);
    const hits = done.filter(function (x) { return DP.isHit(x.tip, x.outcome); }).length;
    const d = new Date();
    const text = fill(t.day_share_text, { d: d.getDate() + '.' + (d.getMonth() + 1) + '.', row: dayRow(list), h: hits, n: done.length, p: signed(pts) }) + '\n' + location.origin + location.pathname;
    if (navigator.share) { navigator.share({ text: text }).catch(function () { /* abgebrochen */ }); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { say(t.share_copied); });
  }
  setInterval(function () { const el = document.getElementById('daycd'); if (el) el.textContent = countdownText(); }, 30000);

  function freeHome() {
    const t = T(), mine = S.tips.filter(function (x) { return x.resolved && x.free; });
    const hits = mine.filter(function (x) { return DP.isHit(x.tip, x.outcome); }).length;
    return header() + '<section class="freehome"><b class="free-h">' + esc(t.free_title) + '</b><p>' + esc(t.free_sub) + '</p>' +
      (mine.length ? '<p class="free-score">' + esc(fill(t.free_score, { h: hits, n: mine.length })) + '</p>' : '') +
      (freeLeft() > 0 ? '<button class="btn" data-act="start">' + esc(t.free_next) + '</button><p class="free-left">' + esc(fill(t.free_left, { n: freeLeft() })) + '</p>'
        : '<p class="free-left">' + esc(t.free_empty) + '</p>') +
      '<button class="btn ghost" data-act="free">' + esc(t.free_end) + '</button></section>';
  }
  function viewHome() {
    if (S.free) return freeHome();
    const t = T();
    const st = DP.stats(resolvedTips());
    const left = dailyLimit() - todayCount();
    const open = S.tips.filter(function (x) { return !x.resolved; });
    const today = DP.dayKey();
    let h = header();

    const lastExport = S.lastExport ? Date.now() - S.lastExport : Infinity;
    if (S.tips.length >= 3 && lastExport > 7 * 86400000) h += '<button class="notice" data-act="export-file">' + ico('save') + ' ' + esc(t.remind) + '</button>';

    const peak = DP.peak(S.tips);
    const rk = rankFor(peak), sk = streakDays();
    h += '<div class="cols"><div class="col col-a">';
    if (left > 0) h += '<button class="btn pulse" data-act="start">' + esc(firstRun() ? t.first_go : t.go) + '</button>';
    else h += dayCard();
    h += '<button class="btn ghost freebtn" data-act="free">' + esc(t.free_go) + '</button>';
    if (!S.tips.length) h += '<section class="story">' + '<svg class="art" viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><defs><linearGradient id="dpa1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05071c"/><stop offset=".55" stop-color="#2a1858"/><stop offset=".78" stop-color="#b2416f"/><stop offset="1" stop-color="#1a0d2c"/></linearGradient><linearGradient id="dpa2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9a8cff"/><stop offset=".5" stop-color="#ffd36e"/><stop offset="1" stop-color="#ff6a8a"/></linearGradient><radialGradient id="dpa3"><stop offset="0" stop-color="#fff1c9"/><stop offset=".25" stop-color="#ffb35a" stop-opacity=".8"/><stop offset="1" stop-color="#ff5a7a" stop-opacity="0"/></radialGradient><clipPath id="dpa4"><rect width="320" height="124"/></clipPath><filter id="dpa5"><feGaussianBlur stdDeviation="1.6"/></filter></defs><rect width="320" height="160" fill="url(#dpa1)"/><circle cx="296" cy="62" r="0.4" fill="#fff" opacity="0.35"/><circle cx="138" cy="64" r="0.9" fill="#fff" opacity="0.33"/><circle cx="158" cy="86" r="0.8" fill="#fff" opacity="0.64"/><circle cx="228" cy="40" r="0.9" fill="#fff" opacity="0.74"/><circle cx="177" cy="6" r="1.1" fill="#fff" opacity="0.48"/><circle cx="312" cy="18" r="0.7" fill="#fff" opacity="0.41"/><circle cx="147" cy="20" r="0.9" fill="#fff" opacity="0.50"/><circle cx="254" cy="14" r="0.5" fill="#fff" opacity="0.50"/><circle cx="142" cy="21" r="1.0" fill="#fff" opacity="0.73"/><circle cx="142" cy="57" r="1.1" fill="#fff" opacity="0.64"/><circle cx="194" cy="33" r="0.5" fill="#fff" opacity="0.39"/><circle cx="118" cy="88" r="0.6" fill="#fff" opacity="0.54"/><circle cx="301" cy="27" r="0.6" fill="#fff" opacity="0.30"/><circle cx="214" cy="72" r="0.7" fill="#fff" opacity="0.58"/><circle cx="64" cy="69" r="1.1" fill="#fff" opacity="0.63"/><circle cx="27" cy="62" r="1.0" fill="#fff" opacity="0.69"/><circle cx="286" cy="54" r="0.7" fill="#fff" opacity="0.50"/><circle cx="246" cy="85" r="0.7" fill="#fff" opacity="0.40"/><circle cx="106" cy="60" r="0.5" fill="#fff" opacity="0.47"/><circle cx="26" cy="17" r="0.4" fill="#fff" opacity="0.38"/><circle cx="51" cy="50" r="0.8" fill="#fff" opacity="0.34"/><circle cx="106" cy="82" r="0.7" fill="#fff" opacity="0.62"/><circle cx="177" cy="81" r="0.7" fill="#fff" opacity="0.36"/><circle cx="249" cy="63" r="0.7" fill="#fff" opacity="0.46"/><circle cx="73" cy="17" r="0.9" fill="#fff" opacity="0.67"/><circle cx="245" cy="24" r="0.8" fill="#fff" opacity="0.40"/><circle cx="270" cy="50" r="0.5" fill="#fff" opacity="0.57"/><circle cx="13" cy="71" r="0.6" fill="#fff" opacity="0.62"/><circle cx="46" cy="37" r="0.8" fill="#fff" opacity="0.75"/><circle cx="182" cy="32" r="0.8" fill="#fff" opacity="0.69"/><circle cx="168" cy="85" r="0.6" fill="#fff" opacity="0.71"/><circle cx="99" cy="34" r="1.0" fill="#fff" opacity="0.67"/><circle cx="116" cy="29" r="0.8" fill="#fff" opacity="0.48"/><circle cx="14" cy="7" r="1.0" fill="#fff" opacity="0.54"/><circle cx="99" cy="81" r="1.1" fill="#fff" opacity="0.52"/><circle cx="178" cy="50" r="0.5" fill="#fff" opacity="0.35"/><circle cx="240" cy="29" r="0.6" fill="#fff" opacity="0.54"/><circle cx="312" cy="4" r="0.7" fill="#fff" opacity="0.63"/><circle cx="43" cy="88" r="0.5" fill="#fff" opacity="0.49"/><circle cx="102" cy="65" r="1.0" fill="#fff" opacity="0.52"/><circle cx="160" cy="124" r="70" fill="url(#dpa3)"/><g clip-path="url(#dpa4)" fill="none" stroke="url(#dpa2)" stroke-width="2.2" stroke-linecap="round"><ellipse cx="160.3" cy="123.8" rx="12.2" ry="15.6" stroke-dasharray="31 6 25 8" stroke-dashoffset="6" opacity="0.95"/><ellipse cx="160.7" cy="123.6" rx="19.4" ry="24.8" stroke-dasharray="58 8 23 11" stroke-dashoffset="71" opacity="0.91"/><ellipse cx="161.1" cy="123.4" rx="26.6" ry="34.0" stroke-dasharray="50 8 31 13" stroke-dashoffset="17" opacity="0.86"/><ellipse cx="161.4" cy="123.2" rx="33.8" ry="43.3" stroke-dasharray="92 12 43 18" stroke-dashoffset="54" opacity="0.82"/><ellipse cx="161.8" cy="123.0" rx="41.0" ry="52.5" stroke-dasharray="130 13 79 20" stroke-dashoffset="117" opacity="0.78"/><ellipse cx="162.1" cy="122.8" rx="48.2" ry="61.7" stroke-dasharray="189 4 112 7" stroke-dashoffset="101" opacity="0.73"/><ellipse cx="162.4" cy="122.6" rx="55.4" ry="70.9" stroke-dasharray="117 5 85 8" stroke-dashoffset="326" opacity="0.69"/><ellipse cx="162.8" cy="122.4" rx="62.6" ry="80.1" stroke-dasharray="137 10 125 15" stroke-dashoffset="168" opacity="0.64"/><ellipse cx="163.2" cy="122.2" rx="69.8" ry="89.3" stroke-dasharray="209 5 82 7" stroke-dashoffset="104" opacity="0.59"/><ellipse cx="163.5" cy="122.0" rx="77.0" ry="98.6" stroke-dasharray="252 8 118 12" stroke-dashoffset="325" opacity="0.55"/><ellipse cx="163.8" cy="121.8" rx="84.2" ry="107.8" stroke-dasharray="235 7 188 10" stroke-dashoffset="425" opacity="0.51"/><ellipse cx="164.2" cy="121.6" rx="91.4" ry="117.0" stroke-dasharray="213 10 168 15" stroke-dashoffset="577" opacity="0.46"/><ellipse cx="164.6" cy="121.4" rx="98.6" ry="126.2" stroke-dasharray="334 7 246 10" stroke-dashoffset="84" opacity="0.42"/><ellipse cx="164.9" cy="121.2" rx="105.8" ry="135.4" stroke-dasharray="287 12 138 17" stroke-dashoffset="373" opacity="0.37"/><ellipse cx="165.2" cy="121.0" rx="113.0" ry="144.6" stroke-dasharray="213 11 247 16" stroke-dashoffset="467" opacity="0.33"/><ellipse cx="165.6" cy="120.8" rx="120.2" ry="153.9" stroke-dasharray="445 7 251 11" stroke-dashoffset="516" opacity="0.28"/></g><g transform="translate(0 248) scale(1 -1)" opacity=".22" filter="url(#dpa5)"><g clip-path="url(#dpa4)" fill="none" stroke="url(#dpa2)" stroke-width="2.2"><ellipse cx="160.3" cy="123.8" rx="12.2" ry="15.6" stroke-dasharray="31 6 25 8" stroke-dashoffset="6" opacity="0.95"/><ellipse cx="160.7" cy="123.6" rx="19.4" ry="24.8" stroke-dasharray="58 8 23 11" stroke-dashoffset="71" opacity="0.91"/><ellipse cx="161.1" cy="123.4" rx="26.6" ry="34.0" stroke-dasharray="50 8 31 13" stroke-dashoffset="17" opacity="0.86"/><ellipse cx="161.4" cy="123.2" rx="33.8" ry="43.3" stroke-dasharray="92 12 43 18" stroke-dashoffset="54" opacity="0.82"/><ellipse cx="161.8" cy="123.0" rx="41.0" ry="52.5" stroke-dasharray="130 13 79 20" stroke-dashoffset="117" opacity="0.78"/><ellipse cx="162.1" cy="122.8" rx="48.2" ry="61.7" stroke-dasharray="189 4 112 7" stroke-dashoffset="101" opacity="0.73"/><ellipse cx="162.4" cy="122.6" rx="55.4" ry="70.9" stroke-dasharray="117 5 85 8" stroke-dashoffset="326" opacity="0.69"/><ellipse cx="162.8" cy="122.4" rx="62.6" ry="80.1" stroke-dasharray="137 10 125 15" stroke-dashoffset="168" opacity="0.64"/><ellipse cx="163.2" cy="122.2" rx="69.8" ry="89.3" stroke-dasharray="209 5 82 7" stroke-dashoffset="104" opacity="0.59"/><ellipse cx="163.5" cy="122.0" rx="77.0" ry="98.6" stroke-dasharray="252 8 118 12" stroke-dashoffset="325" opacity="0.55"/><ellipse cx="163.8" cy="121.8" rx="84.2" ry="107.8" stroke-dasharray="235 7 188 10" stroke-dashoffset="425" opacity="0.51"/><ellipse cx="164.2" cy="121.6" rx="91.4" ry="117.0" stroke-dasharray="213 10 168 15" stroke-dashoffset="577" opacity="0.46"/><ellipse cx="164.6" cy="121.4" rx="98.6" ry="126.2" stroke-dasharray="334 7 246 10" stroke-dashoffset="84" opacity="0.42"/><ellipse cx="164.9" cy="121.2" rx="105.8" ry="135.4" stroke-dasharray="287 12 138 17" stroke-dashoffset="373" opacity="0.37"/><ellipse cx="165.2" cy="121.0" rx="113.0" ry="144.6" stroke-dasharray="213 11 247 16" stroke-dashoffset="467" opacity="0.33"/><ellipse cx="165.6" cy="120.8" rx="120.2" ry="153.9" stroke-dasharray="445 7 251 11" stroke-dashoffset="516" opacity="0.28"/></g></g><rect y="124" width="320" height="36" fill="#0b0720" opacity=".55"/><path d="M0 124H320" stroke="#ffd9b0" stroke-opacity=".7" stroke-width=".8"/></svg>' + '<div class="txt"><h2>' + esc(t.story_title) + '</h2><p>' + esc(t.story) + '</p></div></section>';
    h += '<div class="hero"><b class="hero-n">' + signed(st.pts + almS().pts) + '</b><span class="hero-l">' + esc(t.stat_pts) + '</span>' +
      '<div class="rank"><div class="rank-top"><b>' + esc(rk.name) + '</b>' + (sk ? '<span class="flame">' + ico('flame') + ' ' + esc(sk === 1 ? t.streak_1 : fill(t.streak_n, { n: sk })) + '</span>' : '') + '</div>' +
      '<div class="rank-bar" role="img" aria-label="' + esc(rk.name) + '"><i style="width:' + rk.pct + '%"></i></div>' +
      (rk.pending ? '<small>' + esc(fill(t.exam_ready, { r: T().ranks[rk.pending] })) + '</small>' +
        (S.examActive ? '<button class="btn pulse" data-act="exam-start">' + esc(fill(t.exam_cont, { i: examRecs(S.examActive.key).length })) + '</button>'
          : S.examDay === utcKey() ? '<small class="warn">' + esc(t.exam_tomorrow) + '</small>' : '<button class="btn pulse" data-act="exam-start">' + esc(t.exam_start) + '</button>')
        : '<small>' + esc(rk.next === null ? t.top_rank : fill(t.to_next, { n: rk.toNext, r: rk.nextName })) + (peak > st.pts && peak > 0 ? ' · ' + esc(fill(t.peak_short, { n: peak })) : '') + '</small>') +
      '<p class="lore">' + esc(t.rank_lore[rk.i]) + '</p></div>' +
      '<div class="hero-sub"><span>' + (st.total ? Math.round(st.hitRate * 100) + ' %' : '–') + ' ' + esc(t.stat_hit) + '</span>' +
      '<span>' + esc(t.stat_cal) + ' ' + (st.calibration === null ? '–' : st.calibration + ' %') + '</span></div>' +
      (function () { const w = weekPts(); return w.n ? '<div class="hero-sub week"><span>' + esc(t.week_now) + ' ' + signed(w.now) + '</span>' + (w.prev ? '<span>' + esc(t.week_prev) + ' ' + signed(w.prev) + '</span>' : '') + '</div>' : ''; })() + '</div>';
    h += lessonCard(st, peak) + levelHint();
    h += typeCard();
    h += '<div class="levels" role="group" aria-label="' + esc(t.lvl_title) + '"><span>' + esc(t.lvl_title) + '</span>' +
      ['s', 'm', 'l'].map(function (k) { return '<button class="chip" data-act="level" data-v="' + k + '" aria-pressed="' + (lvl() === k) + '">' + esc(t.lvl[k]) + '</button>'; }).join('') + '</div>';
    h += skinRow();
    h += '</div><div class="col col-b">';
    const dKey = utcKey(), dDone = dailyTip(dKey);
    h += '<section class="daily"><div><b>' + esc(t.daily_title) + ' #' + dailyNumber(dKey) + '</b><small>' + esc(t.daily_sub) + '</small></div>' +
      (dDone && dDone.resolved ? '<div class="daily-res"><span>' + dailyRow() + '</span><button class="chip" data-act="share-daily">' + esc(t.share) + '</button></div>'
        : dDone ? '<span class="small">…</span>' : '<button class="chip go" data-act="daily">' + esc(t.daily_go) + '</button>') + '</section>';
    h += duelCard();
    h += almCard();
    h += '<div class="slots" role="img" aria-label="' + esc(fill(t.left, { n: left })) + '">' + todaySlots().map(function (k) { return '<i class="' + k + '"></i>'; }).join('') + '</div>';
    if (left > 0) h += '<p class="hint">' + esc(fill(t.left, { n: left })) + '</p>';

    h += rulesSheet();
    h += badgeShelf();
    h += passShelf();

    if (open.length) {
      h += '<details class=\"dark\"' + '' + '><summary>' + esc(t.open_title) + '</summary>';
      open.forEach(function (o) {
        const ready = today > o.claim.due;
        h += '<div class="row"><div>' + esc(claimText(o.claim, S.lang)) +
          '<div class="small">' + esc(o.tip ? t.yes : t.no) + ', ' + o.conf + ' %</div></div><div>' +
          (ready ? '<button class="chip" data-act="resolve" data-id="' + esc(o.id) + '"' + (ui.busy ? ' disabled' : '') + '>' + esc(t.resolve) + '</button>'
            : '<span class="small">' + esc(fill(t.due, { d: DP.addDays(o.claim.due, 1) })) + '</span>') +
          '</div></div>';
      });
      if (ui.msg) h += '<p class="small">' + esc(ui.msg) + '</p>';
      h += '</details>';
    }

    if (st.total >= 5) {
      h += '<details class=\"dark\"' + '' + '><summary>' + esc(t.cal_title) + '</summary><div class="bars">';
      st.buckets.forEach(function (b) {
        if (!b.n) return;
        h += '<div class="bar"><span>' + b.range[0] + '–' + b.range[1] + '</span><div class="track"><div class="fill" style="width:' +
          Math.round(b.hitRate * 100) + '%"></div><div class="mark-line" style="left:calc(' + Math.round(b.avgConf * 100) + '% - 2px)"></div></div><span>' +
          Math.round(b.hitRate * 100) + '%</span></div>';
      });
      h += '</div><p class="small" style="margin-top:10px">' + esc(t.cal_help) + '</p></details>';
    }

    h += '<details class=\"dark\"' + '' + '><summary>' + esc(t.history) + '</summary>';
    const recent = resolvedTips().slice(-8).reverse();
    if (!recent.length) h += '<p class="small">' + esc(t.none) + '</p>';
    recent.forEach(function (r) {
      h += '<div class="row"><span>' + esc(claimText(r.claim, S.lang)) + '</span><span class="' + (r.pts >= 0 ? 'pts-pos' : 'pts-neg') + '">' + signed(r.pts) + '</span></div>';
    });
    h += '</details>';

    h += '<details id="backup" class=\"dark\"' + '' + '><summary>' + esc(t.backup) + '</summary><p class="small">' + esc(t.backup_help) + '</p>' +
      '<button class="btn ghost" data-act="export-file">' + esc(t.export_file) + '</button>' +
      '<button class="btn ghost" data-act="export-code">' + esc(t.export_code) + '</button>' +
      '<h2 style="margin-top:18px">' + esc(t.import_title) + '</h2>' +
      '<textarea id="imp" placeholder="' + esc(t.import_ph) + '"></textarea>' +
      '<button class="btn ghost" data-act="import-text">' + esc(t.import_btn) + '</button>' +
      '<button class="btn ghost" data-act="import-file">' + esc(t.import_file) + '</button>' +
      '<input id="impfile" type="file" accept="application/json,.json,.txt" hidden>' +
      '<p class="small" id="bmsg" style="margin-top:10px"></p></details>';
    h += '</div></div>';
    return h;
  }

  function viewFaq() {
    const t = T();
    let h = '<header class="top"><button class="chip" data-act="faq-close">← ' + esc(t.faq_back) + '</button>' + langs() + '</header>';
    h += '<main class="stage faq"><h2 class="faq-h">' + esc(t.faq_title) + '</h2>';
    t.faq.forEach(function (x) { h += '<details class="sheet dark"><summary>' + esc(x[0]) + '</summary><p>' + esc(x[1]) + '</p></details>'; });
    return h + '</main>';
  }

  /* Verwerfen-Knopf: sagt je nach Modus klar, was es kostet */
  function cancelBtn() {
    const t = T();
    if (ui.practice) return '<button class="linkbtn" data-act="home">' + esc(t.home) + '</button>';
    let main, sub, cls;
    if (ui.duel || ui.exam || ui.daily) { main = t.cancel_later; sub = t.cancel_later_sub; cls = 'free'; }
    else if (ui.error) { main = t.cancel_free; sub = t.cancel_free_sub; cls = 'free'; }
    else if (S.free) { main = t.cancel; sub = t.cancel_free_play; cls = 'free'; }
    else { main = t.cancel; sub = t.cancel_cost; cls = 'cost'; }
    return '<button class="discard ' + cls + '" data-act="home"><b>' + (cls === 'cost' ? ico('alert') + ' ' : '') + esc(main) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</button>';
  }
  function viewTip() {
    const t = T();
    return topbar() + '<main class="stage"><div class="deck"><div class="swipe" id="swipe">' +
      '<div class="tint yes"></div><div class="tint no"></div>' +
      '<span class="stamp yes">' + esc(t.yes) + '!</span><span class="stamp no">' + esc(t.no) + '!</span>' +
      '<p class="claim-big" lang="' + S.lang + '">' + esc(claimText(ui.claim, S.lang)) + '</p>' + (ui.practice ? '<span class="finger" aria-hidden="true">' + ico('point', 'big') + '</span>' : '') + '</div></div>' +
      (ui.practice ? '<p class="hint practice">' + esc(t.pr_swipe) + '</p>' : '<p class="hint">' + esc(t.swipe_hint) + '</p>') +
      '<div class="thumbs">' +
      '<button class="thumb" data-act="tip" data-v="0"><span class="emoji" aria-hidden="true">' + ico('up', 'big down') + '</span>' + esc(t.no) + '</button>' +
      '<button class="thumb" data-act="tip" data-v="1"><span class="emoji" aria-hidden="true">' + ico('up', 'big') + '</span>' + esc(t.yes) + '</button></div>' +
      cancelBtn() + '</main>';
  }

  function stakeFor(c) {
    return { hit: DP.points(ui.tip, c, ui.tip, lvl()), miss: DP.points(ui.tip, c, !ui.tip, lvl()) };
  }
  function confLabel(c) { return lvl() === 'l' ? (c === 50 ? T().conf50 : c === 100 ? T().conf100 : ' ') : ' '; }
  function sliderPos(c) { const st = steps(); return st.indexOf(c) / (st.length - 1) * 100; }

  function viewConf() {
    const t = T();
    const c = 50;
    const s = stakeFor(c);
    let h = topbar() + '<main class="stage conf">' +
      '<p class="small-claim">' + esc(claimText(ui.claim, S.lang)) + '</p>' +
      '<p class="verdict">' + esc(ui.tip ? t.yes : t.no) + '.</p>' +
      '<p class="ask">' + esc(t.confTitle) + '</p>' +
      (lvl() === 'l' ? '<div class="pct"><span id="pct">' + c + '</span><small>%</small></div>'
        : '<div class="pct word"><span id="pct">' + esc(confWord(c)) + '</span></div>') +
      '<p class="lbl" id="lbl">' + esc(confLabel(c)) + '</p>' +
      '<input id="sl" class="slider" type="range" min="0" max="' + (steps().length - 1) + '" step="1" value="0" style="--p:0%" aria-label="' + esc(t.confTitle) + '"' + (ui.busy ? ' disabled' : '') + '>' +
      '<div class="stake"><div class="plus"><span>' + esc(t.rules_cols[1]) + '</span><b id="pHit">' + signed(s.hit) + '</b></div>' +
      '<div class="minus"><span>' + esc(t.rules_cols[2]) + '</span><b id="pMiss">' + signed(s.miss) + '</b></div></div>' +
      '<p class="small' + (ui.practice ? ' practice' : '') + '" style="margin-top:10px">' + esc(ui.practice ? t.pr_conf : (lvl() === 'l' ? t.conf_hint_l : t.lv[lvl()] ? t.lv[lvl()].hint : t.conf_hint)) + '</p>' +
      '<div class="spacer"></div>';
    if (ui.busy) h += '<p class="hint" style="margin-top:12px">' + esc(t.measuring) + '</p>';
    if (ui.error) h += '<div class="notice" style="margin-top:12px">' + esc(t.err) + '</div><button class="btn" data-act="retry">' + esc(t.retry) + '</button>';
    else h += '<button class="btn" data-act="measure"' + (ui.busy ? ' disabled' : '') + '>' + esc(t.measure) + '</button>';
    if (!ui.busy && ui.backFor !== ui.claim) h += '<button class="btn ghost" data-act="back">← ' + esc(t.back) + '</button>';
    h += cancelBtn() + '</main>';
    return h;
  }

  /* ---------- Duell: gleiche fünf Behauptungen per Link, Ergebnis des Freundes steckt im Link (nach dem #, geht nie an einen Server) ---------- */
  function duelClaims(seed) { return claimsFromSeed('duell:' + seed, 5); }
  function duelRecs(seed) { return S.tips.filter(function (t) { return t.duel === seed; }).sort(function (a, b) { return a.ts - b.ts; }); }
  function duelToday() { return Object.keys(S.duels || {}).some(function (k) { return S.duels[k].day === utcKey(); }); }
  function rowEmoji(row) { return row.split('').map(function (c) { return c === 'h' ? '🟩' : '🟥'; }).join(''); }
  function readInvite() {
    const m = /[#&]d=([a-z0-9]{4,12})(?:&o=([hm]{5}))?(?:&p=(-?\d{1,4}))?/i.exec(location.hash || '');
    ui.invite = m ? { seed: m[1].toLowerCase(), row: m[2] || null, pts: m[3] === undefined ? null : Number(m[3]) } : null;
  }
  function startDuelClaim() {
    const a = S.duelActive;
    if (!a) return;
    const i = duelRecs(a.seed).length;
    if (i >= 5) { finishDuel(a.seed); return; }
    ui.duel = { seed: a.seed, i: i }; ui.daily = null; ui.claim = duelClaims(a.seed)[i];
    ui.tip = null; ui.conf = null; ui.error = false; ui.busy = false; ui.view = 'tip'; render();
  }
  function finishDuel(seed) {
    const recs = duelRecs(seed);
    const d = S.duels[seed] || (S.duels[seed] = { day: utcKey() });
    d.row = recs.map(function (r) { return DP.isHit(r.tip, r.outcome) ? 'h' : 'm'; }).join('');
    d.pts = recs.reduce(function (a, r) { return a + (r.pts || 0); }, 0);
    d.done = true;
    S.duelActive = null; save(S);
    ui.duel = null; ui.duelEnd = seed; ui.view = 'duelend'; render();
  }
  function duelLink(seed) {
    const d = S.duels[seed];
    return location.origin + location.pathname + '#d=' + seed + '&o=' + d.row + '&p=' + d.pts;
  }
  function shareDuel(seed) {
    const t = T(), d = S.duels[seed];
    if (!d || !d.done) return;
    const text = fill(t.duel_share_text, { row: rowEmoji(d.row), p: signed(d.pts) }) + '\n' + duelLink(seed);
    if (navigator.share) { navigator.share({ text: text }).catch(function () { /* abgebrochen */ }); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { say(t.share_copied); });
  }
  function viewDuelEnd() {
    const t = T(), seed = ui.duelEnd, d = S.duels[seed];
    let verdict = '';
    if (d.opp) verdict = d.pts > d.opp.pts ? t.duel_win : d.pts < d.opp.pts ? t.duel_lose : t.duel_draw;
    let h = topbar() + '<main class="stage"><p class="small-claim">' + esc(t.duel_title) + '</p>' +
      '<p class="big-word" style="font-size:clamp(3rem,15vw,5rem)">' + esc(verdict || t.duel_you) + '</p>' +
      '<div class="vs"><div><small>' + esc(t.duel_you) + '</small><b>' + rowEmoji(d.row) + '</b><span>' + signed(d.pts) + '</span></div>' +
      (d.opp ? '<div><small>' + esc(t.duel_them) + '</small><b>' + rowEmoji(d.opp.row) + '</b><span>' + signed(d.opp.pts) + '</span></div>' : '') + '</div>';
    if (!d.opp) h += '<p class="said">' + esc(t.duel_waiting) + '</p>';
    h += '<div class="spacer"></div><button class="btn" data-act="share-duel">' + esc(t.share) + '</button>' +
      '<button class="btn ghost" data-act="home">' + esc(t.home) + '</button></main>';
    return h;
  }

  /* ---------- Aufstiegsprüfung: ab Daumen-Kenner schalten Ränge erst nach drei schweren Behauptungen frei ---------- */
  function examClaims(key) { return claimsFromSeed('pruefung:' + key, 3); }
  function examRecs(key) { return S.tips.filter(function (t) { return t.exam === key; }).sort(function (a, b) { return a.ts - b.ts; }); }
  function startExamClaim() {
    const a = S.examActive;
    if (!a) return;
    const i = examRecs(a.key).length;
    if (i >= 3) { finishExam(); return; }
    ui.exam = { key: a.key, i: i }; ui.daily = null; ui.duel = null; ui.claim = examClaims(a.key)[i];
    ui.tip = null; ui.conf = null; ui.error = false; ui.busy = false; ui.view = 'tip'; render();
  }
  function finishExam() {
    const a = S.examActive;
    const hits = examRecs(a.key).filter(function (r) { return DP.isHit(r.tip, r.outcome); }).length;
    const passed = hits >= 2;
    if (passed && (S.exams || []).indexOf(a.g) < 0) S.exams = (S.exams || []).concat(a.g);
    S.examResult = { g: a.g, passed: passed, hits: hits, row: examRecs(a.key).map(function (r) { return DP.isHit(r.tip, r.outcome) ? 'h' : 'm'; }).join('') };
    S.examActive = null; save(S);
    ui.exam = null; ui.view = 'examend'; render();
  }
  function viewExamEnd() {
    const t = T(), r = S.examResult;
    let h = topbar() + '<main class="stage"><p class="small-claim">' + esc(t.exam_title) + '</p>' +
      '<p class="big-word" style="font-size:clamp(3rem,15vw,5rem)">' + esc(r.passed ? t.exam_pass : t.exam_fail) + '</p>' +
      '<div class="vs"><div><small>' + r.hits + ' / 3</small><b>' + rowEmoji(r.row) + '</b></div></div>' +
      '<p class="said">' + esc(r.passed ? fill(t.exam_newrank, { r: t.ranks[r.g] }) + '. ' + t.rank_lore[r.g] : t.exam_again) + '</p>' +
      '<div class="spacer"></div><button class="btn" data-act="home">' + esc(t.home) + '</button></main>';
    return h;
  }

  function duelCard() {
    const t = T();
    let inner, a = S.duelActive;
    const last = Object.keys(S.duels || {}).filter(function (k) { return S.duels[k].done && S.duels[k].day === utcKey(); })[0];
    if (a) inner = '<div><b>' + ico('swords') + ' ' + esc(t.duel_title) + '</b><small>' + esc(t.duel_sub) + '</small></div><button class="chip go" data-act="duel-continue">' + esc(fill(t.duel_cont, { i: duelRecs(a.seed).length })) + '</button>';
    else if (ui.invite && !(S.duels[ui.invite.seed] && S.duels[ui.invite.seed].done)) {
      inner = '<div><b>' + ico('swords') + ' ' + esc(t.duel_invite) + '</b><small>' + (ui.invite.row ? esc(fill(t.duel_friend, { row: rowEmoji(ui.invite.row), p: signed(ui.invite.pts || 0) })) : esc(t.duel_sub)) + '</small></div><button class="chip go" data-act="duel-accept">' + esc(t.duel_accept) + '</button>';
    }
    else if (last) inner = '<div><b>' + ico('swords') + ' ' + esc(t.duel_title) + '</b><small>' + rowDots(S.duels[last].row) + ' ' + signed(S.duels[last].pts) + '</small></div><button class="chip" data-act="duel-show" data-v="' + esc(last) + '">' + esc(t.duel_show) + '</button>';
    else inner = '<div><b>' + ico('swords') + ' ' + esc(t.duel_new) + '</b><small>' + esc(t.duel_sub) + '</small></div><button class="chip go" data-act="duel-new">' + esc(t.go) + '</button>';
    return '<section class="daily duel">' + inner + '</section>';
  }
  /* Daumen-Typ: Wie gut passt die Sicherheit zur Trefferquote? Ab 10 gemessenen Tipps. */
  function thumbType() {
    const rs = resolvedTips();
    if (rs.length < 10) return { more: 10 - rs.length };
    const avg = rs.reduce(function (a, r) { return a + r.conf; }, 0) / rs.length / 100;
    const hit = rs.filter(function (r) { return DP.isHit(r.tip, r.outcome); }).length / rs.length;
    const gap = avg - hit;
    const key = avg <= 0.58 ? 'coin' : gap > 0.08 ? 'wolf' : gap < -0.08 ? 'turtle' : avg >= 0.75 ? 'falcon' : 'fox';
    return { key: key, avg: Math.round(avg * 100), hit: Math.round(hit * 100) };
  }
  function typeCard() {
    const t = T(), ty = thumbType();
    if (ty.more) return '<section class="typecard"><b>' + esc(t.type_title) + '</b><small>' + esc(fill(ty.more === 1 ? t.type_more1 : t.type_more, { n: ty.more })) + (S.tips.some(function (x) { return !x.resolved; }) ? ' ' + esc(fill(t.type_open, { k: S.tips.filter(function (x) { return !x.resolved; }).length })) : '') + '</small></section>';
    const d = t.types[ty.key];
    return '<section class="typecard on"><div class="te" aria-hidden="true">' + creature(ty.key) + '</div><div><small>' + esc(t.type_title) + '</small><b>' + esc(d[1]) + '</b><p>' + esc(d[2]) + '</p><small>' +
      esc(fill(t.type_stats, { c: ty.avg, h: ty.hit })) + '</small></div><button class="chip" data-act="share-type">' + esc(t.share) + '</button></section>';
  }
  function shareType() {
    const t = T(), ty = thumbType();
    if (ty.more) return;
    const d = t.types[ty.key];
    const text = fill(t.type_share, { e: '', n: d[1], d: d[2] }).replace(/:\s+/, ': ') + '\n' + location.origin + location.pathname;
    if (navigator.share) { navigator.share({ text: text }).catch(function () { /* abgebrochen */ }); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { say(t.share_copied); });
  }
  function dailyRow() {
    let row = '';
    for (let i = 6; i >= 0; i--) {
      const d = dailyTip(utcKey(-i));
      row += !d || !d.resolved ? '⬜' : DP.isHit(d.tip, d.outcome) ? '🟩' : '🟥';
    }
    return row;
  }
  function shareDaily() {
    const t = T(), key = utcKey(), d = dailyTip(key);
    if (!d || !d.resolved) return;
    const hit = DP.isHit(d.tip, d.outcome), row = dailyRow();
    const text = fill(t.share_head, { n: dailyNumber(key) }) + ' ' + (row.replace(/⬜/g, '').length > 2 ? row : hit ? '🟩' : '🟥') + '\n' + claimText(d.claim, S.lang) + '\n' +
      fill(t.share_pts, { p: signed(d.pts) }) + '\n' + location.origin + location.pathname;
    if (navigator.share) { navigator.share({ text: text }).catch(function () { /* abgebrochen */ }); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { say(t.share_copied); });
  }

  function badges(r, hit) {
    const t = T();
    const out = [];
    const all = resolvedTips();
    const total = all.reduce(function (a, x) { return a + (x.pts || 0); }, 0);
    const before = rankFor(DP.peak(all.filter(function (x) { return x !== r; }))), after = rankFor(DP.peak(all));
    newBadges(r).forEach(function (id) {
      const b = BADGE_DEFS.filter(function (x) { return x[0] === id; })[0];
      out.push('<span class="badge up">' + bIcon(id, true, true) + ' ' + esc(t.badge_new) + ': ' + esc(t.badges[id][0]) + '</span>');
    });
    if (after.i > before.i) out.push('<span class="badge up">' + ico('star') + ' ' + esc(fill(t.rankup, { r: after.name })) + '</span>');
    const combo = comboCount();
    if (hit && combo >= 2) out.push('<span class="badge">' + ico('flame') + ' ' + esc(fill(t.combo_n, { n: combo })) + '</span>');
    const k = DP.dayKey(new Date(r.ts));
    const firstToday = all.filter(function (x) { return DP.dayKey(new Date(x.ts)) === k; }).length === 1;
    const sk = streakDays();
    if (firstToday && sk >= 2) out.push('<span class="badge">' + ico('flame') + ' ' + esc(fill(t.streak_n, { n: sk })) + '</span>');
    if (after.i > before.i) out.push('<span class="lore-line">' + esc(t.rank_lore[after.i]) + '</span>');
    return out.length ? '<div class="badges">' + out.join('') + '</div>' : '';
  }

  function reportText(x) {
    const t = T(), r = S.tips.filter(function (y) { return y.id === x.id; })[0];
    return [t.rep_head + ': ' + (t['rep_' + x.k] || x.k),
      t.rep_l_q + ': ' + claimText(x.claim, S.lang),
      t.rep_l_m + ': ' + measuredText(x.claim, x.shown, S.lang),
      r ? t.rep_l_tip + ': ' + (r.tip ? t.yes : t.no) + ', ' + r.conf + ' %' : '',
      '', x.tpl + ' | ' + JSON.stringify(x.claim) + ' | ' + JSON.stringify(x.shown) + ' | ' + new Date(x.ts).toISOString()].filter(function (l, i) { return l || i === 4; }).join('\n');
  }
  function shareReport(id) {
    const t = T(), x = (S.reports || []).filter(function (y) { return y.id === id; })[0];
    if (!x) return;
    const text = reportText(x);
    if (navigator.share) { navigator.share({ text: text }).catch(function () { /* abgebrochen */ }); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { say(t.rep_copied); });
  }
  function reportSend(x) { return '<button class="chip" data-act="report-share" data-v="' + esc(x.id) + '">' + esc(T().rep_send) + '</button>'; }
  function reportDone(x) { return '<p class="report done">' + esc(T().rep_thanks) + ' ' + reportSend(x) + '<small class="rep-hint">' + esc(T().rep_hint) + '</small></p>'; }
  function reportRow(r) {
    const t = T();
    const had = (S.reports || []).filter(function (x) { return x.id === r.id; })[0];
    if (had) return reportDone(had);
    return '<div class="report"><span>' + esc(t.rep_q) + '</span>' +
      ['unclear', 'boring', 'odd'].map(function (k) { return '<button class="chip" data-act="report" data-v="' + k + '">' + esc(t['rep_' + k]) + '</button>'; }).join('') + '</div>';
  }
  /* Lernhilfe: viele Fehlschläge trotz hoher Sicherheit */
  function coachFor(r) {
    if (DP.isHit(r.tip, r.outcome) || r.practice) return '';
    const sure = S.tips.filter(function (x) { return x.resolved && !x.daily && x.conf >= 75; }).sort(function (a, b) { return (a.measuredAt || a.ts) - (b.measuredAt || b.ts); }).slice(-6);
    const misses = sure.filter(function (x) { return !DP.isHit(x.tip, x.outcome); }).length;
    if (sure.length < 3 || misses * 2 < sure.length || r.conf < 75) return '';
    return fill(T().coach_over, { n: sure.length, k: misses }) + (S.level !== 's' ? ' ' + T().coach_easy : '');
  }
  /* Passende Stufe vorschlagen: gut kalibriert und treffsicher -> eine Stufe höher, oft daneben -> eine tiefer */
  function levelHint() {
    const cur = S.level || 'l', order = ['s', 'm', 'l'], i = order.indexOf(cur);
    const rs = S.tips.filter(function (x) { return x.resolved && !x.daily && !x.duel && !x.exam && (x.level || 'l') === cur; }).sort(function (a, b) { return (a.measuredAt || a.ts) - (b.measuredAt || b.ts); }).slice(-10);
    if (rs.length < 10) return '';
    const st = DP.stats(rs), t = T();
    if (i < 2 && st.hitRate >= 0.7 && st.calibration !== null && st.calibration >= 70) return '<section class="lesson"><b>' + esc(fill(t.lvl_up, { l: t.lvl[order[i + 1]] })) + '</b><button class="chip" data-act="level" data-v="' + order[i + 1] + '">' + esc(fill(t.lvl_try, { l: t.lvl[order[i + 1]] })) + '</button></section>';
    if (i > 0 && st.hitRate <= 0.4) return '<section class="lesson"><b>' + esc(fill(t.lvl_down, { l: t.lvl[order[i - 1]] })) + '</b><button class="chip" data-act="level" data-v="' + order[i - 1] + '">' + esc(fill(t.lvl_try, { l: t.lvl[order[i - 1]] })) + '</button></section>';
    return '';
  }
  function lessonCard(st, peak) {
    if (st.pts >= 0 || !S.tips.length) return '';
    const t = T();
    return '<section class="lesson"><b>' + esc(t.lesson_title) + '</b><ol>' + t.lesson_pts.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' +
      (peak > 0 ? '<small>' + esc(fill(t.peak_note, { n: peak })) + '</small>' : '') + '</section>';
  }
  function viewResult() {
    const t = T();
    const r = ui.result;
    const hit = DP.isHit(r.tip, r.outcome);
    if (r.practice) {
      return topbar() + '<main class="stage"><p class="small-claim">' + esc(claimText(r.claim, S.lang)) + '</p>' +
        '<p class="big-word">' + esc(hit ? t.hit : t.miss) + '</p>' +
        '<div class="points"><span id="pn" data-v="0">0</span><small>' + esc(t.pr_unit) + '</small></div>' +
        '<p class="said">' + esc(t.pr_done) + '</p><div class="spacer"></div>' +
        '<button class="btn" data-act="start">' + esc(t.pr_next) + '</button>' +
        '<button class="btn ghost" data-act="home">' + esc(t.home) + '</button></main>';
    }
    if (r.free) {
      return topbar() + '<main class="stage">' +
        '<p class="small-claim">' + esc(claimText(r.claim, S.lang)) + '</p>' +
        '<p class="big-word">' + esc(hit ? t.hit : t.miss) + '</p>' +
        '<p class="said">' + esc(r.outcome ? t.truth_yes : t.truth_no) + ' <span class="freetag">' + esc(t.free_note) + '</span></p>' +
        '<div class="measure"><b>' + esc(t.measured) + ':</b> ' + esc(measuredText(r.claim, r.shown, S.lang)) +
        '<span class="small"><b>' + esc(t.rule) + ':</b> ' + esc(ruleText(r.claim, S.lang)) + '</span></div>' +
        reportRow(r) + '<div class="spacer"></div>' +
        (canNext() ? '<button class="btn" data-act="start">' + esc(t.free_next) + '</button>' : '<p class="free-left">' + esc(t.free_empty) + '</p>') +
        '<button class="btn ghost" data-act="home">' + esc(t.home) + '</button></main>';
    }
    return topbar() + '<main class="stage">' +
      '<p class="small-claim">' + esc(claimText(r.claim, S.lang)) + '</p>' +
      '<p class="big-word">' + esc(hit ? t.hit : t.miss) + '</p>' +
      '<div class="points"><span id="pn" data-v="' + r.pts + '">' + signed(r.pts) + '</span><small>' + esc(t.pts_unit) + '</small></div>' +
      '<p class="said">' + esc(r.outcome ? t.truth_yes : t.truth_no) + ' ' + esc((r.level === 's' || r.level === 'm') ? fill(t.you_tipped_w, { tip: r.tip ? t.yes : t.no, conf: confWord(r.conf, r.level).toLowerCase() }) : fill(t.you_tipped, { tip: r.tip ? t.yes : t.no, conf: r.conf })) + '</p>' +
      (r.free ? '<span class="badge up">' + ico('gift') + ' ' + esc(t.free_note) + '</span>' : '') +
      badges(r, hit) +
      '<div class="measure"><b>' + esc(t.measured) + ':</b> ' + esc(measuredText(r.claim, r.shown, S.lang)) +
      '<span class="small"><b>' + esc(t.rule) + ':</b> ' + esc(ruleText(r.claim, S.lang)) + '</span></div>' +
      (coachFor(r) ? '<p class="coach">' + esc(coachFor(r)) + '</p>' : '') +
      reportRow(r) +
      '<div class="spacer"></div>' +
      (r.exam ? '<button class="btn" data-act="exam-next">' + esc(examRecs(r.exam).length >= 3 ? t.exam_eval : fill(t.exam_next, { i: examRecs(r.exam).length })) + '</button>' : r.duel ? '<button class="btn" data-act="duel-next">' + esc(duelRecs(r.duel).length >= 5 ? t.duel_eval : fill(t.duel_next, { i: duelRecs(r.duel).length })) + '</button>' : r.daily ? '<button class="btn" data-act="share-daily">' + esc(t.share) + '</button>' : (canNext() ? '<button class="btn" data-act="start">' + esc(S.free ? t.free_next : t.next) + '</button>' : '')) +
      '<button class="btn ghost" data-act="home">' + esc(t.home) + '</button></main>';
  }

  function viewLater() {
    const t = T();
    const r = ui.result;
    return topbar() + '<main class="stage">' +
      '<p class="small-claim">' + esc(claimText(r.claim, S.lang)) + '</p>' +
      '<p class="big-word" style="font-size:clamp(3rem,15vw,5rem)">' + esc(t.waiting) + '</p>' +
      '<div class="measure"><span class="small" style="margin:0"><b>' + esc(t.rule) + ':</b> ' + esc(ruleText(r.claim, S.lang)) + '<br>' +
      esc(fill(t.due, { d: DP.addDays(r.claim.due, 1) })) + '</span></div>' +
      '<div class="spacer"></div>' +
      (canNext() ? '<button class="btn" data-act="start">' + esc(t.next) + '</button>' : '') +
      '<button class="btn ghost" data-act="home">' + esc(t.home) + '</button></main>';
  }

  function countUp() {
    const el = document.getElementById('pn');
    if (!el) return;
    const v = Number(el.getAttribute('data-v'));
    if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t0 = performance.now();
    (function step(now) {
      const k = Math.min(1, ((now || performance.now()) - t0) / 700);
      el.textContent = signed(Math.round(v * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(step); else el.textContent = signed(v);
    })(t0);
  }

  function celebrate(hit) {
    try { if (navigator.vibrate) navigator.vibrate(hit ? 40 : [70, 50, 70]); } catch (e) { /* egal */ }
    if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const app = document.getElementById('app');
    if (!hit) { app.classList.add('shake'); setTimeout(function () { app.classList.remove('shake'); }, 500); return; }
    const cv = document.createElement('canvas');
    if (!cv.getContext) return;
    cv.className = 'confetti';
    cv.width = window.innerWidth; cv.height = window.innerHeight;
    document.body.appendChild(cv);
    const cx = cv.getContext('2d');
    if (!cx) { cv.remove(); return; }
    const cols = ['#0d0b1f', '#ffffff', '#ffe45c', '#3a2cff', '#ff3b8d'];
    const ps = [];
    for (let i = 0; i < 90; i++) ps.push({ x: cv.width / 2, y: cv.height * 0.35, vx: (Math.random() - .5) * 16, vy: -Math.random() * 15 - 4, r: Math.random() * 6 + 4, c: cols[i % cols.length], a: Math.random() * 6, va: (Math.random() - .5) * .4 });
    const t0 = performance.now();
    (function frame(now) {
      const el = (now || performance.now()) - t0;
      cx.clearRect(0, 0, cv.width, cv.height);
      ps.forEach(function (p) { p.vy += .45; p.x += p.vx; p.y += p.vy; p.a += p.va; cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.fillStyle = p.c; cx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); cx.restore(); });
      if (el < 1700) requestAnimationFrame(frame); else cv.remove();
    })(t0);
  }

  /* ---------- Almanach: vergangene Ereignisse, wahr oder falsch. Nur Bonus, nie Minus. ---------- */
  const ALM_N = 3, ALM_HIT = 4, ALM_ALL = 4;
  const ALM_NO = /krieg|schlacht|mord|attentat|anschlag|massaker|hinricht|terror|holocaust|völkermord|genozid|hitler|nazi|nationalsozial|\bns-|getötet|\btote[nr]?\b|\btod|opfer|selbstmord|suizid|absturz|abgestürzt|unglück|katastroph|erdbeben|überschwemm|\bflut|seuche|\bpest\b|epidemie|pandemie|hunger|folter|vergewalt|geisel|entführ|bombe|angriff|invasion|besetz|erschoss|hingerichtet|gefangen|sklav|verbrech|\bwaffe|waffen|rebellion|aufstand|putsch|kämpf|sprengstoff|\bbrand\b|brannte|feuer|explosion|ertrunk|untergang|versenk|unfall|stirbt|sterben|starb|ums leben|vergift|drogen|konzentrationslager|deport|vertreib|ethnisch|armee|militär|soldat|truppen|\bwar\b|battle|murder|assassin|attack|massacre|execut|terror|holocaust|genocide|nazi|killed|\bdead\b|death|victim|suicide|crash|disaster|earthquake|flood|plague|epidemic|famine|torture|hostage|kidnap|bomb|invasion|occup|\bshot\b|prisoner|slave|crime|weapon|uprising|\bcoup\b|explosion|drown|\bsank\b|accident|\bdies\b|\bdied\b|poison|deport|riot|siege|troops|military|soldier|shipwreck|\bfire\b|\bmassacre/i;
  const ALM_YES = /erfind|eröffn|entdeck|landung|landet|premiere|weltmeister|olympi|gründ|uraufführ|\berste[rnms]?\b|\bstart|rakete|patent|weltrekord|veröffentlich|erscheint|\bfilm|\boper\b|roman|musical|fernseh|radio|telefon|computer|internet|satellit|raumfahr|astronaut|\bmond|\bmars\b|sonde|eisenbahn|brücke|turm|museum|\bzoo\b|universität|nobelpreis|erstmals|krönung|invent|discover|opens|opened|launch|landed|premiere|founded|first|record|champion|olympic|satellite|spacecraft|astronaut|moon|telephone|patent|published|released|bridge|tower|museum|university|nobel/i;
  const ALM_DULL = /uraufführ|uraufgeführt|erstaufführ|\boper\b|\bopern|operette|ballett|sinfonie|symphon|schauspiel|\bdrama|theaterstück|singspiel|\bopera\b|operetta|ballet|symphony|\bplay\b/i;
  function almS() { if (!S.alm || typeof S.alm !== 'object') S.alm = { pts: 0, days: {} }; if (!S.alm.days) S.alm.days = {}; return S.alm; }
  function almToday() { return almS().days[utcKey()] || []; }
  function almDone() { return almToday().length; }
  function almDate(key, year, lang) {
    const p = key.split('-').map(Number);
    let d = '';
    try { d = new Date(Date.UTC(2000, p[1] - 1, p[2])).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }); } catch (e) { d = p[2] + '.' + p[1] + '.'; }
    return d + ' ' + year;
  }
  /* Aus der Wikipedia-Liste drei Ereignisse wählen (für alle am selben Tag gleich) und je ein Jahr wahr oder verändert zeigen. */
  function almBuild(events, key, lang) {
    const nowY = new Date().getUTCFullYear();
    const ok = (events || []).filter(function (e) {
      return e && typeof e.text === 'string' && typeof e.year === 'number' && e.year >= 1000 && e.year < nowY && e.text.length >= 25 && e.text.length <= 170 &&
        !/\d{4}/.test(e.text) && !ALM_NO.test(e.text);
    }).sort(function (a, b) { return a.text < b.text ? -1 : a.text > b.text ? 1 : 0; });
    const r = mulberry(hashStr('alm:' + key + ':' + lang));
    const shuffle = function (a) { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const tmp = x[i]; x[i] = x[j]; x[j] = tmp; } return x; };
    /* Opern- und Theater-Uraufführungen kennt kaum jemand und die Liste ist voll davon: nur nehmen, wenn sonst nichts da ist. */
    const dull = function (e) { return ALM_DULL.test(e.text); };
    const good = shuffle(ok.filter(function (e) { return ALM_YES.test(e.text) && !dull(e); }));
    const rest = shuffle(ok.filter(function (e) { return !ALM_YES.test(e.text) && !dull(e); }));
    const last = shuffle(ok.filter(dull));
    const chosen = good.concat(rest, last).slice(0, ALM_N);
    return chosen.map(function (e) {
      const truth = r() < 0.5;
      let y = e.year;
      if (!truth) {
        const span = e.year >= 1900 ? [2, 9] : e.year >= 1700 ? [5, 30] : [10, 120];
        const d = span[0] + Math.floor(r() * (span[1] - span[0] + 1));
        const dir = r() < 0.5 ? -1 : 1;
        y = e.year + dir * d;
        if (y < 1000 || y >= nowY) y = e.year - dir * d;
        if (y < 1000 || y >= nowY || y === e.year) y = e.year > 1500 ? e.year - 7 : e.year + 7;
      }
      return { text: e.text, year: e.year, shown: y, truth: truth };
    });
  }
  function almFetch(key, lang) {
    const p = key.split('-');
    const url = 'https://api.wikimedia.org/feed/v1/wikipedia/' + (lang === 'de' ? 'de' : 'en') + '/onthisday/events/' + p[1] + '/' + p[2];
    return fetchJson(url).then(function (d) {
      const items = almBuild(d && d.events, key, lang);
      if (!items.length) throw new Error('no events');
      return items;
    });
  }
  function almOpen() {
    const t = T();
    if (almDone() >= ALM_N) return;
    ui.view = 'alm'; ui.almRes = null; ui.almErr = false; ui.almItems = null; ui.almBusy = true; render();
    const key = utcKey(), lang = S.lang;
    almFetch(key, lang).then(function (items) { ui.almItems = items; ui.almBusy = false; render(); })
      .catch(function () { ui.almBusy = false; ui.almErr = true; render(); });
  }
  function almAnswer(yes) {
    const items = ui.almItems, i = almDone();
    if (!items || !items[i] || ui.almRes) return;
    const it = items[i], ok = yes === it.truth;
    const a = almS(), key = utcKey();
    const day = a.days[key] = a.days[key] || [];
    let pts = ok ? ALM_HIT : 0, bonus = 0;
    day.push({ ok: ok, pts: pts, ts: Date.now() });
    if (day.length >= items.length && day.every(function (x) { return x.ok; })) { bonus = ALM_ALL; day[day.length - 1].pts += bonus; }
    a.pts += pts + bonus;
    save(S);
    ui.almRes = { ok: ok, pts: pts, bonus: bonus, item: it };
    render();
  }
  function almCard() {
    const t = T(), n = almDone(), a = almS();
    const inner = '<div><b>' + esc(t.alm_title) + '</b><small>' + (n >= ALM_N ? esc(fill(t.alm_today, { n: almToday().reduce(function (x, r) { return x + r.pts; }, 0), r: almToday().filter(function (r) { return r.ok; }).length, m: ALM_N })) : a.pts ? esc(a.pts + ' ' + t.alm_pts + ' · ' + t.alm_sub2) : esc(t.alm_sub)) + '</small></div>' +
      (n >= ALM_N ? '<span class="small">' + esc(t.alm_back) + '</span>' : '<button class="chip go" data-act="alm">' + esc(n ? t.alm_cont : t.alm_go) + '</button>');
    return '<section class="daily alm">' + inner + '</section>';
  }
  function viewAlm() {
    const t = T();
    let h = '<header class="top"><button class="chip" data-act="home">← ' + esc(t.home) + '</button>' + langs() + '</header><main class="stage">';
    if (ui.almBusy) return h + '<div class="spacer"></div><p class="said">…</p><div class="spacer"></div></main>';
    if (ui.almErr || !ui.almItems) return h + '<div class="spacer"></div><p class="said">' + esc(t.alm_err) + '</p><button class="btn" data-act="alm">' + esc(t.alm_retry) + '</button><button class="btn ghost" data-act="home">' + esc(t.home) + '</button></main>';
    const items = ui.almItems, r = ui.almRes;
    const i = r ? almDone() - 1 : almDone(), it = items[i] || items[items.length - 1];
    const key = utcKey();
    const text = fill(t.alm_claim, { date: almDate(key, it.shown, S.lang), text: it.text });
    h += '<p class="small-claim">' + esc(t.alm_title) + ' · ' + esc(fill(t.alm_q, { i: i + 1, n: items.length })) + '</p>';
    if (!r) {
      return h + '<div class="deck"><div class="alm-card"><p class="claim-big" lang="' + S.lang + '">' + esc(text) + '</p></div></div>' +
        '<div class="thumbs"><button class="thumb" data-act="alm-a" data-v="0"><span class="emoji" aria-hidden="true">' + ico('up', 'big down') + '</span>' + esc(t.alm_false) + '</button>' +
        '<button class="thumb" data-act="alm-a" data-v="1"><span class="emoji" aria-hidden="true">' + ico('up', 'big') + '</span>' + esc(t.alm_true) + '</button></div>' +
        '<p class="hint">' + esc(t.alm_src) + '</p></main>';
    }
    const last = almDone() >= items.length;
    return h + '<p class="big-word">' + esc(r.ok ? t.alm_right : t.alm_wrong) + '</p>' +
      '<div class="points"><span>+' + (r.pts + r.bonus) + '</span><small>' + esc(t.alm_pts) + '</small></div>' +
      '<p class="said">' + esc(fill(t.alm_real, { y: r.item.year })) + ' ' + (r.ok ? '' : esc(t.alm_nominus)) + (r.bonus ? ' ' + esc(fill(t.alm_all, { n: r.bonus })) : '') + '</p>' +
      '<div class="measure"><span class="small">' + esc(fill(t.alm_claim, { date: almDate(key, r.item.year, S.lang), text: r.item.text })) + '</span></div>' +
      '<div class="spacer"></div><button class="btn" data-act="alm-next">' + esc(last ? t.alm_end : t.alm_next) + '</button></main>';
  }

  /* ---------- Selbsttest (daumenprobe.com/#selftest): misst jeden Fragetyp einmal im echten Browser. Nur Prüfwerkzeug, zählt nirgends. ---------- */
  function stClaim(tpl) {
    if (tpl === 'tomorrow') { const d = DP.dayKey(); return { tpl: 'tomorrow', city: CITIES.filter(function (c) { return c.eu; })[0].id, created: DP.addDays(d, -2), due: DP.addDays(d, -1) }; }
    return MAKERS[tpl]();
  }
  function stRun() {
    if (ui.st && ui.st.running) return;
    const tpls = [];
    Object.keys(MAKERS).forEach(function (n) { if (n === 'wave' || n === 'seatemp') Object.keys(SEA).forEach(function (id) { tpls.push({ tpl: n, city: id }); }); else tpls.push({ tpl: n }); });
    ui.st = { running: true, rows: tpls.map(function (n) { return { tpl: n.tpl, city: n.city, state: 'wait' }; }), wiki: ui.st ? ui.st.wiki : null, facts: ui.st ? ui.st.facts : null };
    render();
    let i = 0;
    (function next() {
      if (i >= tpls.length) { ui.st.running = false; render(); return; }
      const row = ui.st.rows[i++];
      let c;
      try { c = stClaim(row.tpl); if (row.city) c.city = row.city; } catch (e) { row.state = 'fail'; row.info = 'Maker: ' + String(e && e.message); render(); setTimeout(next, 50); return; }
      row.claim = claimText(c, 'de'); row.state = 'run'; render();
      measure(c).then(function (m) { row.state = 'ok'; row.info = measuredText(c, m.shown, 'de'); },
        function (e) { row.state = 'fail'; row.info = String(e && e.message || e); })
        .then(function () { render(); setTimeout(next, 350); });
    })();
  }
  function stWiki() {
    if (ui.st && ui.st.wikiRunning) return;
    ui.st = ui.st || { rows: [] };
    ui.st.wikiRunning = true; ui.st.wiki = { done: 0, total: WIKI_ALL.length, missing: [], redirects: [], disamb: [], error: '' }; render();
    const all = WIKI_ALL.slice();
    (function next() {
      const part = all.splice(0, 40);
      if (!part.length) { ui.st.wikiRunning = false; render(); return; }
      fetchJson('https://de.wikipedia.org/w/api.php?action=query&prop=info%7Cpageprops&ppprop=disambiguation&redirects=1&format=json&origin=*&titles=' + encodeURIComponent(part.join('|'))).then(function (j) {
        const q = j && j.query || {};
        Object.keys(q.pages || {}).forEach(function (k) { if (q.pages[k].missing !== undefined || q.pages[k].invalid !== undefined) ui.st.wiki.missing.push(q.pages[k].title); else if (q.pages[k].pageprops && q.pages[k].pageprops.disambiguation !== undefined) ui.st.wiki.disamb.push(q.pages[k].title); });
        (q.redirects || []).forEach(function (r) { ui.st.wiki.redirects.push(r.from + ' → ' + r.to); });
        ui.st.wiki.done += part.length; render(); setTimeout(next, 300);
      }, function (e) { ui.st.wiki.error = String(e && e.message || e); ui.st.wikiRunning = false; render(); });
    })();
  }
  function stFacts() {
    if (ui.st && ui.st.factsRunning) return;
    ui.st = ui.st || { rows: [] };
    const todo = [];
    Object.keys(FACTS).forEach(function (n) { FACTS[n].list.concat(FACTS[n].extra || []).forEach(function (t) { todo.push({ tpl: n, title: t }); }); });
    ui.st.factsRunning = true; ui.st.facts = { done: 0, total: todo.length, rows: [], error: '' }; render();
    const fail = function (e) { ui.st.facts.error = String(e && e.message || e); ui.st.factsRunning = false; render(); };
    const ids = {}, uniq = todo.map(function (x) { return x.title; }).filter(function (t, i, a) { return a.indexOf(t) === i; });
    (function nextIds() {
      const part = uniq.splice(0, 40);
      if (!part.length) { startVals(); return; }
      wdIds(part).then(function (m) { Object.keys(m).forEach(function (k) { ids[k] = m[k]; }); setTimeout(nextIds, 700); }, fail);
    })();
    let active = 0;
    function nextVal() {
      const x = todo.shift();
      if (!x) { if (!active && ui.st.factsRunning) { ui.st.factsRunning = false; render(); } return; }
      active++;
      const f = FACTS[x.tpl], push = function (v, note) { active--; ui.st.facts.rows.push({ tpl: x.tpl, title: x.title, v: v, note: note || '' }); ui.st.facts.done++; render(); setTimeout(nextVal, 150); };
      if (!ids[x.title]) { push(null, 'kein Eintrag'); return; }
      wdValue(ids[x.title], f).then(function (v) { push(v === null ? null : v / f.div, v === null ? 'kein Wert' : ''); }, function (e) {
        const msg = String(e && e.message || e);
        /* zu viele Abfragen (429): kurz warten und dieselbe noch einmal versuchen, bis zu vier Mal */
        if (/429/.test(msg) && (x.tries || 0) < 4) { x.tries = (x.tries || 0) + 1; setTimeout(function () { active--; todo.unshift(x); nextVal(); }, 2000 * x.tries); return; }
        push(null, msg);
      });
    }
    function startVals() { nextVal(); nextVal(); }
  }
  function stReport() {
    const st = ui.st || { rows: [] }, L = ['Daumenprobe Selbsttest ' + new Date().toISOString(), navigator.userAgent];
    st.rows.forEach(function (r) { L.push((r.state === 'ok' ? 'OK   ' : r.state === 'fail' ? 'FEHL ' : '...  ') + r.tpl + (r.city ? ' ' + r.city : '') + (r.info ? ': ' + r.info : '')); });
    if (st.wiki) L.push('Wikipedia-Titel: ' + st.wiki.done + '/' + st.wiki.total + ' geprüft, fehlend: ' + (st.wiki.missing.join(', ') || 'keine') + (st.wiki.redirects.length ? ', Weiterleitungen: ' + st.wiki.redirects.join(', ') : '') + ', Begriffsklärungen: ' + (st.wiki.disamb.join(', ') || 'keine') + (st.wiki.error ? ', Fehler: ' + st.wiki.error : ''));
    if (st.facts) {
      L.push('Wissens-Werte: ' + st.facts.done + '/' + st.facts.total + (st.facts.error ? ', Fehler: ' + st.facts.error : '') + (st.factsRunning ? ' – NOCH NICHT FERTIG, bitte warten und erst dann den Bericht kopieren' : ''));
      st.facts.rows.forEach(function (r) { L.push((r.v === null ? 'FEHL ' : 'OK   ') + r.tpl + ' ' + r.title + ': ' + (r.v === null ? r.note : Math.round(r.v * 10) / 10)); });
    }
    return L.join('\n');
  }
  function viewSelftest() {
    const st = ui.st || { rows: [] };
    const ok = st.rows.filter(function (r) { return r.state === 'ok'; }).length, bad = st.rows.filter(function (r) { return r.state === 'fail'; }).length;
    let h = '<header class="top"><b class="st-h">Selbsttest</b></header><main class="stpage">' +
      '<p class="small">Misst jeden Fragetyp einmal live in diesem Browser. Zählt nirgends und ändert keinen Spielstand.</p>' +
      '<button class="btn" data-act="st-run"' + (st.running ? ' disabled' : '') + '>' + (st.running ? 'Läuft …' : st.rows.length ? 'Noch einmal messen' : 'Alle Fragetypen messen') + '</button>';
    if (st.rows.length) {
      h += '<p class="st-sum"><b class="pts-pos">' + ok + ' ok</b> · <b class="' + (bad ? 'pts-neg' : '') + '">' + bad + ' Fehler</b> · ' + st.rows.length + ' Fragetypen</p><div class="st-list">';
      st.rows.forEach(function (r) {
        h += '<div class="st-row ' + r.state + '"><i></i><div><b>' + esc(r.tpl) + '</b>' + (r.claim ? '<small>' + esc(r.claim) + '</small>' : '') + (r.info ? '<small class="st-info">' + esc(r.info) + '</small>' : '') + '</div></div>';
      });
      h += '</div>';
    }
    h += '<button class="btn ghost" data-act="st-wiki"' + (st.wikiRunning ? ' disabled' : '') + '>Wikipedia-Titel prüfen (' + WIKI_ALL.length + ')</button>';
    if (st.wiki) {
      h += '<p class="st-sum">' + st.wiki.done + ' von ' + st.wiki.total + ' geprüft · <b class="' + (st.wiki.missing.length ? 'pts-neg' : 'pts-pos') + '">' + st.wiki.missing.length + ' fehlen</b>' + (st.wiki.redirects.length ? ' · ' + st.wiki.redirects.length + ' Weiterleitungen' : '') + ' · <b class="' + (st.wiki.disamb.length ? 'pts-neg' : 'pts-pos') + '">' + st.wiki.disamb.length + ' Begriffsklärungen</b></p>' +
        (st.wiki.disamb.length ? '<p class="small">Begriffsklärungen: ' + esc(st.wiki.disamb.join(', ')) + '</p>' : '') +
        (st.wiki.error ? '<p class="small pts-neg">' + esc(st.wiki.error) + '</p>' : '') +
        (st.wiki.missing.length ? '<p class="small">Fehlend: ' + esc(st.wiki.missing.join(', ')) + '</p>' : '') +
        (st.wiki.redirects.length ? '<p class="small">Weiterleitungen: ' + esc(st.wiki.redirects.join(', ')) + '</p>' : '');
    }
    h += '<button class="btn ghost" data-act="st-facts"' + (st.factsRunning ? ' disabled' : '') + '>Wissens-Werte prüfen (Wikidata)</button>';
    if (st.facts) {
      const fb = st.facts.rows.filter(function (r) { return r.v === null; });
      h += '<p class="st-sum">' + st.facts.done + ' von ' + st.facts.total + ' geprüft · <b class="' + (fb.length ? 'pts-neg' : 'pts-pos') + '">' + fb.length + ' ohne Wert</b></p>' +
        (st.facts.error ? '<p class="small pts-neg">' + esc(st.facts.error) + '</p>' : '') +
        (fb.length ? '<p class="small">Ohne Wert: ' + esc(fb.map(function (r) { return r.title + ' (' + r.note + ')'; }).join(', ')) + '</p>' : '');
    }
    if (st.rows.length || st.wiki || st.facts) h += '<button class="btn ghost" data-act="st-share">Bericht senden oder kopieren</button>' + (ui.msg ? '<p class="hint">' + esc(ui.msg) + '</p>' : '');
    return h + '<button class="linkbtn" data-act="st-exit">Zur Startseite</button></main>';
  }

  function render() {
    const root = document.getElementById('app');
    document.documentElement.lang = S.lang;
    const views = { faq: viewFaq, home: viewHome, tip: viewTip, conf: viewConf, result: viewResult, later: viewLater, alm: viewAlm, duelend: viewDuelEnd, examend: viewExamEnd, selftest: viewSelftest };
    const theme = themeFor();
    root.classList.toggle('enter', document.body.getAttribute('data-view') !== ui.view);
    document.body.setAttribute('data-theme', theme);
    document.body.setAttribute('data-view', ui.view);
    document.body.setAttribute('data-skin', activeSkin());
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', document.documentElement.getAttribute('data-mode') === 'light' && theme !== 'yes' && theme !== 'no' && theme !== 'hit' && theme !== 'miss' ? '#efeaff' : THEME_HEX[theme]);
    try { root.innerHTML = (S.free && ui.view !== 'home' ? '<button class="freebar" data-act="home">' + esc(fill(T().free_bar, { n: freeLeft() })) + '</button>' : '') + views[ui.view](); } catch (err) {
      root.innerHTML = '<main class="stage"><p class="big-word" style="font-size:clamp(2rem,10vw,3.4rem)">Hoppla.</p><p class="said">Hier ist etwas schiefgelaufen. Deine Tipps sind sicher. / Something went wrong. Your tips are safe.</p><button class="btn" data-act="repair">OK</button><p class="small" style="opacity:.6">' + esc(String(err && err.message || err).slice(0, 160)) + '</p></main>';
    }
    const t = T();
    document.getElementById('foot').innerHTML =
      '<div class="links">' + esc(t.made_by) + ' <a href="https://dreierlabs.com/" rel="noopener"><b>Dreier Labs™</b></a> · <a href="https://dreierlabs.com/impressum.html" rel="noopener">' + esc(t.imprint) + '</a> · ' +
      '<details><summary>' + esc(t.privacy) + '</summary><p>' + esc(t.privacy_text) + '</p></details></div>' +
      '<p class="credit">' + esc(t.data_credit) + '</p>';
    window.scrollTo(0, 0);
    if (ui.view === 'result') { countUp(); celebrate(DP.isHit(ui.result.tip, ui.result.outcome)); }
  }

  function chooseTip(yes) {
    if (S.free && !ui.practice) { ui.tip = yes; ui.conf = 50; ui.error = false; submitInstant(); return; }
    ui.tip = yes; ui.view = 'conf'; ui.error = false; render();
  }

  /* ---------- Sichern und Laden ---------- */
  function exportJson() { return JSON.stringify({ app: 'daumenprobe', v: 1, tips: S.tips, reports: S.reports || [] }); }
  function toCode(json) { return btoa(unescape(encodeURIComponent(json))); }
  function fromInput(text) {
    const s = text.trim();
    if (!s) throw new Error('leer');
    const json = s.charAt(0) === '{' ? s : decodeURIComponent(escape(atob(s)));
    return JSON.parse(json);
  }
  function importText(text) {
    try {
      const inc = fromInput(text);
      inc.tips = (inc.tips || []).filter(function (t) { return t && validClaim(t.claim); });
      const before = S.tips.length;
      S = DP.mergeState(S, inc);
      const have = {};
      (S.reports || []).forEach(function (x) { have[x.id] = 1; });
      S.reports = (S.reports || []).concat((Array.isArray(inc.reports) ? inc.reports : []).filter(function (x) { return x && x.id && x.k && validClaim(x.claim) && !have[x.id]; }));
      save(S);
      return { ok: true, n: S.tips.length - before };
    } catch (e) { return { ok: false }; }
  }
  function say(msg) {
    const el = document.getElementById('bmsg');
    if (el) el.textContent = msg;
  }

  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.getAttribute('data-act');
    const v = el.getAttribute('data-v');
    if (act === 'lang') { S.lang = v; save(S); render(); }
    else if (act === 'mode') { const cur = window.dpMode ? window.dpMode.get() : 'auto'; if (window.dpMode) window.dpMode.set(cur === 'auto' ? 'light' : cur === 'light' ? 'dark' : 'auto'); }
    else if (act === 'repair') { S.current = null; S.duelActive = null; S.examActive = null; ui.view = 'home'; ui.claim = null; ui.result = null; ui.busy = false; save(S); render(); }
    else if (act === 'report') {
      const r = ui.result;
      if (r && ui.view === 'result' && ['unclear', 'boring', 'odd'].indexOf(v) >= 0 && !(S.reports || []).some(function (x) { return x.id === r.id; })) {
        const nr = { id: r.id, k: v, tpl: r.claim.tpl, claim: r.claim, shown: r.shown, text: claimText(r.claim, 'de'), ts: Date.now() };
        S.reports = (S.reports || []).concat([nr]);
        save(S);
        const box = el.closest('.report');
        if (box) { box.className = 'report done'; box.innerHTML = esc(T().rep_thanks) + ' ' + reportSend(nr) + '<small class="rep-hint">' + esc(T().rep_hint) + '</small>'; }
      }
    }
    else if (act === 'report-share') { shareReport(v); }
    else if (act === 'skin') { if (skinOk(v)) { S.skin = v; save(S); render(); } }
    else if (act === 'level') { if (STEPS[v]) { S.level = v; save(S); render(); } }
    else if (act === 'home') {
      ui.practice = false;
      if ((ui.view === 'tip' || ui.view === 'conf') && S.current && !ui.busy) {
        if (ui.error && !ui.daily && !ui.duel && !ui.exam && S.draws && S.draws.length) S.draws.pop(); /* Messung ausgefallen: nicht anrechnen */
        S.current = null; save(S);
      }
      ui.daily = null; ui.duel = null; ui.exam = null; ui.duelEnd = null; ui.almRes = null; ui.view = 'home'; ui.error = false; ui.busy = false; ui.msg = ''; render();
    }
    else if (act === 'daily') {
      const key = utcKey();
      if (dailyTip(key)) return;
      ui.daily = key; ui.claim = dailyClaim(key); ui.tip = null; ui.conf = null; ui.error = false; ui.busy = false; ui.view = 'tip';
      S.current = { claim: ui.claim, ts: Date.now(), daily: key };
      save(S); render();
    }
    else if (act === 'st-run') { stRun(); }
    else if (act === 'st-wiki') { stWiki(); }
    else if (act === 'st-facts') { stFacts(); }
    else if (act === 'st-exit') { if (ui.st && (ui.st.running || ui.st.wikiRunning || ui.st.factsRunning)) return; ui.st = null; ui.msg = ''; history.replaceState(null, '', location.pathname); ui.view = 'home'; render(); }
    else if (act === 'st-share') {
      const text = stReport();
      if (navigator.share) { navigator.share({ text: text }).catch(function () { /* abgebrochen */ }); }
      else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { ui.msg = 'Bericht kopiert.'; render(); });
    }
    else if (act === 'free') {
      if (ui.busy) return;
      if (!S.free) { const snap = Object.assign({}, S); delete snap.freeBackup; delete snap.free; S.freeBackup = JSON.stringify(snap); S.free = true; S.freeStart = Date.now(); }
      else {
        const keepLang = S.lang, keepCount = S.freeCount, keepReports = S.reports;
        try { S = Object.assign(blank(), JSON.parse(S.freeBackup)); } catch (e) { /* kein Backup: nur ausschalten */ }
        S.lang = keepLang || S.lang; S.freeCount = keepCount; S.reports = keepReports || S.reports; delete S.freeBackup; delete S.free; delete S.freeStart;
      }
      ui.daily = null; ui.duel = null; ui.exam = null; ui.almRes = null; ui.claim = null; ui.result = null; ui.msg = ''; ui.view = 'home'; save(S); render();
    }
    else if (act === 'alm') { almOpen(); }
    else if (act === 'alm-a') { almAnswer(v === '1'); }
    else if (act === 'alm-next') { ui.almRes = null; if (almDone() >= (ui.almItems || []).length) { ui.view = 'home'; } render(); }
    else if (act === 'share-daily') { shareDaily(); }
    else if (act === 'share-day') { shareDay(); }
    else if (act === 'share-type') { shareType(); }
    else if (act === 'share-duel') { shareDuel(ui.duelEnd); }
    else if (act === 'duel-new' || act === 'duel-accept') {
      if (S.duelActive) { startDuelClaim(); return; }
      if (act === 'duel-accept' && !ui.invite) return;
      const seed = act === 'duel-new' ? Math.random().toString(36).slice(2, 8) : ui.invite.seed;
      if (S.duels[seed] && S.duels[seed].done) { ui.duelEnd = seed; ui.view = 'duelend'; render(); return; }
      if (duelToday()) { ui.msg = T().duel_once; render(); return; }
      const opp = act === 'duel-accept' && ui.invite.row && ui.invite.pts !== null ? { row: ui.invite.row, pts: ui.invite.pts } : null;
      S.duels[seed] = { day: utcKey(), opp: opp }; S.duelActive = { seed: seed };
      try { history.replaceState(null, '', location.pathname); } catch (e) { /* egal */ }
      ui.invite = null; save(S); startDuelClaim();
    }
    else if (act === 'duel-continue' || act === 'duel-next') { startDuelClaim(); }
    else if (act === 'exam-start') {
      if (S.examActive) { startExamClaim(); return; }
      const rk = rankFor(DP.peak(S.tips));
      if (!rk.pending || S.examDay === utcKey()) return;
      S.examDay = utcKey(); S.examActive = { key: rk.pending + ':' + utcKey(), g: rk.pending }; save(S); startExamClaim();
    }
    else if (act === 'exam-next') { startExamClaim(); }
    else if (act === 'duel-show') { ui.duelEnd = v; ui.view = 'duelend'; render(); }
    else if (act === 'start') {
      ui.daily = null;
      if (firstRun()) { ui.practice = true; ui.claim = { tpl: 'practice' }; ui.tip = null; ui.conf = null; ui.error = false; ui.busy = false; ui.view = 'tip'; render(); return; }
      if (S.free) {
        if (freeLeft() <= 0) return;
        S.freeCount = { day: DP.dayKey(), n: freeUsed() + 1 };
        let c = newClaim(), k = 0; while (isLater(c) && k++ < 30) c = newClaim();
        ui.msg = ''; ui.claim = c; ui.tip = null; ui.conf = null; ui.error = false; ui.busy = false; ui.daily = null; ui.duel = null; ui.exam = null; ui.view = 'tip';
        save(S); render(); return;
      }
      if (todayCount() >= dailyLimit()) return;
      ui.msg = ''; ui.claim = newClaim(); ui.tip = null; ui.conf = null; ui.error = false; ui.busy = false; ui.view = 'tip';
      S.current = { claim: ui.claim, ts: Date.now() };
      S.draws = (S.draws || []).concat(Date.now());
      save(S); render();
    }
    else if (act === 'tip') { chooseTip(v === '1'); }
    else if (act === 'to-backup') { const el = document.getElementById('backup'); if (el) { el.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }
    else if (act === 'faq') { if (!ui.busy) { ui.faqFrom = ui.view; ui.view = 'faq'; render(); } }
    else if (act === 'faq-close') { ui.view = ui.faqFrom && ui.faqFrom !== 'faq' ? ui.faqFrom : 'home'; render(); }
    else if (act === 'back') { if (ui.view === 'conf' && !ui.busy && ui.backFor !== ui.claim) { ui.backFor = ui.claim; ui.tip = null; ui.error = false; ui.view = 'tip'; render(); } }
    else if (act === 'measure') {
      if (ui.busy) return;
      const sl = document.getElementById('sl');
      ui.conf = sl ? steps()[Number(sl.value)] : 50;
      if (ui.practice) { ui.practice = false; S.onbDone = true; save(S); ui.result = { practice: true, claim: ui.claim, tip: ui.tip, conf: ui.conf, outcome: true, pts: 0, level: S.level }; ui.view = 'result'; render(); return; }
      if (isLater(ui.claim)) submitLater(); else submitInstant();
    }
    else if (act === 'retry') { submitInstant(); }
    else if (act === 'resolve') { if (!ui.busy) resolveLater(el.getAttribute('data-id')); }
    else if (act === 'export-file') {
      const blob = new Blob([exportJson()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'daumenprobe-' + DP.dayKey() + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      S.lastExport = Date.now(); save(S); render();
    }
    else if (act === 'export-code') {
      const code = toCode(exportJson());
      S.lastExport = Date.now(); save(S);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(function () { say(T().copied); }, function () { document.getElementById('imp').value = code; });
      } else { document.getElementById('imp').value = code; }
    }
    else if (act === 'import-text') {
      const r = importText(document.getElementById('imp').value);
      if (r.ok) { render(); say(fill(T().import_ok, { n: r.n })); } else say(T().import_bad);
    }
    else if (act === 'import-file') {
      const f = document.getElementById('impfile');
      f.onchange = function () {
        const file = f.files && f.files[0];
        if (!file) return;
        file.text().then(function (txt) {
          const r = importText(txt);
          if (r.ok) { render(); say(fill(T().import_ok, { n: r.n })); } else say(T().import_bad);
        });
      };
      f.click();
    }
  });

  /* Schieber: zeigt live, was ein Treffer und ein Daneben jetzt wert sind. */
  document.addEventListener('input', function (e) {
    if (e.target.id !== 'sl') return;
    const c = steps()[Number(e.target.value)];
    try { if (navigator.vibrate) navigator.vibrate(8); } catch (err) { /* egal */ }
    const s = stakeFor(c);
    document.getElementById('pct').textContent = lvl() === 'l' ? c : confWord(c);
    document.getElementById('lbl').textContent = confLabel(c);
    document.getElementById('pHit').textContent = signed(s.hit);
    document.getElementById('pMiss').textContent = signed(s.miss);
    e.target.style.setProperty('--p', sliderPos(c) + '%');
  });

  /* Wischen: rechts = stimmt, links = stimmt nicht. */
  let drag = null;
  function applyDrag(el, dx) {
    el.style.transform = 'translateX(' + dx + 'px) rotate(' + (dx / 18) + 'deg)';
    const k = Math.min(1, Math.abs(dx) / 110);
    el.querySelector('.tint.yes').style.opacity = dx > 0 ? k * 0.85 : 0;
    el.querySelector('.tint.no').style.opacity = dx < 0 ? k * 0.85 : 0;
    el.querySelector('.stamp.yes').style.opacity = dx > 0 ? k : 0;
    el.querySelector('.stamp.no').style.opacity = dx < 0 ? k : 0;
  }
  document.addEventListener('pointerdown', function (e) {
    const el = e.target.closest && e.target.closest('.swipe');
    if (!el || ui.view !== 'tip') return;
    drag = { el: el, x0: e.clientX, dx: 0, id: e.pointerId };
    el.classList.remove('back');
    el.classList.add('dragging');
    if (el.setPointerCapture) { try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignorieren */ } }
  });
  document.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    drag.dx = e.clientX - drag.x0;
    applyDrag(drag.el, drag.dx);
  });
  function endDrag() {
    if (!drag) return;
    const d = drag; drag = null;
    d.el.classList.remove('dragging');
    if (Math.abs(d.dx) > 90) {
      const yes = d.dx > 0;
      d.el.classList.add('back');
      d.el.style.transform = 'translateX(' + (yes ? 1 : -1) * window.innerWidth + 'px) rotate(' + (yes ? 24 : -24) + 'deg)';
      setTimeout(function () { chooseTip(yes); }, 200);
    } else {
      d.el.classList.add('back');
      applyDrag(d.el, 0);
    }
  }
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);
  document.addEventListener('keydown', function (e) {
    if (ui.view !== 'tip') return;
    if (e.key === 'ArrowRight') chooseTip(true);
    else if (e.key === 'ArrowLeft') chooseTip(false);
  });

  readInvite();
  window.addEventListener('hashchange', function () { readInvite(); if (location.hash === '#selftest' && ui.view === 'home') ui.view = 'selftest'; if (ui.view === 'home' || ui.view === 'selftest') render(); });
  if (S.current && validClaim(S.current.claim) && DP.dayKey(new Date(S.current.ts)) === DP.dayKey()) {
    ui.claim = S.current.claim; ui.view = 'tip'; ui.daily = S.current.daily || null;
  } else if (S.current) { S.current = null; save(S); }

  if (location.hash === '#selftest') { ui.view = 'selftest'; ui.claim = null; }
  window.dpRepaint = render;
  render();

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* ohne Offline-Hülle weiter */ }); });
  }
})();
