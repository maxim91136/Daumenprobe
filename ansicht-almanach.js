/* global S, T, esc, fetchJson, fill, hashStr, ico, langs, mulberry, render, save, ui, utcKey */
/* Daumenprobe – Ansichten: Almanach. Klassisches Skript, wird in der Reihenfolge aus index.html geladen und teilt sich den Gültigkeitsbereich mit den anderen Teilen. */
'use strict';

/* ---------- Almanach: vergangene Ereignisse, wahr oder falsch. Nur Bonus, nie Minus. ---------- */
const ALM_N = 3, ALM_HIT = 4, ALM_ALL = 4;
const ALM_NO = /krieg|schlacht|mord|attentat|anschlag|massaker|hinricht|terror|holocaust|völkermord|genozid|hitler|nazi|nationalsozial|\bns-|getötet|\btote[nr]?\b|\btod|opfer|selbstmord|suizid|absturz|abgestürzt|unglück|katastroph|erdbeben|überschwemm|\bflut|seuche|\bpest\b|epidemie|pandemie|hunger|folter|vergewalt|geisel|entführ|bombe|angriff|invasion|besetz|erschoss|hingerichtet|gefangen|sklav|verbrech|\bwaffe|waffen|rebellion|aufstand|putsch|kämpf|sprengstoff|\bbrand\b|brannte|feuer|explosion|ertrunk|untergang|versenk|unfall|stirbt|sterben|starb|ums leben|vergift|drogen|konzentrationslager|deport|vertreib|ethnisch|armee|militär|soldat|truppen|\bwar\b|battle|murder|assassin|attack|massacre|execut|terror|holocaust|genocide|nazi|killed|\bdead\b|death|victim|suicide|crash|disaster|earthquake|flood|plague|epidemic|famine|torture|hostage|kidnap|bomb|invasion|occup|\bshot\b|prisoner|slave|crime|weapon|uprising|\bcoup\b|explosion|drown|\bsank\b|accident|\bdies\b|\bdied\b|poison|deport|riot|siege|troops|military|soldier|shipwreck|\bfire\b|\bmassacre/i;
const ALM_YES = /erfind|eröffn|entdeck|landung|landet|premiere|weltmeister|olympi|gründ|uraufführ|\berste[rnms]?\b|\bstart|rakete|patent|weltrekord|veröffentlich|erscheint|\bfilm|\boper\b|roman|musical|fernseh|radio|telefon|computer|internet|satellit|raumfahr|astronaut|\bmond|\bmars\b|sonde|eisenbahn|brücke|turm|museum|\bzoo\b|universität|nobelpreis|erstmals|krönung|invent|discover|opens|opened|launch|landed|premiere|founded|first|record|champion|olympic|satellite|spacecraft|astronaut|moon|telephone|patent|published|released|bridge|tower|museum|university|nobel/i;
const ALM_DULL = /uraufführ|uraufgeführt|erstaufführ|\boper\b|\bopern|operette|ballett|sinfonie|symphon|schauspiel|\bdrama|theaterstück|singspiel|\bopera\b|operetta|ballet|symphony|\bplay\b/i;
function almS() { if (!S.alm || typeof S.alm !== 'object') S.alm = { pts: 0, days: {} }; if (!S.alm.days) S.alm.days = {}; return S.alm; }
function almToday() { return almS().days[utcKey()] || []; }
function almDone() { return almToday().length; }
function almDate(key, year, lang) {
  const p = key.split('-').map(Number);
  let d = '';
  try { d = new Date(Date.UTC(2000, p[1] - 1, p[2])).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }); } catch (e) { d = p[2] + '.' + p[1] + '.'; }
  return d + ' ' + year;
}
/* Aus der Wikipedia-Liste drei Ereignisse wählen (für alle am selben Tag gleich) und je ein Jahr wahr oder verändert zeigen. */
function almBuild(events, key, lang) {
  const nowY = new Date().getUTCFullYear();
  const ok = (events || []).filter(function (e) {
    return e && typeof e.text === 'string' && typeof e.year === 'number' && e.year >= 1000 && e.year < nowY && e.text.length >= 25 && e.text.length <= 170 &&
      !/\d{4}/.test(e.text) && !ALM_NO.test(e.text);
  }).sort(function (a, b) { return a.text < b.text ? -1 : a.text > b.text ? 1 : 0; });
  const r = mulberry(hashStr('alm:' + key + ':' + lang));
  const shuffle = function (a) { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const tmp = x[i]; x[i] = x[j]; x[j] = tmp; } return x; };
  /* Opern- und Theater-Uraufführungen kennt kaum jemand und die Liste ist voll davon: nur nehmen, wenn sonst nichts da ist. */
  const dull = function (e) { return ALM_DULL.test(e.text); };
  const good = shuffle(ok.filter(function (e) { return ALM_YES.test(e.text) && !dull(e); }));
  const rest = shuffle(ok.filter(function (e) { return !ALM_YES.test(e.text) && !dull(e); }));
  const last = shuffle(ok.filter(dull));
  const chosen = good.concat(rest, last).slice(0, ALM_N);
  return chosen.map(function (e) {
    const truth = r() < 0.5;
    let y = e.year;
    if (!truth) {
      const span = e.year >= 1900 ? [2, 9] : e.year >= 1700 ? [5, 30] : [10, 120];
      const d = span[0] + Math.floor(r() * (span[1] - span[0] + 1));
      const dir = r() < 0.5 ? -1 : 1;
      y = e.year + dir * d;
      if (y < 1000 || y >= nowY) y = e.year - dir * d;
      if (y < 1000 || y >= nowY || y === e.year) y = e.year > 1500 ? e.year - 7 : e.year + 7;
    }
    return { text: e.text, year: e.year, shown: y, truth: truth };
  });
}
function almFetch(key, lang) {
  const p = key.split('-');
  const url = 'https://api.wikimedia.org/feed/v1/wikipedia/' + (lang === 'de' ? 'de' : 'en') + '/onthisday/events/' + p[1] + '/' + p[2];
  return fetchJson(url).then(function (d) {
    const items = almBuild(d && d.events, key, lang);
    if (!items.length) throw new Error('no events');
    return items;
  });
}
function almOpen() {
  const t = T();
  if (almDone() >= ALM_N) return;
  ui.view = 'alm'; ui.almRes = null; ui.almErr = false; ui.almItems = null; ui.almBusy = true; render();
  const key = utcKey(), lang = S.lang;
  almFetch(key, lang).then(function (items) { ui.almItems = items; ui.almBusy = false; render(); })
    .catch(function () { ui.almBusy = false; ui.almErr = true; render(); });
}
function almAnswer(yes) {
  const items = ui.almItems, i = almDone();
  if (!items || !items[i] || ui.almRes) return;
  const it = items[i], ok = yes === it.truth;
  const a = almS(), key = utcKey();
  const day = a.days[key] = a.days[key] || [];
  let pts = ok ? ALM_HIT : 0, bonus = 0;
  day.push({ ok: ok, pts: pts, ts: Date.now() });
  if (day.length >= items.length && day.every(function (x) { return x.ok; })) { bonus = ALM_ALL; day[day.length - 1].pts += bonus; }
  a.pts += pts + bonus;
  save(S);
  ui.almRes = { ok: ok, pts: pts, bonus: bonus, item: it };
  render();
}
function almCard() {
  const t = T(), n = almDone(), a = almS();
  const inner = '<div><b>' + esc(t.alm_title) + '</b><small>' + (n >= ALM_N ? esc(fill(t.alm_today, { n: almToday().reduce(function (x, r) { return x + r.pts; }, 0), r: almToday().filter(function (r) { return r.ok; }).length, m: ALM_N })) : a.pts ? esc(a.pts + ' ' + t.alm_pts + ' · ' + t.alm_sub2) : esc(t.alm_sub)) + '</small></div>' +
    (n >= ALM_N ? '<span class="small">' + esc(t.alm_back) + '</span>' : '<button class="chip go" data-act="alm">' + esc(n ? t.alm_cont : t.alm_go) + '</button>');
  return '<section class="daily alm">' + inner + '</section>';
}
function viewAlm() {
  const t = T();
  let h = '<header class="top"><button class="chip" data-act="home">← ' + esc(t.home) + '</button>' + langs() + '</header><main class="stage">';
  if (ui.almBusy) return h + '<div class="spacer"></div><p class="said">…</p><div class="spacer"></div></main>';
  if (ui.almErr || !ui.almItems) return h + '<div class="spacer"></div><p class="said">' + esc(t.alm_err) + '</p><button class="btn" data-act="alm">' + esc(t.alm_retry) + '</button><button class="btn ghost" data-act="home">' + esc(t.home) + '</button></main>';
  const items = ui.almItems, r = ui.almRes;
  const i = r ? almDone() - 1 : almDone(), it = items[i] || items[items.length - 1];
  const key = utcKey();
  const text = fill(t.alm_claim, { date: almDate(key, it.shown, S.lang), text: it.text });
  h += '<p class="small-claim">' + esc(t.alm_title) + ' · ' + esc(fill(t.alm_q, { i: i + 1, n: items.length })) + '</p>';
  if (!r) {
    return h + '<div class="deck"><div class="alm-card"><p class="claim-big" lang="' + S.lang + '">' + esc(text) + '</p></div></div>' +
      '<div class="thumbs"><button class="thumb" data-act="alm-a" data-v="0"><span class="emoji" aria-hidden="true">' + ico('up', 'big down') + '</span>' + esc(t.alm_false) + '</button>' +
      '<button class="thumb" data-act="alm-a" data-v="1"><span class="emoji" aria-hidden="true">' + ico('up', 'big') + '</span>' + esc(t.alm_true) + '</button></div>' +
      '<p class="hint">' + esc(t.alm_src) + '</p></main>';
  }
  const last = almDone() >= items.length;
  return h + '<p class="big-word">' + esc(r.ok ? t.alm_right : t.alm_wrong) + '</p>' +
    '<div class="points"><span>+' + (r.pts + r.bonus) + '</span><small>' + esc(t.alm_pts) + '</small></div>' +
    '<p class="said">' + esc(fill(t.alm_real, { y: r.item.year })) + ' ' + (r.ok ? '' : esc(t.alm_nominus)) + (r.bonus ? ' ' + esc(fill(t.alm_all, { n: r.bonus })) : '') + '</p>' +
    '<div class="measure"><span class="small">' + esc(fill(t.alm_claim, { date: almDate(key, r.item.year, S.lang), text: r.item.text })) + '</span></div>' +
    '<div class="spacer"></div><button class="btn" data-act="alm-next">' + esc(last ? t.alm_end : t.alm_next) + '</button></main>';
}
