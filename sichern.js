/* global ALM_ALL, ALM_HIT, ALM_N, DP, EXAM_GATES, measuredText, S:writable, save, SKINS, T, validClaim */
/* Daumenprobe – Sichern und Laden: Spielstand als Datei oder Code, beim Laden geprüft und zusammengeführt. Klassisches Skript, wird in der Reihenfolge aus index.html geladen und teilt sich den Gültigkeitsbereich mit den anderen Teilen. */
'use strict';

/* Im freien Spiel wird der echte Stand von vorher gesichert, nicht die Übungsrunde. */
function realState() {
  if (!S.free || !S.freeBackup) return S;
  try { return JSON.parse(S.freeBackup); } catch (e) { return S; }
}
function exportJson() {
  const s = realState();
  return JSON.stringify({ app: 'daumenprobe', v: 1, tips: s.tips, reports: S.reports || [], exams: s.exams || [], duels: s.duels || {}, alm: s.alm || {}, level: s.level, skin: s.skin });
}
function toCode(json) { return btoa(unescape(encodeURIComponent(json))); }
function fromInput(text) {
  const s = text.trim();
  if (!s) throw new Error('leer');
  return JSON.parse(s.charAt(0) === '{' ? s : decodeURIComponent(escape(atob(s))));
}

/* ---------- Prüfen: Eine Sicherung ist fremder Text. Nur bekannte Felder mit gültigen Werten kommen durch, Punkte werden neu gerechnet. ---------- */
function isNum(v, lo, hi) { return typeof v === 'number' && isFinite(v) && v >= lo && v <= hi; }
const SAVE_ID = /^[a-z0-9]{1,40}$/i, SAVE_DAY = /^\d{4}-\d{2}-\d{2}$/, SAVE_SEED = /^[a-z0-9]{4,12}$/;
function cleanTip(t) {
  if (!t || !SAVE_ID.test(String(t.id)) || typeof t.tip !== 'boolean' || !isNum(t.conf, 50, 100) || !isNum(t.ts, 0, 8e15) || !validClaim(t.claim)) return null;
  const o = { id: String(t.id), claim: t.claim, tip: t.tip, conf: t.conf, ts: t.ts, resolved: t.resolved === true };
  if (['s', 'm', 'l'].indexOf(t.level) >= 0) o.level = t.level;
  if (SAVE_DAY.test(t.daily)) o.daily = t.daily;
  if (SAVE_SEED.test(t.duel)) o.duel = t.duel;
  if (/^\d{1,2}:\d{4}-\d{2}-\d{2}$/.test(t.exam)) o.exam = t.exam;
  if (isNum(t.secs, 0, 99)) o.secs = t.secs;
  ['free', 'noTip', 'timedOut'].forEach(function (k) { if (t[k] === true) o[k] = true; });
  if (!o.resolved) return o;
  if (typeof t.outcome !== 'boolean') return null;
  o.outcome = t.outcome; o.shown = t.shown;
  if (isNum(t.measuredAt, 0, 8e15)) o.measuredAt = t.measuredAt;
  try { if (/NaN|undefined|null/.test(measuredText(o.claim, o.shown, 'de'))) return null; } catch (e) { return null; }
  o.pts = o.free || o.noTip ? 0 : DP.points(o.tip, o.conf, o.outcome, o.level || 'l');
  return o;
}
function cleanSide(d) {
  if (!d || !/^[hm]{5}$/.test(d.row) || !isNum(d.pts, -150, 50)) return null;
  const o = { row: d.row, pts: Math.round(d.pts) };
  if (isNum(d.secs, 0, 495)) o.secs = Math.round(d.secs);
  return o;
}
function cleanDuel(d) {
  const o = d && d.done === true && SAVE_DAY.test(d.day) ? cleanSide(d) : null;
  if (!o) return null;
  o.day = d.day; o.done = true; o.level = ['s', 'm', 'l'].indexOf(d.level) >= 0 ? d.level : 'l'; o.opp = cleanSide(d.opp);
  if (o.opp && d.got === true) o.got = true;
  if (typeof d.sent === 'boolean') o.sent = d.sent;
  if (d.rev === true) o.rev = true;
  return o;
}
/* Was außer den Tipps zum Stand gehört: Prüfungen, fertige Duelle, Almanach. Nichts geht verloren, nichts wird doppelt gezählt. */
function mergeExtras(st, inc) {
  st.exams = (st.exams || []).concat((Array.isArray(inc.exams) ? inc.exams : []).filter(function (g) { return EXAM_GATES.indexOf(g) >= 0 && (st.exams || []).indexOf(g) < 0; }));
  st.duels = Object.assign({}, st.duels);
  Object.keys(inc.duels || {}).forEach(function (seed) {
    const d = SAVE_SEED.test(seed) && !(st.duels[seed] && st.duels[seed].done) ? cleanDuel(inc.duels[seed]) : null;
    if (d) { st.duels[seed] = d; if (st.duelActive && st.duelActive.seed === seed) st.duelActive = null; }
  });
  const a = st.alm = { pts: (st.alm && st.alm.pts) || 0, days: Object.assign({}, st.alm && st.alm.days) }, days = (inc.alm && inc.alm.days) || {};
  const sum = function (l) { return l.reduce(function (n, x) { return n + (x.pts || 0); }, 0); };
  Object.keys(days).forEach(function (k) {
    if (!SAVE_DAY.test(k) || !Array.isArray(days[k])) return;
    const l = days[k].slice(0, ALM_N).filter(function (x) { return x && typeof x.ok === 'boolean' && isNum(x.pts, 0, ALM_HIT + ALM_ALL); })
      .map(function (x) { return { ok: x.ok, pts: x.ok ? x.pts : 0, ts: isNum(x.ts, 0, 8e15) ? x.ts : 0 }; });
    const had = a.days[k] || [];
    if (l.length > had.length) { a.pts += sum(l) - sum(had); a.days[k] = l; }
  });
}
function importText(text) {
  if (S.free) return { ok: false, msg: T().import_free };
  try {
    const inc = fromInput(text);
    if (!inc || !Array.isArray(inc.tips)) throw new Error('keine Sicherung');
    inc.tips = inc.tips.map(cleanTip).filter(Boolean);
    const before = S.tips.length, st = DP.mergeState(S, inc), have = {};
    mergeExtras(st, inc);
    if (!before) { if (['s', 'm', 'l'].indexOf(inc.level) >= 0) st.level = inc.level; if (SKINS.some(function (k) { return k[0] === inc.skin; })) st.skin = inc.skin; }
    (st.reports || []).forEach(function (x) { have[x.id] = 1; });
    st.reports = (st.reports || []).concat((Array.isArray(inc.reports) ? inc.reports : []).filter(function (x) { return x && SAVE_ID.test(String(x.id)) && ['unclear', 'boring', 'odd'].indexOf(x.k) >= 0 && validClaim(x.claim) && isNum(x.ts, 0, 8e15) && !have[x.id]; }));
    S = st; save(S);
    return { ok: true, n: S.tips.length - before };
  } catch (e) { return { ok: false }; }
}
