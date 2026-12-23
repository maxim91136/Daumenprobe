/* global DAILY_LIMIT, DP, I18N, STORAGE_ID, fill, ico, isLater, lvl, measure, render, steps */
/* Daumenprobe – Spielstand (Speicher) und Spielablauf. Klassisches Skript, wird in der Reihenfolge aus index.html geladen und teilt sich den Gültigkeitsbereich mit den anderen Teilen. */
'use strict';

/* ---------- Speicher ---------- */
let memory = null;
/* Einmalig: alte Tipps nach der neuen Punktetabelle umrechnen (Punkte-Version 2). */
function rescore(st, raw) {
  if (raw && raw.scoreV >= 3) return;
  st.tips.forEach(function (t) {
    if (t && t.resolved && !t.noTip && typeof t.pts === 'number' && typeof t.conf === 'number') t.pts = t.free ? 0 : DP.points(t.tip, t.conf, t.outcome, t.level || 'l');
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
function resolvedTips() { return S.tips.filter(function (t) { return t.resolved && !t.noTip; }); }
function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

/* ---------- Ablauf ---------- */
/* Jede Behauptung beginnt hier: alles von der vorigen zurücksetzen. mode = { daily, duel, exam } oder nichts. */
function openClaim(claim, mode) {
  const m = mode || {};
  ui.claim = claim; ui.tip = null; ui.conf = null; ui.error = false; ui.busy = false; ui.msg = '';
  ui.daily = m.daily || null; ui.duel = m.duel || null; ui.exam = m.exam || null;
  ui.answerSecs = null; ui.noTip = false; ui.timedOut = false; ui.view = 'tip';
}
function finishTip(rec, m) {
  rec.resolved = true;
  rec.outcome = m.outcome;
  rec.shown = m.shown;
  if (rec.noTip) rec.tip = !m.outcome; /* Zeit abgelaufen ohne Tipp: zählt als daneben, aber 0 Punkte */
  rec.pts = rec.noTip ? 0 : DP.points(rec.tip, rec.conf, m.outcome, rec.level);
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

/* ---------- Zeit: hart im Duell und in der Tagesfrage (20 s), sonst nur eine stille Sanduhr ---------- */
const TIMER_SECS = 20;
let timerIv = null;
function timerKey() {
  if (ui.practice || !ui.claim) return null;
  if (ui.duel) return 'duel:' + ui.duel.seed + ':' + ui.duel.i;
  if (ui.daily) return 'daily:' + ui.daily;
  return null;
}
/* Beginn der Antwortzeit. Hart: im Spielstand, damit Neuladen oder Verlassen die Uhr nicht anhält. Weich: nur für diese Behauptung. */
function timerStart() {
  const k = timerKey();
  if (k) { if (!S.timer || S.timer.key !== k) { S.timer = { key: k, start: Date.now() }; save(S); } return S.timer.start; }
  if (ui.softFor !== ui.claim) { ui.softFor = ui.claim; ui.softStart = Date.now(); }
  return ui.softStart;
}
function timerSecs() { return Math.max(0, Math.round((Date.now() - timerStart()) / 1000)); }
/* Läuft die Uhr? Nach einer ausgefallenen Messung nicht: Die Antwort steht schon, nur die Quelle fehlt. */
function timerRuns() { return !ui.error && (ui.view === 'tip' || ui.view === 'conf'); }
function timerHtml() {
  if (!timerRuns()) return '';
  const t = T(), hard = !!timerKey();
  timerStart();
  if (!hard) return '<div class="timer soft" id="tmr" aria-hidden="true"><span class="glass">' + ico('timer') + '</span><b id="tmrn">0</b><small>s</small></div>';
  return '<div class="timer hard" id="tmr" role="timer" aria-label="' + esc(t.timer_label) + '"><i id="tmrbar"></i><b id="tmrn">' + TIMER_SECS + '</b><small>s</small></div>' +
    '<p class="sr" id="tmrsr" role="status" aria-live="polite"></p>';
}
function timerTick() {
  if (!timerRuns() || ui.busy || !ui.claim) { timerStop(); return; }
  const n = document.getElementById('tmrn'), hard = !!timerKey();
  if (!hard) { if (n) n.textContent = String(timerSecs()); return; }
  const left = Math.max(0, TIMER_SECS * 1000 - (Date.now() - timerStart()));
  const sec = Math.ceil(left / 1000);
  if (n && n.textContent !== String(sec)) {
    n.textContent = String(sec);
    const sr = document.getElementById('tmrsr');
    if (sr && (sec === 10 || sec === 5)) sr.textContent = fill(T().timer_sr, { n: sec });
  }
  const bar = document.getElementById('tmrbar');
  if (bar) bar.style.setProperty('--left', (left / (TIMER_SECS * 10)).toFixed(1) + '%');
  const box = document.getElementById('tmr');
  if (box) box.classList.toggle('low', sec <= 5);
  if (left <= 0) { timerStop(); timeUp(); }
}
function timerStop() { if (timerIv) { clearInterval(timerIv); timerIv = null; } }
function timerArm() { timerStop(); if (!timerRuns()) return; timerStart(); timerIv = setInterval(timerTick, 250); timerTick(); }
/* Abgelaufen: Tipp und Sicherheit gelten, wie sie gerade stehen. Ohne Tipp: 0 Punkte, zählt als daneben. */
function timeUp() {
  if (ui.busy || !timerRuns()) return;
  if (ui.view === 'tip') { ui.noTip = true; ui.tip = true; ui.conf = 50; }
  else { const sl = document.getElementById('sl'); ui.conf = sl ? steps()[Number(sl.value)] : 50; }
  ui.timedOut = true;
  if (isLater(ui.claim)) submitLater(); else submitInstant();
}
/* Datensatz eines Tipps, mit Antwortzeit */
function newRec() {
  const rec = { id: newId(), claim: ui.claim, tip: ui.tip, conf: ui.conf, level: (ui.duel || ui.exam) ? lvl() : S.level, daily: ui.daily || undefined, duel: ui.duel ? ui.duel.seed : undefined, exam: ui.exam ? ui.exam.key : undefined, ts: Date.now(), resolved: false };
  if (S.free) rec.free = true;
  rec.secs = ui.timedOut ? TIMER_SECS : Math.min(ui.answerSecs != null ? ui.answerSecs : timerSecs(), 99);
  if (ui.noTip) rec.noTip = true;
  if (ui.timedOut) rec.timedOut = true;
  ui.noTip = ui.timedOut = false; ui.answerSecs = null;
  return rec;
}

function submitInstant() {
  if (ui.answerSecs == null) ui.answerSecs = timerSecs();
  ui.busy = true; ui.error = false; render();
  const slowTimer = slowHint();
  measure(ui.claim).then(function (m) {
    clearTimeout(slowTimer);
    const rec = newRec();
    finishTip(rec, m);
    S.tips.push(rec); S.current = null; save(S);
    ui.result = rec; ui.view = 'result'; ui.busy = false; render();
  }).catch(function () {
    clearTimeout(slowTimer);
    ui.busy = false; ui.error = true; render();
  });
}

function submitLater() {
  ui.answerSecs = timerSecs();
  const rec = newRec();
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
