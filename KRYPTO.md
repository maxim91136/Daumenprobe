# KRYPTO.md – Krypto-Inventar Daumenprobe.com

Stand: 10.12.2026. Brief #129 (DL 00). Nichts Geheimes enthalten: keine Schlüssel, keine Konto-IDs.

Daumenprobe.com hat **keine eigene Kryptografie**: keine Signaturen, keine Tokens, keine Verschlüsselung, keine Schlüssel oder Secrets im Repo, kein Konto und kein Login der Besucher. Die Seite besteht aus statischen Dateien; was sie sich merkt, bleibt im Browser.

| Stelle (Datei oder Dienst) | Verfahren | Zweck | quantenfest? | Plan bis 2030 |
|---|---|---|---|---|
| Auslieferung über Cloudflare (Workers/Pages), `_headers` (HSTS) | TLS (Schlüsselaustausch und Zertifikate nach Anbieterwahl, meist ECDHE/ECDSA) | Transport der Seite zum Besucher | nein, hängt vom Anbieter ab | Cloudflare führt hybride Post-Quanten-Schlüsselvereinbarung schrittweise ein; nichts im Repo zu ändern, Stand beobachten |
| Browser → Datenquellen (`connect-src` in `_headers`: Open-Meteo, NOAA SWPC, USGS, wheretheiss.at, Wikipedia, Wikimedia, Wikidata) | HTTPS/TLS des jeweiligen Anbieters | Messdaten nachladen | nein, hängt vom Anbieter ab | keine eigene Maßnahme möglich; Anbieter und Browser entscheiden |
| `.github/workflows/dl360.yml` | HTTPS (`curl`) zu dreierlabs.com; Push mit GitHub-Token des Workflows; `actions/checkout` per Commit-SHA gepinnt | Siegel-Datei abholen und einchecken | nein, hängt vom Anbieter ab (GitHub, Dreier Labs) | kein eigenes Verfahren; Pinning per SHA-1-Commit-ID ist Git-Standard, kein Sicherheitshash des Projekts |
| `zustand.js` `newId()`, `app.js` Duell-Seed, `ansicht-pruefung.js` Konfetti, `fragen.js` | `Math.random()` (kein kryptografischer Zufall) | Kennungen lokaler Einträge, Duell-Startwert, Zufallsauswahl, Animation | nicht zutreffend: kein Sicherheitszweck | keine Änderung nötig; nie für Geheimnisse verwenden |
| `ansicht-start.js` `hashStr`, `ansicht-almanach.js`, `fragen.js` (`mulberry`) | einfacher 31er-Hash und Pseudozufallszahlen (`mulberry`) | gleiche Auswahl und Optik für alle am selben Tag/Seed | nicht zutreffend: Prüfsumme/Streuung ohne Sicherheitszweck | bleibt, Begründung: kein Schutzziel, nur Determinismus |

Nicht vorhanden: WebCrypto (`crypto.subtle`), JWT/OIDC, Passwörter, Cookies mit Schutzfunktion, MD5/SHA-1/DES/RC4 für Sicherheitszwecke, Secrets im Repo.

**Zusammenfassung:** 5 Stellen. Nicht quantenfest, aber ohne eigenen Handlungsbedarf, weil nur Transport über Anbieter (TLS): 3. Ohne Sicherheitszweck: 2. Sofort zu beheben: nichts.

Gegenprobe: `grep -nE "crypto|subtle|md5|sha-?1|sha-?256|jwt" *.js` am 10.12.2026 ohne Treffer auf Kryptografie.

– DL 13
