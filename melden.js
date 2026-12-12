/* global S, T, claimText, esc, ui */
/* Daumenprobe – Problem melden: öffnet das Mailprogramm mit vorbereiteter Nachricht. Es wird nichts gespeichert und nichts gesendet, bevor die Person selbst auf Senden drückt. Klassisches Skript, wird in der Reihenfolge aus index.html geladen. */
'use strict';

const REPORT_MAIL = 'kontakt@daumenprobe.com';

/* Angaben für die Fehlersuche: nur Technik und grober Spielstand, keine Tipps, kein Name, nichts aus dem Duell-Link (nach dem #). */
function reportBody() {
  const t = T(), f = t.report_f;
  const rows = [];
  rows.push(f.page + ': ' + location.origin + location.pathname);
  rows.push(f.view + ': ' + ui.view);
  rows.push(f.lang + ': ' + S.lang);
  rows.push(f.device + ': ' + String(navigator.userAgent || '').slice(0, 220));
  rows.push(f.screen + ': ' + window.innerWidth + ' x ' + window.innerHeight);
  rows.push(f.mode + ': ' + (S.free ? f.mode_free : f.mode_pts) + ', ' + f.level + ' ' + (S.level || '-'));
  rows.push(f.tips + ': ' + S.tips.filter(function (x) { return x.resolved; }).length);
  if (ui.claim && (ui.view === 'tip' || ui.view === 'conf')) {
    let q = ui.claim.tpl;
    try { q += ' – ' + claimText(ui.claim, S.lang); } catch (e) { /* ohne Text */ }
    rows.push(f.claim + ': ' + q);
  }
  if (ui.error) rows.push(f.err + ': ' + (ui.claim ? ui.claim.tpl : '?'));
  rows.push(f.time + ': ' + new Date().toISOString());
  return t.report_intro + '\n\n' + rows.join('\n') + '\n';
}

function reportHref() {
  return 'mailto:' + REPORT_MAIL + '?subject=' + encodeURIComponent(T().report_subject) + '&body=' + encodeURIComponent(reportBody());
}

function reportLink(cls) {
  return '<a class="' + cls + '" href="' + esc(reportHref()) + '">' + esc(T().report_btn) + '</a>';
}

/* Kurzer, freundlicher Beta-Hinweis unter der Kopfzeile der Startseite */
function betaNote() {
  return '<p class="betanote">' + esc(T().beta_note) + ' ' + reportLink('betalink') + '</p>';
}
