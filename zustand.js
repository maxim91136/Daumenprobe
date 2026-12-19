/* global DAILY_LIMIT, DP, I18N, STORAGE_ID, measure, render */
/* Daumenprobe – Spielstand (Speicher) und Spielablauf. Klassisches Skript, wird in der Reihenfolge aus index.html geladen und teilt sich den Gültigkeitsbereich mit den anderen Teilen. */
'use strict';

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
const ui = { pasteOpen: false, exam: null, duel: null, duelEnd: null, invite: null, daily: null, view: 'home', claim: null, tip: null, conf: null, result: null, error: false, busy: false, msg: '' };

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

/* Antwortet die Datenquelle nach 4 Sekunden noch nicht, sagt der Hinweis es freundlich (Abbruch nach 10 Sekunden macht fetchJson). */
function slowHint() {
  const timer = setTimeout(function () { const el = document.getElementById('measuring'); if (el && ui.busy) el.textContent = T().slow; }, 4000);
  return timer;
}

function submitInstant() {
  ui.busy = true; ui.error = false; render();
  const slowTimer = slowHint();
  measure(ui.claim).then(function (m) {
    const rec = { id: newId(), claim: ui.claim, tip: ui.tip, conf: ui.conf, level: (ui.duel || ui.exam) ? 'l' : S.level, daily: ui.daily || undefined, duel: ui.duel ? ui.duel.seed : undefined, exam: ui.exam ? ui.exam.key : undefined, ts: Date.now(), resolved: false };
    if (S.free) rec.free = true;
    finishTip(rec, m);
    S.tips.push(rec); S.current = null; save(S);
    clearTimeout(slowTimer);
    ui.result = rec; ui.view = 'result'; ui.busy = false; render();
  }).catch(function () {
    clearTimeout(slowTimer);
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

/* Öffentliche Adresse zum Teilen: im Browser die eigene Seite, in der App (capacitor://localhost, file:// …) immer die Domain, damit der Link bei anderen aufgeht */
const PUBLIC_SITE = 'https://daumenprobe.com/';
function siteUrl(loc) {
  loc = loc || location;
  if (/^https?:$/.test(loc.protocol) && loc.hostname && loc.hostname !== 'localhost' && loc.hostname !== '127.0.0.1') return loc.origin + loc.pathname;
  return PUBLIC_SITE;
}
