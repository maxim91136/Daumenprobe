'use strict';
/* Baut feed.xml (Atom) aus neu.js. Aufruf: node bau-feed.js. Kein Netz, keine Abhängigkeiten. */
const fs = require('fs');
const path = require('path');
const N = require('./neu.js');

function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

function buildFeed(entries) {
  const list = entries.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const upd = list.length ? list[0].date + 'T00:00:00Z' : '1970-01-01T00:00:00Z';
  let x = '<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="de">\n';
  x += '  <title>Daumenprobe: Was ist neu</title>\n  <subtitle>Änderungen an daumenprobe.com, ein Satz je Eintrag.</subtitle>\n';
  x += '  <id>tag:daumenprobe.com,2026:neu</id>\n  <updated>' + upd + '</updated>\n';
  x += '  <link rel="self" type="application/atom+xml" href="' + N.FEED_URL + '"/>\n  <link rel="alternate" type="text/html" href="' + N.SITE_URL + '"/>\n';
  x += '  <author><name>Daumenprobe</name></author>\n';
  list.forEach(function (e) {
    x += '  <entry>\n    <title>' + esc(e.de.titel) + '</title>\n    <id>tag:daumenprobe.com,' + e.date + ':' + esc(e.id) + '</id>\n';
    x += '    <link rel="alternate" type="text/html" href="' + N.SITE_URL + '"/>\n    <updated>' + e.date + 'T00:00:00Z</updated>\n';
    x += '    <summary>' + esc(e.de.satz) + '</summary>\n  </entry>\n';
  });
  return x + '</feed>\n';
}

if (require.main === module) fs.writeFileSync(path.join(__dirname, 'feed.xml'), buildFeed(N.ENTRIES));
module.exports = { buildFeed };
