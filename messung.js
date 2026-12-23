/* global DP, FACTS, S, SEA, T, WIKISTAT, WIKI_TPL, cityById, factData, save, wikiDay */
/* Daumenprobe – Messung: Abruf der Live-Daten und Auswertung. Klassisches Skript, wird in der Reihenfolge aus index.html geladen und teilt sich den Gültigkeitsbereich mit den anderen Teilen. */
'use strict';

/* ---------- Messung ---------- */
function fetchJson(url) {
  const ctl = new AbortController();
  const timer = setTimeout(function () { ctl.abort(); }, 10000);
  return fetch(url, { signal: ctl.signal }).then(function (r) {
    if (!r.ok) throw new Error('http ' + r.status);
    return r.json();
  }).finally(function () { clearTimeout(timer); });
}
// Feste Wikidata-Werte (Höhen, Gründungsjahre, Geburtsjahre ...) ändern sich nicht: das ist Nachschlagen, nicht Messen
function isLookup(claim) { return !!(claim && FACTS[claim.tpl]); }
function mlabel(claim, key) {
  const t = T();
  return isLookup(claim) ? t['lookup_' + key] : t[key];
}
function getData(claim) {
  if (claim.tpl === 'iss' || claim.tpl === 'isssun' || claim.tpl === 'isseast') return fetchJson('https://api.wheretheiss.at/v1/satellites/25544');
  if (FACTS[claim.tpl]) return factData(claim);
  if (claim.tpl === 'solarwind') return fetchJson('https://services.swpc.noaa.gov/products/summary/solar-wind-speed.json');
  if (WIKISTAT[claim.tpl]) {
    const arts = function (code) {
      return fetchJson('https://' + code + '.wikipedia.org/w/api.php?action=query&meta=siteinfo&siprop=statistics&format=json&origin=*')
        .then(function (j) { return j && j.query && j.query.statistics && typeof j.query.statistics[WIKISTAT[claim.tpl]] === 'number' ? j.query.statistics[WIKISTAT[claim.tpl]] : null; });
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
  if (claim.tpl === 'tomorrow') url += '&daily=temperature_2m_max&past_days=' + betDays(claim) + '&forecast_days=2';
  else if (['uv', 'dayrange', 'rainsum', 'sunrise'].indexOf(claim.tpl) >= 0) url += '&daily=uv_index_max,temperature_2m_max,temperature_2m_min,precipitation_sum,sunrise&forecast_days=1';
  else url += '&current=temperature_2m,apparent_temperature,is_day,precipitation,wind_speed_10m,wind_gusts_10m,wind_direction_10m,pressure_msl,relative_humidity_2m,cloud_cover';
  return fetchJson(url);
}
/* So viele Tage zurück reicht der Abruf für eine alte Wette (ein Tag Reserve für andere Zeitzonen); mehr als 92 gibt Open-Meteo nicht her. */
const BET_MAX = 92;
function betAge(claim) { return Math.round((new Date(DP.dayKey() + 'T12:00') - new Date(claim.created + 'T12:00')) / 86400000); }
function betDays(claim) { return Math.min(BET_MAX, Math.max(5, betAge(claim) + 1)); }
function betTooOld(claim) { return betAge(claim) >= BET_MAX; }
function measure(claim) {
  return getData(claim).then(function (data) {
    const m = DP.measure[claim.tpl](claim, data);
    if (!m) throw new Error('no data');
    if (!DP.plausible(claim.tpl, m.shown)) throw new Error('implausible');
    return m;
  });
}
