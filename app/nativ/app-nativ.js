/* Daumenprobe als App: Brücke zu Capacitor. Wird nur in die App eingehängt (siehe app/web-kopieren.mjs), nie in die Webseite.
   Läuft vor den Spielskripten und ändert das Spiel nicht: es ersetzt nur Vibration und Teilen durch die Geräte-Funktionen
   und ergänzt zwei Knöpfe in der Kopfzeile: Schriftgröße (Aa) und tägliche Erinnerung (Glocke).
   Kein Netzwerk, kein Konto, keine Daten nach außen. Einstellungen bleiben auf dem Gerät. */
(function () {
  'use strict';
  var C = window.Capacitor;
  var nativ = !!(C && C.isNativePlatform && C.isNativePlatform());
  var vorschau = /[?&]app-vorschau\b/.test(location.search); // nur für Vorschaubilder im Browser
  if (!nativ && !vorschau) return;
  var P = (C && C.Plugins) || {};
  var html = document.documentElement;
  html.classList.add('ist-app');

  /* Die App gilt als „installiert“: keine Anleitung für den Startbildschirm. */
  try { Object.defineProperty(navigator, 'standalone', { configurable: true, get: function () { return true; } }); } catch (e) { /* egal */ }

  /* Vibration -> echte Haptik (iPhone kennt navigator.vibrate nicht) */
  if (P.Haptics) {
    navigator.vibrate = function (muster) {
      var lang = Array.isArray(muster) ? muster.length > 1 : muster > 30;
      try { if (lang) P.Haptics.notification({ type: 'SUCCESS' }); else P.Haptics.impact({ style: 'LIGHT' }); } catch (e) { /* egal */ }
      return true;
    };
  }

  /* Teilen -> Teilen-Menü des Geräts */
  if (P.Share) {
    navigator.share = function (d) { return P.Share.share({ text: (d && d.text) || '', url: (d && d.url) || undefined }); };
  }

  /* ---------- Einstellungen auf dem Gerät ---------- */
  var K_SCHRIFT = 'daumenprobe.app.schrift', K_ERINNERUNG = 'daumenprobe.app.erinnerung';
  function lies(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function schreib(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* egal */ } }
  function de() { return !(window.S && window.S.lang === 'en'); }
  function sag(de_, en) { var m = de() ? de_ : en; if (typeof window.toast === 'function') window.toast(m); }

  /* Schrift: 0 normal, 1 groß, 2 sehr groß. Wird vor dem ersten Zeichnen gesetzt. */
  var schrift = Math.max(0, Math.min(2, parseInt(lies(K_SCHRIFT, '0'), 10) || 0));
  html.setAttribute('data-schrift', String(schrift));
  function schriftWeiter() {
    schrift = (schrift + 1) % 3;
    html.setAttribute('data-schrift', String(schrift));
    schreib(K_SCHRIFT, String(schrift));
    sag(['Schrift: normal', 'Schrift: groß', 'Schrift: sehr groß'][schrift], ['Text size: normal', 'Text size: large', 'Text size: extra large'][schrift]);
    knoepfe();
  }

  /* Tägliche Erinnerung um 18 Uhr Ortszeit, nur wenn die Person sie einschaltet. */
  var ERINNERUNG_ID = 1;
  function erinnerungAn() { return lies(K_ERINNERUNG, '0') === '1'; }
  function erinnerungUmschalten() {
    var LN = P.LocalNotifications;
    if (erinnerungAn()) {
      schreib(K_ERINNERUNG, '0'); knoepfe();
      if (LN) LN.cancel({ notifications: [{ id: ERINNERUNG_ID }] }).catch(function () {});
      sag('Erinnerung aus', 'Reminder off');
      return;
    }
    if (!LN) { schreib(K_ERINNERUNG, '1'); knoepfe(); return; }
    LN.requestPermissions().then(function (r) {
      if (!r || r.display !== 'granted') { sag('Mitteilungen sind in den Einstellungen aus.', 'Notifications are turned off in Settings.'); return null; }
      return LN.schedule({ notifications: [{
        id: ERINNERUNG_ID,
        title: 'Daumenprobe',
        body: de() ? 'Die Tagesprobe wartet. Wie gut ist dein Bauchgefühl heute?' : 'Today’s claims are waiting. How good is your gut today?',
        schedule: { on: { hour: 18, minute: 0 }, allowWhileIdle: true }
      }] }).then(function () { schreib(K_ERINNERUNG, '1'); knoepfe(); sag('Erinnerung an: täglich um 18 Uhr', 'Reminder on: daily at 6 pm'); });
    }).catch(function () { sag('Erinnerung ging nicht.', 'Reminder failed.'); });
  }

  /* ---------- Knöpfe in der Kopfzeile (neben DE/EN und Hell/Dunkel) ---------- */
  var GLOCKE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/></svg>';
  function knopf(art, label, inhalt, an) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'chip app-' + art; b.setAttribute('data-app', art);
    b.setAttribute('aria-label', label); b.title = label; b.setAttribute('aria-pressed', String(an));
    b.innerHTML = inhalt;
    return b;
  }
  function knoepfe() {
    // Nur in der Kopfzeile der Startseite (dort steht auch der ?-Knopf); im Spiel bleibt die Leiste schlank.
    var leisten = document.querySelectorAll('.langs');
    for (var i = 0; i < leisten.length; i++) {
      var l = leisten[i];
      if (!l.querySelector('[data-act="faq"]')) continue;
      var alt = l.querySelectorAll('[data-app]');
      for (var j = 0; j < alt.length; j++) alt[j].remove();
      var sLabel = (de() ? 'Schriftgröße: ' : 'Text size: ') + (de() ? ['normal', 'groß', 'sehr groß'] : ['normal', 'large', 'extra large'])[schrift];
      var eLabel = (de() ? 'Tägliche Erinnerung: ' : 'Daily reminder: ') + (erinnerungAn() ? (de() ? 'an' : 'on') : (de() ? 'aus' : 'off'));
      l.appendChild(knopf('schrift', sLabel, '<span aria-hidden="true">A<small>a</small></span>', schrift > 0));
      l.appendChild(knopf('erinnerung', eLabel, GLOCKE, erinnerungAn()));
    }
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-app]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (b.getAttribute('data-app') === 'schrift') schriftWeiter(); else erinnerungUmschalten();
  }, true);
  document.addEventListener('DOMContentLoaded', function () {
    var app = document.getElementById('app');
    if (!app) return;
    knoepfe();
    new MutationObserver(function () { var f = document.querySelector('.langs [data-act="faq"]'); if (f && !f.parentNode.querySelector('[data-app]')) knoepfe(); })
      .observe(app, { childList: true, subtree: true });
  });
})();
