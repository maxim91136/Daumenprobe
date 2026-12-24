/* global activeSkin, celebrate, CITIES, claimText, countUp, DP, esc, FACTS, fetchJson, fill, freeLeft, MAKERS, measure, measuredText, reportLink, S, SEA, submitInstant, T, THEME_HEX, themeFor, timerArm, ui, viewAlm, viewConf, viewDuelEnd, viewDuelPick, viewExamEnd, viewFaq, viewHome, viewInvite, viewLater, viewResult, viewSettings, viewStats, viewTip, wdIds, wdValue, WIKI_ALL */
/* Daumenprobe – Selbsttest (#selftest). Klassisches Skript, wird in der Reihenfolge aus index.html geladen und teilt sich den Gültigkeitsbereich mit den anderen Teilen. */
'use strict';

/* ---------- Selbsttest (daumenprobe.com/#selftest): misst jeden Fragetyp einmal im echten Browser. Nur Prüfwerkzeug, zählt nirgends. ---------- */
function stClaim(tpl) {
  if (tpl === 'tomorrow') { const d = DP.dayKey(); return { tpl: 'tomorrow', city: CITIES.filter(function (c) { return c.eu; })[0].id, created: DP.addDays(d, -2), due: DP.addDays(d, -1) }; }
  return MAKERS[tpl]();
}
function stRun() {
  if (ui.st && ui.st.running) return;
  const tpls = [];
  Object.keys(MAKERS).forEach(function (n) { if (n === 'wave' || n === 'seatemp') Object.keys(SEA).forEach(function (id) { tpls.push({ tpl: n, city: id }); }); else tpls.push({ tpl: n }); });
  ui.st = { running: true, rows: tpls.map(function (n) { return { tpl: n.tpl, city: n.city, state: 'wait' }; }), wiki: ui.st ? ui.st.wiki : null, facts: ui.st ? ui.st.facts : null };
  render();
  let i = 0;
  (function next() {
    if (i >= tpls.length) { ui.st.running = false; render(); return; }
    const row = ui.st.rows[i++];
    let c;
    try { c = stClaim(row.tpl); if (row.city) c.city = row.city; } catch (e) { row.state = 'fail'; row.info = 'Maker: ' + String(e && e.message); render(); setTimeout(next, 50); return; }
    row.claim = claimText(c, 'de'); row.state = 'run'; render();
    measure(c).then(function (m) { row.state = 'ok'; row.info = measuredText(c, m.shown, 'de'); },
      function (e) { row.state = 'fail'; row.info = String(e && e.message || e); })
      .then(function () { render(); setTimeout(next, 350); });
  })();
}
function stWiki() {
  if (ui.st && ui.st.wikiRunning) return;
  ui.st = ui.st || { rows: [] };
  ui.st.wikiRunning = true; ui.st.wiki = { done: 0, total: WIKI_ALL.length, missing: [], redirects: [], disamb: [], error: '' }; render();
  const all = WIKI_ALL.slice();
  (function next() {
    const part = all.splice(0, 40);
    if (!part.length) { ui.st.wikiRunning = false; render(); return; }
    fetchJson('https://de.wikipedia.org/w/api.php?action=query&prop=info%7Cpageprops&ppprop=disambiguation&redirects=1&format=json&origin=*&titles=' + encodeURIComponent(part.join('|'))).then(function (j) {
      const q = j && j.query || {};
      Object.keys(q.pages || {}).forEach(function (k) { if (q.pages[k].missing !== undefined || q.pages[k].invalid !== undefined) ui.st.wiki.missing.push(q.pages[k].title); else if (q.pages[k].pageprops && q.pages[k].pageprops.disambiguation !== undefined) ui.st.wiki.disamb.push(q.pages[k].title); });
      (q.redirects || []).forEach(function (r) { ui.st.wiki.redirects.push(r.from + ' → ' + r.to); });
      ui.st.wiki.done += part.length; render(); setTimeout(next, 300);
    }, function (e) { ui.st.wiki.error = String(e && e.message || e); ui.st.wikiRunning = false; render(); });
  })();
}
function stFacts() {
  if (ui.st && ui.st.factsRunning) return;
  ui.st = ui.st || { rows: [] };
  const todo = [];
  Object.keys(FACTS).forEach(function (n) { FACTS[n].list.concat(FACTS[n].extra || []).forEach(function (t) { todo.push({ tpl: n, title: t }); }); });
  ui.st.factsRunning = true; ui.st.facts = { done: 0, total: todo.length, rows: [], error: '' }; render();
  const fail = function (e) { ui.st.facts.error = String(e && e.message || e); ui.st.factsRunning = false; render(); };
  const ids = {}, uniq = todo.map(function (x) { return x.title; }).filter(function (t, i, a) { return a.indexOf(t) === i; });
  (function nextIds() {
    const part = uniq.splice(0, 40);
    if (!part.length) { startVals(); return; }
    wdIds(part).then(function (m) { Object.keys(m).forEach(function (k) { ids[k] = m[k]; }); setTimeout(nextIds, 700); }, fail);
  })();
  let active = 0;
  function nextVal() {
    const x = todo.shift();
    if (!x) { if (!active && ui.st.factsRunning) { ui.st.factsRunning = false; render(); } return; }
    active++;
    const f = FACTS[x.tpl], push = function (v, note) { active--; ui.st.facts.rows.push({ tpl: x.tpl, title: x.title, v: v, note: note || '' }); ui.st.facts.done++; render(); setTimeout(nextVal, 150); };
    if (!ids[x.title]) { push(null, 'kein Eintrag'); return; }
    wdValue(ids[x.title], f).then(function (v) { push(v === null ? null : v / f.div, v === null ? 'kein Wert' : ''); }, function (e) {
      const msg = String(e && e.message || e);
      /* zu viele Abfragen (429): kurz warten und dieselbe noch einmal versuchen, bis zu vier Mal */
      if (/429/.test(msg) && (x.tries || 0) < 4) { x.tries = (x.tries || 0) + 1; setTimeout(function () { active--; todo.unshift(x); nextVal(); }, 2000 * x.tries); return; }
      push(null, msg);
    });
  }
  function startVals() { nextVal(); nextVal(); }
}
function stReport() {
  const st = ui.st || { rows: [] }, L = ['Daumenprobe Selbsttest ' + new Date().toISOString(), navigator.userAgent];
  st.rows.forEach(function (r) { L.push((r.state === 'ok' ? 'OK   ' : r.state === 'fail' ? 'FEHL ' : '...  ') + r.tpl + (r.city ? ' ' + r.city : '') + (r.info ? ': ' + r.info : '')); });
  if (st.wiki) L.push('Wikipedia-Titel: ' + st.wiki.done + '/' + st.wiki.total + ' geprüft, fehlend: ' + (st.wiki.missing.join(', ') || 'keine') + (st.wiki.redirects.length ? ', Weiterleitungen: ' + st.wiki.redirects.join(', ') : '') + ', Begriffsklärungen: ' + (st.wiki.disamb.join(', ') || 'keine') + (st.wiki.error ? ', Fehler: ' + st.wiki.error : ''));
  if (st.facts) {
    L.push('Wissens-Werte: ' + st.facts.done + '/' + st.facts.total + (st.facts.error ? ', Fehler: ' + st.facts.error : '') + (st.factsRunning ? ' – NOCH NICHT FERTIG, bitte warten und erst dann den Bericht kopieren' : ''));
    st.facts.rows.forEach(function (r) { L.push((r.v === null ? 'FEHL ' : 'OK   ') + r.tpl + ' ' + r.title + ': ' + (r.v === null ? r.note : Math.round(r.v * 10) / 10)); });
  }
  return L.join('\n');
}
function viewSelftest() {
  const st = ui.st || { rows: [] };
  const ok = st.rows.filter(function (r) { return r.state === 'ok'; }).length, bad = st.rows.filter(function (r) { return r.state === 'fail'; }).length;
  let h = '<header class="top"><h1 class="st-h">Selbsttest</h1></header><main class="stpage">' +
    '<p class="small">Misst jeden Fragetyp einmal live in diesem Browser. Zählt nirgends und ändert keinen Spielstand.</p>' +
    '<button class="btn" data-act="st-run"' + (st.running ? ' disabled' : '') + '>' + (st.running ? 'Läuft …' : st.rows.length ? 'Noch einmal messen' : 'Alle Fragetypen messen') + '</button>';
  if (st.rows.length) {
    h += '<p class="st-sum"><b class="pts-pos">' + ok + ' ok</b> · <b class="' + (bad ? 'pts-neg' : '') + '">' + bad + ' Fehler</b> · ' + st.rows.length + ' Fragetypen</p><div class="st-list">';
    st.rows.forEach(function (r) {
      h += '<div class="st-row ' + r.state + '"><i></i><div><b>' + esc(r.tpl) + '</b>' + (r.claim ? '<small>' + esc(r.claim) + '</small>' : '') + (r.info ? '<small class="st-info">' + esc(r.info) + '</small>' : '') + '</div></div>';
    });
    h += '</div>';
  }
  h += '<button class="btn ghost" data-act="st-wiki"' + (st.wikiRunning ? ' disabled' : '') + '>Wikipedia-Titel prüfen (' + WIKI_ALL.length + ')</button>';
  if (st.wiki) {
    h += '<p class="st-sum">' + st.wiki.done + ' von ' + st.wiki.total + ' geprüft · <b class="' + (st.wiki.missing.length ? 'pts-neg' : 'pts-pos') + '">' + st.wiki.missing.length + ' fehlen</b>' + (st.wiki.redirects.length ? ' · ' + st.wiki.redirects.length + ' Weiterleitungen' : '') + ' · <b class="' + (st.wiki.disamb.length ? 'pts-neg' : 'pts-pos') + '">' + st.wiki.disamb.length + ' Begriffsklärungen</b></p>' +
      (st.wiki.disamb.length ? '<p class="small">Begriffsklärungen: ' + esc(st.wiki.disamb.join(', ')) + '</p>' : '') +
      (st.wiki.error ? '<p class="small pts-neg">' + esc(st.wiki.error) + '</p>' : '') +
      (st.wiki.missing.length ? '<p class="small">Fehlend: ' + esc(st.wiki.missing.join(', ')) + '</p>' : '') +
      (st.wiki.redirects.length ? '<p class="small">Weiterleitungen: ' + esc(st.wiki.redirects.join(', ')) + '</p>' : '');
  }
  h += '<button class="btn ghost" data-act="st-facts"' + (st.factsRunning ? ' disabled' : '') + '>Wissens-Werte prüfen (Wikidata)</button>';
  if (st.facts) {
    const fb = st.facts.rows.filter(function (r) { return r.v === null; });
    h += '<p class="st-sum">' + st.facts.done + ' von ' + st.facts.total + ' geprüft · <b class="' + (fb.length ? 'pts-neg' : 'pts-pos') + '">' + fb.length + ' ohne Wert</b></p>' +
      (st.facts.error ? '<p class="small pts-neg">' + esc(st.facts.error) + '</p>' : '') +
      (fb.length ? '<p class="small">Ohne Wert: ' + esc(fb.map(function (r) { return r.title + ' (' + r.note + ')'; }).join(', ')) + '</p>' : '');
  }
  if (st.rows.length || st.wiki || st.facts) h += '<button class="btn ghost" data-act="st-share">Bericht senden oder kopieren</button>' + (ui.msg ? '<p class="hint">' + esc(ui.msg) + '</p>' : '');
  return h + '<button class="linkbtn" data-act="st-exit">Zur Startseite</button></main>';
}

/* „Was ist neu“: die letzten Einträge aus neu.js, gleiche Quelle wie feed.xml. Nichts wird nachgeladen. */
/* Jede Seite muss auf einen Bildschirm passen, ohne Scrollen: zu hoch, dann erst straffen, dann stark straffen */
const FIT_VIEWS = { tip: 1, conf: 1, result: 1, later: 1, duelend: 1, duelpick: 1, invite: 1, home: 1 };
function fitScreen() {
  const root = document.getElementById('app');
  root.classList.remove('tight', 'tighter', 'tightest');
  root.style.removeProperty('--klein');
  if (!FIT_VIEWS[ui.view]) return;
  const home = ui.view === 'home';
  /* Startseite: Höhe des Kastens messen, die Einblend-Bewegung zählt dabei nicht mit */
  const over = function () { return home ? root.offsetHeight > window.innerHeight : document.documentElement.scrollHeight > window.innerHeight + 1; };
  if (!over()) return;
  root.classList.add('tight');
  if (!over()) return;
  root.classList.add('tighter');
  if (!over()) return;
  root.classList.add('tightest');
  /* Startseite: reicht das nicht (kleines Gerät, große Schrift, Zusatzknopf), wird der Inhalt so weit verkleinert, bis er passt */
  for (let k = 97; home && k >= 50 && over(); k -= 3) root.style.setProperty('--klein', String(k / 100));
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (document.getElementById('app')) fitScreen(); });
if (typeof window.addEventListener === 'function') window.addEventListener('resize', function () { if (typeof fitScreen === 'function' && document.getElementById('app')) fitScreen(); });

/* Tastatur und Vorlesen: Nach einem Ansichtswechsel steht der Fokus auf der neuen Überschrift, beim Neuzeichnen derselben Ansicht bleibt er auf demselben Knopf. */
let lastView = null;
function focusMark(root) {
  const el = document.activeElement;
  if (!el || el === root || !root.contains(el)) return '';
  if (el.id) return '#' + el.id;
  const act = el.getAttribute('data-act'), v = el.getAttribute('data-v');
  return act ? '[data-act="' + act + '"]' + (v ? '[data-v="' + v + '"]' : '') : '';
}
function focusBack(root, mark) {
  const changed = lastView !== null && lastView !== ui.view;
  lastView = ui.view;
  const el = changed ? root.querySelector('h1') : mark ? root.querySelector(mark) : null;
  if (!el) return;
  if (changed) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}
function render() {
  const root = document.getElementById('app'), mark = focusMark(root);
  document.documentElement.lang = S.lang;
  const views = { faq: viewFaq, home: viewHome, tip: viewTip, conf: viewConf, result: viewResult, later: viewLater, alm: viewAlm, duelend: viewDuelEnd, duelpick: viewDuelPick, invite: viewInvite, examend: viewExamEnd, selftest: viewSelftest, stats: viewStats, settings: viewSettings };
  const theme = themeFor();
  root.classList.toggle('enter', document.body.getAttribute('data-view') !== ui.view);
  document.body.setAttribute('data-theme', theme);
  document.body.setAttribute('data-view', ui.view);
  document.body.setAttribute('data-skin', activeSkin());
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', document.documentElement.getAttribute('data-mode') === 'light' ? '#efeaff' : THEME_HEX[theme]);
  try { root.innerHTML = (S.free && ui.view !== 'home' ? '<button class="freebar" data-act="home">' + esc(fill(T().free_bar, { n: freeLeft() })) + '</button>' : '') + views[ui.view](); } catch (err) {
    root.innerHTML = '<main class="stage"><h1 class="big-word" style="font-size:clamp(2rem,10vw,3.4rem)">Hoppla.</h1><p class="said">Hier ist etwas schiefgelaufen. Deine Tipps sind sicher. / Something went wrong. Your tips are safe.</p><button class="btn" data-act="repair">OK</button><p class="small" style="opacity:.6">' + esc(String(err && err.message || err).slice(0, 160)) + '</p></main>';
  }
  const t = T();
  document.getElementById('foot').innerHTML =
    '<div class="links">' + esc(t.made_by) + ' <a href="https://dreierlabs.com/" rel="noopener"><b>Dreier Labs™</b></a> · <a href="https://dreierlabs.com/impressum" rel="noopener">' + esc(t.imprint) + '</a> · ' + reportLink('footreport') + ' · <a href="' + (S.lang === 'en' ? 'classroom' : 'unterricht') + '">' + esc(t.school) + '</a> · ' +
    '<details><summary>' + esc(t.privacy) + '</summary><p>' + esc(t.privacy_text) + '</p></details></div>' +
    '<p class="credit">' + esc(t.data_credit) + '</p>';
  window.scrollTo(0, 0);
  fitScreen();
  focusBack(root, mark);
  timerArm();
  if (ui.view === 'result') { countUp(); if (ui.cheered !== ui.result) { ui.cheered = ui.result; celebrate(DP.isHit(ui.result.tip, ui.result.outcome)); } }
}

function chooseTip(yes) {
  if (ui.busy) return;
  if (S.free && !ui.practice) { ui.tip = yes; ui.conf = 50; ui.error = false; submitInstant(); return; }
  ui.tip = yes; ui.view = 'conf'; ui.error = false; render();
}
