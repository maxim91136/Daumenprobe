'use strict';
// Tests für „Was ist neu“ (neu.js, feed.xml), llms.txt, JSON-LD und Vorschaukarten.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const N = require('../neu.js');
const { buildFeed } = require('../bau-feed.js');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test('feed.xml passt zu neu.js (nach Änderung: node bau-feed.js)', () => {
  assert.equal(read('feed.xml'), buildFeed(N.ENTRIES));
});

test('neu.js: eindeutige ids, gültige Daten, absteigend sortiert, Texte in beiden Sprachen', () => {
  const ids = new Set();
  let last = '9999-99-99';
  N.ENTRIES.forEach((e) => {
    assert.ok(!ids.has(e.id)); ids.add(e.id);
    assert.match(e.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(e.date <= last); last = e.date;
    ['de', 'en'].forEach((l) => { assert.ok(e[l].titel.length > 0 && e[l].satz.length > 0); });
  });
  assert.ok(N.ENTRIES.length >= N.SHOW);
});

test('feed.xml: nur eigene Adressen, kein Skript', () => {
  const x = read('feed.xml');
  (x.match(/https?:\/\/[^"<\s]+/g) || []).forEach((u) => assert.ok(u.startsWith('https://daumenprobe.com/') || u === 'http://www.w3.org/2005/Atom' || u === 'http://www.w3.org/2005/Atom"', u));
  assert.ok(!/<script/i.test(x));
});

test('index.html: JSON-LD ist gültig, Feed und Vorschaukarte verlinkt, neu.js geladen', () => {
  const h = read('index.html');
  const m = h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  const ld = JSON.parse(m[1]);
  assert.equal(ld['@type'], 'WebApplication');
  assert.equal(ld.url, 'https://daumenprobe.com/');
  assert.ok(h.includes('rel="alternate" type="application/atom+xml"'));
  assert.ok(h.includes('<script src="neu.js"></script>'));
  ['og:image', 'og:image:alt'].forEach((k) => assert.ok(h.includes('"' + k + '"'), k));
  assert.ok(!h.includes('twitter:'), 'kein X-Tag');
  assert.ok(fs.existsSync(path.join(root, 'og.jpg')));
  assert.ok(read('sw.js').includes("'neu.js'"));
});

test('llms.txt: Titel, Zusammenfassung, nur öffentliche Adressen', () => {
  const t = read('llms.txt');
  assert.ok(t.startsWith('# Daumenprobe\n'));
  assert.match(t, /\n> /);
  (t.match(/https?:\/\/[^\s)]+/g) || []).forEach((u) => assert.match(u, /^https:\/\/(daumenprobe\.com|dreierlabs\.com|github\.com\/maxim91136\/Daumenprobe)/, u));
});

test('Unterrichtsseiten: beide Sprachen, verlinkt, in der Sitemap, ohne Skripte', () => {
  ['unterricht.html', 'classroom.html'].forEach((f) => {
    const h = read(f);
    assert.ok(!/<script/i.test(h), f);
    assert.ok(h.includes('href="unterricht.css"'));
    const sauber = f.replace('.html', '');
    assert.ok(h.includes('<link rel="canonical" href="https://daumenprobe.com/' + sauber + '">'), 'Canonical ohne .html (Cloudflare leitet .html weiter)');
    assert.ok(read('sitemap.xml').includes('<loc>https://daumenprobe.com/' + sauber + '</loc>'));
    assert.ok(!/daumenprobe\.com\/[a-z]+\.html/.test(h), f + ': keine .html-Adressen');
  });
  assert.ok(read('selbsttest.js').includes("'unterricht'") && read('selbsttest.js').includes("'classroom'"));
});

test('i18n: App-Hinweis und Unterrichtslink in beiden Sprachen', () => {
  ['i18n-de.js', 'i18n-en.js'].forEach((f) => ['app_title', 'app_text', 'school', 'school_card_t', 'school_card_p'].forEach((k) => assert.ok(read(f).includes(k + ':'), f + ' ' + k)));
  assert.ok(read('ansicht-tag.js').includes('inAppMode() ? \'\''));
  assert.ok(read('ansicht-reiter.js').includes("'unterricht'") && read('index.html').includes('href="unterricht"'), 'Unterrichtslink in den Einstellungen');
});
