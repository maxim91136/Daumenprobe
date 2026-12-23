/* global DP, fill, S, shareText, signed, siteUrl, T, toast, todayTips */
/* Daumenprobe – Tagesergebnis als Bild (Hochformat 1080 x 1350), auf dem Gerät gezeichnet. Nichts wird hochgeladen; geteilt wird erst im Teilen-Menü. Klassisches Skript, wird in der Reihenfolge aus index.html geladen. */
'use strict';

/* In der App-Hülle kann das Teilen-Menü nur Text; dort bleibt es bei „Tag teilen“. */
function canPicture() { return location.protocol === 'https:' && location.hostname !== 'localhost' && !!document.createElement('canvas').getContext; }

function dayPicture() {
  const t = T(), list = todayTips(), done = list.filter(function (x) { return x.resolved; }), n = done.length || 1;
  const hits = done.filter(function (x) { return DP.isHit(x.tip, x.outcome); }).length;
  const pts = done.reduce(function (a, x) { return a + (x.pts || 0); }, 0), sure = done.reduce(function (a, x) { return a + x.conf; }, 0) / n;
  const cv = document.createElement('canvas'), W = 1080, H = 1350, M = W / 2;
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), gold = '#ffc35a', violett = '#8b7bff', rosa = '#ff6a8a', leise = 'rgba(235,237,250,.7)';
  const text = function (s, x, y, size, col, weight, align) { c.font = (weight || 600) + ' ' + size + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'; c.fillStyle = col; c.textAlign = align || 'center'; c.fillText(s, x, y); };
  const kreis = function (x, y, r, col) { c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI); c.fillStyle = col; c.fill(); };
  const strich = function (x1, x2, y, w, col) { c.beginPath(); c.moveTo(x1, y); c.lineTo(x2, y); c.lineWidth = w; c.lineCap = 'round'; c.strokeStyle = col; c.stroke(); };

  c.fillStyle = '#070a1c'; c.fillRect(0, 0, W, H);
  const licht = c.createRadialGradient(M, 516, 0, M, 516, 760);
  licht.addColorStop(0, 'rgba(91,75,255,.42)'); licht.addColorStop(1, 'rgba(91,75,255,0)');
  c.fillStyle = licht; c.fillRect(0, 0, W, H);
  /* der Daumenabdruck: Ringe um die Punktzahl */
  c.lineWidth = 3;
  for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(M, 516, 190 + i * 42, 232 + i * 51, -0.17, i * 0.7, i * 0.7 + 5.4); c.strokeStyle = 'rgba(255,195,90,' + (0.3 - i * 0.03).toFixed(2) + ')'; c.stroke(); }

  text(t.title.toUpperCase(), M, 118, 34, gold, 700);
  text(new Date().toLocaleDateString(S.lang === 'en' ? 'en-GB' : 'de-DE', { day: 'numeric', month: 'long', year: 'numeric' }), M, 172, 34, leise, 500);
  text(signed(pts), M, 578, 230, '#ffffff', 800);
  text(t.pts_unit, M, 648, 42, leise, 500);
  const schritt = 72, x0 = M - (list.length - 1) * schritt / 2;
  list.forEach(function (x, i) { kreis(x0 + i * schritt, 834, 23, !x.resolved ? 'rgba(255,255,255,.2)' : DP.isHit(x.tip, x.outcome) ? gold : rosa); });
  text(fill(t.pic_hits, { h: hits, n: done.length }), M, 930, 44, '#ffffff', 700);

  /* Messlatte des Tages: violett die eigene Sicherheit, golden die Wirklichkeit */
  const L = 140, R = W - 140, X = function (p) { return L + p / 100 * (R - L); }, rate = hits / n * 100;
  const rand = function (x) { return Math.max(L + 110, Math.min(R - 110, x)); };
  strich(L, R, 1070, 14, 'rgba(255,255,255,.16)'); strich(L, X(sure), 1070, 14, violett);
  kreis(X(rate), 1070, 25, '#1b1930'); kreis(X(rate), 1070, 19, gold);
  text(fill(t.pic_real, { p: Math.round(rate) }), rand(X(rate)), 1024, 34, gold, 700);
  text(fill(t.pic_sure, { p: Math.round(sure) }), rand(X(sure)), 1130, 34, '#b8adff', 700);

  text(t.pic_ask, M, 1234, 40, '#ffffff', 600);
  text('daumenprobe.com', M, 1290, 34, leise, 500);
  return cv;
}

function sharePicture() {
  dayPicture().toBlob(function (blob) {
    if (!blob) { shareText(siteUrl()); return; }
    const name = 'daumenprobe-' + DP.dayKey() + '.png', file = typeof File === 'function' ? new File([blob], name, { type: 'image/png' }) : null;
    if (file && navigator.canShare && navigator.maxTouchPoints > 0 && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(function () { /* abgebrochen */ }); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    toast(T().pic_saved);
  }, 'image/png');
}
