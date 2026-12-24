/* global almS, almTile, canPicture, claimsFromSeed, cleanSide, claimText, confWord, dailyLimit, dailyTile, DP, duelTile, esc, examRecs, fill, firstRun, freeLeft, freeOff, header, ico, lvl, measuredText, mlabel, openClaim, rankFor, render, reportLink, resolvedTips, rowDots, S, save, shareText, signed, siteUrl, steps, streakDays, T, tabbar, THUMB, timerHtml, toast, todayCount, todaySlots, topbar, ui, utcKey */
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
    '<button class="btn" data-act="share-day">' + esc(t.day_share) + '</button>' + (canPicture() && done.length ? '<button class="btn ghost" data-act="share-pic">' + esc(t.pic_btn) + '</button>' : '') +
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
  shareText(text + '\n\n' + siteUrl());
}

function shareDay() {
  const t = T(), list = todayTips(), done = list.filter(function (x) { return x.resolved; });
  const pts = done.reduce(function (a, x) { return a + (x.pts || 0); }, 0);
  const hits = done.filter(function (x) { return DP.isHit(x.tip, x.outcome); }).length;
  const d = new Date().toLocaleDateString(S.lang === 'en' ? 'en-GB' : 'de-DE', { day: 'numeric', month: 'long' });
  shareText(fill(t.day_share_text, { d: d, row: dayRow(list), h: hits, n: done.length, p: signed(pts) }) + '\n\n' + siteUrl());
}
setInterval(function () { const el = document.getElementById('daycd'); if (el) el.textContent = countdownText(); }, 30000);

function invitePill() { return inviteOpen() ? '<button class="hpill" data-act="invite">' + esc(T().duel_invite) + '</button>' : ''; }
function freeHome() {
  const t = T(), mine = S.tips.filter(function (x) { return x.resolved && x.free && x.ts >= (S.freeStart || 0); });
  const hits = mine.filter(function (x) { return DP.isHit(x.tip, x.outcome); }).length;
  return header() + '<main class="freehome"><b class="free-h">' + esc(t.free_title) + '</b><p>' + esc(t.free_sub) + '</p>' +
    (mine.length ? '<p class="free-score">' + esc(fill(t.free_score, { h: hits, n: mine.length })) + '</p>' : '') +
    (freeLeft() > 0 ? '<button class="btn" data-act="start">' + esc(t.free_next) + '</button><p class="free-left">' + esc(fill(t.free_left, { n: freeLeft() })) + '</p>'
      : '<p class="free-left">' + esc(t.free_empty) + '</p>') +
    invitePill() + '<button class="btn ghost" data-act="free">' + esc(t.free_end) + '</button></main>';
}
function viewHome() {
  if (S.free) return freeHome() + tabbar();
  const t = T();
  const st = DP.stats(resolvedTips());
  const left = dailyLimit() - todayCount();
  const peak = DP.peak(S.tips);
  const rk = rankFor(peak), sk = streakDays();
  const today = DP.dayKey();
  const ready = S.tips.filter(function (x) { return !x.resolved && today > x.claim.due; }).length;
  /* Startseite: nur Punktestand, Rang, die zehn Plätze von heute, ein Knopf und drei Kacheln. Alles andere liegt unter Fortschritt und Einstellungen. */
  let h = '<i class="sp-top"></i><header class="home-top">' + THUMB + '<h1 class="mark">' + esc(t.title) + '</h1></header>';
  h += '<main class="home">';
  h += '<section class="hcard">' +
    '<b class="hero-n">' + signed(st.pts + almS().pts) + '</b>' +
    '<span class="hrank">' + esc(rk.name) + (sk ? ' <span class="flame">' + ico('flame') + sk + '</span>' : '') + '</span>' +
    '<div class="rank-bar" role="img" aria-label="' + esc(rk.next === null ? t.top_rank : fill(t.to_next, { n: rk.toNext, r: rk.nextName })) + '"><i style="width:' + rk.pct + '%"></i></div>';
  if (rk.pending) {
    h += S.examActive ? '<button class="btn" data-act="exam-start">' + esc(fill(t.exam_cont, { i: examRecs(S.examActive.key).length })) + '</button>'
      : S.examDay === utcKey() ? '<p class="hsub">' + esc(t.exam_tomorrow) + '</p>' : '<button class="btn" data-act="exam-start">' + esc(t.exam_start) + '</button>';
  }
  if (left > 0) {
    h += '<div class="hdots" role="img" aria-label="' + esc(fill(t.left, { n: left })) + '">' + todaySlots().map(function (k) { return '<i class="' + k + '"></i>'; }).join('') + '</div>' +
      '<p class="hsub">' + esc(fill(t.left_short, { n: left })) + '</p>' +
      '<button class="btn go" data-act="start">' + esc(firstRun() ? t.first_go : t.go) + '</button>';
  } else {
    h += '<div class="hdots" aria-hidden="true">' + todaySlots().map(function (k) { return '<i class="' + k + '"></i>'; }).join('') + '</div>' +
      '<p class="hsub" id="daycd">' + esc(countdownText()) + '</p>' +
      '<button class="btn go" data-act="tab" data-v="stats">' + esc(t.day_title) + '</button>';
  }
  h += '</section>';
  /* Höchstens ein Zusatzknopf, der dringendste zuerst: Die Startseite bleibt auf einem Bildschirm. Ist er erledigt, kommt der nächste. */
  const neu = Object.keys(S.duels).filter(function (k) { return S.duels[k].neu; })[0];
  const offen = duelUnsent();
  if (neu) h += '<button class="hpill" data-act="duel-show" data-v="' + esc(neu) + '">' + esc(t.duel_got) + '</button>';
  else if (inviteOpen()) h += invitePill();
  else if (offen) h += '<button class="hpill" data-act="duel-show" data-v="' + esc(offen) + '">' + esc(duelGuest(S.duels[offen]) ? t.duel_reply : t.duel_send) + '</button>';
  else if (ready) h += '<button class="hpill" data-act="tab" data-v="stats">' + esc(fill(t.ready_n, { n: ready })) + '</button>';
  h += '<div class="tiles">' + dailyTile() + duelTile() + almTile() + '</div>';
  h += storeNeu();
  h += '</main><i class="sp-bot"></i>';
  return h + tabbar();
}

/* NEU: die App im App Store (offizielles Apple-Badge, unverändert). Nicht in der App selbst und nicht als Home-Bildschirm-App. */
function storeNeu() {
  if (window.Capacitor || inAppMode()) return '';
  const t = T(), en = S.lang === 'en';
  return '<p class="store-neu"><span class="neu-marke">' + esc(t.store_neu) + '</span> <span class="store-t">' + esc(t.store_text) + '</span>' +
    '<a class="store-b" href="https://apps.apple.com/' + (en ? '' : 'de/') + 'app/daumenprobe/id6847203505">' +
    '<img src="/img/store/app-store-' + (en ? 'en' : 'de') + '.svg" alt="' + esc(t.store_alt) + '" width="120" height="40"></a></p>';
}

function viewFaq() {
  const t = T();
  let h = '<header class="top"><button class="chip back" data-act="faq-close">‹ ' + esc(t.tab_set) + '</button></header>';
  h += '<main class="stage faq"><h1 class="faq-h">' + esc(t.faq_title) + '</h1>';
  t.faq.forEach(function (x) { h += '<details class="sheet dark"><summary>' + esc(x[0]) + '</summary><p>' + esc(x[1]) + '</p></details>'; });
  return h + '</main>';
}

/* Verwerfen-Knopf: sagt je nach Modus klar, was es kostet */
function cancelBtn() {
  const t = T();
  if (ui.practice) return '<button class="linkbtn" data-act="home">' + esc(t.home) + '</button>';
  let main, sub, cls;
  if (ui.busy) return '';
  if (ui.duel || ui.exam || ui.daily) { main = t.cancel_later; sub = ui.exam || ui.error ? t.cancel_later_sub : t.cancel_later_clock; cls = 'free'; }
  else if (ui.error) { main = t.cancel_free; sub = t.cancel_free_sub; cls = 'free'; }
  else if (S.free) { main = t.cancel; sub = t.cancel_free_play; cls = 'free'; }
  else { main = t.cancel; sub = t.cancel_cost; cls = 'cost'; }
  return '<button class="discard ' + cls + '" data-act="home"><b>' + (cls === 'cost' ? ico('alert') + ' ' : '') + esc(main) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</button>';
}
/* Läuft die Messung oder ist sie ausgefallen? Gleicher Hinweis in der Frage (freies Spiel) und bei der Sicherheit. */
function measureState() {
  const t = T();
  if (ui.busy) return '<p class="hint wait" id="measuring" role="status">' + esc(mlabel(ui.claim, 'measuring')) + '</p>';
  if (ui.error) return '<div class="notice" role="alert">' + esc(t.err) + '</div><button class="btn" data-act="retry">' + esc(t.retry) + '</button>' +
    (ui.duel || ui.exam ? '<button class="btn ghost" data-act="give-up">' + esc(ui.duel ? t.duel_stop : t.exam_stop) + '</button>' : '') + '<p class="small reportrow">' + reportLink('reportlink') + '</p>';
  return '';
}
function viewTip() {
  const t = T(), state = measureState();
  return topbar() + '<main class="stage">' + timerHtml() + '<div class="deck"><div class="swipe" id="swipe">' +
    '<div class="tint yes"></div><div class="tint no"></div>' +
    '<span class="stamp yes">' + esc(t.yes) + '!</span><span class="stamp no">' + esc(t.no) + '!</span>' +
    '<h1 class="claim-big" lang="' + S.lang + '">' + esc(claimText(ui.claim, S.lang)) + '</h1>' + (ui.practice ? '<span class="finger" aria-hidden="true">' + ico('point', 'big') + '</span>' : '') + '</div></div>' +
    (state || (ui.practice ? '<p class="hint practice">' + esc(t.pr_swipe) + '</p>' : '<p class="hint">' + esc(t.swipe_hint) + '</p>') +
    '<div class="thumbs">' +
    '<button class="thumb" data-act="tip" data-v="0"><span class="emoji" aria-hidden="true">' + ico('up', 'big down') + '</span>' + esc(t.no) + '</button>' +
    '<button class="thumb" data-act="tip" data-v="1"><span class="emoji" aria-hidden="true">' + ico('up', 'big') + '</span>' + esc(t.yes) + '</button></div>') +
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
  let h = topbar() + '<main class="stage conf">' + timerHtml() +
    '<p class="small-claim">' + esc(claimText(ui.claim, S.lang)) + '</p>' +
    '<p class="verdict">' + esc(ui.tip ? t.yes : t.no) + '.</p>' +
    '<h1 class="ask">' + esc(t.confTitle) + '</h1>' +
    (lvl() === 'l' ? '<div class="pct"><span id="pct">' + c + '</span><small>%</small></div>'
      : '<div class="pct word"><span id="pct">' + esc(confWord(c)) + '</span></div>') +
    '<p class="lbl" id="lbl">' + esc(confLabel(c)) + '</p>' +
    '<input id="sl" class="slider" type="range" min="0" max="' + (steps().length - 1) + '" step="1" value="0" style="--p:0%" aria-label="' + esc(t.confTitle) + '"' + (ui.busy ? ' disabled' : '') + '>' +
    '<div class="stake"><div class="plus"><span>' + esc(t.rules_cols[1]) + '</span><b id="pHit">' + signed(s.hit) + '</b></div>' +
    '<div class="minus"><span>' + esc(t.rules_cols[2]) + '</span><b id="pMiss">' + signed(s.miss) + '</b></div></div>' +
    '<p class="small' + (ui.practice ? ' practice' : '') + '" style="margin-top:10px">' + esc(ui.practice ? t.pr_conf : (lvl() === 'l' ? t.conf_hint_l : t.lv[lvl()] ? t.lv[lvl()].hint : t.conf_hint)) + '</p>' +
    '<div class="spacer"></div>';
  h += measureState();
  if (!ui.error) h += '<button class="btn" data-act="measure"' + (ui.busy ? ' disabled' : '') + '>' + esc(mlabel(ui.claim, 'measure')) + '</button>';
  if (!ui.busy && !ui.error && ui.backFor !== ui.claim) h += '<button class="btn ghost" data-act="back">← ' + esc(t.back) + '</button>';
  h += cancelBtn() + '</main>';
  return h;
}

/* ---------- Duell: gleiche fünf Behauptungen per Link, Ergebnis des Freundes steckt im Link (nach dem #, geht nie an einen Server) ---------- */
function duelClaims(seed) { return claimsFromSeed('duell:' + seed, 5); }
function duelRecs(seed) { return S.tips.filter(function (t) { return t.duel === seed; }).sort(function (a, b) { return a.ts - b.ts; }); }
/* Ein Duell pro Tag und Stufe */
function duelToday(level) { return Object.keys(S.duels || {}).some(function (k) { return S.duels[k].day === utcKey() && (!level || (S.duels[k].level || 'l') === level); }); }
function duelFree() { return ['s', 'm', 'l'].some(function (l) { return !duelToday(l); }); }
function rowEmoji(row) { return row.split('').map(function (c) { return c === 'h' ? '🟩' : '🟥'; }).join(''); }
/* Einladung aus einem Link oder Linkteil lesen (…#d=seed&o=hhmhm&p=12, Antworten enden auf &r=1); null, wenn keine drin steckt */
function parseInvite(str) {
  const m = /[#&]d=([a-z0-9]{4,12})(?:&o=([hm]{5}))?(?:&p=(-?\d{1,4}))?(?:&t=(\d{1,3}))?(?:&l=([sml]))?/i.exec(String(str || ''));
  return m ? { seed: m[1].toLowerCase(), row: m[2] || null, pts: m[3] === undefined ? null : Number(m[3]), secs: m[4] === undefined ? null : Number(m[4]), lv: m[5] ? m[5].toLowerCase() : 'l', re: /&r=1\b/.test(str) } : null;
}
/* Die Einladung bleibt sieben Tage im Spielstand, damit „Später“ und ein Neustart sie nicht verlieren. true, wenn im Link eine steckt. */
function readInvite() {
  const iv = parseInvite(location.hash);
  if (iv) { takeInvite(iv); return true; }
  if (S.invite && !(Date.now() - S.invite.ts < 7 * 864e5)) delete S.invite;
  if (S.invite && !ui.invite) ui.invite = S.invite;
  return false;
}
function takeInvite(iv) {
  ui.invite = iv;
  if (!iv.re) { S.invite = Object.assign({ ts: Date.now() }, iv); save(S); }
  if (window.Capacitor) clearHash(); /* sonst löst derselbe Link beim nächsten Antippen in der App nichts aus */
}
function dropInvite() { ui.invite = null; delete S.invite; }
function clearHash() { try { history.replaceState(null, '', location.pathname); } catch (e) { /* egal */ } }
/* Neuer Duell-Link: aus jeder Ansicht heraus zeigen. Mitten in einer Frage nur Bescheid sagen, die Startseite zeigt ihn dann an. */
function openInvite() {
  const mid = ui.view === 'tip' || ui.view === 'conf' || ui.busy;
  if (!mid && S.free) freeOff();
  if (duelAnswer() || !inviteOpen()) return;
  if (mid) { toast(T().duel_invite_home); return; }
  ui.msg = ''; ui.view = 'invite'; render();
}
/* Link zu einem Duell, das hier schon gespielt ist: Ergebnis des Freundes übernehmen und den Vergleich zeigen. Mitten in einer Frage nur merken, die Startseite zeigt es dann an. */
function duelAnswer() {
  const iv = ui.invite, d = iv && S.duels[iv.seed];
  if (!d || !d.done) return false;
  const opp = cleanSide(iv), own = !iv.re && d.row === iv.row && d.pts === iv.pts;
  if (opp && !own && (!d.opp || d.got)) { d.opp = opp; d.got = true; d.neu = true; save(S); }
  dropInvite(); save(S); ui.msg = ''; clearHash();
  if (ui.view === 'tip' || ui.view === 'conf' || ui.busy) { if (d.neu) toast(T().duel_got); } else openDuel(iv.seed);
  return true;
}
function openDuel(seed) {
  if (S.duels[seed].neu) { delete S.duels[seed].neu; save(S); }
  ui.duelEnd = seed; ui.view = 'duelend'; render();
}
/* Wer eingeladen wurde, schickt sein Ergebnis zurück; wer eingeladen hat, bekommt es */
function duelGuest(d) { return !!d.opp && !d.got; }
/* Gespielt, aber noch nicht verschickt (sieben Tage lang): Sonst wartet der andere vergeblich */
function duelUnsent() {
  return Object.keys(S.duels).filter(function (k) { const d = S.duels[k]; return d.done && !d.got && (duelGuest(d) ? !d.sent : d.sent === false) && Date.now() - new Date(d.day) < 7 * 864e5; }).pop();
}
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
  openClaim(duelClaims(a.seed)[i], { duel: { seed: a.seed, i: i } }); render();
}
function finishDuel(seed) {
  const recs = duelRecs(seed);
  const d = S.duels[seed] || (S.duels[seed] = { day: utcKey() });
  d.row = recs.map(function (r) { return DP.isHit(r.tip, r.outcome) ? 'h' : 'm'; }).join('');
  d.pts = recs.reduce(function (a, r) { return a + (r.pts || 0); }, 0);
  d.secs = recs.reduce(function (a, r) { return a + (r.secs || 0); }, 0);
  d.done = true;
  S.duelActive = null; save(S);
  ui.duel = null; ui.duelEnd = seed; ui.view = 'duelend'; render();
}
function duelLink(seed) {
  const d = S.duels[seed];
  return siteUrl() + '#d=' + seed + '&o=' + d.row + '&p=' + d.pts + (d.secs ? '&t=' + d.secs : '') + '&l=' + (d.level || 'l') + (duelGuest(d) ? '&r=1' : '');
}
function inviteLink(iv) {
  return siteUrl() + '#d=' + iv.seed + (iv.row ? '&o=' + iv.row : '') + (iv.pts === null ? '' : '&p=' + iv.pts) + (iv.secs === null ? '' : '&t=' + iv.secs) + '&l=' + iv.lv + (iv.re ? '&r=1' : '');
}
/* Drei Nachrichten: Einladung, Revanche und Antwort. Wer eingeladen wurde, verschickt immer die Antwort, nie eine neue Herausforderung. */
function duelText(d) {
  const t = T(), secs = function (x) { return x.secs ? ' · ' + fill(t.in_secs, { s: x.secs }) : ''; };
  const o = { l: t.lvl[d.level || 'l'], row: rowEmoji(d.row), p: signed(d.pts), s: secs(d) };
  if (!d.opp) return fill(d.rev ? t.duel_again_text : t.duel_share_text, o);
  o.v = d.pts > d.opp.pts ? t.duel_reply_win : d.pts < d.opp.pts ? t.duel_reply_lose : t.duel_reply_draw;
  o.row2 = rowEmoji(d.opp.row); o.p2 = signed(d.opp.pts); o.s2 = secs(d.opp);
  return fill(t.duel_reply_text, o);
}
function shareDuel(seed) {
  const t = T(), d = S.duels[seed];
  if (!d || !d.done || d.got) return; /* Antwort ist da: hier gibt es nichts mehr zu verschicken */
  const guest = duelGuest(d);
  shareText(duelText(d) + '\n\n' + duelLink(seed), guest ? '' : t.duel_copied, function () {
    S.duels[seed].sent = true; save(S);
    /* Geteilt: zurück zur Startseite. Beim Abbrechen bleibt die Ansicht stehen. */
    if (ui.view !== 'duelend' || ui.duelEnd !== seed) return;
    ui.duelEnd = null; ui.view = 'home'; render();
    if (navigator.share && navigator.maxTouchPoints > 0) toast(guest ? t.duel_sent_back : t.duel_sent);
  });
}
/* Offene Einladung aus einem Duell-Link: führt direkt hierher, nie erst in die Tagesfrage */
function inviteOpen() { return !!(ui.invite && !(S.duels[ui.invite.seed] && S.duels[ui.invite.seed].done)); }
function viewInvite() {
  const t = T(), iv = ui.invite;
  if (!iv) return viewHome();
  const lv = iv.lv || 'l';
  let h = '<header class="top"><button class="chip back" data-act="home">‹ ' + esc(t.home) + '</button></header>' +
    '<main class="stage duelpick">' + (iv.re ? '' : '<p class="small-claim">' + esc(t.duel_invite) + '</p>') +
    '<h1 class="big-word" style="font-size:clamp(3rem,15vw,5rem)">' + esc(t.duel_title) + '</h1>';
  if (iv.row) h += '<div class="vs"><div><small>' + esc(t.duel_them) + '</small><b>' + rowDots(iv.row) + '</b><span>' + signed(iv.pts || 0) + '</span>' + (iv.secs ? '<small>' + esc(fill(t.in_secs, { s: iv.secs })) + '</small>' : '') + '</div></div>';
  h += '<p class="said voll">' + (iv.re ? esc(t.duel_elsewhere) : esc(fill(t.duel_level, { l: t.lvl[lv] })) + '<br>' + esc(t.duel_sub) + '<br><b>' + esc(t.duel_reply_soon) + '</b>') + '</p>';
  const a = S.duelActive && S.duelActive.seed !== iv.seed ? S.duelActive : null; /* erst das laufende Duell zu Ende spielen */
  const wait = !a && !S.duelActive && duelToday(lv); /* Stufe heute schon gespielt: die Einladung wartet */
  if (a || wait) h += '<p class="hint invite-wait">' + esc(a ? t.duel_first : t.duel_tomorrow) + '</p>';
  h += '<div class="spacer"></div>';
  if (iv.re) return h + '<button class="btn go" data-act="duel-copy-link">' + esc(t.duel_copy_link) + '</button>' + (a || wait ? '' : '<button class="btn ghost" data-act="duel-accept">' + esc(t.duel_self) + '</button>') + '<button class="btn ghost" data-act="home">' + esc(t.home) + '</button></main>';
  return h + (wait ? '' : a ? '<button class="btn go" data-act="duel-continue">' + esc(fill(t.duel_cont, { i: duelRecs(a.seed).length })) + '</button>' : '<button class="btn go" data-act="duel-accept">' + esc(t.duel_accept) + '</button>') + '<button class="btn' + (wait ? '' : ' ghost') + '" data-act="home">' + esc(wait ? t.home : t.duel_later) + '</button>' +
    /* Home-Bildschirm-App mit eigenem Speicher: Link kopieren und dort unter „Duell-Link einfügen“ einsetzen */
    (!window.Capacitor && !inAppMode() && navigator.maxTouchPoints > 0 ? '<button class="linkbtn" data-act="duel-copy-link">' + esc(t.duel_copy_link) + '</button>' : '') + '</main>';
}
function viewDuelPick() {
  const t = T();
  let h = '<header class="top"><button class="chip back" data-act="home">‹ ' + esc(t.home) + '</button></header>' +
    '<main class="stage duelpick"><p class="small-claim">' + esc(t.duel_title) + '</p>' +
    '<h1 class="big-word" style="font-size:clamp(2.2rem,11vw,3.6rem)">' + esc(t.duel_pick) + '</h1>' +
    '<p class="said">' + esc(t.duel_pick_sub) + '</p>';
  h += '<div class="picks">';
  ['s', 'm', 'l'].forEach(function (k, i) {
    h += '<button class="pickcard lv-' + k + '" data-act="duel-go" data-v="' + k + '"' + (duelToday(k) ? ' disabled' : '') + '><span class="pk-main"><b>' + esc(t.lvl[k]) + '</b>' +
      (duelToday(k) ? '<span class="pk-line">' + esc(t.duel_pick_done) + '</span></span>' : '<span class="pk-line">' + esc(t.duel_pick_hit[k]) + '</span><span class="pk-line">' + esc(t.duel_pick_miss[k]) + '</span></span>') +
      '<span class="pk-meter" aria-hidden="true"><i class="' + (i >= 0 ? 'on' : '') + '"></i><i class="' + (i >= 1 ? 'on' : '') + '"></i><i class="' + (i >= 2 ? 'on' : '') + '"></i></span></button>';
  });
  h += '</div>';
  if (ui.msg) h += '<p class="hint">' + esc(ui.msg) + '</p>';
  return h + '<div class="spacer"></div></main>';
}
function viewDuelEnd() {
  const t = T(), seed = ui.duelEnd, d = S.duels[seed];
  let verdict = '';
  if (d.opp) verdict = d.pts > d.opp.pts ? t.duel_win : d.pts < d.opp.pts ? t.duel_lose : t.duel_draw;
  let h = topbar() + '<main class="stage"><p class="small-claim">' + esc(t.duel_title) + ' · ' + esc(t.lvl[d.level || 'l']) + '</p>' +
    '<h1 class="big-word" style="font-size:clamp(2.2rem,10.5vw,4rem);overflow-wrap:anywhere">' + esc(verdict || t.duel_mine) + '</h1>' +
    '<div class="vs"><div><small>' + esc(t.duel_you) + '</small><b>' + rowDots(d.row) + '</b><span>' + signed(d.pts) + '</span>' + (d.secs ? '<small>' + esc(fill(t.in_secs, { s: d.secs })) + '</small>' : '') + '</div>' +
    (d.opp ? '<div><small>' + esc(t.duel_them) + '</small><b>' + rowDots(d.opp.row) + '</b><span>' + signed(d.opp.pts) + '</span>' + (d.opp.secs ? '<small>' + esc(fill(t.in_secs, { s: d.opp.secs })) + '</small>' : '') + '</div>' : '') + '</div>';
  const guest = duelGuest(d);
  const todo = guest && !d.sent; /* Ergebnis noch nicht zurück: nur dieser eine Knopf zählt, die Revanche kommt danach */
  if (!d.opp || guest) h += '<p class="said voll">' + esc(todo ? t.duel_reply_hint : guest ? t.duel_reply_done : t.duel_waiting) + '</p>';
  /* Beide Ergebnisse sind ausgetauscht: jetzt zählt die Revanche, sonst das Verschicken */
  const fertig = d.got || (guest && d.sent);
  const mehr = duelFree() && !todo ? '<button class="btn' + (fertig ? '' : ' ghost') + '" data-act="duel-new">' + esc(d.opp ? t.duel_again : t.duel_more) + '</button>' : '';
  const weg = d.got ? '' : '<button class="btn' + (fertig && mehr ? ' ghost' : todo ? ' go' : '') + '" data-act="share-duel">' + esc(guest ? t.duel_reply : t.duel_send) + '</button>';
  h += '<div class="spacer"></div>' + (fertig ? mehr + weg : weg + mehr) +
    '<button class="btn ghost" data-act="home">' + esc(t.home) + '</button></main>';
  return h;
}
