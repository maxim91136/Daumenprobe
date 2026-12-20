/* global DP, S, STEPS, T, almAnswer, almDone, almOpen, blank, chooseTip, claimText, confLabel, confWord, dailyClaim, dailyLimit, dailyTip, duelToday, inviteOpen, esc, fill, firstRun, freeLeft, freeUsed, isLater, lvl, newClaim, parseInvite, rankFor, readInvite, render, reportSend, resolveLater, save, shareDaily, shareDay, shareDuel, shareReport, shareStatus, shareType, signed, skinOk, sliderPos, stFacts, stReport, stRun, stWiki, stakeFor, startDuelClaim, startExamClaim, steps, submitInstant, submitLater, todayCount, ui, utcKey, validClaim */
/* Daumenprobe – Daumenprobe: Sichern und Laden, Bedienung (Klicks, Wischen), Start. Klassisches Skript, wird in der Reihenfolge aus index.html geladen und teilt sich den Gültigkeitsbereich mit den anderen Teilen. */
'use strict';

/* ---------- Sichern und Laden ---------- */
function exportJson() { return JSON.stringify({ app: 'daumenprobe', v: 1, tips: S.tips, reports: S.reports || [] }); }
function toCode(json) { return btoa(unescape(encodeURIComponent(json))); }
function fromInput(text) {
  const s = text.trim();
  if (!s) throw new Error('leer');
  const json = s.charAt(0) === '{' ? s : decodeURIComponent(escape(atob(s)));
  return JSON.parse(json);
}
function importText(text) {
  try {
    const inc = fromInput(text);
    inc.tips = (inc.tips || []).filter(function (t) { return t && validClaim(t.claim); });
    const before = S.tips.length;
    S = DP.mergeState(S, inc);
    const have = {};
    (S.reports || []).forEach(function (x) { have[x.id] = 1; });
    S.reports = (S.reports || []).concat((Array.isArray(inc.reports) ? inc.reports : []).filter(function (x) { return x && x.id && x.k && validClaim(x.claim) && !have[x.id]; }));
    save(S);
    return { ok: true, n: S.tips.length - before };
  } catch (e) { return { ok: false }; }
}
// Prozentangabe je Sprache: deutsch mit Leerzeichen (50 %), englisch ohne (50%)
function pctTxt(n) { return n + (S.lang === 'en' ? '%' : ' %'); }

// Text teilen: am Handy das Teilen-Menü, am Computer kopieren (Chrome am Mac kodiert den Text im Teilen-Menü doppelt)
function shareText(text, msg) {
  if (navigator.share && navigator.maxTouchPoints > 0) { navigator.share({ text: text }).catch(function () { /* abgebrochen */ }); return; }
  copyText(text, msg);
}

// Text kopieren und sichtbar bestätigen; Rückfall für Browser ohne Clipboard-API
function copyText(text, msg) {
  const ok = function () { toast(msg || T().share_copied); };
  const old = function () {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let done = false; try { done = document.execCommand('copy'); } catch (e) { done = false; }
    ta.remove();
    if (done) ok(); else window.prompt('', text);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, old); else old();
}

function toast(msg) {
  let el = document.getElementById('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = msg; el.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove('on'); }, 2600);
}

function say(msg) {
  const el = document.getElementById('bmsg');
  if (el) el.textContent = msg;
}

document.addEventListener('click', function (e) {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.getAttribute('data-act');
  const v = el.getAttribute('data-v');
  if (act === 'lang') { S.lang = v; save(S); render(); }
  else if (act === 'tab') { if (ui.busy) return; ui.view = v === 'stats' || v === 'settings' ? v : 'home'; ui.msg = ''; render(); }
  else if (act === 'mode-set') { if (window.dpMode) window.dpMode.set(v); render(); }
  else if (act === 'mode') { const cur = window.dpMode ? window.dpMode.get() : 'auto'; if (window.dpMode) window.dpMode.set(cur === 'auto' ? 'light' : cur === 'light' ? 'dark' : 'auto'); }
  else if (act === 'repair') { S.current = null; S.duelActive = null; S.examActive = null; ui.view = 'home'; ui.claim = null; ui.result = null; ui.busy = false; save(S); render(); }
  else if (act === 'report') {
    const r = ui.result;
    if (r && ui.view === 'result' && ['unclear', 'boring', 'odd'].indexOf(v) >= 0 && !(S.reports || []).some(function (x) { return x.id === r.id; })) {
      const nr = { id: r.id, k: v, tpl: r.claim.tpl, claim: r.claim, shown: r.shown, text: claimText(r.claim, 'de'), ts: Date.now() };
      S.reports = (S.reports || []).concat([nr]);
      save(S);
      const box = el.closest('.report');
      if (box) { box.className = 'report done'; box.innerHTML = esc(T().rep_thanks) + ' ' + reportSend(nr) + '<small class="rep-hint">' + esc(T().rep_hint) + '</small>'; }
    }
  }
  else if (act === 'report-share') { shareReport(v); }
  else if (act === 'skin') { if (skinOk(v)) { S.skin = v; save(S); render(); } }
  else if (act === 'level') { if (STEPS[v]) { S.level = v; save(S); render(); } }
  else if (act === 'home') {
    ui.practice = false;
    if ((ui.view === 'tip' || ui.view === 'conf') && S.current && !ui.busy) {
      if (ui.error && !ui.daily && !ui.duel && !ui.exam && S.draws && S.draws.length) S.draws.pop(); /* Messung ausgefallen: nicht anrechnen */
      S.current = null; save(S);
    }
    ui.daily = null; ui.duel = null; ui.exam = null; ui.duelEnd = null; ui.almRes = null; ui.view = 'home'; ui.error = false; ui.busy = false; ui.msg = ''; render();
  }
  else if (act === 'daily') {
    const key = utcKey();
    if (dailyTip(key)) return;
    ui.daily = key; ui.claim = dailyClaim(key); ui.tip = null; ui.conf = null; ui.error = false; ui.busy = false; ui.view = 'tip';
    S.current = { claim: ui.claim, ts: Date.now(), daily: key };
    save(S); render();
  }
  else if (act === 'st-run') { stRun(); }
  else if (act === 'st-wiki') { stWiki(); }
  else if (act === 'st-facts') { stFacts(); }
  else if (act === 'st-exit') { if (ui.st && (ui.st.running || ui.st.wikiRunning || ui.st.factsRunning)) return; ui.st = null; ui.msg = ''; history.replaceState(null, '', location.pathname); ui.view = 'home'; render(); }
  else if (act === 'st-share') {
    const text = stReport();
    if (navigator.share) { navigator.share({ text: text }).catch(function () { /* abgebrochen */ }); }
    else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { ui.msg = 'Bericht kopiert.'; render(); });
  }
  else if (act === 'free') {
    if (ui.busy) return;
    if (!S.free) { const snap = Object.assign({}, S); delete snap.freeBackup; delete snap.free; S.freeBackup = JSON.stringify(snap); S.free = true; S.freeStart = Date.now(); }
    else {
      const keepLang = S.lang, keepCount = S.freeCount, keepReports = S.reports;
      try { S = Object.assign(blank(), JSON.parse(S.freeBackup)); } catch (e) { /* kein Backup: nur ausschalten */ }
      S.lang = keepLang || S.lang; S.freeCount = keepCount; S.reports = keepReports || S.reports; delete S.freeBackup; delete S.free; delete S.freeStart;
    }
    ui.daily = null; ui.duel = null; ui.exam = null; ui.almRes = null; ui.claim = null; ui.result = null; ui.msg = ''; ui.view = 'home'; save(S); render();
  }
  else if (act === 'alm') { almOpen(); }
  else if (act === 'alm-a') { almAnswer(v === '1'); }
  else if (act === 'alm-next') { ui.almRes = null; if (almDone() >= (ui.almItems || []).length) { ui.view = 'home'; } render(); }
  else if (act === 'share-daily') { shareDaily(); }
  else if (act === 'share-day') { shareDay(); }
  else if (act === 'share-status') { shareStatus(); }
  else if (act === 'share-type') { shareType(); }
  else if (act === 'share-duel') { shareDuel(ui.duelEnd); }
  else if (act === 'duel-paste-open') { ui.pasteOpen = true; render(); const i = document.getElementById('invpaste'); if (i) i.focus(); }
  else if (act === 'duel-paste-go') {
    const i = document.getElementById('invpaste'), inv = i ? parseInvite(i.value) : null;
    if (!inv) { toast(T().duel_paste_bad); return; }
    ui.invite = inv; ui.pasteOpen = false; ui.msg = ''; if (inviteOpen()) ui.view = 'invite'; render();
  }
  else if (act === 'duel-copy-link') { copyText(siteUrl() + location.hash, T().duel_link_copied); }
  else if (act === 'duel-new' || act === 'duel-accept' || act === 'duel-go') {
    if (S.duelActive) { startDuelClaim(); return; }
    if (act === 'duel-accept' && !ui.invite) return;
    if (act === 'duel-new') { ui.msg = ''; ui.view = 'duelpick'; render(); return; }
    const level = act === 'duel-go' ? (STEPS[v] ? v : 'l') : (ui.invite.lv || 'l');
    const seed = act === 'duel-go' ? Math.random().toString(36).slice(2, 8) : ui.invite.seed;
    if (S.duels[seed] && S.duels[seed].done) { ui.duelEnd = seed; ui.view = 'duelend'; render(); return; }
    if (duelToday(level)) { ui.msg = T().duel_once; render(); return; }
    const opp = act === 'duel-accept' && ui.invite.row && ui.invite.pts !== null ? { row: ui.invite.row, pts: ui.invite.pts, secs: ui.invite.secs } : null;
    S.duels[seed] = { day: utcKey(), opp: opp, level: level }; S.duelActive = { seed: seed };
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* egal */ }
    ui.invite = null; save(S); startDuelClaim();
  }
  else if (act === 'duel-continue' || act === 'duel-next') { startDuelClaim(); }
  else if (act === 'exam-start') {
    if (S.examActive) { startExamClaim(); return; }
    const rk = rankFor(DP.peak(S.tips));
    if (!rk.pending || S.examDay === utcKey()) return;
    S.examDay = utcKey(); S.examActive = { key: rk.pending + ':' + utcKey(), g: rk.pending }; save(S); startExamClaim();
  }
  else if (act === 'exam-next') { startExamClaim(); }
  else if (act === 'duel-show') { ui.duelEnd = v; ui.view = 'duelend'; render(); }
  else if (act === 'start') {
    ui.daily = null;
    if (firstRun()) { ui.practice = true; ui.claim = { tpl: 'practice' }; ui.tip = null; ui.conf = null; ui.error = false; ui.busy = false; ui.view = 'tip'; render(); return; }
    if (S.free) {
      if (freeLeft() <= 0) return;
      S.freeCount = { day: DP.dayKey(), n: freeUsed() + 1 };
      let c = newClaim(), k = 0; while (isLater(c) && k++ < 30) c = newClaim();
      ui.msg = ''; ui.claim = c; ui.tip = null; ui.conf = null; ui.error = false; ui.busy = false; ui.daily = null; ui.duel = null; ui.exam = null; ui.view = 'tip';
      save(S); render(); return;
    }
    if (todayCount() >= dailyLimit()) return;
    ui.msg = ''; ui.claim = newClaim(); ui.tip = null; ui.conf = null; ui.error = false; ui.busy = false; ui.view = 'tip';
    S.current = { claim: ui.claim, ts: Date.now() };
    S.draws = (S.draws || []).concat(Date.now());
    save(S); render();
  }
  else if (act === 'tip') { chooseTip(v === '1'); }
  else if (act === 'to-backup') { const el = document.getElementById('backup'); if (el) { el.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }
  else if (act === 'faq') { if (!ui.busy) { ui.faqFrom = ui.view; ui.view = 'faq'; render(); } }
  else if (act === 'faq-close') { ui.view = ui.faqFrom && ui.faqFrom !== 'faq' ? ui.faqFrom : 'home'; render(); }
  else if (act === 'back') { if (ui.view === 'conf' && !ui.busy && ui.backFor !== ui.claim) { ui.backFor = ui.claim; ui.tip = null; ui.error = false; ui.view = 'tip'; render(); } }
  else if (act === 'measure') {
    if (ui.busy) return;
    const sl = document.getElementById('sl');
    ui.conf = sl ? steps()[Number(sl.value)] : 50;
    if (ui.practice) { ui.practice = false; S.onbDone = true; save(S); ui.result = { practice: true, claim: ui.claim, tip: ui.tip, conf: ui.conf, outcome: true, pts: 0, level: S.level }; ui.view = 'result'; render(); return; }
    if (isLater(ui.claim)) submitLater(); else submitInstant();
  }
  else if (act === 'retry') { submitInstant(); }
  else if (act === 'resolve') { if (!ui.busy) resolveLater(el.getAttribute('data-id')); }
  else if (act === 'export-file') {
    const blob = new Blob([exportJson()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'daumenprobe-' + DP.dayKey() + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    S.lastExport = Date.now(); save(S); render();
  }
  else if (act === 'export-code') {
    const code = toCode(exportJson());
    S.lastExport = Date.now(); save(S);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(function () { say(T().copied); }, function () { document.getElementById('imp').value = code; });
    } else { document.getElementById('imp').value = code; }
  }
  else if (act === 'import-text') {
    const r = importText(document.getElementById('imp').value);
    if (r.ok) { render(); say(fill(T().import_ok, { n: r.n })); } else say(T().import_bad);
  }
  else if (act === 'import-file') {
    const f = document.getElementById('impfile');
    f.onchange = function () {
      const file = f.files && f.files[0];
      if (!file) return;
      file.text().then(function (txt) {
        const r = importText(txt);
        if (r.ok) { render(); say(fill(T().import_ok, { n: r.n })); } else say(T().import_bad);
      });
    };
    f.click();
  }
});

/* Schieber: zeigt live, was ein Treffer und ein Daneben jetzt wert sind. */
document.addEventListener('input', function (e) {
  if (e.target.id !== 'sl') return;
  const c = steps()[Number(e.target.value)];
  try { if (navigator.vibrate) navigator.vibrate(8); } catch (err) { /* egal */ }
  const s = stakeFor(c);
  document.getElementById('pct').textContent = lvl() === 'l' ? c : confWord(c);
  document.getElementById('lbl').textContent = confLabel(c);
  document.getElementById('pHit').textContent = signed(s.hit);
  document.getElementById('pMiss').textContent = signed(s.miss);
  e.target.style.setProperty('--p', sliderPos(c) + '%');
});

/* Wischen: rechts = stimmt, links = stimmt nicht. */
let drag = null;
function applyDrag(el, dx) {
  el.style.transform = 'translateX(' + dx + 'px) rotate(' + (dx / 18) + 'deg)';
  const k = Math.min(1, Math.abs(dx) / 110);
  el.querySelector('.tint.yes').style.opacity = dx > 0 ? k * 0.85 : 0;
  el.querySelector('.tint.no').style.opacity = dx < 0 ? k * 0.85 : 0;
  el.querySelector('.stamp.yes').style.opacity = dx > 0 ? k : 0;
  el.querySelector('.stamp.no').style.opacity = dx < 0 ? k : 0;
}
document.addEventListener('pointerdown', function (e) {
  const el = e.target.closest && e.target.closest('.swipe');
  if (!el || ui.view !== 'tip') return;
  drag = { el: el, x0: e.clientX, dx: 0, id: e.pointerId };
  el.classList.remove('back');
  el.classList.add('dragging');
  if (el.setPointerCapture) { try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignorieren */ } }
});
document.addEventListener('pointermove', function (e) {
  if (!drag || e.pointerId !== drag.id) return;
  drag.dx = e.clientX - drag.x0;
  applyDrag(drag.el, drag.dx);
});
function endDrag() {
  if (!drag) return;
  const d = drag; drag = null;
  d.el.classList.remove('dragging');
  if (Math.abs(d.dx) > 90) {
    const yes = d.dx > 0;
    d.el.classList.add('back');
    d.el.style.transform = 'translateX(' + (yes ? 1 : -1) * window.innerWidth + 'px) rotate(' + (yes ? 24 : -24) + 'deg)';
    setTimeout(function () { chooseTip(yes); }, 200);
  } else {
    d.el.classList.add('back');
    applyDrag(d.el, 0);
  }
}
document.addEventListener('pointerup', endDrag);
document.addEventListener('pointercancel', endDrag);
document.addEventListener('keydown', function (e) {
  if (ui.view !== 'tip') return;
  if (e.key === 'ArrowRight') chooseTip(true);
  else if (e.key === 'ArrowLeft') chooseTip(false);
});

document.addEventListener('visibilitychange', function () { if (!document.hidden && timerIv) timerTick(); });
readInvite();
window.addEventListener('hashchange', function () { readInvite(); if (location.hash === '#selftest' && ui.view === 'home') ui.view = 'selftest'; if (inviteOpen() && ui.view === 'home') ui.view = 'invite'; if (ui.view === 'home' || ui.view === 'selftest' || ui.view === 'invite') render(); });
if (inviteOpen()) { ui.view = 'invite'; } else if (S.current && validClaim(S.current.claim) && DP.dayKey(new Date(S.current.ts)) === DP.dayKey()) {
  ui.claim = S.current.claim; ui.view = 'tip'; ui.daily = S.current.daily || null;
} else if (S.current) { S.current = null; save(S); }

if (location.hash === '#selftest') { ui.view = 'selftest'; ui.claim = null; }
window.dpRepaint = render;
render();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* ohne Offline-Hülle weiter */ }); });
}
