/* global S */
/* Daumenprobe: Aktualisieren in der Home-Bildschirm-App.
   1) Beim Zurückholen der App nach mindestens 30 s leise nach einer neuen Fassung sehen.
   2) Im Standalone-Modus: ganz oben nach unten ziehen lädt neu.
   Keine Verbindung nach außen außer zur eigenen Seite, kein Tracking. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.DPFrisch = api; api.start(root); }
})(typeof window !== 'undefined' ? window : this, function () {
  'use strict';
  const AWAY_MS = 30000;   // so lange muss die App weg gewesen sein, bevor beim Zurückholen geprüft wird
  const PULL_AT = 80;      // Zugweg in Pixeln, ab dem Loslassen aktualisiert
  const SHOW_AT = 12;      // erst ab hier erscheint der Hinweis (kleine Wackler ignorieren)
  const TEXT = {
    de: { pull: 'Zum Aktualisieren ziehen', release: 'Loslassen zum Aktualisieren', busy: 'Aktualisiere …' },
    en: { pull: 'Pull to refresh', release: 'Release to refresh', busy: 'Refreshing …' }
  };

  function isStandalone(nav, win) {
    if (nav && nav.standalone === true) return true;
    try { return !!(win && win.matchMedia && win.matchMedia('(display-mode: standalone)').matches); } catch (e) { return false; }
  }
  function awayLongEnough(hiddenAt, now) {
    return typeof hiddenAt === 'number' && now - hiddenAt >= AWAY_MS;
  }
  // 'none' (nichts zeigen), 'pull' (Hinweis "ziehen"), 'release' (Hinweis "loslassen")
  function pullStage(dy) {
    if (!(dy > SHOW_AT)) return 'none';
    return dy >= PULL_AT ? 'release' : 'pull';
  }
  // Gesten in der Seite haben Vorrang: Eingabefelder, Regler, Wischkarte, Aufklappbares mit eigenem Scroll.
  function blocked(el) {
    return !!(el && el.closest && el.closest('input, select, textarea, .swipe, [data-nopull]'));
  }
  // Ein Zug zählt nur, wenn er oben beginnt und überwiegend senkrecht nach unten geht.
  function pullValid(scrollTop, dx, dy) {
    return scrollTop <= 0 && dy > 0 && Math.abs(dy) > Math.abs(dx);
  }

  function start(win) {
    const doc = win.document, nav = win.navigator;
    function lang() { try { if (typeof S !== 'undefined' && S && S.lang) return S.lang === 'de' ? 'de' : 'en'; } catch (e) { /* weiter */ } return (nav.language || 'de').toLowerCase().indexOf('de') === 0 ? 'de' : 'en'; }
    let reloading = false;
    function reloadOnce() { if (reloading) return; reloading = true; win.location.reload(); }

    // 1) Neue Fassung erkennen
    if ('serviceWorker' in nav) {
      const hadController = !!nav.serviceWorker.controller;
      nav.serviceWorker.addEventListener('controllerchange', function () { if (hadController) reloadOnce(); });
      let hiddenAt = null;
      doc.addEventListener('visibilitychange', function () {
        if (doc.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
        const was = hiddenAt; hiddenAt = null;
        if (!awayLongEnough(was, Date.now())) return;
        nav.serviceWorker.getRegistration().then(function (reg) {
          if (!reg) return;
          if (reg.waiting) { reg.waiting.postMessage('skipWaiting'); return; }
          return reg.update().then(function () { if (reg.waiting) reg.waiting.postMessage('skipWaiting'); });
        }).catch(function () { /* offline oder gesperrt: still bleiben */ });
      });
    }

    // 2) Herunterziehen, nur im Standalone-Modus
    if (!isStandalone(nav, win)) return;
    let bar = null, y0 = 0, x0 = 0, active = false, dyNow = 0;
    function ensureBar() {
      if (bar) return bar;
      bar = doc.createElement('div');
      bar.className = 'frisch'; bar.setAttribute('aria-hidden', 'true');
      doc.body.appendChild(bar);
      return bar;
    }
    // Wie in iOS: ein ruhiger Kreis, der sich beim Ziehen schließt; voll = loslassen. Kein Text, keine Signalfarbe.
    const RING = 2 * Math.PI * 10;
    let wasReady = false;
    function paint(dy) {
      const st = pullStage(dy);
      if (st === 'none') { if (bar) { bar.classList.remove('on', 'ready'); } wasReady = false; return st; }
      const b = ensureBar();
      if (!b.firstChild) b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="fr-bg" cx="12" cy="12" r="10"/><circle class="fr-arc" cx="12" cy="12" r="10"/></svg>';
      const p = Math.min(1, (dy - SHOW_AT) / (PULL_AT - SHOW_AT));
      b.style.setProperty('--arc', (RING * (1 - p)).toFixed(1));
      b.style.setProperty('--pull', Math.min(dy, PULL_AT * 1.5) * 0.5 + 'px');
      b.classList.toggle('ready', st === 'release');
      if (st === 'release' && !wasReady) { try { if (nav.vibrate) nav.vibrate(8); } catch (e) { /* egal */ } }
      wasReady = st === 'release';
      b.classList.add('on');
      return st;
    }
    function scrollTop() { return win.pageYOffset || (doc.scrollingElement ? doc.scrollingElement.scrollTop : 0) || 0; }
    doc.addEventListener('touchstart', function (e) {
      active = false; dyNow = 0;
      if (e.touches.length !== 1 || scrollTop() > 0 || blocked(e.target)) return;
      active = true; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX;
    }, { passive: true });
    doc.addEventListener('touchmove', function (e) {
      if (!active) return;
      const dy = e.touches[0].clientY - y0, dx = e.touches[0].clientX - x0;
      if (!pullValid(scrollTop(), dx, dy)) { if (dy <= 0 || scrollTop() > 0) { active = false; paint(0); } return; }
      dyNow = dy; paint(dy);
    }, { passive: true });
    function end() {
      if (!active) return;
      active = false;
      if (pullStage(dyNow) === 'release') {
        if (bar) { bar.classList.add('ready', 'busy'); bar.setAttribute('aria-label', TEXT[lang()].busy); }
        win.setTimeout(reloadOnce, 150);
      } else paint(0);
      dyNow = 0;
    }
    doc.addEventListener('touchend', end, { passive: true });
    doc.addEventListener('touchcancel', function () { active = false; dyNow = 0; paint(0); }, { passive: true });
  }

  return { AWAY_MS: AWAY_MS, PULL_AT: PULL_AT, SHOW_AT: SHOW_AT, isStandalone: isStandalone, awayLongEnough: awayLongEnough, pullStage: pullStage, pullValid: pullValid, blocked: blocked, start: start };
});
