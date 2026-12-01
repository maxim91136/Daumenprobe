/* Darstellung: Auto (folgt dem Gerät), Hell oder Dunkel. Läuft vor dem ersten Zeichnen, damit nichts aufblitzt. */
(function () {
  var KEY = 'daumenprobe.mode', pref = 'auto';
  try { var v = localStorage.getItem(KEY); if (v === 'light' || v === 'dark') pref = v; } catch (e) { /* ohne Speicher: Auto */ }
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
  function resolved() { return pref === 'light' || (pref === 'auto' && mq && mq.matches) ? 'light' : 'dark'; }
  function apply() {
    var h = document.documentElement;
    h.setAttribute('data-mode', resolved());
    h.setAttribute('data-pref', pref);
    if (window.dpRepaint) window.dpRepaint();
  }
  window.dpMode = {
    get: function () { return pref; },
    set: function (v) {
      pref = (v === 'light' || v === 'dark') ? v : 'auto';
      try { if (pref === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, pref); } catch (e) { /* egal */ }
      apply();
    }
  };
  apply();
  if (mq && mq.addEventListener) mq.addEventListener('change', function () { if (pref === 'auto') apply(); });
})();
