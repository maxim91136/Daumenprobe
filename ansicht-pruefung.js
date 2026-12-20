/* global BADGE_DEFS, DP, S, T, bIcon, canNext, claimText, claimsFromSeed, comboCount, confWord, creature, dailyNumber, dailyTip, duelRecs, esc, fill, ico, inAppMode, measuredText, mlabel, newBadges, pctTxt, rankFor, render, resolvedTips, rowDots, rowEmoji, ruleText, save, shareText, signed, streakDays, topbar, ui, utcKey */
/* Daumenprobe – Ansichten: Aufstiegsprüfung, Daumen-Typ, Lernhilfe. Klassisches Skript, wird in der Reihenfolge aus index.html geladen und teilt sich den Gültigkeitsbereich mit den anderen Teilen. */
'use strict';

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
    inner = '<div><b>' + ico('swords') + ' ' + esc(t.duel_invite) + '</b><small>' + (ui.invite.row ? esc(fill(t.duel_friend, { row: rowEmoji(ui.invite.row), p: signed(ui.invite.pts || 0) })) : esc(t.duel_sub)) + '</small><small class="duellv">' + esc(fill(t.duel_level, { l: t.lvl[ui.invite.lv || 'l'] })) + '</small></div><button class="chip go" data-act="duel-accept">' + esc(t.duel_accept) + '</button>';
  }
  else if (last) inner = '<div><b>' + ico('swords') + ' ' + esc(t.duel_title) + '</b><small>' + rowDots(S.duels[last].row) + ' ' + signed(S.duels[last].pts) + '</small></div><button class="chip" data-act="duel-show" data-v="' + esc(last) + '">' + esc(t.duel_show) + '</button>';
  else inner = '<div><b>' + ico('swords') + ' ' + esc(t.duel_new) + '</b><small>' + esc(t.duel_sub) + '</small></div><button class="chip go" data-act="duel-new">' + esc(t.go) + '</button>';
  /* Links öffnen auf dem iPhone immer im Browser, dessen Speicher von der App getrennt ist: Einladung deshalb auch einfügbar, im Browser mit Hinweis */
  let extra = '';
  if (!a && ui.invite && !(S.duels[ui.invite.seed] && S.duels[ui.invite.seed].done)) {
    if (!inAppMode() && navigator.maxTouchPoints > 0) extra = '<div class="duelx"><small>' + esc(t.duel_app_hint) + '</small> <button class="chip" data-act="duel-copy-link">' + esc(t.duel_copy_link) + '</button></div>';
  } else if (!a && !last) {
    extra = ui.pasteOpen
      ? '<div class="duelx pasterow"><input id="invpaste" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' + esc(t.duel_paste_ph) + '"><button class="chip go" data-act="duel-paste-go">' + esc(t.duel_paste_go) + '</button></div>'
      : '<div class="duelx"><button class="chip" data-act="duel-paste-open">' + esc(t.duel_paste) + '</button></div>';
  }
  return '<section class="daily duel">' + inner + extra + '</section>';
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
  shareText(fill(t.type_share, { e: '', n: d[1], d: d[2] }).replace(/: +/, ': ') + '\n\n' + siteUrl());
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
  shareText(fill(t.share_head, { n: dailyNumber(key) }) + '\n' + (row.replace(/⬜/g, '').length > 2 ? row : hit ? '🟩' : '🟥') + '\n\n' + claimText(d.claim, S.lang) + '\n' +
    fill(t.share_pts, { p: signed(d.pts) }) + (d.secs ? ' · ' + fill(t.in_secs, { s: d.secs }) : '') + '\n\n' + siteUrl());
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
    r ? t.rep_l_tip + ': ' + (r.tip ? t.yes : t.no) + ', ' + pctTxt(r.conf) : '',
    '', x.tpl + ' | ' + JSON.stringify(x.claim) + ' | ' + JSON.stringify(x.shown) + ' | ' + new Date(x.ts).toISOString()].filter(function (l, i) { return l || i === 4; }).join('\n');
}
function shareReport(id) {
  const t = T(), x = (S.reports || []).filter(function (y) { return y.id === id; })[0];
  if (!x) return;
  const text = reportText(x);
  shareText(text, t.rep_copied);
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
  if (rs.length < (i === 0 ? 5 : 10)) return '';
  const st = DP.stats(rs), t = T();
  if (i < 2 && (i === 0 ? st.hitRate >= 0.6 : st.hitRate >= 0.7 && st.calibration !== null && st.calibration >= 70)) return '<section class="lesson lvlhint"><b>' + esc(fill(t.lvl_up, { l: t.lvl[order[i + 1]] })) + '</b><button class="chip" data-act="level" data-v="' + order[i + 1] + '">' + esc(fill(t.lvl_try, { l: t.lvl[order[i + 1]] })) + '</button></section>';
  if (i > 0 && st.hitRate <= 0.4) return '<section class="lesson lvlhint"><b>' + esc(fill(t.lvl_down, { l: t.lvl[order[i - 1]] })) + '</b><button class="chip" data-act="level" data-v="' + order[i - 1] + '">' + esc(fill(t.lvl_try, { l: t.lvl[order[i - 1]] })) + '</button></section>';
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
      '<div class="measure"><b>' + esc(mlabel(r.claim, 'measured')) + ':</b> ' + esc(measuredText(r.claim, r.shown, S.lang)) +
      '<span class="small"><b>' + esc(t.rule) + ':</b> ' + esc(ruleText(r.claim, S.lang)) + '</span></div>' +
      reportRow(r) + '<div class="spacer"></div>' +
      (canNext() ? '<button class="btn" data-act="start">' + esc(t.free_next) + '</button>' : '<p class="free-left">' + esc(t.free_empty) + '</p>') +
      '<button class="btn ghost" data-act="home">' + esc(t.home) + '</button></main>';
  }
  return topbar() + '<main class="stage">' +
    '<p class="small-claim">' + esc(claimText(r.claim, S.lang)) + '</p>' +
    '<p class="big-word">' + esc(r.noTip ? t.timeout_word : hit ? t.hit : t.miss) + '</p>' +
    '<div class="points"><span id="pn" data-v="' + r.pts + '">' + signed(r.pts) + '</span><small>' + esc(t.pts_unit) + '</small></div>' +
    '<p class="said">' + esc(r.outcome ? t.truth_yes : t.truth_no) + ' ' + esc(r.noTip ? t.timeout_said : (r.level === 's' || r.level === 'm') ? fill(t.you_tipped_w, { tip: r.tip ? t.yes : t.no, conf: confWord(r.conf, r.level).toLowerCase() }) : fill(t.you_tipped, { tip: r.tip ? t.yes : t.no, conf: r.conf })) + '</p>' +
    (r.timedOut && !r.noTip ? '<p class="small">' + esc(t.timeout_conf) + '</p>' : '') +
    (!r.timedOut && r.secs != null && !r.practice ? '<p class="gut">' + ico('timer') + ' ' + esc(fill(t.gut_secs, { s: r.secs })) + '</p>' : '') +
    (r.free ? '<span class="badge up">' + ico('gift') + ' ' + esc(t.free_note) + '</span>' : '') +
    badges(r, hit) +
    '<div class="measure"><b>' + esc(mlabel(r.claim, 'measured')) + ':</b> ' + esc(measuredText(r.claim, r.shown, S.lang)) +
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
