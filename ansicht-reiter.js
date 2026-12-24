/* global activeSkin, ALM_N, almDone, almS, badgeShelf, betTooOld, claimText, dailyLimit, dailyTip, dayCard, DP, duelFree, esc, fill, ico, inAppMode, lessonCard, levelHint, lvl, passShelf, pctTxt, rankFor, rankIndex, resolvedTips, rulesSheet, S, sicherheitskurve, signed, SKINS, streakDays, T, todayCount, typeCard, ui, utcKey, weekPts */
/* Daumenprobe – Reiter: Leiste unten (Heute, Fortschritt, Einstellungen), die drei Kacheln der Startseite und die Seiten Fortschritt und Einstellungen.
   Klassisches Skript, teilt sich den Gültigkeitsbereich mit den anderen Teilen. */
'use strict';

const TAB_ICONS = {
  home: '<path d="M4 11L12 4L20 11V20H14.5V14.5H9.5V20H4Z"/>',
  stats: '<rect x="4" y="12" width="4" height="8" rx="1.2"/><rect x="10" y="7" width="4" height="13" rx="1.2"/><rect x="16" y="4" width="4" height="16" rx="1.2"/>',
  settings: '<path d="M19.03 10.43L21.22 10.78L21.22 13.22L19.03 13.57L18.08 15.86L19.38 17.65L17.65 19.38L15.86 18.08L13.57 19.03L13.22 21.22L10.78 21.22L10.43 19.03L8.14 18.08L6.35 19.38L4.62 17.65L5.92 15.86L4.97 13.57L2.78 13.22L2.78 10.78L4.97 10.43L5.92 8.14L4.62 6.35L6.35 4.62L8.14 5.92L10.43 4.97L10.78 2.78L13.22 2.78L13.57 4.97L15.86 5.92L17.65 4.62L19.38 6.35L18.08 8.14Z"/><circle cx="12" cy="12" r="3.3"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 9.5H20.5M8 3V6.5M16 3V6.5"/><circle cx="12" cy="14.5" r="2.2"/>',
  book: '<path d="M12 6.5C10 5 7 4.5 3.5 5V19C7 18.5 10 19 12 20.5C14 19 17 18.5 20.5 19V5C17 4.5 14 5 12 6.5Z"/><path d="M12 6.5V20.5"/>',
  check: '<path d="M5 12.5L10 17.5L19 7"/>',
  chev: '<path d="M9 5L16 12L9 19"/>'
};
function tIco(n) { return '<svg class="ic t-' + n + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + TAB_ICONS[n] + '</svg>'; }

function tabbar() {
  const t = T(), cur = ui.view === 'stats' || ui.view === 'settings' ? ui.view : 'home';
  const today = DP.dayKey();
  const ready = S.tips.some(function (x) { return !x.resolved && today > x.claim.due; });
  const remind = backupFaellig();
  function tab(k, label, dot) {
    return '<button class="tab' + (cur === k ? ' on' : '') + '" data-act="tab" data-v="' + k + '"' + (cur === k ? ' aria-current="page"' : '') + '>' +
      tIco(k) + (dot ? '<i class="tdot" aria-hidden="true"></i>' : '') + '<span>' + esc(label) + '</span></button>';
  }
  return '<nav class="tabbar" aria-label="' + esc(t.tab_nav) + '">' + tab('home', t.tab_home) + tab('stats', t.tab_stats, ready) + tab('settings', t.tab_set, remind) + '</nav>';
}

/* „Was ist neu“, aufklappbar in den Einstellungen */
function neuBlock() {
  const N = window.DPX && window.DPX.NEU, t = T();
  if (!N || !N.ENTRIES.length) return '';
  const lang = S.lang === 'en' ? 'en' : 'de';
  const items = N.ENTRIES.slice(0, N.SHOW).map(function (e) {
    return '<li><time datetime="' + esc(e.date) + '">' + esc(e.date.split('-').reverse().join('.')) + '</time> <b>' + esc(e[lang].titel) + '</b> ' + esc(e[lang].satz) + '</li>';
  }).join('');
  return '<section class="neu" aria-labelledby="neu-h"><h2 id="neu-h">' + esc(t.neu_title) + '</h2><ul>' + items + '</ul><p><a href="feed.xml" type="application/atom+xml">' + esc(t.neu_feed) + '</a></p></section>';
}

/* ---------- Kacheln der Startseite ---------- */
function tile(act, v, icon, label, state, off) {
  return '<button class="tile' + (state ? ' ' + state : '') + '"' + (act ? ' data-act="' + act + '"' : '') + (v ? ' data-v="' + esc(v) + '"' : '') + (off ? ' disabled' : '') + '>' +
    '<span class="ti">' + (state === 'done' ? tIco('check') : icon) + '</span><b>' + esc(label) + '</b></button>';
}
function dailyTile() {
  const t = T(), d = dailyTip(utcKey());
  if (d && d.resolved) return tile('share-daily', '', '', t.tile_daily, 'done');
  if (d) return tile('', '', tIco('cal'), t.tile_daily, 'wait', true);
  return tile('daily', '', tIco('cal'), t.tile_daily, 'new');
}
function duelTile() {
  const t = T();
  if (S.duelActive) return tile('duel-continue', '', ico('swords'), t.duel_title, 'new');
  const last = Object.keys(S.duels || {}).filter(function (k) { return S.duels[k].done && S.duels[k].day === utcKey(); })[0];
  if (last && !duelFree()) return tile('duel-show', last, '', t.duel_title, 'done');
  return tile('duel-new', '', ico('swords'), t.duel_title, '');
}
/* Die letzten zehn Duelle zum Wiederansehen: beide Ergebnisse, sobald der Freund seins zurückgeschickt hat */
function duelShelf() {
  const t = T(), ks = Object.keys(S.duels || {}).filter(function (k) { return S.duels[k].done; }).sort(function (a, b) { return S.duels[a].day < S.duels[b].day ? 1 : -1; }).slice(0, 10);
  if (!ks.length) return '';
  return '<details class="dark"' + (ks.some(function (k) { return S.duels[k].neu; }) ? ' open' : '') + '><summary>' + esc(t.duel_list) + '</summary>' + ks.map(function (k) {
    const d = S.duels[k];
    return '<div class="row"><span>' + esc(new Date(d.day + 'T12:00:00Z').toLocaleDateString(S.lang === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long' }) + ' · ' + t.lvl[d.level || 'l']) +
      '<br><small>' + esc(t.duel_you) + ' ' + signed(d.pts) + ' · ' + esc(d.opp ? t.duel_them + ' ' + signed(d.opp.pts) : t.duel_open) + '</small></span><button class="chip" data-act="duel-show" data-v="' + esc(k) + '">' + esc(t.duel_look) + '</button></div>';
  }).join('') + '</details>';
}
function almTile() {
  const t = T(), n = almDone();
  if (n >= ALM_N) return tile('', '', '', t.alm_title, 'done', true);
  return tile('alm', '', tIco('book'), t.alm_title, n ? 'new' : '');
}

/* ---------- Fortschritt ---------- */
function viewStats() {
  const t = T();
  const st = DP.stats(resolvedTips());
  const peak = DP.peak(S.tips), rk = rankFor(peak), sk = streakDays();
  const open = S.tips.filter(function (x) { return !x.resolved; });
  const today = DP.dayKey();
  let h = '<header class="page-top"><h1>' + esc(t.tab_stats) + '</h1></header><main class="page">';
  if (!S.free && dailyLimit() - todayCount() <= 0) h += dayCard();
  const w = weekPts();
  h += '<section class="statgrid">' +
    '<div><b>' + signed(st.pts + almS().pts) + '</b><span>' + esc(t.stat_pts) + '</span></div>' +
    '<div><b>' + (st.total ? pctTxt(Math.round(st.hitRate * 100)) : '–') + '</b><span>' + esc(t.stat_hit) + '</span></div>' +
    '<div><b>' + (st.calibration === null ? '–' : pctTxt(st.calibration)) + '</b><span>' + esc(t.stat_cal) + '</span></div>' +
    '<div><b>' + signed(w.now) + '</b><span>' + esc(t.week_now) + '</span></div>' +
    '</section>';
  h += '<section class="rankline"><div class="rank-top"><b>' + esc(rk.name) + '</b>' + (sk ? '<span class="flame">' + ico('flame') + ' ' + esc(sk === 1 ? t.streak_1 : fill(t.streak_n, { n: sk })) + '</span>' : '') + '</div>' +
    '<div class="rank-bar" aria-hidden="true"><i style="width:' + rk.pct + '%"></i></div>' +
    '<small>' + esc(rk.pending ? fill(t.exam_ready, { r: t.ranks[rk.pending] }) : rk.next === null ? t.top_rank : fill(t.to_next, { n: rk.toNext, r: rk.nextName })) + (peak > st.pts && peak > 0 ? ' · ' + esc(fill(t.peak_short, { n: peak })) : '') + '</small>' +
    '<p class="lore">' + esc(t.rank_lore[rk.i]) + '</p>' +
    (st.total ? '<button class="chip sharestatus" data-act="share-status">' + esc(t.status_share_btn) + '</button>' : '') + '</section>';
  h += lessonCard(st, peak) + levelHint() + typeCard();

  if (open.length) {
    h += '<details class="dark" open><summary>' + esc(t.open_title) + '</summary>';
    open.forEach(function (o) {
      const ready = today > o.claim.due;
      h += '<div class="row"><div>' + esc(claimText(o.claim, S.lang)) +
        '<div class="small">' + (betTooOld(o.claim) ? esc(t.bet_old) + '<br>' : '') + esc(o.tip ? t.yes : t.no) + ', ' + pctTxt(o.conf) + '</div></div><div>' +
        (betTooOld(o.claim) ? '<button class="chip" data-act="drop-bet" data-id="' + esc(o.id) + '">' + esc(t.bet_drop) + '</button>' : ready ? '<button class="chip" data-act="resolve" data-id="' + esc(o.id) + '"' + (ui.busy ? ' disabled' : '') + '>' + esc(t.resolve) + '</button>'
          : '<span class="small">' + esc(fill(t.due, { d: DP.addDays(o.claim.due, 1) })) + '</span>') + '</div></div>';
    });
    if (ui.msg) h += '<p class="small">' + esc(ui.msg) + '</p>';
    h += '</details>';
  }
  if (st.total >= 5) h += sicherheitskurve(st);
  h += duelShelf() + passShelf() + badgeShelf();
  h += '<details class="dark"><summary>' + esc(t.history) + '</summary>';
  const recent = resolvedTips().slice(-8).reverse();
  if (!recent.length) h += '<p class="small">' + esc(t.none) + '</p>';
  recent.forEach(function (r) {
    h += '<div class="row"><span>' + esc(claimText(r.claim, S.lang)) + '</span><span class="' + (r.pts >= 0 ? 'pts-pos' : 'pts-neg') + '">' + signed(r.pts) + '</span></div>';
  });
  h += '</details></main>';
  return h + tabbar();
}

/* ---------- Einstellungen: gruppierte Liste wie in iOS ---------- */
function seg(act, items, cur, label) {
  return '<div class="seg" role="group" aria-label="' + esc(label) + '">' + items.map(function (it) {
    return '<button data-act="' + act + '" data-v="' + it[0] + '" aria-pressed="' + (cur === it[0]) + '">' + esc(it[1]) + '</button>';
  }).join('') + '</div>';
}
function setRow(label, right) { return '<div class="srow"><span>' + esc(label) + '</span>' + right + '</div>'; }
function setMore(label, inner, id, open) {
  return '<details class="srow more"' + (id ? ' id="' + id + '"' : '') + (open ? ' open' : '') + '><summary><span>' + esc(label) + '</span>' + tIco('chev') + '</summary><div class="sbody">' + inner + '</div></details>';
}
function setLink(label, act, v, href) {
  if (href) return '<a class="srow link" href="' + href + '"><span>' + esc(label) + '</span>' + tIco('chev') + '</a>';
  return '<button class="srow link" data-act="' + act + '"' + (v ? ' data-v="' + v + '"' : '') + '><span>' + esc(label) + '</span>' + tIco('chev') + '</button>';
}
/* Erst erinnern, wenn es etwas zu verlieren gibt: ab 20 Tipps, dann höchstens einmal je Woche. */
function backupFaellig() { return S.tips.length >= 20 && Date.now() - (S.lastExport || 0) > 7 * 86400000; }
function viewSettings() {
  const t = T(), ri = rankIndex(), m = window.dpMode ? window.dpMode.get() : 'auto';
  let h = '<header class="page-top"><h1>' + esc(t.tab_set) + '</h1></header><main class="page settings">';
  if (backupFaellig()) h += '<button class="notice" data-act="to-backup">' + ico('save') + ' ' + esc(t.remind) + '</button>';

  const skins = '<div class="sdots">' + SKINS.map(function (k) {
    const ok = ri >= k[1], name = t.skins[k[0]];
    return '<button class="sdot" data-act="skin" data-v="' + k[0] + '" aria-pressed="' + (activeSkin() === k[0]) + '" aria-label="' + esc(ok ? name : name + ', ' + fill(t.skin_locked, { r: t.ranks[k[1]] })) + '"' + (ok ? '' : ' disabled') + '><i style="background:' + k[2] + '"></i></button>';
  }).join('') + '</div>';
  h += '<section class="sgroup">' +
    setRow(t.set_lang, seg('lang', [['de', 'Deutsch'], ['en', 'English']], S.lang, t.set_lang)) +
    setRow(t.mode_label, seg('mode-set', [['auto', t.mode_auto], ['light', t.mode_light], ['dark', t.mode_dark]], m, t.mode_label)) +
    setRow(t.skin_title, skins) +
    '<div id="app-slot"></div>' +
    '</section>';

  h += '<h2 class="shead">' + esc(t.set_game) + '</h2><section class="sgroup">' +
    setRow(t.lvl_title, seg('level', [['s', t.lvl.s], ['m', t.lvl.m], ['l', t.lvl.l]], lvl(), t.lvl_title)) +
    setLink(S.free ? t.free_end : t.free_go, 'free') +
    setMore(t.duel_paste, '<div class="duelx pasterow"><input id="invpaste" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' + esc(t.duel_paste_ph) + '"><button class="chip go" data-act="duel-paste-go">' + esc(t.duel_paste_go) + '</button></div>') +
    '</section>';

  h += '<h2 class="shead">' + esc(t.set_help) + '</h2><section class="sgroup">' +
    setMore(t.rules_title, rulesSheet()) +
    setLink(t.faq_title, 'faq') +
    setLink(t.school_card_t, '', '', S.lang === 'en' ? 'classroom' : 'unterricht') +
    (inAppMode() ? '' : setMore(t.app_title, '<p class="small">' + esc(t.app_text) + '</p>')) +
    '</section>';

  h += '<h2 class="shead">' + esc(t.set_data) + '</h2><section class="sgroup">' +
    setMore(t.backup, '<p class="small">' + esc(t.backup_help) + '</p>' +
      '<button class="btn ghost" data-act="export-file">' + esc(t.export_file) + '</button>' +
      '<button class="btn ghost" data-act="export-code">' + esc(t.export_code) + '</button>' +
      '<h2 style="margin-top:18px">' + esc(t.import_title) + '</h2>' +
      '<textarea id="imp" placeholder="' + esc(t.import_ph) + '"></textarea>' +
      '<button class="btn ghost" data-act="import-text">' + esc(t.import_btn) + '</button>' +
      '<button class="btn ghost" data-act="import-file">' + esc(t.import_file) + '</button>' +
      '<input id="impfile" type="file" accept="application/json,.json,.txt" hidden>' +
      '<p class="small" id="bmsg" style="margin-top:10px"></p>', 'backup') +
    setMore(t.neu_title, neuBlock()) +
    '</section>';
  h += '</main>';
  return h + tabbar();
}
