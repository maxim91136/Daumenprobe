/* global DP, S, T, almCard, almS, badgeShelf, betaNote, claimText, claimsFromSeed, confWord, dailyLimit, dailyNumber, dailyRow, dailyTip, duelCard, esc, examRecs, fill, firstRun, freeLeft, header, ico, langs, lessonCard, levelHint, lvl, measuredText, mlabel, passShelf, pctTxt, rankFor, render, reportLink, resolvedTips, rulesSheet, save, settingsStrip, shareText, signed, steps, streakDays, todayCount, todaySlots, topbar, typeCard, ui, utcKey, weekPts */
/* Daumenprobe – Ansichten: Tagesbilanz und Duell. Klassisches Skript, wird in der Reihenfolge aus index.html geladen und teilt sich den Gültigkeitsbereich mit den anderen Teilen. */
'use strict';

/* ---------- Tagesbilanz: erscheint, wenn die zehn Behauptungen des Tages gespielt sind ---------- */
function todayTips() {
  const k = DP.dayKey();
  return S.tips.filter(function (x) { return !x.daily && !x.duel && !x.exam && !x.practice && DP.dayKey(new Date(x.ts)) === k; }).sort(function (a, b) { return a.ts - b.ts; });
}
function untilMidnight() {
  const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
  const min = Math.max(1, Math.ceil((m - n) / 60000));
  return { h: Math.floor(min / 60), m: min % 60 };
}
function countdownText() {
  const u = untilMidnight(), t = T();
  return u.h ? fill(t.day_cd_hm, { h: u.h, m: u.m }) : fill(t.day_cd_m, { m: u.m });
}
function dayRow(list) {
  return list.map(function (x) { return !x.resolved ? '⬜' : DP.isHit(x.tip, x.outcome) ? '🟩' : '🟥'; }).join('');
}
function dayCard() {
  const t = T(), list = todayTips(), done = list.filter(function (x) { return x.resolved; });
  const pts = done.reduce(function (a, x) { return a + (x.pts || 0); }, 0);
  const hits = done.filter(function (x) { return DP.isHit(x.tip, x.outcome); }).length;
  const avg = done.length ? Math.round(done.reduce(function (a, x) { return a + x.conf; }, 0) / done.length) : 0;
  const rate = done.length ? Math.round(hits / done.length * 100) : 0;
  const open = S.tips.filter(function (x) { return !x.resolved; }).length;
  let lesson = '';
  if (done.length >= 3) lesson = avg - rate >= 15 ? t.day_l_over : rate - avg >= 15 ? t.day_l_under : t.day_l_good;
  let h = '<section class="dayc"><div class="dayc-top"><div><small>' + esc(t.day_title) + '</small><b class="dayc-pts ' + (pts >= 0 ? 'pts-pos' : 'pts-neg') + '">' + signed(pts) + '</b></div>' +
    '<div class="dayc-hits"><b>' + hits + '/' + done.length + '</b><small>' + esc(t.day_hits) + '</small></div></div>' +
    '<div class="dayc-row" aria-hidden="true">' + list.map(function (x) { return '<i class="' + (!x.resolved ? 'open' : DP.isHit(x.tip, x.outcome) ? 'hit' : 'miss') + '"></i>'; }).join('') + '</div>' +
    (done.length ? '<p class="dayc-stat">' + esc(fill(t.day_stat, { c: avg, h: rate })) + (lesson ? ' ' + esc(lesson) : '') + '</p>' : '') +
    '<button class="btn" data-act="share-day">' + esc(t.day_share) + '</button>' +
    '<p class="dayc-next">' + ico('clock') + ' <span id="daycd">' + esc(countdownText()) + '</span>' + (open ? '<br>' + esc(fill(open === 1 ? t.day_open1 : t.day_open, { n: open })) : '') + '</p>' +
    (inAppMode() ? '' : '<details class="dayc-rev dayc-app"><summary>' + esc(t.app_title) + '</summary><p class="small">' + esc(t.app_text) + '</p></details>');
  if (list.length) {
    h += '<details class="dayc-rev"><summary>' + esc(t.day_review) + '</summary>';
    list.forEach(function (x) {
      const hit = x.resolved && DP.isHit(x.tip, x.outcome);
      let tag = '';
      if (x.resolved && !hit && x.conf >= 80) tag = '<span class="tag over">' + esc(t.day_tag_over) + '</span>';
      else if (x.resolved && hit && x.conf >= 90) tag = '<span class="tag bold">' + esc(t.day_tag_bold) + '</span>';
      else if (x.resolved && hit && x.conf <= 60) tag = '<span class="tag shy">' + esc(t.day_tag_shy) + '</span>';
      h += '<div class="rev"><i class="' + (!x.resolved ? 'open' : hit ? 'hit' : 'miss') + '"></i><div><p>' + esc(claimText(x.claim, S.lang)) + '</p>' +
        '<small>' + esc(fill(t.day_you, { tip: x.tip ? t.yes : t.no, c: x.conf })) + (x.resolved ? ' · ' + esc(measuredText(x.claim, x.shown, S.lang)) : ' · ' + esc(t.waiting)) + '</small>' + tag + '</div>' +
        '<b class="' + ((x.pts || 0) >= 0 ? 'pts-pos' : 'pts-neg') + '">' + (x.resolved ? signed(x.pts || 0) : '…') + '</b></div>';
    });
    h += '</details>';
  }
  return h + '</section>';
}
/* Gesamtstand teilen: Rang, Punkte, Serie, Trefferquote (nur Zahlen, kein Name, kein Konto) */
function shareStatus() {
  const t = T(), st = DP.stats(resolvedTips()), rk = rankFor(DP.peak(S.tips)), sk = streakDays();
  const text = fill(t.status_share_text, { r: rk.name, p: signed(st.pts + almS().pts), s: sk ? ' · ' + (sk === 1 ? t.streak_1 : fill(t.streak_n, { n: sk })) : '', h: Math.round(st.hitRate * 100) });
  shareText(text + '\n\n' + location.origin + location.pathname);
}

function shareDay() {
  const t = T(), list = todayTips(), done = list.filter(function (x) { return x.resolved; });
  const pts = done.reduce(function (a, x) { return a + (x.pts || 0); }, 0);
  const hits = done.filter(function (x) { return DP.isHit(x.tip, x.outcome); }).length;
  const d = new Date().toLocaleDateString(S.lang === 'en' ? 'en-GB' : 'de-DE', { day: 'numeric', month: 'long' });
  shareText(fill(t.day_share_text, { d: d, row: dayRow(list), h: hits, n: done.length, p: signed(pts) }) + '\n\n' + location.origin + location.pathname);
}
setInterval(function () { const el = document.getElementById('daycd'); if (el) el.textContent = countdownText(); }, 30000);

function freeHome() {
  const t = T(), mine = S.tips.filter(function (x) { return x.resolved && x.free; });
  const hits = mine.filter(function (x) { return DP.isHit(x.tip, x.outcome); }).length;
  return header() + betaNote() + '<section class="freehome"><b class="free-h">' + esc(t.free_title) + '</b><p>' + esc(t.free_sub) + '</p>' +
    (mine.length ? '<p class="free-score">' + esc(fill(t.free_score, { h: hits, n: mine.length })) + '</p>' : '') +
    (freeLeft() > 0 ? '<button class="btn" data-act="start">' + esc(t.free_next) + '</button><p class="free-left">' + esc(fill(t.free_left, { n: freeLeft() })) + '</p>'
      : '<p class="free-left">' + esc(t.free_empty) + '</p>') +
    '<button class="btn ghost" data-act="free">' + esc(t.free_end) + '</button></section>';
}
function viewHome() {
  if (S.free) return freeHome();
  const t = T();
  const st = DP.stats(resolvedTips());
  const left = dailyLimit() - todayCount();
  const open = S.tips.filter(function (x) { return !x.resolved; });
  const today = DP.dayKey();
  let h = header() + betaNote() + '<p class="lead-home">' + esc(t.lead_home) + '</p>';

  const lastExport = S.lastExport ? Date.now() - S.lastExport : Infinity;
  if (S.tips.length >= 3 && lastExport > 7 * 86400000) h += '<button class="notice" data-act="export-file">' + ico('save') + ' ' + esc(t.remind) + '</button>';

  const peak = DP.peak(S.tips);
  const rk = rankFor(peak), sk = streakDays();
  h += '<div class="cols"><div class="col col-a">';
  if (left > 0) h += '<button class="btn pulse" data-act="start">' + esc(firstRun() ? t.first_go : t.go) + '</button>';
  else h += dayCard();
  if (firstRun() && left > 0) h += '<p class="firstex">' + esc(t.first_example) + '</p>';
  h += '<button class="btn ghost freebtn" data-act="free">' + esc(t.free_go) + '</button>';
  h += settingsStrip() + levelHint();
  h += '<a class="schoolcard" href="' + (S.lang === 'en' ? 'classroom.html' : 'unterricht.html') + '"><b>' + esc(t.school_card_t) + '</b><span>' + esc(t.school_card_p) + '</span></a>';
  if (!S.tips.length) h += '<section class="story">' + '<svg class="art" viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><defs><linearGradient id="dpa1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05071c"/><stop offset=".55" stop-color="#2a1858"/><stop offset=".78" stop-color="#b2416f"/><stop offset="1" stop-color="#1a0d2c"/></linearGradient><linearGradient id="dpa2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9a8cff"/><stop offset=".5" stop-color="#ffd36e"/><stop offset="1" stop-color="#ff6a8a"/></linearGradient><radialGradient id="dpa3"><stop offset="0" stop-color="#fff1c9"/><stop offset=".25" stop-color="#ffb35a" stop-opacity=".8"/><stop offset="1" stop-color="#ff5a7a" stop-opacity="0"/></radialGradient><clipPath id="dpa4"><rect width="320" height="124"/></clipPath><filter id="dpa5"><feGaussianBlur stdDeviation="1.6"/></filter></defs><rect width="320" height="160" fill="url(#dpa1)"/><circle cx="296" cy="62" r="0.4" fill="#fff" opacity="0.35"/><circle cx="138" cy="64" r="0.9" fill="#fff" opacity="0.33"/><circle cx="158" cy="86" r="0.8" fill="#fff" opacity="0.64"/><circle cx="228" cy="40" r="0.9" fill="#fff" opacity="0.74"/><circle cx="177" cy="6" r="1.1" fill="#fff" opacity="0.48"/><circle cx="312" cy="18" r="0.7" fill="#fff" opacity="0.41"/><circle cx="147" cy="20" r="0.9" fill="#fff" opacity="0.50"/><circle cx="254" cy="14" r="0.5" fill="#fff" opacity="0.50"/><circle cx="142" cy="21" r="1.0" fill="#fff" opacity="0.73"/><circle cx="142" cy="57" r="1.1" fill="#fff" opacity="0.64"/><circle cx="194" cy="33" r="0.5" fill="#fff" opacity="0.39"/><circle cx="118" cy="88" r="0.6" fill="#fff" opacity="0.54"/><circle cx="301" cy="27" r="0.6" fill="#fff" opacity="0.30"/><circle cx="214" cy="72" r="0.7" fill="#fff" opacity="0.58"/><circle cx="64" cy="69" r="1.1" fill="#fff" opacity="0.63"/><circle cx="27" cy="62" r="1.0" fill="#fff" opacity="0.69"/><circle cx="286" cy="54" r="0.7" fill="#fff" opacity="0.50"/><circle cx="246" cy="85" r="0.7" fill="#fff" opacity="0.40"/><circle cx="106" cy="60" r="0.5" fill="#fff" opacity="0.47"/><circle cx="26" cy="17" r="0.4" fill="#fff" opacity="0.38"/><circle cx="51" cy="50" r="0.8" fill="#fff" opacity="0.34"/><circle cx="106" cy="82" r="0.7" fill="#fff" opacity="0.62"/><circle cx="177" cy="81" r="0.7" fill="#fff" opacity="0.36"/><circle cx="249" cy="63" r="0.7" fill="#fff" opacity="0.46"/><circle cx="73" cy="17" r="0.9" fill="#fff" opacity="0.67"/><circle cx="245" cy="24" r="0.8" fill="#fff" opacity="0.40"/><circle cx="270" cy="50" r="0.5" fill="#fff" opacity="0.57"/><circle cx="13" cy="71" r="0.6" fill="#fff" opacity="0.62"/><circle cx="46" cy="37" r="0.8" fill="#fff" opacity="0.75"/><circle cx="182" cy="32" r="0.8" fill="#fff" opacity="0.69"/><circle cx="168" cy="85" r="0.6" fill="#fff" opacity="0.71"/><circle cx="99" cy="34" r="1.0" fill="#fff" opacity="0.67"/><circle cx="116" cy="29" r="0.8" fill="#fff" opacity="0.48"/><circle cx="14" cy="7" r="1.0" fill="#fff" opacity="0.54"/><circle cx="99" cy="81" r="1.1" fill="#fff" opacity="0.52"/><circle cx="178" cy="50" r="0.5" fill="#fff" opacity="0.35"/><circle cx="240" cy="29" r="0.6" fill="#fff" opacity="0.54"/><circle cx="312" cy="4" r="0.7" fill="#fff" opacity="0.63"/><circle cx="43" cy="88" r="0.5" fill="#fff" opacity="0.49"/><circle cx="102" cy="65" r="1.0" fill="#fff" opacity="0.52"/><circle cx="160" cy="124" r="70" fill="url(#dpa3)"/><g clip-path="url(#dpa4)" fill="none" stroke="url(#dpa2)" stroke-width="2.2" stroke-linecap="round"><ellipse cx="160.3" cy="123.8" rx="12.2" ry="15.6" stroke-dasharray="31 6 25 8" stroke-dashoffset="6" opacity="0.95"/><ellipse cx="160.7" cy="123.6" rx="19.4" ry="24.8" stroke-dasharray="58 8 23 11" stroke-dashoffset="71" opacity="0.91"/><ellipse cx="161.1" cy="123.4" rx="26.6" ry="34.0" stroke-dasharray="50 8 31 13" stroke-dashoffset="17" opacity="0.86"/><ellipse cx="161.4" cy="123.2" rx="33.8" ry="43.3" stroke-dasharray="92 12 43 18" stroke-dashoffset="54" opacity="0.82"/><ellipse cx="161.8" cy="123.0" rx="41.0" ry="52.5" stroke-dasharray="130 13 79 20" stroke-dashoffset="117" opacity="0.78"/><ellipse cx="162.1" cy="122.8" rx="48.2" ry="61.7" stroke-dasharray="189 4 112 7" stroke-dashoffset="101" opacity="0.73"/><ellipse cx="162.4" cy="122.6" rx="55.4" ry="70.9" stroke-dasharray="117 5 85 8" stroke-dashoffset="326" opacity="0.69"/><ellipse cx="162.8" cy="122.4" rx="62.6" ry="80.1" stroke-dasharray="137 10 125 15" stroke-dashoffset="168" opacity="0.64"/><ellipse cx="163.2" cy="122.2" rx="69.8" ry="89.3" stroke-dasharray="209 5 82 7" stroke-dashoffset="104" opacity="0.59"/><ellipse cx="163.5" cy="122.0" rx="77.0" ry="98.6" stroke-dasharray="252 8 118 12" stroke-dashoffset="325" opacity="0.55"/><ellipse cx="163.8" cy="121.8" rx="84.2" ry="107.8" stroke-dasharray="235 7 188 10" stroke-dashoffset="425" opacity="0.51"/><ellipse cx="164.2" cy="121.6" rx="91.4" ry="117.0" stroke-dasharray="213 10 168 15" stroke-dashoffset="577" opacity="0.46"/><ellipse cx="164.6" cy="121.4" rx="98.6" ry="126.2" stroke-dasharray="334 7 246 10" stroke-dashoffset="84" opacity="0.42"/><ellipse cx="164.9" cy="121.2" rx="105.8" ry="135.4" stroke-dasharray="287 12 138 17" stroke-dashoffset="373" opacity="0.37"/><ellipse cx="165.2" cy="121.0" rx="113.0" ry="144.6" stroke-dasharray="213 11 247 16" stroke-dashoffset="467" opacity="0.33"/><ellipse cx="165.6" cy="120.8" rx="120.2" ry="153.9" stroke-dasharray="445 7 251 11" stroke-dashoffset="516" opacity="0.28"/></g><g transform="translate(0 248) scale(1 -1)" opacity=".22" filter="url(#dpa5)"><g clip-path="url(#dpa4)" fill="none" stroke="url(#dpa2)" stroke-width="2.2"><ellipse cx="160.3" cy="123.8" rx="12.2" ry="15.6" stroke-dasharray="31 6 25 8" stroke-dashoffset="6" opacity="0.95"/><ellipse cx="160.7" cy="123.6" rx="19.4" ry="24.8" stroke-dasharray="58 8 23 11" stroke-dashoffset="71" opacity="0.91"/><ellipse cx="161.1" cy="123.4" rx="26.6" ry="34.0" stroke-dasharray="50 8 31 13" stroke-dashoffset="17" opacity="0.86"/><ellipse cx="161.4" cy="123.2" rx="33.8" ry="43.3" stroke-dasharray="92 12 43 18" stroke-dashoffset="54" opacity="0.82"/><ellipse cx="161.8" cy="123.0" rx="41.0" ry="52.5" stroke-dasharray="130 13 79 20" stroke-dashoffset="117" opacity="0.78"/><ellipse cx="162.1" cy="122.8" rx="48.2" ry="61.7" stroke-dasharray="189 4 112 7" stroke-dashoffset="101" opacity="0.73"/><ellipse cx="162.4" cy="122.6" rx="55.4" ry="70.9" stroke-dasharray="117 5 85 8" stroke-dashoffset="326" opacity="0.69"/><ellipse cx="162.8" cy="122.4" rx="62.6" ry="80.1" stroke-dasharray="137 10 125 15" stroke-dashoffset="168" opacity="0.64"/><ellipse cx="163.2" cy="122.2" rx="69.8" ry="89.3" stroke-dasharray="209 5 82 7" stroke-dashoffset="104" opacity="0.59"/><ellipse cx="163.5" cy="122.0" rx="77.0" ry="98.6" stroke-dasharray="252 8 118 12" stroke-dashoffset="325" opacity="0.55"/><ellipse cx="163.8" cy="121.8" rx="84.2" ry="107.8" stroke-dasharray="235 7 188 10" stroke-dashoffset="425" opacity="0.51"/><ellipse cx="164.2" cy="121.6" rx="91.4" ry="117.0" stroke-dasharray="213 10 168 15" stroke-dashoffset="577" opacity="0.46"/><ellipse cx="164.6" cy="121.4" rx="98.6" ry="126.2" stroke-dasharray="334 7 246 10" stroke-dashoffset="84" opacity="0.42"/><ellipse cx="164.9" cy="121.2" rx="105.8" ry="135.4" stroke-dasharray="287 12 138 17" stroke-dashoffset="373" opacity="0.37"/><ellipse cx="165.2" cy="121.0" rx="113.0" ry="144.6" stroke-dasharray="213 11 247 16" stroke-dashoffset="467" opacity="0.33"/><ellipse cx="165.6" cy="120.8" rx="120.2" ry="153.9" stroke-dasharray="445 7 251 11" stroke-dashoffset="516" opacity="0.28"/></g></g><rect y="124" width="320" height="36" fill="#0b0720" opacity=".55"/><path d="M0 124H320" stroke="#ffd9b0" stroke-opacity=".7" stroke-width=".8"/></svg>' + '<div class="txt"><h2>' + esc(t.story_title) + '</h2><p>' + esc(t.story) + '</p></div></section>';
  h += '<div class="hero"><b class="hero-n">' + signed(st.pts + almS().pts) + '</b><span class="hero-l">' + esc(t.stat_pts) + '</span>' +
    (st.total ? '<button class="chip sharestatus" data-act="share-status">' + esc(t.status_share_btn) + '</button>' : '') +
    '<div class="rank"><div class="rank-top"><b>' + esc(rk.name) + '</b>' + (sk ? '<span class="flame">' + ico('flame') + ' ' + esc(sk === 1 ? t.streak_1 : fill(t.streak_n, { n: sk })) + '</span>' : '') + '</div>' +
    '<div class="rank-bar" role="img" aria-label="' + esc(rk.name) + '"><i style="width:' + rk.pct + '%"></i></div>' +
    (rk.pending ? '<small>' + esc(fill(t.exam_ready, { r: T().ranks[rk.pending] })) + '</small>' +
      (S.examActive ? '<button class="btn pulse" data-act="exam-start">' + esc(fill(t.exam_cont, { i: examRecs(S.examActive.key).length })) + '</button>'
        : S.examDay === utcKey() ? '<small class="warn">' + esc(t.exam_tomorrow) + '</small>' : '<button class="btn pulse" data-act="exam-start">' + esc(t.exam_start) + '</button>')
      : '<small>' + esc(rk.next === null ? t.top_rank : fill(t.to_next, { n: rk.toNext, r: rk.nextName })) + (peak > st.pts && peak > 0 ? ' · ' + esc(fill(t.peak_short, { n: peak })) : '') + '</small>') +
    '<p class="lore">' + esc(t.rank_lore[rk.i]) + '</p></div>' +
    '<div class="hero-sub"><span>' + (st.total ? pctTxt(Math.round(st.hitRate * 100)) : '–') + ' ' + esc(t.stat_hit) + '</span>' +
    '<span>' + esc(t.stat_cal) + ' ' + (st.calibration === null ? '–' : pctTxt(st.calibration)) + '</span></div>' +
    (function () { const w = weekPts(); return w.n ? '<div class="hero-sub week"><span>' + esc(t.week_now) + ' ' + signed(w.now) + '</span>' + (w.prev ? '<span>' + esc(t.week_prev) + ' ' + signed(w.prev) + '</span>' : '') + '</div>' : ''; })() +
'</div>';
  h += lessonCard(st, peak);
  h += typeCard();
  h += '</div><div class="col col-b">';
  const dKey = utcKey(), dDone = dailyTip(dKey);
  h += '<section class="daily"><div><b>' + esc(t.daily_title) + ' #' + dailyNumber(dKey) + '</b><small>' + esc(t.daily_sub) + '</small></div>' +
    (dDone && dDone.resolved ? '<div class="daily-res"><span>' + dailyRow() + '</span><button class="chip" data-act="share-daily">' + esc(t.share) + '</button></div>'
      : dDone ? '<span class="small">…</span>' : '<button class="chip go" data-act="daily">' + esc(t.daily_go) + '</button>') + '</section>';
  h += duelCard();
  h += almCard();
  h += '<div class="slots" role="img" aria-label="' + esc(fill(t.left, { n: left })) + '">' + todaySlots().map(function (k) { return '<i class="' + k + '"></i>'; }).join('') + '</div>';
  if (left > 0) h += '<p class="hint">' + esc(fill(t.left, { n: left })) + '</p>';

  h += rulesSheet();
  h += badgeShelf();
  h += passShelf();

  if (open.length) {
    h += '<details class=\"dark\"' + '' + '><summary>' + esc(t.open_title) + '</summary>';
    open.forEach(function (o) {
      const ready = today > o.claim.due;
      h += '<div class="row"><div>' + esc(claimText(o.claim, S.lang)) +
        '<div class="small">' + esc(o.tip ? t.yes : t.no) + ', ' + pctTxt(o.conf) + '</div></div><div>' +
        (ready ? '<button class="chip" data-act="resolve" data-id="' + esc(o.id) + '"' + (ui.busy ? ' disabled' : '') + '>' + esc(t.resolve) + '</button>'
          : '<span class="small">' + esc(fill(t.due, { d: DP.addDays(o.claim.due, 1) })) + '</span>') +
        '</div></div>';
    });
    if (ui.msg) h += '<p class="small">' + esc(ui.msg) + '</p>';
    h += '</details>';
  }

  if (st.total >= 5) {
    h += '<details class=\"dark\"' + '' + '><summary>' + esc(t.cal_title) + '</summary><div class="bars">';
    st.buckets.forEach(function (b) {
      if (!b.n) return;
      h += '<div class="bar"><span>' + b.range[0] + '–' + b.range[1] + '</span><div class="track"><div class="fill" style="width:' +
        Math.round(b.hitRate * 100) + '%"></div><div class="mark-line" style="left:calc(' + Math.round(b.avgConf * 100) + '% - 2px)"></div></div><span>' +
        Math.round(b.hitRate * 100) + '%</span></div>';
    });
    h += '</div><p class="small" style="margin-top:10px">' + esc(t.cal_help) + '</p></details>';
  }

  h += '<details class=\"dark\"' + '' + '><summary>' + esc(t.history) + '</summary>';
  const recent = resolvedTips().slice(-8).reverse();
  if (!recent.length) h += '<p class="small">' + esc(t.none) + '</p>';
  recent.forEach(function (r) {
    h += '<div class="row"><span>' + esc(claimText(r.claim, S.lang)) + '</span><span class="' + (r.pts >= 0 ? 'pts-pos' : 'pts-neg') + '">' + signed(r.pts) + '</span></div>';
  });
  h += '</details>';

  h += '<details id="backup" class=\"dark\"' + '' + '><summary>' + esc(t.backup) + '</summary><p class="small">' + esc(t.backup_help) + '</p>' +
    '<button class="btn ghost" data-act="export-file">' + esc(t.export_file) + '</button>' +
    '<button class="btn ghost" data-act="export-code">' + esc(t.export_code) + '</button>' +
    '<h2 style="margin-top:18px">' + esc(t.import_title) + '</h2>' +
    '<textarea id="imp" placeholder="' + esc(t.import_ph) + '"></textarea>' +
    '<button class="btn ghost" data-act="import-text">' + esc(t.import_btn) + '</button>' +
    '<button class="btn ghost" data-act="import-file">' + esc(t.import_file) + '</button>' +
    '<input id="impfile" type="file" accept="application/json,.json,.txt" hidden>' +
    '<p class="small" id="bmsg" style="margin-top:10px"></p></details>';
  h += '</div></div>';
  return h;
}

function viewFaq() {
  const t = T();
  let h = '<header class="top"><button class="chip" data-act="faq-close">← ' + esc(t.faq_back) + '</button>' + langs() + '</header>';
  h += '<main class="stage faq"><h2 class="faq-h">' + esc(t.faq_title) + '</h2>';
  t.faq.forEach(function (x) { h += '<details class="sheet dark"><summary>' + esc(x[0]) + '</summary><p>' + esc(x[1]) + '</p></details>'; });
  return h + '</main>';
}

/* Verwerfen-Knopf: sagt je nach Modus klar, was es kostet */
function cancelBtn() {
  const t = T();
  if (ui.practice) return '<button class="linkbtn" data-act="home">' + esc(t.home) + '</button>';
  let main, sub, cls;
  if (ui.duel || ui.exam || ui.daily) { main = t.cancel_later; sub = t.cancel_later_sub; cls = 'free'; }
  else if (ui.error) { main = t.cancel_free; sub = t.cancel_free_sub; cls = 'free'; }
  else if (S.free) { main = t.cancel; sub = t.cancel_free_play; cls = 'free'; }
  else { main = t.cancel; sub = t.cancel_cost; cls = 'cost'; }
  return '<button class="discard ' + cls + '" data-act="home"><b>' + (cls === 'cost' ? ico('alert') + ' ' : '') + esc(main) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</button>';
}
function viewTip() {
  const t = T();
  return topbar() + '<main class="stage"><div class="deck"><div class="swipe" id="swipe">' +
    '<div class="tint yes"></div><div class="tint no"></div>' +
    '<span class="stamp yes">' + esc(t.yes) + '!</span><span class="stamp no">' + esc(t.no) + '!</span>' +
    '<p class="claim-big" lang="' + S.lang + '">' + esc(claimText(ui.claim, S.lang)) + '</p>' + (ui.practice ? '<span class="finger" aria-hidden="true">' + ico('point', 'big') + '</span>' : '') + '</div></div>' +
    (ui.practice ? '<p class="hint practice">' + esc(t.pr_swipe) + '</p>' : '<p class="hint">' + esc(t.swipe_hint) + '</p>') +
    '<div class="thumbs">' +
    '<button class="thumb" data-act="tip" data-v="0"><span class="emoji" aria-hidden="true">' + ico('up', 'big down') + '</span>' + esc(t.no) + '</button>' +
    '<button class="thumb" data-act="tip" data-v="1"><span class="emoji" aria-hidden="true">' + ico('up', 'big') + '</span>' + esc(t.yes) + '</button></div>' +
    cancelBtn() + '</main>';
}

function stakeFor(c) {
  return { hit: DP.points(ui.tip, c, ui.tip, lvl()), miss: DP.points(ui.tip, c, !ui.tip, lvl()) };
}
function confLabel(c) { return lvl() === 'l' ? (c === 50 ? T().conf50 : c === 100 ? T().conf100 : ' ') : ' '; }
function sliderPos(c) { const st = steps(); return st.indexOf(c) / (st.length - 1) * 100; }

function viewConf() {
  const t = T();
  const c = 50;
  const s = stakeFor(c);
  let h = topbar() + '<main class="stage conf">' +
    '<p class="small-claim">' + esc(claimText(ui.claim, S.lang)) + '</p>' +
    '<p class="verdict">' + esc(ui.tip ? t.yes : t.no) + '.</p>' +
    '<p class="ask">' + esc(t.confTitle) + '</p>' +
    (lvl() === 'l' ? '<div class="pct"><span id="pct">' + c + '</span><small>%</small></div>'
      : '<div class="pct word"><span id="pct">' + esc(confWord(c)) + '</span></div>') +
    '<p class="lbl" id="lbl">' + esc(confLabel(c)) + '</p>' +
    '<input id="sl" class="slider" type="range" min="0" max="' + (steps().length - 1) + '" step="1" value="0" style="--p:0%" aria-label="' + esc(t.confTitle) + '"' + (ui.busy ? ' disabled' : '') + '>' +
    '<div class="stake"><div class="plus"><span>' + esc(t.rules_cols[1]) + '</span><b id="pHit">' + signed(s.hit) + '</b></div>' +
    '<div class="minus"><span>' + esc(t.rules_cols[2]) + '</span><b id="pMiss">' + signed(s.miss) + '</b></div></div>' +
    '<p class="small' + (ui.practice ? ' practice' : '') + '" style="margin-top:10px">' + esc(ui.practice ? t.pr_conf : (lvl() === 'l' ? t.conf_hint_l : t.lv[lvl()] ? t.lv[lvl()].hint : t.conf_hint)) + '</p>' +
    '<div class="spacer"></div>';
  if (ui.busy) h += '<p class="hint" id="measuring" style="margin-top:12px">' + esc(mlabel(ui.claim, 'measuring')) + '</p>';
  if (ui.error) h += '<div class="notice" style="margin-top:12px">' + esc(t.err) + '</div><button class="btn" data-act="retry">' + esc(t.retry) + '</button><p class="small reportrow">' + reportLink('reportlink') + '</p>';
  else h += '<button class="btn" data-act="measure"' + (ui.busy ? ' disabled' : '') + '>' + esc(mlabel(ui.claim, 'measure')) + '</button>';
  if (!ui.busy && ui.backFor !== ui.claim) h += '<button class="btn ghost" data-act="back">← ' + esc(t.back) + '</button>';
  h += cancelBtn() + '</main>';
  return h;
}

/* ---------- Duell: gleiche fünf Behauptungen per Link, Ergebnis des Freundes steckt im Link (nach dem #, geht nie an einen Server) ---------- */
function duelClaims(seed) { return claimsFromSeed('duell:' + seed, 5); }
function duelRecs(seed) { return S.tips.filter(function (t) { return t.duel === seed; }).sort(function (a, b) { return a.ts - b.ts; }); }
function duelToday() { return Object.keys(S.duels || {}).some(function (k) { return S.duels[k].day === utcKey(); }); }
function rowEmoji(row) { return row.split('').map(function (c) { return c === 'h' ? '🟩' : '🟥'; }).join(''); }
/* Einladung aus einem Link oder Linkteil lesen (…#d=seed&o=hhmhm&p=12); null, wenn keine drin steckt */
function parseInvite(str) {
  const m = /[#&]d=([a-z0-9]{4,12})(?:&o=([hm]{5}))?(?:&p=(-?\d{1,4}))?/i.exec(String(str || ''));
  return m ? { seed: m[1].toLowerCase(), row: m[2] || null, pts: m[3] === undefined ? null : Number(m[3]) } : null;
}
function readInvite() { ui.invite = parseInvite(location.hash); }
/* Läuft die Seite als App auf dem Home-Bildschirm (eigener Speicher) oder im Browser? */
function inAppMode() {
  if (navigator.standalone === true) return true;
  try { return !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches); } catch (e) { return false; }
}
function startDuelClaim() {
  const a = S.duelActive;
  if (!a) return;
  const i = duelRecs(a.seed).length;
  if (i >= 5) { finishDuel(a.seed); return; }
  ui.duel = { seed: a.seed, i: i }; ui.daily = null; ui.claim = duelClaims(a.seed)[i];
  ui.tip = null; ui.conf = null; ui.error = false; ui.busy = false; ui.view = 'tip'; render();
}
function finishDuel(seed) {
  const recs = duelRecs(seed);
  const d = S.duels[seed] || (S.duels[seed] = { day: utcKey() });
  d.row = recs.map(function (r) { return DP.isHit(r.tip, r.outcome) ? 'h' : 'm'; }).join('');
  d.pts = recs.reduce(function (a, r) { return a + (r.pts || 0); }, 0);
  d.done = true;
  S.duelActive = null; save(S);
  ui.duel = null; ui.duelEnd = seed; ui.view = 'duelend'; render();
}
function duelLink(seed) {
  const d = S.duels[seed];
  return location.origin + location.pathname + '#d=' + seed + '&o=' + d.row + '&p=' + d.pts;
}
function shareDuel(seed) {
  const t = T(), d = S.duels[seed];
  if (!d || !d.done) return;
  shareText(fill(t.duel_share_text, { row: rowEmoji(d.row), p: signed(d.pts) }) + '\n' + duelLink(seed));
}
function viewDuelEnd() {
  const t = T(), seed = ui.duelEnd, d = S.duels[seed];
  let verdict = '';
  if (d.opp) verdict = d.pts > d.opp.pts ? t.duel_win : d.pts < d.opp.pts ? t.duel_lose : t.duel_draw;
  let h = topbar() + '<main class="stage"><p class="small-claim">' + esc(t.duel_title) + '</p>' +
    '<p class="big-word" style="font-size:clamp(3rem,15vw,5rem)">' + esc(verdict || t.duel_you) + '</p>' +
    '<div class="vs"><div><small>' + esc(t.duel_you) + '</small><b>' + rowEmoji(d.row) + '</b><span>' + signed(d.pts) + '</span></div>' +
    (d.opp ? '<div><small>' + esc(t.duel_them) + '</small><b>' + rowEmoji(d.opp.row) + '</b><span>' + signed(d.opp.pts) + '</span></div>' : '') + '</div>';
  if (!d.opp) h += '<p class="said">' + esc(t.duel_waiting) + '</p>';
  h += '<div class="spacer"></div><button class="btn" data-act="share-duel">' + esc(t.share) + '</button>' +
    '<button class="btn ghost" data-act="home">' + esc(t.home) + '</button></main>';
  return h;
}
