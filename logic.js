/* Daumenprobe: reine Spiellogik ohne Browser-Abhängigkeit (testbar mit Node). */
(function (root) {
  'use strict';
  const L = {};

  /* Wahrscheinlichkeit, die der Tipp auf „stimmt" legt. conf = Sicherheit in Prozent (50 bis 100). */
  L.probYes = function (tip, conf) {
    return tip ? conf / 100 : 1 - conf / 100;
  };

  /* Spielpunkte (nie Geld), streng und ehrlich. Pro Stufe der Sicherheit gibt es klar abgestufte Punkte:
     Sicherheit  50  60  70  80  90  100
     Treffer     +5  +6  +7  +8  +9  +10
     Daneben     -5  -6  -8  -11 -17 -30
     Treffer wachsen gleichmäßig, die Strafe wächst von Stufe zu Stufe schneller (logarithmische Regel,
     bis 90 % im Kern ehrlich, bei 100 % gedeckelt). Münzwerfen bringt im Schnitt 0 oder weniger. Wer seine
     Sicherheit ehrlich einschätzt, steht auf Dauer am besten da. Zwischenwerte (75 %) werden gerade verbunden.
     level: Schwierigkeit zählt. 'l' (schwer, Standard) volle Punkte. 'm' (mittel) Treffer drei Viertel, Daneben sechs Zehntel (so lohnt sich ehrliches Melden auch hier).
     's' (leicht) die Hälfte, Daneben kostet nichts. */
  const HIT = { 50: 5, 60: 6, 70: 7, 80: 8, 90: 9, 100: 10 };
  const MISS = { 50: -5, 60: -6, 70: -8, 80: -11, 90: -17, 100: -30 };
  function tab(T, conf) {
    const c = Math.min(100, Math.max(50, conf));
    const lo = Math.floor(c / 10) * 10;
    if (lo >= 100) return T[100];
    return T[lo] + (T[lo + 10] - T[lo]) * (c - lo) / 10;
  }
  L.points = function (tip, conf, outcome, level) {
    const isHit = L.isHit(tip, outcome);
    const raw = Math.round(isHit ? tab(HIT, conf) : tab(MISS, conf));
    if (level === 's') return isHit ? Math.round(raw * 0.5) : 0;
    if (level === 'm') return isHit ? Math.round(raw * 0.75) : Math.round(raw * 0.6);
    return raw;
  };

  /* Höchststand der Punkte (nie unter 0): Rang richtet sich danach, damit man beim Abrutschen nichts verliert. */
  L.peak = function (tips) {
    const list = (tips || []).filter(function (t) { return t && t.resolved; }).slice().sort(function (a, b) { return (a.measuredAt || a.ts || 0) - (b.measuredAt || b.ts || 0); });
    let sum = 0, mx = 0;
    list.forEach(function (t) { sum += t.pts || 0; if (sum > mx) mx = sum; });
    if (list.length >= 10 && mx < 10) mx = 10; /* wer 10 Tipps hinter sich hat, ist kein Neuling mehr */
    return mx;
  };

  /* Beleuchteter Anteil des Mondes (0 bis 1) aus Elongation und Anomalien von Mond und Sonne, mit den größten Störgliedern (Näherung nach Meeus, unter 1 Prozentpunkt genau). */
  L.moonIllum = function (ms) {
    const rad = Math.PI / 180, c = (ms / 86400000 + 2440587.5 - 2451545) / 36525;
    const D = (297.8501921 + 445267.1114034 * c) * rad, S = (357.5291092 + 35999.0502909 * c) * rad, M = (134.9633964 + 477198.8675055 * c) * rad;
    const i = 180 - D / rad - 6.289 * Math.sin(M) + 2.1 * Math.sin(S) - 1.274 * Math.sin(2 * D - M) - 0.658 * Math.sin(2 * D) - 0.214 * Math.sin(2 * M) - 0.11 * Math.sin(D);
    return (1 + Math.cos(i * rad)) / 2;
  };
  /* Höhe der Sonne über dem Horizont in Grad (Näherung nach NOAA, auf etwa ein Grad genau). */
  L.sunElevation = function (lat, lon, ms) {
    const rad = Math.PI / 180;
    const n = ms / 86400000 + 2440587.5 - 2451545.0;
    const L0 = (280.46 + 0.9856474 * n) % 360;
    const g = ((357.528 + 0.9856003 * n) % 360) * rad;
    const lam = (L0 + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * rad;
    const eps = (23.439 - 0.0000004 * n) * rad;
    const decl = Math.asin(Math.sin(eps) * Math.sin(lam));
    const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) / rad;
    const gmst = (280.46061837 + 360.98564736629 * n) % 360;
    const ha = (gmst + lon - ra) * rad;
    const la = lat * rad;
    return Math.asin(Math.sin(la) * Math.sin(decl) + Math.cos(la) * Math.cos(decl) * Math.cos(ha)) / rad;
  };
  const SECTORS = { N: [315, 45], E: [45, 135], S: [135, 225], W: [225, 315] };
  L.inSector = function (deg, key) {
    const s = SECTORS[key];
    const d = ((deg % 360) + 360) % 360;
    return s[0] > s[1] ? (d >= s[0] || d < s[1]) : (d >= s[0] && d < s[1]);
  };

  L.isHit = function (tip, outcome) {
    return Boolean(tip) === Boolean(outcome);
  };

  const BINS = [[50, 59], [60, 69], [70, 79], [80, 89], [90, 100]];
  L.BINS = BINS;

  /* results: Liste aufgelöster Tipps mit {tip, conf, outcome, pts}. */
  L.stats = function (results) {
    const done = results.filter(function (r) { return typeof r.outcome === 'boolean'; });
    const total = done.length;
    const hits = done.filter(function (r) { return L.isHit(r.tip, r.outcome); }).length;
    const pts = done.reduce(function (s, r) { return s + (r.pts || 0); }, 0);
    const buckets = BINS.map(function (b) {
      const inBin = done.filter(function (r) { return r.conf >= b[0] && r.conf <= b[1]; });
      const n = inBin.length;
      const avgConf = n ? inBin.reduce(function (s, r) { return s + r.conf; }, 0) / n / 100 : null;
      const hitRate = n ? inBin.filter(function (r) { return L.isHit(r.tip, r.outcome); }).length / n : null;
      return { range: b, n: n, avgConf: avgConf, hitRate: hitRate };
    });
    let calibration = null;
    if (total >= 5) {
      let weighted = 0;
      buckets.forEach(function (b) {
        if (b.n) weighted += b.n * Math.abs(b.avgConf - b.hitRate);
      });
      const miscal = weighted / total;
      calibration = Math.max(0, Math.min(100, Math.round(100 * (1 - 2 * miscal))));
    }
    return {
      total: total,
      hits: hits,
      hitRate: total ? hits / total : null,
      pts: pts,
      buckets: buckets,
      calibration: calibration
    };
  };

  /* Lokales Datum als JJJJ-MM-TT. */
  L.dayKey = function (d) {
    const dt = d || new Date();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return dt.getFullYear() + '-' + m + '-' + day;
  };

  L.addDays = function (key, n) {
    const p = key.split('-').map(Number);
    const d = new Date(p[0], p[1] - 1, p[2] + n);
    return L.dayKey(d);
  };

  /* Messregeln: nehmen Messdaten und geben {outcome, shown} zurück oder null, wenn Daten fehlen. */
  L.measure = {
    temp: function (claim, data) {
      const t = data && data.current && data.current.temperature_2m;
      if (typeof t !== 'number') return null;
      return { outcome: t > claim.T, shown: t };
    },
    isday: function (claim, data) {
      const v = data && data.current && data.current.is_day;
      if (typeof v !== 'number') return null;
      return { outcome: v === 1, shown: v };
    },
    rain: function (claim, data) {
      const v = data && data.current && data.current.precipitation;
      if (typeof v !== 'number') return null;
      return { outcome: v > 0, shown: v };
    },
    wind: function (claim, data) {
      const v = data && data.current && data.current.wind_speed_10m;
      if (typeof v !== 'number') return null;
      return { outcome: v > claim.W, shown: v };
    },
    iss: function (claim, data) {
      const v = data && data.latitude;
      if (typeof v !== 'number') return null;
      return { outcome: v > 0, shown: v };
    },
    quake: function (claim, data) {
      const f = data && data.features;
      if (!Array.isArray(f)) return null;
      return { outcome: f.length > claim.N, shown: f.length };
    },
    quakemax: function (claim, data) {
      const f = data && data.features;
      if (!Array.isArray(f)) return null;
      let mx = 0;
      f.forEach(function (x) { const m = x && x.properties && x.properties.mag; if (typeof m === 'number' && m > mx) mx = m; });
      if (!mx) return null;
      return { outcome: mx >= claim.M, shown: mx };
    },
    aqi: function (claim, data) {
      const v = data && data.current && data.current.european_aqi;
      if (typeof v !== 'number') return null;
      return { outcome: v < claim.A, shown: v };
    },
    winddir: function (claim, data) {
      const v = data && data.current && data.current.wind_direction_10m;
      if (typeof v !== 'number') return null;
      return { outcome: L.inSector(v, claim.D), shown: v };
    },
    daylen: function (claim, data) {
      const a = data && data[0] && data[0].daily && data[0].daily.daylight_duration && data[0].daily.daylight_duration[0];
      const b = data && data[1] && data[1].daily && data[1].daily.daylight_duration && data[1].daily.daylight_duration[0];
      if (typeof a !== 'number' || typeof b !== 'number') return null;
      return { outcome: a > b, shown: { a: a / 3600, b: b / 3600 } };
    },
    pressure: function (claim, data) {
      const v = data && data.current && data.current.pressure_msl;
      if (typeof v !== 'number') return null;
      return { outcome: v > claim.P, shown: v };
    },
    humidity: function (claim, data) {
      const v = data && data.current && data.current.relative_humidity_2m;
      if (typeof v !== 'number') return null;
      return { outcome: v > claim.H, shown: v };
    },
    cloud: function (claim, data) {
      const v = data && data.current && data.current.cloud_cover;
      if (typeof v !== 'number') return null;
      return { outcome: v > 50, shown: v };
    },
    warmer: function (claim, data) {
      const a = data && data[0] && data[0].current && data[0].current.temperature_2m;
      const b = data && data[1] && data[1].current && data[1].current.temperature_2m;
      if (typeof a !== 'number' || typeof b !== 'number') return null;
      return { outcome: a > b, shown: { a: a, b: b } };
    },
    feels: function (claim, data) {
      const v = data && data.current && data.current.apparent_temperature;
      if (typeof v !== 'number') return null;
      return { outcome: v > claim.T, shown: v };
    },
    gust: function (claim, data) {
      const v = data && data.current && data.current.wind_gusts_10m;
      if (typeof v !== 'number') return null;
      return { outcome: v > claim.W, shown: v };
    },
    uv: function (claim, data) {
      const v = data && data.daily && data.daily.uv_index_max && data.daily.uv_index_max[0];
      if (typeof v !== 'number') return null;
      return { outcome: v > claim.K, shown: v };
    },
    dayrange: function (claim, data) {
      const d = data && data.daily;
      const hi = d && d.temperature_2m_max && d.temperature_2m_max[0], lo = d && d.temperature_2m_min && d.temperature_2m_min[0];
      if (typeof hi !== 'number' || typeof lo !== 'number') return null;
      return { outcome: hi - lo > claim.R, shown: hi - lo };
    },
    rainsum: function (claim, data) {
      const v = data && data.daily && data.daily.precipitation_sum && data.daily.precipitation_sum[0];
      if (typeof v !== 'number') return null;
      return { outcome: v > claim.N, shown: v };
    },
    sunrise: function (claim, data) {
      const t = data && data.daily && data.daily.sunrise && data.daily.sunrise[0];
      const m = typeof t === 'string' ? /T(\d{2}):(\d{2})/.exec(t) : null;
      if (!m) return null;
      const mins = Number(m[1]) * 60 + Number(m[2]);
      return { outcome: mins < claim.H * 60, shown: mins };
    },
    wave: function (claim, data) {
      const v = data && data.current && data.current.wave_height;
      if (typeof v !== 'number') return null;
      return { outcome: v > claim.M, shown: v };
    },
    seatemp: function (claim, data) {
      const v = data && data.current && data.current.sea_surface_temperature;
      if (typeof v !== 'number') return null;
      return { outcome: v > claim.T, shown: v };
    },
    windier: function (claim, data) {
      const a = data && data[0] && data[0].current && data[0].current.wind_speed_10m;
      const b = data && data[1] && data[1].current && data[1].current.wind_speed_10m;
      if (typeof a !== 'number' || typeof b !== 'number') return null;
      return { outcome: a > b, shown: { a: a, b: b } };
    },
    sunhigh: function (claim, data) {
      if (!data || typeof data.now !== 'number' || !data.a || !data.b) return null;
      const a = L.sunElevation(data.a.lat, data.a.lon, data.now);
      const b = L.sunElevation(data.b.lat, data.b.lon, data.now);
      return { outcome: a > b, shown: { a: a, b: b } };
    },
    clock: function (claim, data) {
      if (!data || typeof data.hour !== 'number' || typeof data.minute !== 'number') return null;
      const mins = data.hour * 60 + data.minute;
      return { outcome: mins > claim.H * 60, shown: mins };
    },
    isssun: function (claim, data) {
      const v = data && data.visibility;
      if (typeof v !== 'string' || !v) return null;
      return { outcome: v === 'daylight' || v === 'visible', shown: v };
    },
    isseast: function (claim, data) {
      const v = data && data.longitude;
      if (typeof v !== 'number' || !isFinite(v)) return null;
      return { outcome: v > 0, shown: v };
    },
    solarwind: function (claim, data) {
      /* NOAA SWPC: Tabelle mit Kopfzeile oder Liste von Objekten; wir brauchen die jüngste Geschwindigkeit. */
      if (!Array.isArray(data) || data.length < 1) return null;
      let rows;
      if (Array.isArray(data[0])) {
        const head = data[0].map(function (h) { return String(h).toLowerCase(); });
        const si = head.findIndex(function (h) { return h === 'speed' || h === 'proton_speed'; }), ti = head.findIndex(function (h) { return /time/.test(h); });
        if (si < 0) return null;
        rows = data.slice(1).map(function (r) { return { t: ti >= 0 ? String(r[ti]) : '', v: Number(r[si]) }; });
      } else {
        rows = data.map(function (o) { return { t: o && o.time_tag ? String(o.time_tag) : '', v: o ? Number(o.speed != null ? o.speed : o.proton_speed) : NaN }; });
      }
      rows = rows.filter(function (r) { return isFinite(r.v) && r.v > 0; });
      if (!rows.length) return null;
      rows.sort(function (a, b) { return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; });
      const v = rows[rows.length - 1].v;
      return { outcome: v > claim.S, shown: v };
    },
    wikisize: function (claim, data) {
      if (!data || typeof data.a !== 'number' || typeof data.b !== 'number' || !isFinite(data.a) || !isFinite(data.b)) return null;
      return { outcome: data.a > data.b, shown: { a: data.a, b: data.b } };
    },
    wiki: function (claim, data) {
      if (!data || typeof data.a !== 'number' || typeof data.b !== 'number' || !isFinite(data.a) || !isFinite(data.b)) return null;
      return { outcome: data.a > data.b, shown: { a: data.a, b: data.b } };
    },
    aurora: function (claim, data) {
      /* NOAA SWPC: altes Format = erste Zeile Spaltennamen, neues Format = Liste von Objekten mit time_tag. Beides lesen. */
      if (!Array.isArray(data) || data.length < 1) return null;
      let rows = [];
      if (Array.isArray(data[0])) {
        const head = data[0].map(function (h) { return String(h); });
        const ki = head.findIndex(function (h) { return /^kp/i.test(h) && !/frac/i.test(h); });
        const ti = head.findIndex(function (h) { return /time/i.test(h); });
        if (ki < 0) return null;
        rows = data.slice(1).map(function (r) { return { t: ti >= 0 ? String(r[ti]) : '', v: Number(r[ki]) }; });
      } else {
        rows = data.map(function (o) {
          if (!o || typeof o !== 'object') return { t: '', v: NaN };
          const k = Object.keys(o).find(function (x) { return /^kp/i.test(x) && !/frac/i.test(x); });
          return { t: String(o.time_tag || ''), v: k === undefined ? NaN : Number(o[k]) };
        });
      }
      rows = rows.filter(function (r) { return isFinite(r.v); });
      if (!rows.length) return null;
      rows.sort(function (a, b) { return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; });
      const kp = rows[rows.length - 1].v;
      return { outcome: kp > claim.K, shown: kp };
    },
    moon: function (claim, data) {
      const now = data && data.now;
      if (typeof now !== 'number') return null;
      const f = L.moonIllum(now);
      return { outcome: f > 0.5, shown: Math.round(f * 1000) / 10 };
    },
    tomorrow: function (claim, data) {
      const dl = data && data.daily;
      if (!dl || !Array.isArray(dl.time) || !Array.isArray(dl.temperature_2m_max)) return null;
      const i0 = dl.time.indexOf(claim.created);
      const i1 = dl.time.indexOf(claim.due);
      const a = dl.temperature_2m_max[i0];
      const b = dl.temperature_2m_max[i1];
      if (i0 < 0 || i1 < 0 || typeof a !== 'number' || typeof b !== 'number') return null;
      return { outcome: b > a, shown: { today: a, tomorrow: b } };
    }
  };
  /* Wikipedia-Vergleiche: Aufrufe (wiki…), Verhältnis (wikix…), Länge (wikil…) je Thema natur, hist, sport, geo */
  ['wikihist', 'wikisport', 'wikigeo', 'wikilnatur', 'wikilhist', 'wikilsport', 'wikilgeo'].forEach(function (n) { L.measure[n] = L.measure.wiki; });
  ['wikixnatur', 'wikixhist', 'wikixsport', 'wikixgeo'].forEach(function (n) {
    L.measure[n] = function (claim, data) {
      if (!data || typeof data.a !== 'number' || typeof data.b !== 'number' || !isFinite(data.a) || !isFinite(data.b) || !(claim.F > 0)) return null;
      return { outcome: data.a > claim.F * data.b, shown: { a: data.a, b: data.b } };
    };
  });

  /* Sicherungsdatei: prüft und führt Spielstände zusammen (ohne Doppelte). */
  /* Wikidata: besten Zahlenwert einer Eigenschaft lesen. claims = Liste der Aussagen zu dieser Eigenschaft.
     Bevorzugter Rang zuerst, sonst die Aussage mit dem jüngsten Stichtag (P585), sonst die erste. Längen und Höhen in Metern. */
  /* Einheiten je Art (Faktor in die Grundeinheit): len = Meter, mass = Kilogramm, speed = km/h, area = km². */
  const FACT_UNITS = {
    len: { Q11573: 1, Q828224: 1000, Q174728: 0.01, Q3710: 0.3048, Q253276: 1609.344, Q1811: 149597870700, Q531: 9460730472580800 },
    mass: { Q11570: 1, Q41803: 0.001, Q191118: 1000, Q100995: 0.45359237 },
    speed: { Q180154: 1, Q182429: 3.6, Q128822: 1.852, Q211256: 1.609344 },
    area: { Q712226: 1, Q25343: 1e-6, Q35852: 0.01, Q232291: 2.589988 }
  };
  /* Jahreszahl aus einer Wikidata-Zeitangabe ("+1889-03-31T00:00:00Z"); vor Christus negativ; nur bei mindestens jahrgenauer Angabe. */
  function factYear(v) {
    const t = v && typeof v.time === 'string' ? v.time : '';
    const m = /^([+-])(\d{1,})-/.exec(t);
    if (!m || !(Number(v.precision) >= 9)) return null;
    const y = Number(m[2]) * (m[1] === '-' ? -1 : 1);
    return isFinite(y) ? y : null;
  }
  L.factValue = function (claims, kind) {
    if (!Array.isArray(claims)) return null;
    const type = kind === 'year' ? 'time' : 'quantity';
    const ok = claims.filter(function (c) {
      return c && c.rank !== 'deprecated' && c.mainsnak && c.mainsnak.snaktype === 'value' && c.mainsnak.datavalue && c.mainsnak.datavalue.type === type;
    });
    if (!ok.length) return null;
    const pref = ok.filter(function (c) { return c.rank === 'preferred'; });
    const pool = pref.length ? pref : ok;
    if (kind === 'year') {
      for (let i = 0; i < pool.length; i++) { const y = factYear(pool[i].mainsnak.datavalue.value); if (y !== null) return y; }
      return null;
    }
    const when = function (c) {
      const q = c.qualifiers && c.qualifiers.P585 && c.qualifiers.P585[0];
      const t = q && q.datavalue && q.datavalue.value && q.datavalue.value.time;
      return typeof t === 'string' ? t.replace(/^\+/, '') : '';
    };
    let best = pool[0];
    pool.forEach(function (c) { if (when(c) > when(best)) best = c; });
    const v = best.mainsnak.datavalue.value;
    const n = Number(v.amount);
    if (!isFinite(n) || n <= 0) return null;
    if (kind === 'count') return String(v.unit) === '1' ? n : null;
    const table = FACT_UNITS[kind === 'len' || kind === 'mass' || kind === 'speed' || kind === 'area' ? kind : 'len'];
    const u = String(v.unit || '').split('/').pop();
    return table[u] ? n * table[u] : null;
  };
  /* Vergleich zweier Wikidata-Werte: gt = X größer als Y, lt = X kleiner als Y (früher, älter). Gleichstand zählt als nein. */
  ['wikiusers', 'wikiedits', 'wikipages'].forEach(function (n) { L.measure[n] = L.measure.wikisize; });
  const FACT_CMP = { fberg: 'gt', fbau: 'gt', ffluss: 'gt', fland: 'gt', fstadt: 'gt', fsee: 'gt', finsel: 'gt', fareal: 'gt', fplanet: 'gt', fdist: 'gt', fbruecke: 'gt', ffall: 'gt', funi: 'lt', ffirma: 'lt', fverein: 'lt', fperson: 'lt' };
  Object.keys(FACT_CMP).forEach(function (n) {
    L.measure[n] = function (claim, data) {
      const year = FACT_CMP[n] === 'lt';
      if (!data || typeof data.a !== 'number' || typeof data.b !== 'number' || !isFinite(data.a) || !isFinite(data.b) || (!year && (data.a <= 0 || data.b <= 0))) return null;
      return { outcome: FACT_CMP[n] === 'gt' ? data.a > data.b : data.a < data.b, shown: { a: data.a, b: data.b } };
    };
  });

  /* Plausibilitätsgrenzen für Messwerte: eine Quelle, die Unsinn liefert (zum Beispiel 9999 Grad), zählt als Ausfall, nicht als Ergebnis. */
  const PLAUSIBLE = {
    temp: [-90, 60], feels: [-100, 70], warmer: [-90, 60], tomorrow: [-90, 60], rain: [0, 1000], wind: [0, 400], gust: [0, 500], windier: [0, 400], winddir: [0, 360],
    pressure: [850, 1090], humidity: [0, 100], cloud: [0, 100], aqi: [0, 1000], uv: [0, 25], dayrange: [0, 70], rainsum: [0, 1500], sunrise: [0, 1439], wave: [0, 40], seatemp: [-3, 40],
    daylen: [0, 24], quakemax: [0, 10], aurora: [0, 9], solarwind: [0, 3000], moon: [0, 100], iss: [-90, 90], isseast: [-180, 180]
  };
  L.plausible = function (tpl, shown) {
    const r = PLAUSIBLE[tpl];
    if (!r) return true;
    if (typeof shown !== 'number' && !(shown && typeof shown === 'object')) return false;
    const vals = typeof shown === 'number' ? [shown] : Object.keys(shown).map(function (k) { return shown[k]; });
    return vals.every(function (v) { return typeof v === 'number' && isFinite(v) && v >= r[0] && v <= r[1]; });
  };

  L.mergeState = function (current, incoming) {
    if (!incoming || typeof incoming !== 'object' || !Array.isArray(incoming.tips)) {
      throw new Error('Ungültige Sicherung');
    }
    const byId = {};
    current.tips.forEach(function (t) { byId[t.id] = t; });
    incoming.tips.forEach(function (t) {
      if (!t || typeof t.id !== 'string' || typeof t.tip !== 'boolean' || typeof t.conf !== 'number') return;
      const known = byId[t.id];
      if (!known || (!known.resolved && t.resolved)) byId[t.id] = t;
    });
    const tips = Object.keys(byId).map(function (k) { return byId[k]; })
      .sort(function (a, b) { return a.ts - b.ts; });
    return Object.assign({}, current, { tips: tips });
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = L;
  else root.DP = L;
})(typeof window !== 'undefined' ? window : this);
