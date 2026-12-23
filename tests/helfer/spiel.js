'use strict';
/* Startet das ganze Spiel wie im Browser: alle Skripte in der Reihenfolge aus index.html, ein kleiner DOM-Ersatz, feste Antworten statt Netz. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { Dokument } = require('./mini-dom.js');

const WURZEL = path.join(__dirname, '..', '..');
const lies = (f) => fs.readFileSync(path.join(WURZEL, f), 'utf8');
const SKRIPTE = [...lies('index.html').matchAll(/<script src="([\w-]+\.js)"><\/script>/g)].map((m) => m[1]).filter((f) => f !== 'mode.js' && f !== 'frisch.js');

/* Antworten der Datenquellen; werte überschreibt einzelne Messwerte */
function antwort(url, werte) {
  const u = new URL(url), w = Object.assign({ temperature_2m: 3.4, apparent_temperature: 1, is_day: 1, precipitation: 0.2, wind_speed_10m: 14, wind_gusts_10m: 31, wind_direction_10m: 240, pressure_msl: 1016, relative_humidity_2m: 81, cloud_cover: 75, european_aqi: 28, wave_height: 1.1, sea_surface_temperature: 16 }, werte);
  if (/open-meteo/.test(u.host)) {
    const tag = (i) => { const d = new Date(Date.now() + i * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const zurueck = Number(u.searchParams.get('past_days') || 0), vor = Number(u.searchParams.get('forecast_days') || 1), zeit = [];
    for (let i = -zurueck; i < vor; i++) zeit.push(tag(i));
    const ort = (k) => ({ current: Object.fromEntries(Object.entries(w).map(([n, v]) => [n, n === 'is_day' ? v : v - k])), daily: { time: zeit, temperature_2m_max: zeit.map((x, i) => 5 + i), temperature_2m_min: zeit.map(() => -2), uv_index_max: [2], precipitation_sum: [2.4], sunrise: [zeit[0] + 'T07:45'], daylight_duration: [28000 + k * 900] } });
    const n = u.searchParams.get('latitude').split(',').length;
    return n > 1 ? Array.from({ length: n }, (x, i) => ort(i)) : ort(0);
  }
  if (/usgs/.test(u.host)) return { features: Array.from({ length: 17 }, (x, i) => ({ properties: { mag: 4.5 + i / 20 } })) };
  if (/k-index/.test(url)) return [{ time_tag: '2026-12-22', Kp: 2.33 }];
  if (/solar-wind/.test(url)) return [{ time_tag: '2026-12-22', proton_speed: 431 }];
  if (/wheretheiss/.test(u.host)) return { latitude: 12.3, longitude: 40.1, visibility: 'daylight' };
  if (/pageviews/.test(url)) return { items: [{ views: 500 + url.length * 7 }] };
  if (/onthisday/.test(url)) return { events: [{ year: 1947, text: 'Ein neuer Radiosender geht zum ersten Mal auf Sendung und bringt Musik.' }, { year: 1888, text: 'In einer großen Stadt wird ein neues Museum für Technik eröffnet.' }, { year: 1968, text: 'Eine Raumsonde startet zum ersten Mal in Richtung Mond.' }] };
  if (/siteinfo/.test(url)) return { query: { statistics: { articles: 3e6 + u.host.charCodeAt(0), edits: 2e8 + u.host.charCodeAt(0), pages: 8e6 + u.host.charCodeAt(0), activeusers: 18000 + u.host.charCodeAt(0) } } };
  if (/wbgetentities/.test(url)) return { entities: Object.fromEntries(u.searchParams.get('titles').split('|').map((t, i) => ['Q' + (100 + i), { sitelinks: { dewiki: { title: t } } }])) };
  if (/wbgetclaims/.test(url)) {
    const p = u.searchParams.get('property'), n = Number(u.searchParams.get('entity').slice(1));
    const jahr = p === 'P571' || p === 'P569', wert = jahr ? { time: '+' + (1700 + n) + '-01-01T00:00:00Z', precision: 11 } : { amount: '+' + n * 10, unit: p === 'P1082' ? '1' : p === 'P2046' ? 'http://www.wikidata.org/entity/Q712226' : 'http://www.wikidata.org/entity/Q11573' };
    return { claims: { [p]: [{ rank: 'normal', mainsnak: { snaktype: 'value', datavalue: { type: jahr ? 'time' : 'quantity', value: wert } } }] } };
  }
  if (/pageprops/.test(url)) return { query: { pages: { 1: { title: 'Mond' }, '-1': { title: 'Fehlt', missing: '' }, 2: { title: 'Mehrdeutig', pageprops: { disambiguation: '' } } }, redirects: [{ from: 'A', to: 'B' }] } };
  return { query: { pages: { 1: { length: 1000 + url.length } } } };
}

/* o: stand (gespeicherter Spielstand), hash, werte, ausfall (Netz antwortet nicht), sprache, fenster (Zusatz für window), uhr (Zeitverschiebung in ms) */
function spiel(o = {}) {
  const speicher = {}, zeiten = { schub: o.uhr || 0 }, geteilt = [], abrufe = [], warten = [];
  if (o.stand) speicher['daumenprobe.v1'] = JSON.stringify(o.stand);
  const document = new Dokument(), html = lies('index.html');
  document.documentElement.innerHTML = '<head><meta name="theme-color" content=""></head><body><div id="app"></div><footer id="foot"></footer></body>';
  document.body = document.querySelector('body');
  class Uhr extends Date {
    constructor(...a) { if (a.length) super(...a); else super(Date.now() + zeiten.schub); }
    static now() { return Date.now() + zeiten.schub; }
  }
  const window = { addEventListener(art, f) { document.addEventListener('fenster-' + art, f); }, scrollTo() {}, innerWidth: 390, innerHeight: 844, matchMedia: () => ({ matches: true }), prompt() {} };
  Object.assign(window, o.fenster);
  const umgebung = {
    window, document, console, URL: Object.assign(function () {}, { createObjectURL: () => 'blob:x' }), Blob: function (teile) { umgebung.datei = teile.join(''); }, Date: Uhr,
    location: { protocol: 'https:', hostname: 'daumenprobe.com', origin: 'https://daumenprobe.com', pathname: '/', hash: o.hash || '' },
    history: { replaceState(a, b, c) { umgebung.location.hash = ''; umgebung.location.pathname = c; } },
    localStorage: { getItem: (k) => (k in speicher ? speicher[k] : null), setItem(k, v) { speicher[k] = String(v); } },
    navigator: Object.assign({ language: o.sprache || 'de-DE', maxTouchPoints: 0, userAgent: 'Test', clipboard: { writeText(t) { geteilt.push(t); return Promise.resolve(); } } }, o.navigator),
    fetch(url) { abrufe.push(url); return o.ausfall ? Promise.reject(new Error('aus')) : Promise.resolve({ ok: true, json: () => Promise.resolve(antwort(url, o.werte)) }); },
    AbortController, btoa, atob, escape, unescape, performance, requestAnimationFrame: (f) => f(1e9),
    setTimeout(f, ms) { warten.push(f); return setTimeout(() => {}, 0) && ms; }, clearTimeout() {}, setInterval(f) { umgebung.takt = f; return 1; }, clearInterval() { umgebung.takt = null; }
  };
  window.window = window;
  const kontext = vm.createContext(umgebung);
  SKRIPTE.forEach((f) => vm.runInContext(lies(f), kontext, { filename: path.join(WURZEL, f) }));
  const app = document.getElementById('app');
  const g = {
    kontext, document, app, geteilt, abrufe, zeiten, umgebung, html,
    lauf: (code) => vm.runInContext(code, kontext),
    get S() { return g.lauf('S'); }, get ui() { return g.lauf('ui'); },
    get text() { return app.textContent; },
    klick(sel) { const el = document.querySelector(/^[\w-]+$/.test(sel) ? '[data-act="' + sel + '"]' : sel); if (!el) throw new Error('Kein Knopf ' + sel + ' in Ansicht ' + g.ui.view + ': ' + g.text.slice(0, 200)); el.click(); return el; },
    hat: (sel) => !!document.querySelector(/^[\w-]+$/.test(sel) ? '[data-act="' + sel + '"]' : sel),
    regler(i) { const el = document.getElementById('sl'); el.value = i; el.dispatchEvent({ type: 'input' }); },
    async ruhe() { for (let i = 0; i < 12; i++) await new Promise((ok) => setImmediate(ok)); },
    async spaeter() { while (warten.length) { warten.splice(0).forEach((f) => f()); await g.ruhe(); } },
    async tippe(ja, stufe = 1) { g.klick('[data-act="tip"][data-v="' + (ja ? 1 : 0) + '"]'); g.regler(stufe); g.klick('measure'); await g.ruhe(); }
  };
  return g;
}
/* Spielstand mit n gemessenen Tipps (jeder dritte daneben), verteilt auf vergangene Tage */
function stand(n = 0, extra = {}) {
  const orte = ['berlin', 'rom', 'tokio', 'paris', 'kairo', 'madrid', 'london'], stufen = [50, 60, 70, 80, 90], tips = [];
  for (let i = 0; i < n; i++) {
    const hit = i % 3 !== 0, ts = Date.now() - (n - i) * 5 * 36e5 - 864e5;
    tips.push({ id: 'x' + i, claim: { tpl: 'temp', city: orte[i % 7], T: 5 }, tip: true, conf: stufen[i % 5], level: 'l', ts, measuredAt: ts, resolved: true, outcome: hit, shown: hit ? 9.1 : 2.2, pts: hit ? 6 : -8 });
  }
  return Object.assign({ v: 1, skin: 'night', exams: [], examActive: null, examDay: null, duels: {}, duelActive: null, level: 'l', scoreV: 3, lang: 'de', tips, reports: [], lastExport: Date.now(), draws: [], alm: { pts: 0, days: {} }, current: null, onbDone: true }, extra);
}
module.exports = { spiel, stand };
