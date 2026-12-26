/* global balanced, CAT_OF, cityById, DP, fetchJson, HARD:writable, I18N, MAKERS, pick, POOLS, RNG, S, save, SEA, SHARED_POOL, WIKI_THEMES, WIKI_TPL, wikiGroupOf, WIKISTAT */
/* Daumenprobe – Schätzfragen aus Wikidata, Wikipedia-Vergleiche und Ziehen einer neuen Behauptung. Klassisches Skript, wird in der Reihenfolge aus index.html geladen und teilt sich den Gültigkeitsbereich mit den anderen Teilen. */
'use strict';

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
/* Ungefähre Geburtsjahre, nur für die Mindestlücke beim Bilden der Frage; gewertet wird immer der Live-Wert aus Wikidata */
const PERSON_YEAR = { Albert_Einstein: 1879, Isaac_Newton: 1643, Leonardo_da_Vinci: 1452, Wolfgang_Amadeus_Mozart: 1756, Ludwig_van_Beethoven: 1770, Johann_Wolfgang_von_Goethe: 1749, Friedrich_Schiller: 1759, Johann_Sebastian_Bach: 1685, Marie_Curie: 1867, Mohandas_Karamchand_Gandhi: 1869, Napoleon_Bonaparte: 1769, Christoph_Kolumbus: 1451, Galileo_Galilei: 1564, Charles_Darwin: 1809, Nikola_Tesla: 1856, Thomas_Alva_Edison: 1847, Sigmund_Freud: 1856, Martin_Luther: 1483, Michelangelo: 1475, Rembrandt_van_Rijn: 1606, Vincent_van_Gogh: 1853, Pablo_Picasso: 1881, Walt_Disney: 1901, Charlie_Chaplin: 1889, Nelson_Mandela: 1918, Anne_Frank: 1929, Stephen_Hawking: 1942, Neil_Armstrong: 1930, Steve_Jobs: 1955, Elvis_Presley: 1935 };
Object.keys(FACTS).forEach(function (n) {
  CAT_OF[n] = FACTS[n].cat || 'geografie';
  MAKERS[n] = function () {
    if (RNG === null && pairsFor(n, S.level).length >= 3) return factPair(n, S.level);
    const g = RNG !== null ? FACTS[n].list : FACTS[n].list.filter(function (t) { return !(S.badFacts && S.badFacts[n + ':' + t]); }); /* gemeinsame Fragen bleiben für alle gleich */
    const x = pick(g); let y = pick(g);
    while (y === x) y = pick(g);
    /* Personen: mindestens 10 Jahre Abstand, damit streitige Geburtsjahre (Kalenderumstellung, unklare Quellen) nie die Wertung kippen */
    if (n === 'fperson') for (let i = 0; i < 40 && Math.abs(PERSON_YEAR[x] - PERSON_YEAR[y]) < 10; i++) { y = pick(g); while (y === x) y = pick(g); }
    return { tpl: n, x: x, y: y };
  };
});
/* freigeschaltet nach dem Selbsttest vom 01.12.2026 (111 von 113 Werten ok); Tagesfrage, Duell und Prüfung (SHARED_POOL) folgen, damit die Tagesfrage heute für alle gleich bleibt */
{ const easy = ['fberg', 'fland', 'fstadt', 'fplanet', 'finsel', 'fsee'];
  FACT_LIVE.forEach(function (n) { ['m', 'l'].concat(easy.indexOf(n) >= 0 ? ['s'] : []).forEach(function (k) { if (POOLS[k].indexOf(n) < 0) POOLS[k].push(n); }); }); }
MEAS_LIVE.forEach(function (n) { MEAS_LEVELS[n].split('').forEach(function (k) { if (POOLS[k].indexOf(n) < 0) POOLS[k].push(n); }); });
/* Tagesfrage, Duell und Prüfung: die neuen Typen erst ab dem 03.12.2026 (UTC), damit die heutige Tagesfrage für alle gleich bleibt */
if (Date.now() >= Date.UTC(2026, 11, 3)) FACT_LIVE.concat(MEAS_LIVE).forEach(function (n) { if (SHARED_POOL.indexOf(n) < 0) SHARED_POOL.push(n); });
/* Sprachfragen (Wikipedia-Statistik) ebenfalls erst ab dem 05.12.2026 (UTC) in den gemeinsamen Pool */
if (Date.now() >= Date.UTC(2026, 11, 5)) ['wikiusers', 'wikiedits', 'wikipages'].forEach(function (n) { if (SHARED_POOL.indexOf(n) < 0) SHARED_POOL.push(n); });
/* ISS-Fragen (Breite, Länge, Tag oder Nacht) sind reine Münzwürfe ohne Wissen dahinter: raus aus allen Stufen (oben) und ab dem 10.12.2026 (UTC) auch aus Tagesfrage, Duell und Prüfung, damit die heutige Tagesfrage für alle gleich bleibt */
if (Date.now() >= Date.UTC(2026, 11, 10)) ['iss', 'isssun', 'isseast'].forEach(function (n) { const i = SHARED_POOL.indexOf(n); if (i >= 0) SHARED_POOL.splice(i, 1); });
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
/* Wo Wikidata etwas anderes führt als gefragt ist, zählt die belegte Angabe (geprüft 26.12.2026). Gründung der Firma, nicht des Produkts oder Vorgängers: Adidas Handelsregister 18.08.1949 (company.adidas.com), The Coca-Cola Company 1892 (coca-cola.com), Netflix 29.08.1997 (Wikipedia). Fläche der Niederlande mit Gewässern (41.545 km², en.wikipedia „Geography of the Netherlands“), wie bei den anderen Ländern. Die Ziehung bleibt gleich, alte Duell-Links zeigen dieselben Fragen. */
const FACT_FIX = { ffirma: { Adidas: 1949, 'Coca-Cola': 1892, Netflix: 1997 }, fareal: { Niederlande: 41545 } };
[['de', 'ffirma', 'Stimmt, wenn die Firma „{X}“ früher gegründet wurde als „{Y}“. Es zählt die Firma, nicht ein Produkt oder ein Vorgänger. Gleichstand zählt als nein.', 'Gründungsjahr der Firma: „{X}“ {a}, „{Y}“ {b}. Quelle: Wikidata, bei Adidas, Coca-Cola und Netflix die Firmengeschichte.'],
  ['en', 'ffirma', 'True if the company “{X}” was founded earlier than “{Y}”. The company counts, not a product or a predecessor. A tie counts as false.', 'Company founded: “{X}” {a}, “{Y}” {b}. Source: Wikidata; company history for Adidas, Coca-Cola and Netflix.'],
  ['de', 'fareal', 'Stimmt, wenn „{X}“ eine größere Fläche hat als „{Y}“, Gewässer mitgezählt. Gleichstand zählt als nein.', 'Fläche: „{X}“ {a} km², „{Y}“ {b} km². Quelle: Wikidata, für die Niederlande die englische Wikipedia.'],
  ['en', 'fareal', 'True if “{X}” has a larger area than “{Y}”, water included. A tie counts as false.', 'Area: “{X}” {a} km², “{Y}” {b} km². Source: Wikidata; English Wikipedia for the Netherlands.']
].forEach(function (z) { I18N[z[0]].rules[z[1]] = z[2]; I18N[z[0]].measure_msg[z[1]] = z[3]; });
function factData(claim) {
  const f = FACTS[claim.tpl], fix = FACT_FIX[claim.tpl] || {};
  const bad = function (t) { S.badFacts = S.badFacts || {}; S.badFacts[claim.tpl + ':' + t] = 1; save(S); throw new Error('Kein Wert in Wikidata: ' + t); };
  return wdIds([claim.x, claim.y]).then(function (ids) {
    if (!ids[claim.x]) bad(claim.x);
    if (!ids[claim.y]) bad(claim.y);
    return Promise.all([claim.x, claim.y].map(function (t) { return fix[t] !== undefined ? Promise.resolve(fix[t] * f.div) : wdValue(ids[t], f); }));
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
const NOCITY = { wikisize: 1, wikiusers: 1, wikiedits: 1, wikipages: 1, isssun: 1, isseast: 1, solarwind: 1, iss: 1, quake: 1, quakemax: 1, moon: 1, aurora: 1 };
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
  /* Vergleiche, die hier schon einmal dran waren (egal in welcher Reihenfolge) */
  const pairs = {};
  S.tips.forEach(function (x) { if (x.claim && x.claim.x) pairs[claimKey(x.claim)] = 1; });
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
    if (!seen[JSON.stringify(c)] && !(c.x && pairs[claimKey(c)]) && (!c.city || recent.indexOf(c.city) < 0) && !(c.x && (titles.indexOf(c.x) >= 0 || titles.indexOf(c.y) >= 0))) break;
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
  if (WIKISTAT[c.tpl] && (WIKI_LANGS.indexOf(c.x) < 0 || WIKI_LANGS.indexOf(c.y) < 0 || c.x === c.y)) return false;
  if (c.tpl === 'solarwind' && !(c.S > 0 && c.S < 2000)) return false;
  if (WIKI_TPL[c.tpl] && (!wikiGroupOf(WIKI_TPL[c.tpl].theme, c.x, c.y) || c.x === c.y || (WIKI_TPL[c.tpl].mode === 'x' && [2, 3, 5].indexOf(c.F) < 0))) return false;
  if (FACTS[c.tpl] && (!knownTitle(c.tpl, c.x) || !knownTitle(c.tpl, c.y) || c.x === c.y)) return false;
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
  return { city: c ? c[lang] : '', city2: c2 ? c2[lang] : '', T: claim.T === undefined ? undefined : num(claim.T, lang, 0), W: claim.W, N: claim.N, A: claim.A, P: claim.P, H: claim.H, K: claim.K, R: claim.R, S: claim.S, F: claim.F,
    X: WIKISTAT[claim.tpl] ? WIKILANG[lang][claim.x] : claim.x ? String(claim.x).replace(/_\([^)]*\)/, '').replace(/_/g, ' ') : undefined, Y: WIKISTAT[claim.tpl] ? WIKILANG[lang][claim.y] : claim.y ? String(claim.y).replace(/_\([^)]*\)/, '').replace(/_/g, ' ') : undefined,
    M: claim.M === undefined ? undefined : num(claim.M, lang, 1), D: claim.D ? I18N[lang].dir[claim.D] : undefined };
}
/* Zahl und Einheit bleiben in einer Zeile („5 °C“) */
function kleben(s) { return s.replace(/(\d) (?=°C|%|km|mm|m\b|hPa|h\b)/g, '$1\u00a0'); }
function claimText(claim, lang) { return kleben(fill(I18N[lang].claims[claim.tpl], claimVars(claim, lang))); }
function ruleText(claim, lang) { return kleben(fill(I18N[lang].rules[claim.tpl], claimVars(claim, lang))); }
function num(v, lang, d) {
  return Number(v).toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB', { maximumFractionDigits: d === undefined ? 1 : d }).replace(/^-/, '−');
}
function measuredText(claim, shown, lang) {
  const t = I18N[lang];
  const vars = claimVars(claim, lang);
  if (claim.tpl === 'tomorrow') { vars.a = num(shown.today, lang); vars.b = num(shown.tomorrow, lang); }
  else if (claim.tpl === 'daylen' || claim.tpl === 'warmer' || claim.tpl === 'windier') { vars.a = num(shown.a, lang); vars.b = num(shown.b, lang); }
  else if (WIKI_TPL[claim.tpl] || WIKISTAT[claim.tpl]) { vars.a = num(shown.a, lang, 0); vars.b = num(shown.b, lang, 0); }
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
  return kleben(fill(t.measure_msg[claim.tpl], vars));
}
