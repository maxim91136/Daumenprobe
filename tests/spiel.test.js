'use strict';
/* Das ganze Spiel automatisch durchgespielt: echte Skripte, kleiner DOM-Ersatz, feste Messwerte. Jede Ansicht muss sauber geschachteltes HTML liefern (sonst wirft der DOM-Ersatz). */
const test = require('node:test');
const assert = require('node:assert/strict');
const { spiel, stand } = require('./helfer/spiel.js');

const heuteUtc = () => new Date().toISOString().slice(0, 10);
const tag = (n) => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
/* Behauptung vorgeben: als angefangene Frage im Spielstand */
const mitFrage = (claim, extra) => spiel({ stand: stand(6, Object.assign({ current: { claim, ts: Date.now() } }, extra)) });

test('Erster Besuch: Übung, dann die erste echte Frage, dann das Ergebnis', async () => {
  const g = spiel();
  assert.ok(g.hat('start'));
  g.klick('start');
  assert.equal(g.ui.practice, true);
  await g.tippe(true);
  assert.match(g.text, /nur Übung/);
  g.klick('start');
  assert.equal(g.ui.view, 'tip');
  assert.equal(g.S.draws.length, 1);
  await g.tippe(true, 1);
  assert.ok(['result', 'later'].includes(g.ui.view));
  assert.equal(g.S.tips.length, 1);
  g.klick('home');
  assert.equal(g.ui.view, 'home');
});

test('Englisch: Startseite, Fortschritt, Einstellungen und Fragen ohne deutsche Reste', () => {
  const g = spiel({ stand: stand(30, { lang: 'en' }) });
  g.klick('[data-act="tab"][data-v="stats"]');
  assert.match(g.text, /Progress/);
  assert.doesNotMatch(g.text, /Fortschritt|undefined|NaN/);
  g.klick('[data-act="tab"][data-v="settings"]');
  assert.match(g.text, /Settings/);
  g.klick('faq');
  assert.match(g.text, /What is this about/);
  g.klick('faq-close');
  assert.equal(g.ui.view, 'settings');
});

test('Erste Niete des Tages ist gratis und zeigt die normale Ergebnisansicht, die zweite kostet', async () => {
  const g = mitFrage({ tpl: 'temp', city: 'berlin', T: 10 });
  await g.tippe(true, 2);
  assert.equal(g.ui.result.pts, 0);
  assert.match(g.text, /gratis statt −8/);
  assert.doesNotMatch(g.text, /zählt nicht/);
  assert.match(g.text, /Dein Tipp: Stimmt, 70\u00a0% sicher/);
  g.lauf("openClaim({ tpl: 'temp', city: 'rom', T: 10 }); render()");
  await g.tippe(true, 2);
  assert.equal(g.ui.result.pts, -8);
  assert.doesNotMatch(g.text, /gratis/);
});

test('Freies Spiel: zählt nicht, Stand danach unverändert, alte Gratis-Nieten zählen nicht als freie Fragen', async () => {
  const alt = stand(6); alt.tips[0].free = true;
  const g = spiel({ stand: alt });
  g.klick('[data-act="tab"][data-v="settings"]');
  g.klick('free');
  assert.doesNotMatch(g.text, /von 1 richtig/);
  g.klick('start');
  g.klick('[data-act="tip"][data-v="1"]');
  assert.match(g.text, /Wird (gemessen|nachgeschlagen)/);
  assert.ok(!g.hat('tip'), 'keine zweite Antwort während der Messung');
  await g.ruhe();
  assert.match(g.text, /zählt nicht/);
  g.klick('start');
  g.klick('.freebar');
  g.klick('free');
  assert.equal(g.S.tips.length, 6);
  assert.equal(g.S.free, undefined);
});

test('Messung fällt aus: Hinweis, nochmal messen, zurück ohne Kosten', async () => {
  const g = spiel({ stand: stand(6), ausfall: true });
  g.klick('start');
  if (g.ui.claim.tpl === 'moon' || g.ui.claim.tpl === 'sunhigh' || g.ui.claim.tpl === 'clock' || g.ui.claim.tpl === 'tomorrow') g.lauf("openClaim({ tpl: 'rain', city: 'rom' }); render()");
  await g.tippe(true);
  assert.equal(g.ui.error, true);
  assert.ok(g.hat('retry') && !g.hat('back'));
  g.klick('retry');
  await g.ruhe();
  assert.equal(g.ui.error, true);
  g.klick('home');
  assert.equal(g.S.draws.length, 0);
  assert.equal(g.S.tips.length, 6);
});

test('Antwort ändern geht einmal pro Frage', () => {
  const g = mitFrage({ tpl: 'rain', city: 'rom' });
  g.klick('[data-act="tip"][data-v="1"]');
  g.klick('back');
  assert.equal(g.ui.view, 'tip');
  g.klick('[data-act="tip"][data-v="0"]');
  assert.ok(!g.hat('back'));
});

test('Tagesfrage: einmal am Tag, teilbar, mit Zeit', async () => {
  const g = spiel({ stand: stand(6) });
  g.klick('daily');
  assert.ok(g.document.getElementById('tmr').classList.contains('hard'));
  assert.match(g.text, /die Uhr läuft weiter/);
  await g.tippe(true);
  assert.equal(g.S.tips.at(-1).daily, heuteUtc());
  g.klick('share-daily');
  await g.ruhe();
  assert.match(g.geteilt[0], /Frage des Tages #\d+/);
  g.klick('home');
  g.klick('daily');
  assert.equal(g.ui.view, 'result', 'gespielt: das Ergebnis ist wieder zu sehen');
  assert.ok(g.hat('share-daily'));
  assert.equal(g.S.tips.filter((t) => t.daily).length, 1);
});

test('Zeit abgelaufen: ohne Tipp 0 Punkte, mit Tipp zählt die eingestellte Sicherheit', async () => {
  const g = spiel({ stand: stand(6) });
  g.klick('daily');
  g.zeiten.schub += 21000; g.umgebung.takt();
  await g.ruhe();
  assert.equal(g.ui.result.noTip, true);
  assert.equal(g.ui.result.pts, 0);
  assert.match(g.text, /Zeit abgelaufen/);
  const h = spiel({ stand: stand(6) });
  h.klick('daily'); h.klick('[data-act="tip"][data-v="1"]'); h.regler(3);
  h.zeiten.schub += 21000; h.umgebung.takt();
  await h.ruhe();
  assert.equal(h.ui.result.conf, 80);
  assert.equal(h.ui.result.timedOut, true);
});

test('Quelle fällt nach Ablauf der Zeit aus: keine Endlosschleife von Abrufen', async () => {
  const g = spiel({ stand: stand(6), ausfall: true });
  g.lauf("openClaim({ tpl: 'rain', city: 'rom' }, { daily: utcKey() }); render()");
  g.zeiten.schub += 25000; g.umgebung.takt();
  await g.ruhe(); await g.ruhe();
  assert.equal(g.ui.error, true);
  assert.equal(g.abrufe.length, 1);
});

test('Duell: Stufe wählen, fünf Behauptungen, Ergebnis, Link; der Freund nimmt an und spielt dieselben', async () => {
  const a = spiel({ stand: stand(6) });
  a.klick('duel-new');
  a.klick('[data-act="duel-go"][data-v="m"]');
  const fragen = [];
  for (let i = 0; i < 5; i++) { fragen.push(JSON.stringify(a.ui.claim)); await a.tippe(true, 1); a.klick('duel-next'); }
  assert.equal(a.ui.view, 'duelend');
  assert.match(a.text, /Schick den Link/);
  a.klick('share-duel');
  await a.ruhe();
  const link = /https:\S+/.exec(a.geteilt[0])[0];
  assert.match(link, /#d2=2v[a-l][a-z0-9]{6}&o=[hm]{5}&p=-?\d+(&t=\d+)?&l=m$/);
  const punkte = a.S.tips.reduce((n, t) => n + (t.pts || 0), 0);
  for (let runde = 0; runde < 2; runde++) { /* gleiche Stufe noch zweimal am selben Tag */
    a.klick('duel-new'); a.klick('[data-act="duel-go"][data-v="m"]');
    for (let i = 0; i < 5; i++) { await a.tippe(true, 1); a.klick('duel-next'); }
    assert.equal(a.ui.view, 'duelend');
  }
  const duelle = Object.values(a.S.duels);
  assert.equal(duelle.length, 3);
  assert.equal(a.S.tips.reduce((n, t) => n + (t.pts || 0), 0), punkte + duelle[1].pts + duelle[2].pts, 'Duellpunkte zählen zum Punktestand');

  const b = spiel({ stand: stand(6), hash: link.slice(link.indexOf('#')) });
  assert.equal(b.ui.view, 'invite');
  b.klick('duel-accept');
  for (let i = 0; i < 5; i++) { assert.equal(JSON.stringify(b.ui.claim), fragen[i]); await b.tippe(false, 0); b.klick('duel-next'); }
  assert.match(b.text, /Gewonnen!|Verloren\.|Unentschieden\./);
  assert.ok(!b.hat('duel-new'), 'erst zurückschicken');
  b.klick('share-duel'); await b.ruhe();
  b.klick('[data-act="tab"][data-v="stats"]'); b.klick('duel-show');
  assert.match(b.text, /zurückgeschickt/);
  assert.ok(b.hat('duel-new'), 'Revanche');
});

test('Duell: der Freund schickt sein Ergebnis zurück, der Link zeigt dem Herausforderer den Vergleich', async () => {
  const mein = { day: heuteUtc(), done: true, level: 's', row: 'hhmmh', pts: 6, secs: 40 };
  const b = spiel({ stand: stand(6, { duels: { abcd1: Object.assign({}, mein, { row: 'hhhmh', pts: 9, secs: 33, opp: { row: 'hhmmh', pts: 6, secs: 40 } }) } }) });
  b.klick('[data-act="tab"][data-v="stats"]');
  b.klick('duel-show');
  assert.match(b.text, /Gewonnen!/);
  assert.match(b.text, /wartet auf dein Ergebnis/);
  b.klick('share-duel'); await b.ruhe();
  assert.match(b.geteilt[0], /^Daumenprobe-Duell: Antwort · Leicht\n\nIch habe gewonnen!\n\nIch: \+9 Punkte · in 33 s\n🟩🟩🟩🟥🟩\n\nDu: \+6 Punkte · in 40 s\n🟩🟩🟥🟥🟩\n/);
  assert.doesNotMatch(b.geteilt[0], /Schaffst du mehr/);
  const hash = /#\S+/.exec(b.geteilt[0])[0];
  assert.match(hash, /^#d=abcd1&o=hhhmh&p=9&t=33&l=s&r=1$/);

  const a = spiel({ stand: stand(6, { duels: { abcd1: mein } }), hash: hash });
  assert.equal(a.ui.view, 'duelend');
  assert.match(a.text, /Verloren\./);
  assert.deepEqual(JSON.parse(JSON.stringify(a.S.duels.abcd1.opp)), { row: 'hhhmh', pts: 9, secs: 33 });
  assert.equal(a.S.duels.abcd1.neu, undefined, 'gesehen');
  a.klick('home'); a.klick('[data-act="tab"][data-v="stats"]');
  assert.match(a.text, /Du \+6 · Freund \+9/);
  a.klick('duel-show');
  assert.ok(!a.hat('share-duel'), 'Antwort ist da: nichts mehr zu verschicken');
});

test('Duell-Antwort: eigener Link, alte Antwort ohne Kennung, mitten in einer Frage, fremdes Gerät, unsinnige Werte', () => {
  const mein = () => ({ duels: { abcd1: { day: heuteUtc(), done: true, level: 's', row: 'hhmmh', pts: 6, secs: 40 } } });
  const eigen = spiel({ stand: stand(6, mein()), hash: '#d=abcd1&o=hhmmh&p=6&t=40&l=s' });
  assert.equal(eigen.ui.view, 'duelend');
  assert.equal(eigen.S.duels.abcd1.opp, undefined);
  const alt = spiel({ stand: stand(6, mein()), hash: '#d=abcd1&o=mmmmh&p=1&t=50&l=s' });
  assert.equal(alt.S.duels.abcd1.opp.pts, 1);
  const gleich = spiel({ stand: stand(6, mein()), hash: '#d=abcd1&o=hhmmh&p=6&t=40&l=s&r=1' });
  assert.match(gleich.text, /Unentschieden/);
  const quatsch = spiel({ stand: stand(6, mein()), hash: '#d=abcd1&o=hhhhh&p=9999&l=s&r=1' });
  assert.equal(quatsch.S.duels.abcd1.opp, undefined);

  const mitten = spiel({ stand: stand(6, mein()) });
  mitten.klick('start');
  mitten.lauf("ui.invite = parseInvite('#d=abcd1&o=hhhmh&p=9&t=33&l=s&r=1'); duelAnswer()");
  assert.equal(mitten.ui.view, 'tip', 'die laufende Frage bleibt stehen');
  mitten.klick('home');
  assert.match(mitten.text, /Antwort auf dein Duell ist da/);
  mitten.klick('duel-show');
  assert.match(mitten.text, /Verloren\./);
  mitten.klick('home');
  assert.doesNotMatch(mitten.text, /Antwort auf dein Duell ist da/);

  const fremd = spiel({ stand: stand(6), hash: '#d=abcd1&o=hhhmh&p=9&l=s&r=1' });
  assert.match(fremd.text, /auf diesem Gerät nicht gespielt/);
  assert.ok(fremd.hat('duel-accept'));
});

test('Duell mit toter Quelle lässt sich abbrechen, eine zweite Einladung bleibt sichtbar', async () => {
  const g = spiel({ stand: stand(6, { duels: { aaaa1: { day: heuteUtc(), level: 'l' } }, duelActive: { seed: 'aaaa1' } }), hash: '#d=bbbb2&o=hhmmh&p=12&l=m', ausfall: true });
  assert.equal(g.ui.view, 'invite');
  assert.match(g.text, /Erst dein laufendes Duell/);
  g.klick('home');
  g.klick('invite');
  g.klick('duel-continue');
  g.lauf("openClaim({ tpl: 'rain', city: 'rom' }, { duel: { seed: 'aaaa1', i: 0 } }); render()");
  await g.tippe(true);
  g.klick('give-up');
  assert.equal(g.S.duelActive, null);
  assert.equal(g.S.duels.aaaa1, undefined);
  g.klick('invite');
  assert.ok(g.hat('duel-accept'));
});

test('Nach dem Teilen geht es zur Startseite, beim Abbrechen bleibt das Duell stehen', async () => {
  const duels = () => ({ duels: { abcd1: { day: heuteUtc(), done: true, level: 's', row: 'hhhmh', pts: 9, secs: 33, sent: false } } });
  const geraet = (share) => spiel({ stand: stand(6, duels()), navigator: { maxTouchPoints: 5, share } });
  const weg = geraet(() => Promise.resolve());
  weg.klick('.hpill'); weg.klick('share-duel'); await weg.ruhe();
  assert.equal(weg.ui.view, 'home');
  assert.match(weg.document.getElementById('toast').textContent, /Duell verschickt/);
  assert.equal(weg.S.duels.abcd1.sent, true);
  const ab = geraet(() => Promise.reject(new Error('Share canceled')));
  ab.klick('.hpill'); ab.klick('share-duel'); await ab.ruhe();
  assert.equal(ab.ui.view, 'duelend');
  assert.equal(ab.S.duels.abcd1.sent, false);
});

/* Link antippen, während die App schon offen ist (die App setzt nur den Teil nach dem #) */
const antippen = (g, hash) => { g.umgebung.location.hash = hash; g.document.dispatchEvent({ type: 'fenster-hashchange' }); };

test('Einladung antippen: öffnet sich aus jeder Ansicht, mitten in einer Frage wartet sie, auch nach einem Neustart', () => {
  const link = '#d=bbbb2&o=hhmmh&p=12&l=m';
  ['stats', 'settings'].forEach((v) => {
    const g = spiel({ stand: stand(6) });
    g.klick('[data-act="tab"][data-v="' + v + '"]');
    antippen(g, link);
    assert.equal(g.ui.view, 'invite', v);
  });
  const g = spiel({ stand: stand(6), fenster: { Capacitor: {} } });
  g.klick('start');
  antippen(g, link);
  assert.equal(g.ui.view, 'tip');
  assert.match(g.document.getElementById('toast').textContent, /wartet auf der Startseite/);
  assert.equal(g.umgebung.location.hash, '', 'App: derselbe Link löst wieder aus');
  g.klick('home');
  assert.ok(g.hat('invite'));
  const neu = spiel({ stand: JSON.parse(JSON.stringify(g.S)) });
  assert.equal(neu.ui.view, 'home');
  neu.klick('invite');
  neu.klick('duel-accept');
  assert.equal(neu.S.invite, undefined);
  const alt = spiel({ stand: JSON.parse(JSON.stringify(g.S)), uhr: 8 * 864e5 });
  assert.ok(!alt.hat('invite'), 'nach sieben Tagen weg');
});

test('Einladung auf einer Stufe, die heute schon gespielt ist: geht sofort', () => {
  const g = spiel({ stand: stand(6, { duels: { aaaa1: { day: heuteUtc(), done: true, level: 'm', row: 'hhhhh', pts: 20, secs: 30 } } }), hash: '#d=bbbb2&o=hhmmh&p=12&l=m' });
  g.klick('duel-accept');
  assert.equal(g.S.duelActive.seed, 'bbbb2');
});

test('Duell und freies Spiel: der Link beendet das freie Spiel, Duell und Antwort bleiben erhalten', async () => {
  const mein = { duels: { abcd1: { day: heuteUtc(), done: true, level: 's', row: 'hhmmh', pts: 6, secs: 40 } } };
  const g = spiel({ stand: stand(6, mein) });
  g.klick('[data-act="tab"][data-v="settings"]'); g.klick('free'); g.klick('start');
  antippen(g, '#d=abcd1&o=hhhmh&p=9&t=33&l=s&r=1');
  assert.equal(g.ui.view, 'tip');
  g.klick('home'); g.klick('free');
  g.klick('duel-show');
  assert.match(g.text, /Verloren\./);
  g.klick('home'); g.klick('[data-act="tab"][data-v="settings"]'); g.klick('free');
  antippen(g, '#d=bbbb2&o=hhmmh&p=12&l=m');
  assert.equal(g.S.free, undefined);
  g.klick('duel-accept');
  for (let i = 0; i < 5; i++) { await g.tippe(true, 0); g.klick('duel-next'); }
  assert.equal(g.S.duels.bbbb2.done, true);
  assert.equal(g.S.tips.length, 11);
});

test('Duell gespielt, aber nicht verschickt: die Startseite erinnert beide Seiten, bis es raus ist', async () => {
  const gast = { day: heuteUtc(), done: true, level: 's', row: 'hhhmh', pts: 9, secs: 33, opp: { row: 'hhmmh', pts: 6 } };
  const b = spiel({ stand: stand(6, { duels: { abcd1: gast } }) });
  assert.match(b.text, /Ergebnis zurückschicken/);
  b.klick('duel-show'); b.klick('share-duel'); await b.ruhe();
  assert.equal(b.ui.view, 'home');
  assert.doesNotMatch(b.text, /Ergebnis zurückschicken/);
  const a = spiel({ stand: stand(6) });
  a.klick('duel-new'); a.klick('[data-act="duel-go"][data-v="m"]');
  for (let i = 0; i < 5; i++) { await a.tippe(true, 1); a.klick('duel-next'); }
  assert.match(a.text, /Dein Ergebnis/);
  a.klick('home');
  assert.match(a.text, /Duell verschicken/);
  a.klick('duel-show'); a.klick('share-duel'); await a.ruhe();
  assert.equal(a.ui.view, 'home');
  assert.doesNotMatch(a.text, /Duell verschicken/);
});

test('Antwort auf dem falschen Gerät: Link kopieren führt dorthin, wo gespielt wurde', async () => {
  const link = '#d=abcd1&o=hhhmh&p=9&t=33&l=s&r=1';
  for (const [fenster, satz] of [[{ Capacitor: {} }, /in dem Browser/], [{}, /Öffne die App/]]) {
    const g = spiel({ stand: stand(6), hash: link, fenster });
    g.klick('duel-copy-link'); await g.ruhe();
    assert.equal(g.geteilt[0], 'https://daumenprobe.com/' + link);
    assert.match(g.document.getElementById('toast').textContent, satz);
  }
});

test('Duell-Link einfügen: erkennt Links, sagt bei Unsinn Bescheid', () => {
  const g = spiel({ stand: stand(6) });
  g.klick('[data-act="tab"][data-v="settings"]');
  g.document.getElementById('invpaste').value = 'Hallo';
  g.klick('duel-paste-go');
  assert.match(g.document.getElementById('toast').textContent, /kein Duell-Link/);
  g.document.getElementById('invpaste').value = 'Komm: https://daumenprobe.com/#d=abcd1&o=hhmmh&p=12&l=s';
  g.klick('duel-paste-go');
  assert.equal(g.ui.view, 'invite');
});

test('Aufstiegsprüfung: drei Behauptungen, bestanden oder morgen wieder', async () => {
  const s = stand(6); s.tips.forEach((t) => { t.outcome = true; t.pts = 30; });
  const g = spiel({ stand: s });
  g.klick('exam-start');
  for (let i = 0; i < 3; i++) { assert.equal(g.lauf('lvl()'), 'l'); await g.tippe(true, 0); g.klick('exam-next'); }
  assert.equal(g.ui.view, 'examend');
  assert.match(g.text, g.S.examResult.passed ? /Bestanden!/ : /Nicht bestanden\./);
  const h = spiel({ stand: s, ausfall: true });
  h.klick('exam-start');
  h.lauf("openClaim({ tpl: 'rain', city: 'rom' }, { exam: { key: S.examActive.key, i: 0 } }); render()");
  await h.tippe(true);
  h.klick('give-up');
  assert.match(h.text, /Nächster Versuch der Prüfung: morgen/);
});

test('Wette auf morgen: wartet, wird aufgelöst, auch nach zehn Tagen; nach 92 Tagen entfernbar', async () => {
  const g = mitFrage({ tpl: 'tomorrow', city: 'berlin', created: tag(0), due: tag(1) });
  await g.tippe(true);
  assert.equal(g.ui.view, 'later');
  g.zeiten.schub += 10 * 864e5;
  g.klick('home');
  g.klick('.hpill');
  g.klick('resolve');
  await g.ruhe();
  assert.match(g.abrufe[0], /past_days=11/);
  const alt = stand(3); alt.tips.push({ id: 'w', claim: { tpl: 'tomorrow', city: 'rom', created: tag(-200), due: tag(-199) }, tip: true, conf: 60, ts: Date.now() - 200 * 864e5, resolved: false });
  const h = spiel({ stand: alt });
  h.klick('[data-act="tab"][data-v="stats"]');
  assert.match(h.text, /reicht 92 Tage zurück/);
  h.klick('drop-bet');
  assert.equal(h.S.tips.length, 3);
});

test('Tagesbilanz nach zehn Behauptungen: Zahlen, Rückblick, teilen', async () => {
  const s = stand(10); s.tips.forEach((t, i) => { t.ts = Date.now() - 1000 * (20 - i); t.measuredAt = t.ts; });
  const g = spiel({ stand: s });
  assert.ok(!g.hat('start'));
  assert.match(g.document.querySelector('.btn.go').textContent, /Weiter punkten: Duell/);
  g.klick('[data-act="tab"][data-v="stats"]');
  assert.match(g.text, /Rückblick/);
  g.klick('share-day');
  g.klick('share-status');
  g.klick('share-type');
  await g.ruhe();
  assert.equal(g.geteilt.length, 3);
  g.geteilt.forEach((t) => assert.match(t, /https:\/\/daumenprobe\.com\/$/));
});

test('Almanach: drei Fragen, Sonderpunkte, nie Minus', async () => {
  const g = spiel({ stand: stand(6) });
  g.klick('alm');
  await g.ruhe();
  for (let i = 0; i < 3; i++) { g.klick('[data-act="alm-a"][data-v="1"]'); g.klick('alm-next'); }
  assert.equal(g.ui.view, 'home');
  assert.ok(g.S.alm.pts >= 0);
  assert.equal(g.S.alm.days[heuteUtc()].length, 3);
  const h = spiel({ stand: stand(6), ausfall: true });
  h.klick('alm');
  await h.ruhe();
  assert.match(h.text, /nicht erreichbar/);
});

test('Sicherung: alles kommt wieder, Rang und Prüfungen bleiben, nichts doppelt', async () => {
  const s = stand(12, { exams: [4], level: 'm', skin: 'dawn', alm: { pts: 12, days: { '2026-12-01': [{ ok: true, pts: 4, ts: 1 }, { ok: true, pts: 8, ts: 2 }] } }, duels: { abcd1: { day: '2026-12-01', done: true, row: 'hhmhh', pts: 21, secs: 44, level: 'm', opp: { row: 'hhmmh', pts: 12, secs: 40 } } } });
  const g = spiel({ stand: s });
  g.klick('[data-act="tab"][data-v="settings"]');
  g.klick('export-code');
  g.klick('export-file');
  await g.ruhe();
  const neu = spiel();
  neu.klick('[data-act="tab"][data-v="settings"]');
  for (const text of [g.geteilt[0], g.umgebung.datei]) {
    neu.document.getElementById('imp').value = text;
    neu.klick('import-text');
    assert.equal(neu.S.tips.length, 12);
    assert.deepEqual([...neu.S.exams], [4]);
    assert.equal(neu.S.alm.pts, 12);
    assert.equal(neu.S.duels.abcd1.opp.pts, 12);
    assert.equal(neu.S.level, 'm');
  }
  assert.match(neu.document.getElementById('bmsg').textContent, /Geladen: 0 Tipps/);
});

test('Sicherung im freien Spiel: gesichert wird der echte Stand, Laden ist gesperrt', () => {
  const g = spiel({ stand: stand(4) });
  g.klick('[data-act="tab"][data-v="settings"]');
  g.klick('free');
  g.S.tips.push({ id: 'uebung' });
  assert.equal(JSON.parse(g.lauf('exportJson()')).tips.length, 4);
  assert.match(g.lauf("importText('{\"tips\":[]}')").msg, /freie Spiel/);
});

test('Sicherung mit falschen oder bösartigen Werten: aussortiert, Punkte neu gerechnet', () => {
  const g = spiel({ stand: stand(0) });
  const gut = stand(1).tips[0];
  const boese = [
    Object.assign({}, gut, { id: 'a1', pts: 99999 }),
    Object.assign({}, gut, { id: 'a2', pts: '<img src=x onerror=alert(1)>' }),
    Object.assign({}, gut, { id: '"><b>', pts: 1 }),
    Object.assign({}, gut, { id: 'a4', conf: 500 }),
    Object.assign({}, gut, { id: 'a5', shown: null, claim: { tpl: 'warmer', city: 'rom', city2: 'paris' } }),
    Object.assign({}, gut, { id: 'a6', outcome: 'ja' }),
    Object.assign({}, gut, { id: 'a7', claim: { tpl: 'gibtsnicht' } })
  ];
  const r = g.lauf('importText(' + JSON.stringify(JSON.stringify({ tips: boese, exams: [4, 99, 'x'], duels: { abcd1: { day: '2026-12-01', done: true, row: '<b>', pts: 1 } }, alm: { days: { '2026-12-01': [{ ok: true, pts: 9999 }] } }, reports: [{ id: 'q', k: '<b>', claim: gut.claim }] })) + ')');
  assert.equal(r.ok, true);
  assert.deepEqual([...g.S.tips.map((t) => t.id)], ['a1', 'a2']);
  g.S.tips.forEach((t) => assert.equal(t.pts, -5));
  assert.deepEqual([...g.S.exams], [4]);
  assert.equal(g.S.alm.pts, 0);
  assert.equal(Object.keys(g.S.duels).length, 0);
  assert.equal(g.S.reports.length, 0);
  assert.equal(g.lauf("importText('kein code')").ok, false);
});

test('Frage melden: bleibt lokal, teilen nur auf Knopfdruck', async () => {
  const g = mitFrage({ tpl: 'rain', city: 'rom' });
  await g.tippe(true);
  g.klick('[data-act="report"][data-v="odd"]');
  assert.equal(g.S.reports.length, 1);
  assert.equal(g.geteilt.length, 0);
  g.klick('report-share');
  await g.ruhe();
  assert.match(g.geteilt[0], /Messung komisch/);
});

test('Einstellungen: Sprache, Stufe, Farbwelt; der Fokus bleibt auf dem Knopf', () => {
  const s = stand(6); s.tips.forEach((t) => { t.outcome = true; t.pts = 10; });
  const g = spiel({ stand: s });
  g.klick('[data-act="tab"][data-v="settings"]');
  assert.equal(g.document.activeElement.tagName, 'h1', 'nach dem Wechsel steht der Fokus auf der Überschrift');
  for (const [act, v] of [['level', 's'], ['skin', 'dawn'], ['lang', 'en'], ['mode-set', 'dark']]) {
    g.document.querySelector('[data-act="' + act + '"][data-v="' + v + '"]').focus();
    g.klick('[data-act="' + act + '"][data-v="' + v + '"]');
    assert.equal(g.document.activeElement.getAttribute('data-act'), act);
  }
  assert.equal(g.S.level, 's');
  assert.equal(g.S.skin, 'dawn');
  assert.equal(g.S.lang, 'en');
});

test('Wischen und Pfeiltasten geben die Antwort', async () => {
  const g = mitFrage({ tpl: 'rain', city: 'rom' });
  const karte = g.document.getElementById('swipe');
  const zieh = (dx) => { karte.dispatchEvent({ type: 'pointerdown', clientX: 100, pointerId: 1 }); karte.dispatchEvent({ type: 'pointermove', clientX: 100 + dx, pointerId: 1 }); karte.dispatchEvent({ type: 'pointerup', pointerId: 1 }); };
  zieh(40);
  await g.spaeter();
  assert.equal(g.ui.view, 'tip', 'zu kurz gewischt');
  zieh(-140);
  await g.spaeter();
  assert.equal(g.ui.tip, false);
  const h = mitFrage({ tpl: 'rain', city: 'rom' });
  h.document.dispatchEvent({ type: 'keydown', key: 'ArrowRight' });
  assert.equal(h.ui.tip, true);
});

test('Jede Ansicht hat genau eine Hauptüberschrift', async () => {
  const g = spiel({ stand: stand(12) });
  const eine = (wo) => assert.equal(g.document.querySelectorAll('h1').length, 1, wo);
  eine('Start');
  for (const v of ['stats', 'settings']) { g.klick('[data-act="tab"][data-v="' + v + '"]'); eine(v); }
  g.klick('faq'); eine('faq'); g.klick('faq-close');
  g.klick('[data-act="tab"][data-v="home"]');
  g.klick('duel-new'); eine('Duellwahl'); g.klick('home');
  g.klick('daily'); eine('Frage'); g.klick('[data-act="tip"][data-v="1"]'); eine('Sicherheit'); g.klick('measure'); await g.ruhe(); eine('Ergebnis');
});

test('Selbsttest-Seite misst jeden Fragetyp und prüft Titel und Werte', async () => {
  const g = spiel({ stand: stand(1), hash: '#selftest' });
  g.klick('st-run'); await g.ruhe(); await g.spaeter();
  assert.equal(g.ui.st.running, false);
  assert.deepEqual([...g.ui.st.rows.filter((r) => r.state !== 'ok').map((r) => r.tpl + ' ' + r.info)], []);
  g.klick('st-wiki'); await g.ruhe(); await g.spaeter();
  assert.ok(g.ui.st.wiki.missing.length > 0);
  g.klick('st-facts'); await g.ruhe(); await g.spaeter();
  assert.equal(g.ui.st.facts.done, g.ui.st.facts.total);
  g.klick('st-share'); await g.ruhe();
  assert.match(g.geteilt[0], /Daumenprobe Selbsttest/);
  g.klick('st-exit');
  assert.equal(g.ui.view, 'home');
});

test('Kaputter Spielstand: Notansicht statt weißer Seite', () => {
  const g = spiel({ stand: stand(2, { duels: { abcd1: { done: true } } }) });
  g.lauf("ui.duelEnd = 'abcd1'; ui.view = 'duelend'; render()");
  assert.match(g.text, /Hoppla/);
  g.klick('repair');
  assert.equal(g.ui.view, 'home');
});

test('Backup-Erinnerung kommt erst, wenn es etwas zu verlieren gibt', () => {
  const g = spiel({ stand: stand(2) });
  g.lauf("while (S.tips.length > 19) S.tips.pop(); while (S.tips.length < 19) S.tips.push(S.tips[0]); S.lastExport = 0");
  assert.equal(g.lauf('backupFaellig()'), false);
  g.lauf('S.tips.push(S.tips[0])');
  assert.equal(g.lauf('backupFaellig()'), true);
  g.lauf('S.lastExport = Date.now()');
  assert.equal(g.lauf('backupFaellig()'), false);
});

test('Duell-Nachrichten: Antwort nennt Sieger und beide Ergebnisse, die Revanche ist als solche erkennbar (DE und EN)', async () => {
  const seite = (pts) => ({ row: 'hhmmh', pts, secs: 40 });
  const faelle = [[9, /Ich habe gewonnen!/, /I won!/], [-3, /Du hast gewonnen!/, /You won!/], [6, /Unentschieden!/, /It’s a draw!/]];
  for (const lang of ['de', 'en']) for (const [pts, de, en] of faelle) {
    const g = spiel({ stand: stand(6, { lang, duels: { abcd1: Object.assign({ day: heuteUtc(), done: true, level: 's', opp: seite(6) }, seite(pts)) } }) });
    g.klick('duel-show'); g.klick('share-duel'); await g.ruhe();
    assert.match(g.geteilt[0], lang === 'de' ? de : en);
    assert.match(g.geteilt[0], lang === 'de' ? /^Daumenprobe-Duell: Antwort/ : /^Daumenprobe duel: answer/);
    assert.doesNotMatch(g.geteilt[0], /Schaffst|Can you|[{}]|undefined/);
    assert.match(g.geteilt[0], /&r=1$/);
  }
  const r = spiel({ stand: stand(6, { duels: { abcd1: Object.assign({ day: heuteUtc(), done: true, level: 's', got: true, opp: seite(9) }, seite(6)) } }) });
  r.klick('[data-act="tab"][data-v="stats"]'); r.klick('duel-show'); r.klick('duel-new'); r.klick('[data-act="duel-go"][data-v="m"]');
  for (let i = 0; i < 5; i++) { await r.tippe(true, 1); r.klick('duel-next'); }
  r.klick('share-duel'); await r.ruhe();
  assert.match(r.geteilt[0], /^Daumenprobe-Duell: Revanche · Mittel/);
  assert.doesNotMatch(r.geteilt[0], /&r=1/);
});

test('Startseite: höchstens ein Zusatzknopf, der dringendste zuerst, damit alles auf einen Bildschirm passt', () => {
  const duel = (o) => Object.assign({ day: heuteUtc(), done: true, level: 'l', row: 'hhhmh', pts: 9 }, o);
  const duels = { aaaa1: duel({ sent: false }), bbbb1: duel({ sent: true, neu: true, got: { row: 'hhhhh', pts: 20 } }) };
  const g = spiel({ stand: stand(6, { duels }) });
  assert.equal(g.document.querySelectorAll('.hpill').length, 1);
  assert.match(g.text, /Antwort auf dein Duell ist da/);
  g.S.duels.bbbb1.neu = false; g.lauf('render()');
  assert.equal(g.document.querySelectorAll('.hpill').length, 1);
  assert.match(g.text, /Duell verschicken/);
});

test('Universal Links: #d2= geht in den Browser, solange die Store-App es nicht liest', () => {
  const aasa = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', '.well-known', 'apple-app-site-association'), 'utf8'));
  const c = aasa.applinks.details[0].components;
  assert.strictEqual(c[0]['#'], 'd2=*');
  assert.strictEqual(c[0].exclude, true);
  assert.strictEqual(c[1]['/'], '/');
});
