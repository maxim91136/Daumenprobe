/* global cityById, CITIES, DUEL_DATA, FACTS, hashStr, MAKERS, mulberry, pick, RNG:writable, S, SEA, uvNorm, WIKI_LANGS, WIKI_THEMES, WIKI_LEN, WIKI_TPL, NORMS */
/* Daumenprobe – Duelle nach Regelstand 2: fünf Fragen aus fünf Themen, Schwierigkeit nach Stufe, nichts, was gerade erst dran war.
   Alles hier ist eingefroren: Gleicher Startwert und gleiche Stufe ergeben für immer dieselben Fragen. Wer Regeln, Listen oder Werte ändern will,
   legt einen neuen Regelstand an (Startwerte „3v…“) und lässt diesen stehen, sonst zeigt ein schon verschickter Link plötzlich andere Fragen. */
'use strict';

/* Startwert: „2v“, ein Buchstabe für den Monat (a = Januar, nur für Temperaturgrenzen), sechs Zufallszeichen. Ältere Duelle haben höchstens sechs Zeichen. */
const SEED2 = /^2v[a-l][a-z0-9]{6}$/;
const RULES2 = {
  /* Zwei Werte dürfen höchstens so weit auseinanderliegen (Faktor): Schwer bis „nah“, Mittel bis „mittel“, Leicht alles darüber */
  nah: 1.25, mittel: 3, gleich: 1.02,
  /* Jahreszahlen: Abstand in Jahren. Schwer bis zum ersten, Mittel bis zum zweiten Wert. */
  jahre: { funi: [100, 300], ffirma: [15, 60], fverein: [8, 30], fperson: [30, 120] }, personenMin: 10
};
/* Bekannte Rekordhalter und uneindeutige Fälle: auf Schwer genügt hier Schulwissen, egal wie nah die Werte liegen */
const REKORD = ['Mount_Everest', 'Oberer_See', 'K2', 'Zugspitze', 'Mont_Blanc', 'Kilimandscharo', 'Nil', 'Amazonas', 'Jangtsekiang', 'Grönland', 'Kaspisches_Meer', 'Baikalsee', 'Bodensee', 'Burj_Khalifa', 'Salto_Ángel', 'Gotthard-Basistunnel', 'Jupiter_(Planet)', 'Sonne', 'Rügen', 'Berlin', 'Russland', 'China', 'Indien'];
/* Kein festes Gründungsjahr oder zwei übliche Flächenangaben: kommt in keinem neuen Duell vor */
const UNKLAR = { funi: ['University_of_Oxford'], fareal: ['Frankreich', 'Norwegen', 'Marokko', 'Serbien'] };
const YEARS = { funi: 1, ffirma: 1, fverein: 1, fperson: 1 };

function levelOf(tpl, a, b) {
  if (YEARS[tpl]) {
    const g = Math.abs(a - b), h = RULES2.jahre[tpl];
    if (g < (tpl === 'fperson' ? RULES2.personenMin : 1)) return null;
    return g <= h[0] ? 'l' : g <= h[1] ? 'm' : 's';
  }
  const r = Math.max(a, b) / Math.min(a, b);
  return r < RULES2.gleich ? null : r <= RULES2.nah ? 'l' : r <= RULES2.mittel ? 'm' : 's';
}
const PAIRS2 = {};
/* Alle Paare einer Sorte, die zur Stufe passen. DUEL_DATA[tpl] = [[Titel, Wert], …] */
function pairsFor(tpl, level) {
  const key = tpl + level;
  if (!PAIRS2[key]) {
    const list = (DUEL_DATA[tpl] || []).filter(function (e) { return (UNKLAR[tpl] || []).indexOf(e[0]) < 0 && (level !== 'l' || REKORD.indexOf(e[0]) < 0); });
    const out = [];
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (levelOf(tpl, list[i][1], list[j][1]) === level) out.push([list[i][0], list[j][0]]);
    PAIRS2[key] = out;
  }
  return PAIRS2[key];
}
/* Titel aus der alten Liste oder aus Regelstand 2 */
function knownTitle(tpl, t) { return FACTS[tpl].list.indexOf(t) >= 0 || (DUEL_DATA[tpl] || []).some(function (e) { return e[0] === t; }); }
function factPair(tpl, level) {
  const p = pick(pairsFor(tpl, level)), turn = pick([0, 1]);
  return { tpl: tpl, x: p[turn], y: p[1 - turn] };
}
/* Wikipedia-Artikellängen (Stand WIKI_LEN) ändern sich langsam: auf Schwer nur Paare, die nah beieinanderliegen */
function wikiPair(tpl, level) {
  const m = WIKI_TPL[tpl];
  let groups = WIKI_THEMES[m.theme].groups;
  if (m.theme === 'natur') groups = [[].concat.apply([], groups)];
  const g = pick(groups);
  if (level === 'l' && m.mode === 'l') {
    const key = 'w' + m.theme + groups.indexOf(g);
    if (!PAIRS2[key]) {
      const out = [];
      for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) if (levelOf('len', WIKI_LEN[g[i]], WIKI_LEN[g[j]]) === 'l') out.push([g[i], g[j]]);
      PAIRS2[key] = out;
    }
    if (PAIRS2[key].length) { const p = pick(PAIRS2[key]), turn = pick([0, 1]); return { tpl: tpl, x: p[turn], y: p[1 - turn] }; }
  }
  const x = pick(g);
  let y = pick(g);
  while (y === x) y = pick(g);
  const c = { tpl: tpl, x: x, y: y };
  if (m.mode === 'x') c.F = pick([2, 3, 5]);
  return c;
}

/* ---------- Messfragen: Grenze nach Monat und Stufe ---------- */
function normAt(id, month) { return NORMS[id][month]; }
function cityPair(ok) {
  for (let i = 0; i < 80; i++) { const a = pick(CITIES), b = pick(CITIES); if (a.id !== b.id && ok(a, b)) return [a.id, b.id]; }
  return ['berlin', 'kairo'];
}
function measureClaim(tpl, level, month) {
  const hard = level === 'l', easy = level === 's';
  const gapL = function () { return pick(hard ? [-2, -1, 0, 1, 2] : easy ? [-6, -5, 5, 6] : [-4, -3, 3, 4]); };
  if (tpl === 'temp' || tpl === 'feels') { const id = pick(CITIES).id; return { tpl: tpl, city: id, T: Math.round(normAt(id, month)) + gapL() }; }
  if (tpl === 'warmer') {
    const p = cityPair(function (a, b) { const d = Math.abs(normAt(a.id, month) - normAt(b.id, month)); return hard ? d <= 4 : easy ? d >= 8 : d > 4 && d <= 10; });
    return { tpl: tpl, city: p[0], city2: p[1] };
  }
  if (tpl === 'daylen' || tpl === 'sunhigh') {
    const p = cityPair(function (a, b) { const d = Math.abs(a.lat - b.lat); return hard ? d >= 2 && d <= 10 : easy ? d >= 25 : d > 10 && d < 25; });
    return { tpl: tpl, city: p[0], city2: p[1] };
  }
  if (tpl === 'seatemp') {
    const id = pick(Object.keys(SEA)).toString(), year = NORMS[id].reduce(function (a, b) { return a + b; }, 0) / 12;
    return { tpl: tpl, city: id, T: Math.max(3, Math.round(year + (normAt(id, month) - year) / 2) + gapL()) };
  }
  if (tpl === 'uv') {
    const list = CITIES.filter(function (c) { return uvNorm(c.id, month) >= 2; }), id = pick(list).id;
    return { tpl: tpl, city: id, K: Math.max(1, Math.round(uvNorm(id, month) * 0.75) + pick(hard ? [-1, 0, 1] : [-2, -1, 1, 2])) };
  }
  if (tpl === 'wave') return { tpl: tpl, city: pick(Object.keys(SEA)), M: pick(hard ? [0.8, 1, 1.2] : [0.5, 1.5, 2]) };
  if (tpl === 'aqi') return { tpl: tpl, city: pick(CITIES.filter(function (c) { return c.eu; })).id, A: pick(hard ? [25, 30, 35] : [20, 40]) };
  if (tpl === 'wind') return { tpl: tpl, city: pick(CITIES).id, W: pick(hard ? [12, 15, 18] : [10, 20, 30]) };
  if (tpl === 'gust') return { tpl: tpl, city: pick(CITIES).id, W: pick(hard ? [25, 30, 35] : [20, 40, 50]) };
  if (tpl === 'pressure') return { tpl: tpl, city: pick(CITIES).id, P: pick(hard ? [1008, 1013, 1018] : [1000, 1020]) };
  if (tpl === 'dayrange') return { tpl: tpl, city: pick(CITIES).id, R: pick(hard ? [5, 6, 7] : [4, 8, 10]) };
  if (tpl === 'rainsum') return { tpl: tpl, city: pick(CITIES).id, N: pick(hard ? [1, 2, 3] : [1, 3, 5]) };
  if (tpl === 'quake') return { tpl: tpl, N: pick(hard ? [16, 18, 20, 22] : [10, 25]) };
  if (tpl === 'quakemax') return { tpl: tpl, M: pick(hard ? [5.3, 5.5, 5.7] : [5, 6]) };
  if (tpl === 'solarwind') return { tpl: tpl, S: pick(hard ? [380, 420, 460] : [350, 450]) };
  return MAKERS[tpl](); /* ohne Grenzwert: Regen, Wolken, Feuchte, Windrichtung, Tag/Nacht, Mond, Polarlicht, Wikipedia-Sprachen */
}

/* ---------- Themen und Sorten: erst das Thema, dann die Sorte, dann die Frage. So hat eine dünne Sorte nie mehr Gewicht als eine dicke. ---------- */
const THEMES2 = {
  geschichte: [['funi'], ['fperson'], ['wikilhist', 'wikixhist', 'wikihist']],
  sport: [['fverein'], ['wikilsport', 'wikixsport', 'wikisport']],
  laender: [['fland'], ['fstadt'], ['fareal'], ['wikilgeo', 'wikixgeo', 'wikigeo']],
  natur: [['fberg', 'ffall'], ['ffluss'], ['fsee', 'finsel'], ['wikilnatur', 'wikixnatur', 'wiki']],
  technik: [['fbau'], ['fbruecke'], ['ffirma'], ['wikisize', 'wikiusers', 'wikiedits', 'wikipages']],
  himmel: [['fplanet', 'fdist'], ['daylen', 'sunhigh'], ['moon'], ['aurora', 'solarwind']],
  wetter: [['temp', 'feels', 'warmer', 'dayrange'], ['wind', 'gust', 'windier'], ['rain', 'cloud', 'humidity', 'rainsum'], ['pressure', 'aqi', 'uv', 'winddir'], ['wave', 'seatemp'], ['quake', 'quakemax']]
};
/* Höchstens eine Gründungsfrage je Duell */
const FOUNDING = { funi: 1, ffirma: 1, fverein: 1 };
/* Auf Schwer nicht: was jeder weiß, reines Raten oder Zahlen, die niemand einschätzen kann */
const NOT_HARD = { winddir: 1, wikisize: 1, wikiusers: 1, wikiedits: 1, wikipages: 1, wiki: 1, wikihist: 1, wikisport: 1, wikigeo: 1, wikixnatur: 1, wikixhist: 1, wikixsport: 1, wikixgeo: 1 };
function fits(tpl, level) {
  if (level === 'l' && NOT_HARD[tpl]) return false;
  return !FACTS[tpl] || pairsFor(tpl, level).length >= 3;
}
function claimFor(tpl, level, month) {
  if (FACTS[tpl]) return factPair(tpl, level);
  if (WIKI_TPL[tpl]) return wikiPair(tpl, level);
  return measureClaim(tpl, level, month);
}
function claimsV2(seed, level) {
  const lv = level === 's' || level === 'm' ? level : 'l', month = seed.charCodeAt(2) - 97;
  RNG = mulberry(hashStr(seed + ':' + lv));
  try {
    const out = [], names = Object.keys(THEMES2);
    let founding = false;
    while (out.length < 5) {
      const theme = names.splice(Math.floor(RNG() * names.length), 1)[0];
      const kinds = THEMES2[theme].map(function (list) { return list.filter(function (t) { return fits(t, lv) && !(founding && FOUNDING[t]); }); }).filter(function (list) { return list.length; });
      if (!kinds.length) continue;
      const tpl = pick(pick(kinds));
      /* Erdbeben nur selten: Es gibt wenige Varianten, und sie fühlen sich alle gleich an */
      if (/^quake/.test(tpl) && RNG() > 0.35) { names.push(theme); continue; }
      if (FOUNDING[tpl]) founding = true;
      out.push(claimFor(tpl, lv, month));
    }
    return out;
  } finally { RNG = null; }
}

/* ---------- Nichts, was gerade erst dran war ---------- */
/* Dieselbe Frage trotz anderer Grenze oder Reihenfolge: Bei Vergleichen zählt das Paar, bei Messfragen Sorte und Ort */
function claimKey(c) {
  if (c.x) return [c.x, c.y].sort().join('|');
  if (c.city2) return c.tpl + '|' + [c.city, c.city2].sort().join('|');
  return c.tpl.replace('quakemax', 'quake') + '|' + (c.city || '');
}
function kindOf(tpl) { return tpl === 'quakemax' ? 'quake' : FOUNDING[tpl] ? 'gruendung' : tpl; }
/* Neuer Startwert, dessen Fragen auf diesem Gerät möglichst noch nicht vorkamen. Der Link bleibt für beide derselbe. */
function newDuelSeed(level, tips) {
  const past = (tips || []).filter(function (t) { return t && t.claim; }).sort(function (a, b) { return a.ts - b.ts; });
  const seen = {}, same = {}, fresh = {}, kinds = {};
  past.forEach(function (t, i) { seen[claimKey(t.claim)] = (i + 1) / past.length; same[JSON.stringify(t.claim)] = 1; });
  past.slice(-30).forEach(function (t) { fresh[claimKey(t.claim)] = 1; });
  past.slice(-5).forEach(function (t) { kinds[kindOf(t.claim.tpl)] = 1; });
  /* Ist der Vorrat aufgebraucht, soll das Älteste wiederkommen: eben erst Gefragtes 1000, sonst 10 (lange her) bis 100 (kürzlich), wortgleich 5 mehr */
  const cost = function (c) {
    const k = claimKey(c);
    if (seen[k] === undefined) return 0;
    return (fresh[k] ? 1000 : 10 + Math.round(90 * Math.pow(seen[k], 3))) + (same[JSON.stringify(c)] ? 5 : 0);
  };
  const month = String.fromCharCode(97 + new Date().getUTCMonth());
  let best = '', low = Infinity;
  /* 80 Versuche wie bisher; nur wenn dann noch Bekanntes übrig ist, bis 320 weitersuchen */
  for (let i = 0; i < 320 && low > 0 && (i < 80 || low >= 10); i++) {
    const seed = '2v' + month + (Math.random().toString(36) + '000000').slice(2, 8);
    const score = claimsV2(seed, level).reduce(function (n, c) { return n + cost(c) + (kinds[kindOf(c.tpl)] ? 1 : 0); }, 0);
    if (score < low) { low = score; best = seed; }
  }
  return best;
}
