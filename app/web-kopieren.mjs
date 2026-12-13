// Kopiert die Webseite aus dem Repo-Stamm nach app/www (wird nicht eingecheckt) und hängt die App-Brücke an.
// Die Webseite selbst bleibt unverändert; alles App-Spezifische steht in app/nativ/.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const hier = dirname(fileURLToPath(import.meta.url));
const stamm = join(hier, '..');
const ziel = join(hier, 'www');
const ERLAUBT = new Set(['.html', '.js', '.css', '.png', '.svg', '.jpg', '.webmanifest']);
const NICHT = new Set(['sw.js', 'bau-feed.js']);

rmSync(ziel, { recursive: true, force: true });
mkdirSync(ziel);
for (const name of readdirSync(stamm)) {
  const pfad = join(stamm, name);
  if (!statSync(pfad).isFile() || name.startsWith('.') || NICHT.has(name) || !ERLAUBT.has(extname(name))) continue;
  cpSync(pfad, join(ziel, name));
}
for (const name of readdirSync(join(hier, 'nativ'))) cpSync(join(hier, 'nativ', name), join(ziel, name));

// App-Brücke und App-Stil in jede HTML-Seite einhängen (nach mode.js, vor allen Spielskripten).
for (const name of readdirSync(ziel).filter((n) => n.endsWith('.html'))) {
  const datei = join(ziel, name);
  let html = readFileSync(datei, 'utf8');
  html = html.replace('</head>', '<link rel="stylesheet" href="app.css">\n<script src="app-nativ.js"></script>\n</head>');
  writeFileSync(datei, html);
}
console.log('www bereit:', readdirSync(ziel).length, 'Dateien');
