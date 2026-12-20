/* global ALM_N, CITIES, DAILY_LIMIT, DP, S, T, almS, esc, fill, pctTxt, resolvedTips, todayCount, ui */
/* Daumenprobe – Ansichten: Startseite, Abzeichen, Frage und Ergebnis. Klassisches Skript, wird in der Reihenfolge aus index.html geladen und teilt sich den Gültigkeitsbereich mit den anderen Teilen. */
'use strict';

/* ---------- Ansichten ---------- */
const THEME_HEX = { home: '#070a1c', c0: '#070a1c', c1: '#070a1c', c2: '#070a1c', c3: '#070a1c', yes: '#070a1c', no: '#070a1c', hit: '#070a1c', miss: '#070a1c', wait: '#070a1c' };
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
/* Stufe des Spiels: im Duell die vom Einladenden gewählte (gilt für beide), in der Prüfung immer Schwer, sonst die eigene */
function lvl() {
  if (ui.duel) { const d = S.duels && S.duels[ui.duel.seed]; return d && STEPS[d.level] ? d.level : 'l'; }
  if (ui.exam) return 'l';
  return STEPS[S.level] ? S.level : 'l';
}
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
  timer: '<path d="M7 3h10M7 21h10M8 3c0 5 3 6 4 9-1 3-4 4-4 9M16 3c0 5-3 6-4 9 1 3 4 4 4 9"/>',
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
/* Stufe und Farbwelt: ganz oben auf der Startseite, damit man sofort sieht, auf welcher Stufe man spielt. Farbwelt nur als Farbpunkte, der Name steht in der Beschriftung. */
function settingsStrip() {
  const t = T(), ri = rankIndex();
  const levels = '<div class="levels lvlrow" role="group" aria-label="' + esc(t.lvl_title) + '"><span>' + esc(t.lvl_title) + '</span>' +
    ['s', 'm', 'l'].map(function (k) { return '<button class="chip" data-act="level" data-v="' + k + '" aria-pressed="' + (lvl() === k) + '">' + esc(t.lvl[k]) + '</button>'; }).join('') + '</div>';
  const skins = '<div class="levels skins" role="group" aria-label="' + esc(t.skin_title) + '"><span>' + esc(t.skin_title) + '</span>' + SKINS.map(function (k) {
    const ok = ri >= k[1], name = t.skins[k[0]];
    return '<button class="chip skin dot" data-act="skin" data-v="' + k[0] + '" aria-pressed="' + (activeSkin() === k[0]) + '" aria-label="' + esc(name) + '"' + (ok ? ' title="' + esc(name) + '"' : ' disabled title="' + esc(fill(t.skin_locked, { r: t.ranks[k[1]] })) + '"') + '>' +
      '<i style="background:' + k[2] + '"></i>' + (ok ? '' : ico('lock')) + '</button>';
  }).join('') + '</div>';
  const next = SKINS.filter(function (k) { return ri < k[1]; })[0];
  const nextLine = next ? '<p class="skinnext"><i style="background:' + next[2] + '"></i>' + esc(fill(t.skin_next, { s: t.skins[next[0]], r: t.ranks[next[1]] })) + '</p>' : '';
  return '<div class="setstrip">' + levels + skins + nextLine + '</div>';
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
function header() { return '<header class="home-top">' + THUMB + '<h1 class="mark">' + esc(T().title) + '</h1></header>'; }
function topbar() {
  if (S.free) return '<header class="top"><span class="freetag">' + esc(T().free_title) + '</span></header>';
  const n = Math.min(DAILY_LIMIT, todayCount());
  let d = '<div class="dots" role="img" aria-label="' + n + ' / ' + DAILY_LIMIT + '">';
  for (let i = 0; i < DAILY_LIMIT; i++) d += '<i class="' + (i < n ? 'on' : '') + '"></i>';
  return '<header class="top">' + d + '</div>' + levelPill() + '</header>';
}

/* Zeigt in der Frage, auf welcher Stufe gespielt wird (Duell und Prüfung immer schwer) */
function levelPill() {
  const k = ui.view === 'duelend' && S.duels[ui.duelEnd] ? (S.duels[ui.duelEnd].level || 'l') : lvl();
  return '<span class="lvlpill lvl-' + k + '">' + esc(T().lvl[k]) + '</span>';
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
    const label = w ? w : pctTxt(c) + (c === 50 ? ' (' + t.conf50 + ')' : c === 100 ? ' (' + t.conf100 + ')' : '');
    h += '<tr><td>' + esc(label) + '</td><td class="hit">' + signed(DP.points(true, c, true, lvl())) + '</td><td class="miss">' + signed(DP.points(true, c, false, lvl())) + '</td></tr>';
  });
  h += '</tbody></table><p class="small">' + esc(t.rules_foot) + '</p><ul class="howto more">' + t.rules_more.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul></details>';
  return h;
}
