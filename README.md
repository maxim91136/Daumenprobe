# Daumenprobe

Erst tippen, dann messen. Du bekommst eine Behauptung über die Wirklichkeit, tippst „stimmt" oder „stimmt nicht", sagst, wie sicher du bist, und danach wird live aus offenen Daten gemessen. Punkte gibt es nur als Spielpunkte, nie Geld.

Status: öffentlich und live unter https://daumenprobe.com, Testphase seit 13.12.2026 beendet. Der Quellcode in diesem Repo ist öffentlich. Statt des früheren God Mode gibt es für alle das „Freie Spiel“ (siehe unten).

## Tests

`node --test tests/*.test.js`, ohne Installation. Geprüft werden Punkte und Messregeln (`logic.test.js`), die Fragen (`engine.test.js`, `inhalt.test.js`), das ganze Spiel von der ersten Frage bis zu Duell, Prüfung, Almanach und Sicherung (`spiel.test.js`, mit einem kleinen DOM-Ersatz und festen Messwerten, `tests/helfer/`) und die Hülle (`huelle.test.js`, `frisch.test.js`). Eine Prüfsumme hält fest, dass dieselben Startworte immer dieselben Tagesfragen und Duelle ergeben.

## Stand

- Eine statische Seite, kein Server, kein Konto, keine Tracker. Spielstand nur im Browser (localStorage). Installierbar als App (PWA, Offline-Hülle).
- Deutsch und Englisch.
- Für die Allgemeinheit gedacht, auch für Kinder: nichts Kritisches (kein Geld, keine Finanzthemen), keine Altersabfrage. Die drei Schwierigkeitsstufen ändern Bedienung, Punkte und wie nah die Werte beieinanderliegen.
- 60 Behauptungstypen in 12 Kategorien (Wetter und Luft, Erde, Weltraum, Himmel, Zeit, Wissen, Geschichte, Sport, Geografie, Technik, Wirtschaft, Meer), 20 Städte und 10 Küstenpunkte. Rund 39.000 mögliche Behauptungen (Stand 05.12.2026, per Stichprobe über alle Fragevorlagen gezählt), den größten Teil machen die Vergleiche aus Wikipedia und Wikidata aus; jede Frage wird aus Vorlage, Stadt und Schwelle frisch gebaut (kein fester Katalog):
  - Wetter, Open-Meteo: Temperatur, Tag/Nacht, Regen, Wind, Windrichtung, Luftdruck, Luftfeuchtigkeit, Bewölkung, „wo ist es wärmer" (Stadtvergleich), Tageslänge (Sonnenaufgang bis Sonnenuntergang, Stadtvergleich)
  - Luftqualität, Open-Meteo (EU-Luftindex)
  - Erdbeben, USGS: Anzahl und Stärke der letzten 24 Stunden
  - Polarlicht-Index (Kp), NOAA SWPC: liest das alte und das neue JSON-Format, der Wert kommt live an (Selbsttest 02. und 04.12.2026), welches der beiden Formate NOAA gerade ausliefert, ist nicht geprüft
  - Wikipedia-Vergleich, Wikimedia Pageviews: „Welcher Artikel wurde vorgestern öfter aufgerufen?“ Feste, kinderfreundliche Titelliste (deutsche Wikipedia, nur menschliche Aufrufe), Tag = vorgestern nach UTC. Gegen eine nachgestellte Antwort getestet, die echte Schnittstelle ist noch nicht live bestätigt, die Titel sind nicht gegen die Wikipedia geprüft.
  - Geschichte und Sport laufen über denselben Wikipedia-Aufrufe-Vergleich mit eigenen, kinderfreundlichen Titellisten (keine Kriege, keine Personen der jüngeren Gewaltgeschichte). Sport nutzt keine Ergebnisse oder Lizenzdaten, nur Aufrufzahlen von Sportarten, Turnieren und Vereinen.
  - Wikipedia-Vergleiche gibt es in drei Formen je Thema (Natur, Geschichte, Sport, Geografie mit Ländern und Städten): „öfter aufgerufen“, „mehr als 2-, 3- oder 5-mal so oft aufgerufen“ und „Artikel ist länger“ (Seitenlänge in Bytes, de.wikipedia.org mit origin=*). Ein Titel, der bei der Abfrage nicht existiert (404 oder fehlende Seite), wird im lokalen Speicher als „schlechter Titel“ vermerkt und danach nicht mehr gezogen.
  - ISS im Sonnenlicht und ISS östlich von Greenwich (wheretheiss.at), Sonnenwind-Geschwindigkeit (NOAA SWPC, 5-Minuten-Werte), Wikipedia-Sprachvergleich „welche Sprache hat mehr Artikel“ (Statistik der jeweiligen Wikipedia, CORS über origin=*). Alle vier gegen nachgestellte Antworten getestet, nicht live bestätigt.
  - Mond (lokal berechnet nach Meeus, Abweichung gegen eine Vergleichsrechnung unter 0,4 Prozentpunkten)
  - „morgen wärmer als heute" (wird einen Tag später aufgelöst)
- Abwechslung: Erst wechselt die Kategorie (Wetter, Luft, Erde, Weltraum, Himmel, Zeit), dann das Thema; die Stadt wechselt auch. Himmel und Zeit werden lokal berechnet (Sonnenhöhe, Ortszeit), ohne Schnittstelle.
- Verklickt: Einmal pro Frage kann man vor dem Messen zurück und neu antworten.
- Tageslimit 10 Behauptungen (Verwerfen und Neuladen zählen mit), danach „Das war's für heute". Kein Push, kein Dauerscrollen.

## Punkte und Stufen

- Punkte pro Stufe der Sicherheit (Schwer, volle Punkte):

  | Sicherheit | 50 | 60 | 70 | 80 | 90 | 100 |
  |---|---|---|---|---|---|---|
  | Treffer | +5 | +6 | +7 | +8 | +9 | +10 |
  | Daneben | -5 | -6 | -8 | -11 | -17 | -30 |

  Treffer wachsen gleichmäßig, die Strafe wächst von Stufe zu Stufe schneller (logarithmische Regel, bei 100 % gedeckelt). Wer seine Sicherheit ehrlich einschätzt, steht auf Dauer am besten da: bei jeder wahren Trefferquote lohnt sich die dazu passende Stufe. Zwischenwerte (75 %) werden gerade verbunden. Alte Tipps wurden einmalig auf diese Tabelle umgerechnet (Punkte-Version 2).
- Stufen: Leicht (Wörter, halbe Punkte, kein Minus), Mittel (Wörter, Treffer drei Viertel, Daneben sechs Zehntel; ehrliches Melden lohnt sich auch hier) und Schwer (Prozent, volle Punkte).
- Regelwerk im Spiel („So geht's“): Frage, Tipp, Sicherheit, Messung, einmal pro Frage zurück vor dem Messen, Punktetabelle, zehn Behauptungen pro Tag, Verwerfen kostet eine der zehn Fragen, aber nie Punkte (im Duell, in der Prüfung und bei der Tagesfrage kostet es nichts, man spielt später an derselben Stelle weiter), Messregel vorab, Tagesfrage/Duell/Prüfung zählen nicht zu den zehn, nur Spielpunkte.
- Zwei Werte: Trefferquote und Kalibrierung („stimmt meine Sicherheit?", ab 5 Tipps).

## Spielgefühl

Ränge (12 Stufen, an vier Stufen mit Aufstiegsprüfung), 21 Abzeichen (u. a. „Besser eingeschätzt“ und „Wieder da“ fürs Aufholen), Serie mit einem Joker-Tag, Story, Töne und Vibration (abschaltbar), Farbwelten (freigeschaltet über Ränge), Daumen-Typ ab 10 Tipps, Weltreise-Pass (Stempel pro Stadt, 20 Städte, Abzeichen ab 12).

- Tagesbilanz nach den zehn Behauptungen (statt Start-Knopf): Tagespunkte, Treffer, Kästchenreihe, Einschätzung (zu sicher / zu vorsichtig / gut), „Tag teilen“ als Text mit Kästchen-Emojis, Countdown bis Mitternacht (Ortszeit), Hinweis auf morgen aufgelöste Wetten und Rückblick auf alle zehn mit Messwert und Markierung (zu sicher, mutig und richtig, zu vorsichtig). Das Tageslimit bleibt bewusst bei zehn.
- Tagesfrage: dieselbe Frage für alle auf der Welt (aus dem Datum abgeleitet).
- Duell per Link: 5 gleiche Behauptungen, das Ergebnis steckt im Link nach dem `#` und geht nie an einen Server. Beliebig viele Duelle, 20 Sekunden je Behauptung. Duellpunkte zählen zum Punktestand.
  - Wer das Duell anlegt, wählt die Stufe; sie steht im Link und gilt für beide. Fällt eine Quelle aus, steht die Uhr, und das Duell lässt sich ohne Wertung abbrechen. Wer die App auf dem iPhone-Home-Bildschirm nutzt, hat einen vom Safari getrennten Speicher, und Links öffnen immer im Safari. Deshalb gibt es auf der Duell-Karte „Einladung einfügen“ (Link in die App einfügen, Punkte landen im eigenen Spielstand), und die Einladung im Browser bietet „Link kopieren“ mit Hinweis. Ohne eigenen Server und ohne richtige App (Store) geht es nicht eleganter.
  - Seit 26.12.2026 (`ziehen.js`, „Regelstand 2“, Link mit `#d2=`): fünf Fragen aus fünf Themen, höchstens eine Gründungsfrage, Erdbeben selten. Schwer: Vergleichswerte höchstens 25 % auseinander (Jahreszahlen: je Sorte 8 bis 100 Jahre), bekannte Rekordhalter fliegen raus; Mittel: bis zum Dreifachen. Beim Anlegen wird ein Startwert gewählt, dessen Fragen auf dem Gerät noch nicht vorkamen. Listen und Werte (`ziehen-daten.js`, 600 Einträge, Stand 26.12.2026) sind eingefroren; Änderungen nur als neuer Regelstand. Ältere Links (`#d=`) zeigen dieselben Fragen wie bisher.
  - Die drei ISS-Fragen (Breite, Länge, Tag/Nacht) sind Münzwürfe ohne Wissen dahinter und stehen in keiner Stufe mehr im Pool (Maker bleiben für alte Spielstände). Aus Tagesfrage, Duell und Prüfung gehen sie ab 10.12.2026 (UTC), damit die heutige Tagesfrage gleich bleibt. Dadurch 60 statt 63 Behauptungstypen im Spiel.
- Aufstiegsprüfung: 3 Behauptungen, mindestens 2 Treffer, ein Versuch pro Tag.
- Wochenanzeige: unter den Chips stehen die Punkte dieser Woche (Montag bis Sonntag) und der Vorwoche, nur lokal, ohne Einfluss auf den Rang. Prüfungen zählen nicht mit.
- „Frage melden" (Unklar, Langweilig, Messung komisch) im Ergebnis. Die Meldung bleibt lokal und steht in der Sicherungsdatei; danach gibt es den Knopf „Meldung senden", der das Teilen-Menü öffnet (z. B. WhatsApp) mit Frage, Messwert, Tipp und technischen Angaben; ohne Teilen-Menü wird der Text kopiert. Nichts geht automatisch raus.

## Hilfe

Häufige Fragen und „So geht’s“ stehen in den Einstellungen, Deutsch und Englisch.

## Aktualisieren (Home-Bildschirm-App)

`frisch.js` erkennt beim Zurückholen der App eine neue Fassung und lädt sie nach; Herunterziehen aktualisiert von Hand (Test: `tests/frisch.test.js`). Live seit 05.12.2026.

## Sicherung

Sichern und Laden per Datei oder Code. Browser können Daten löschen (Safari nach etwa 7 Tagen ohne Besuch). Die Sicherung enthält den ganzen Spielstand: Tipps, bestandene Prüfungen, Duelle, Almanach-Punkte, Stufe, Farbwelt und Meldungen. Beim Laden werden Tipps geprüft und Punkte neu gerechnet; doppelte zählen einmal. Ältere Sicherungen bleiben lesbar.

## Design

Version "Horizont" (Nov. 2026): Der Daumen als Messinstrument. Dämmerungshimmel als fester Hintergrund (atmet langsam, Farbwelten tauschen die Himmelsfarben), Glas-Karten mit Lichtkante, Leuchtziffern für Punkte und Sicherheit, Isobaren-Ringe (der Daumenabdruck) als Muster auf Startseite und Tipp-Karte, federnde Bewegung beim Wechsel der Ansicht. Hell und dunkel: Schalter in den Einstellungen (Auto, Hell, Dunkel; Auto folgt dem Gerät und ist die Voreinstellung). Die Wahl liegt getrennt vom Spielstand im Browser (`daumenprobe.mode`) und wird von `mode.js` vor dem ersten Zeichnen gesetzt, damit nichts aufblitzt. Ergebnis in Gold (Treffer) oder Rosé (Daneben). Abzeichen und Weltreise-Pass als Fingerabdruck-Siegel (Ringe in der Familienfarbe, Symbol bzw. Stadtkürzel im Siegel). Daumen-Typen als Sternbilder am Nachthimmel (Wolf, Schildkröte, Falke, Fuchs, Münze). Geschichte beim ersten Start: Seefahrer messen den Himmel mit dem Daumen („Orden der Daumen“). Desktop breit, Handy eine Spalte. Schrift: Systemschrift (SF Pro auf Apple-Geräten). Bewegung nur als Antwort auf Eingaben und mit `prefers-reduced-motion` abschaltbar. `style.css` ist eine einzige Schicht ohne überschriebene Altregeln. Keine Live-Weichzeichner (backdrop-filter) und kein bewegter Hintergrund, damit das Scrollen auf dem Handy flüssig bleibt; die Seite ist horizontal fest.

## Bilder

Eine Farbregel: Violett ist die Behauptung, Gold ist die Wirklichkeit. Alles entsteht im Browser aus den Messwerten, ohne Bibliothek.

- Ergebnis: Messlatte mit Grenze und Messwert, Balken für Mengen, Linie für Temperaturen, Sonnenhöhen und Jahre, Windrose, Mondscheibe. Tag oder Nacht bekommt kein Bild. Messregel und „Gut zu wissen“ stehen zum Aufklappen darunter; jeder Fakt hat eine Quelle.
- Fortschritt: Sicherheitskurve (wie sicher, wie oft richtig; hohle Punkte stehen für weniger als fünf Tipps) und Weltkarte mit den Städten und dem Tageslicht von jetzt.
- „Als Bild teilen“ zeichnet das Tagesergebnis auf dem Gerät. In der App-Hülle fehlt der Knopf, dort teilt das Menü nur Text.

## Dateien

- `index.html`, `style.css`: Oberfläche (Systemschrift, keine eigene Schriftdatei)
- `logic.js`: Punkte, Kalibrierung, Messregeln, Mond, Zusammenführen von Sicherungen (ohne Browser-Abhängigkeit, mit Node testbar)
- Programmteile (klassische Skripte, Ladereihenfolge in `index.html`, alle im Service-Worker-Cache; keine Datei über 500 Zeilen):
  - `places.js`: Städte, Küstenpunkte, Monatsmittel; `i18n-de.js`, `i18n-en.js`: alle Texte
  - `fragen.js`: Fragevorlagen, Themenfamilien, Auswahl mit Abwechslung; `wissen.js`: Wikidata-/Wikipedia-Fragen, neue Behauptung ziehen
  - `messung.js`: Abruf der Live-Daten; `zustand.js`: Spielstand und Ablauf
  - `ansicht-start.js`, `ansicht-tag.js`, `ansicht-pruefung.js`, `ansicht-almanach.js`, `ansicht-reiter.js`: Ansichten (Start, Tagesbilanz, Duell, Prüfung, Almanach, Fortschritt, Einstellungen)
  - `bild.js`: Bilder zu Messung und Fortschritt; `bild-teilen.js`: Tagesergebnis als Bild
  - `selbsttest.js`: `#selftest`; `sichern.js`: Sichern und Laden; `app.js`: Bedienung, Start
  - Neue Teile in die Liste in `index.html` und `sw.js` eintragen, Reihenfolge beibehalten
- `sw.js`, `manifest.webmanifest`, Symbole: PWA
- Auslieferung: Cloudflare Workers (statische Dateien), automatisch bei Push auf `main`; Adresse: https://daumenprobe.com (auch www), die alte workers.dev-Adresse läuft vorerst parallel

## Noch offen

- Live bestätigt (Selbsttest „Alle Fragetypen messen“ im echten Browser, Safari und Chrome auf dem Mac, 02. und 04.12.2026): alle Typen liefern Werte, auch Erdbeben, Luftqualität, Luftdruck, Feuchtigkeit, Bewölkung, Windrichtung, Polarlicht-Index, ISS, Sonnenwind, die neuen Wetter-, Meer- und Sprachtypen, die Wikipedia-Aufrufe und -Längen und alle 16 Wikidata-Schätzfragen. Bekannt ausgefallen: Amazon-Seiten (nicht eingebunden). Bei jeder neuen Quelle den Selbsttest wiederholen.
- Weitere Spielformen und Themenpakete (Daten und Lizenzen vorher prüfen).
- Marke: bewusst später, bisher Hobby. Altersgrenze: keine nötig (kein Konto, keine Einwilligung).

## Prinzipien

Nur Spielpunkte, nie echtes Geld. Nur messbare Behauptungen mit Datenquelle und Messregel vorab. Alles lokal beim Spieler, kein Konto, keine Tracker. Nichts Kritisches, weil auch Kinder mitspielen können.


## Stufe, Farbwelt und Aufstieg (Startseite)

- Stufe (Leicht / Mittel / Schwer) und Farbwelt stehen in den Einstellungen; in der Frage zeigt ein kleines Etikett die Stufe. Neue Spieler starten auf Leicht.
- Farbwelten (nur Farbpunkte) werden über den Rang freigeschaltet: Nacht von Anfang an, Morgenrot ab Daumen-Lehrling, Polarlicht ab Daumen-Kenner, Gewitter ab Daumen-Profi, Gold ab Orakel. Eine Zeile nennt die nächste.
- Aufstiegshinweis „Bereit für Mittel?“: nach 5 Tipps auf Leicht mit mindestens 60 % Treffern; von Mittel auf Schwer weiter ab 10 Tipps, 70 % Treffern und Kalibrierung ab 70.

## Schwierigkeit „Schwer“
Grenzen liegen nahe am Üblichen (Monatsmittel der Stadt für Temperatur, typische Werte für Wind, Luft, Erdbeben, Druck). Wer das Klima kennt, hat einen Vorteil; volle Punkte. Leicht und Mittel fragen weiter weg vom Üblichen, aber nie mehr als neun Grad, damit keine Frage geschenkt ist. Tagesfrage und Duell behalten die festen Grenzen, damit sie für alle gleich bleiben. Die Monatsmittel sind gerundete Näherungswerte (`NORMS` in `places.js`) und bestimmen nur die Schwelle, nie das Ergebnis.

## Themenmischung

Die Behauptungen eines Tages werden über die Themen ausgeglichen gezogen. Seit 30.11.2026 zählen alle Wikipedia-Fragen (Aufrufe, Länge, Sprachvergleich) dabei als ein Thema; vorher belegten sie drei Kategorien und machten gut 4 von 10 Fragen aus (Tester-Rückmeldung „Aufruf-Fragen kommen zu häufig“), jetzt etwa 2 von 10. Gilt für das normale und das freie Spiel. Tagesfrage, Duell und Prüfung ziehen weiter nach dem alten Verfahren, damit feste Reihen für alle gleich bleiben.

## Schätzfragen (Wikidata)

Fünf Fragetypen, Wunsch aus dem Tester-Feedback (30.11.2026): Berg höher (`fberg`), Bauwerk höher (`fbau`), Fluss länger (`ffluss`), Land mehr Einwohner (`fland`), Stadt mehr Einwohner (`fstadt`). Feste Listen deutscher Wikipedia-Titel in `FACTS` (`app.js`); der Wert kommt live aus Wikidata (Höhe über dem Meer P2044, Höhe P2048, Länge P2043, Einwohner P1082), ausgelesen von `factValue` in `logic.js` (bevorzugter Rang, sonst jüngster Stichtag; Einheiten Meter, Kilometer, Zentimeter, Fuß, Meile). Verglichen wird nur innerhalb einer Liste, Gleichstand zählt als nein.

Stand 01.12.2026: Im echten Browser (iPhone, Safari) geprüft, 111 von 113 Werten kamen sauber zurück. Aus den Listen genommen (`FACT_SKIP`): Freiheitsstatue und Cheops-Pyramide (Höhe mit oder ohne Sockel bzw. heute oder ursprünglich), Empire State Building (Spitze oder Dach), Amazonas und Weser (umstrittene Länge), Tokio (Stadt oder Großraum), China (kein Wert). Die Oder ist drin, ihre Abfrage brach beim Test einmal ab und sollte beim nächsten Selbsttest noch einmal bestätigt werden. Im Spiel (Pools `s`, `m`, `l`) freigeschaltet; Tagesfrage, Duell und Prüfung (`SHARED_POOL`) folgen später, damit die Tagesfrage mitten am Tag für alle gleich bleibt.

### Abwechslung (01.12.2026)

Im Zufallsspiel (Spielen, Freies Spiel) gilt: Auf eine Frage folgt nie eine Frage aus derselben Themenfamilie oder Kategorie (Mond, Sonne mit Sonnenwind und Polarlicht, ISS, Temperatur, Niederschlag und Wolken, Wind, Erdbeben, Geografie, Bauten, Tiere, Planeten, Gründungsjahre, Wikipedia …); weich zusätzlich nicht dieselbe Familie in den letzten drei Fragen, keine Stadt aus den letzten drei und keine Titel aus den letzten sechs. Gewichtet wird je Themenfamilie (alle Wikipedia-Typen zusammen als eine), nicht je Kategorie, damit Familien mit nur einem Typ nicht überwiegen. In `newClaim`/`balanced` (`app.js`); die Reihe merkt sich die letzten Fragen der Sitzung, auch im Freien Spiel. Tagesfrage, Duell und Prüfung nutzen weiter das alte Verfahren, damit sie für alle gleich bleiben. Geprüft mit 3 x 30 000 simulierten Fragen: keine ähnlichen Fragen hintereinander, keine Stadt direkt hintereinander.

Weitere Schätzfragen (`FACT_DEFS`), nach den Selbsttests vom 01.12.2026 (Chrome, Mac; 292 von 293 Werten ok) im Spiel (`FACT_LIVE`): See größer (`fsee`), Insel größer (`finsel`), Land größer nach Fläche (`fareal`), Himmelskörper Radius (`fplanet`), Planet weiter von der Sonne (`fdist`), Brücke oder Tunnel länger (`fbruecke`), Wasserfall höher (`ffall`), Universität, Unternehmen und Verein früher gegründet (`funi`, `ffirma`, `fverein`), Person früher geboren (`fperson`). Abgelehnt wegen fehlender oder falscher Werte in Wikidata: Tier schwerer, Tier schneller, Fahrzeug schneller (nur 3 von 37 Werten, Löwe mit 1,7 kg), Bauwerk älter (Baubeginn, Fertigstellung und Eröffnung gemischt). Bekannte Eigenheiten: Bei Gründungsjahren kann es Gleichstand geben (mehrere Vereine 1899 oder 1900), dann ist „früher“ falsch; Wikidata nennt für Oxford 1096 und für Kolumbus 1451. `extra` in einer Definition = Titel, die nur der Selbsttest prüft und das Spiel nicht zieht (derzeit keine). Neue Typen oder Titel erst nach „Wissens-Werte prüfen (Wikidata)“ (Wartezeit bei Wikidata-Limit 429 eingebaut) in `FACT_LIVE` bzw. in die Liste aufnehmen.

## Selbsttest

`https://daumenprobe.com/#selftest` (nicht verlinkt) misst jeden Fragetyp einmal live im Browser und zeigt je Typ „ok“ mit Messwert oder den Fehler. Zweiter Knopf prüft alle festen Wikipedia-Titel gegen die deutsche Wikipedia (fehlende Titel, Weiterleitungen). „Bericht senden oder kopieren“ gibt das Ergebnis als Text aus. Zählt nirgends und ändert keinen Spielstand. Stand 30.11.2026: Im echten Browser (iPhone, Safari) gelaufen, alle 35 Fragetypen „ok“, also Wetter, Luft, Erdbeben, ISS, Sonnenwind, Kp und alle Wikipedia-Typen. Titelprüfung gelaufen (166 Titel, keiner fehlt): drei Weiterleitungen und eine Begriffsklärung gefunden und ersetzt (Honigbiene → Westliche_Honigbiene, Gorilla → Gorillas, Surfen → Wellenreiten, Apfel → Kulturapfel), weil die Aufrufzahlen sonst viel zu klein ausfallen. Die Titelprüfung meldet seitdem auch Begriffsklärungsseiten; der erweiterte Lauf fand drei weitere, ebenfalls ersetzt (Pferd → Hauspferd, Banane → Dessertbanane, Eiszeit → Eiszeitalter). Abschlusslauf am 30.11.2026: 166 von 166 Titeln geprüft, keiner fehlt, keine Weiterleitungen, keine Begriffsklärungen.

## Freies Spiel

Knopf „Frei spielen, ohne Punkte“ unter dem Start-Knopf bzw. der Tagesbilanz. Ersetzt den früheren God Mode und ist für alle gedacht, die ohne Druck spielen wollen. Beim Einschalten wird der Spielstand gesichert, beim Beenden kommt er genau so zurück: Nichts aus dem freien Spiel zählt (keine Punkte, kein Rang, keine Abzeichen, keine Serie), nur Meldungen bleiben erhalten. Höchstens 100 Fragen am Tag (Verwerfen zählt mit), getrennt von den zehn echten; der Zähler bleibt auch nach dem Beenden stehen. Keine Sicherheits-Abfrage, keine Wetten auf morgen, kein Lösungs-Knopf. Eigener ruhiger Look (Türkis, Leiste „Freies Spiel · zählt nicht · noch n von 100“). Alte God-Mode-Stände werden beim Laden in ein freies Spiel überführt.

## Almanach (Nebenspiel)

Opern-, Theater- und Konzert-Uraufführungen werden nur genommen, wenn sonst nichts da ist (Tester-Rückmeldung 30.11.2026: drei Opernfragen an einem Tag). Drei Fragen pro Tag, für alle am selben Tag gleich: Ein Ereignis aus Wikipedias „Was geschah am“ (api.wikimedia.org) mit Jahr, das stimmt oder um einige Jahre verschoben ist. Stimmt es oder nicht? Treffer: 4 Sonderpunkte, alle drei richtig: 4 extra (höchstens 16 am Tag). Nie Minuspunkte, zählt nicht zum Tageslimit und nicht zum Rang. Kinderfreundlich gefiltert (Krieg, Tod, Unglücke usw. werden aussortiert). Ohne Netz erscheint eine Meldung. Abzeichen „Zeitreisender“ (das 21.).

## Weitere Messfragen (freigeschaltet, Selbsttest 02.12.2026 bestanden)

Neun neue Typen: gefühlte Temperatur, Böen, UV-Index, Tagesspanne, Tagesniederschlag, Sonnenaufgang, Windvergleich zweier Städte sowie Wellenhöhe und Wassertemperatur (Open-Meteo Marine, zehn Küstenpunkte). Neue Typen kommen erst in `MEAS_LIVE` (app.js), wenn `#selftest` → „Alle Fragetypen messen“ echte Werte gezeigt hat.

## Sprachfragen (Wikipedia-Statistik)

Vier Typen vergleichen zwei Sprachausgaben der Wikipedia nach ihrer eigenen Statistik (`siteinfo`): Artikel (`wikisize`), aktive Nutzer (`wikiusers`), Bearbeitungen (`wikiedits`), Seiten (`wikipages`). Wikidata-Sprecherzahlen (P1098) sind bewusst nicht dabei: Dort stehen Muttersprachler, Zweitsprachler und Gesamtzahlen gemischt, ein fairer Vergleich wäre nicht belegbar. Im gemeinsamen Pool (Tagesfrage, Duell, Prüfung) sind die drei neuen Typen ab dem 05.12.2026 (UTC).

## Melden und Fehlerfälle (live)

- `melden.js`: Knopf „Problem melden“ (Fußzeile, Ergebnis, Fehlerfall) öffnet das Mailprogramm mit vorbereiteter Nachricht an `kontakt@daumenprobe.com`: Seite (ohne `#`), Ansicht, Sprache, Gerät/Browser, Fenstergröße, Modus und Stufe, Zahl der gemessenen Tipps, aktuelle Frage, Zeit. Keine Tipps, kein Name, nichts gespeichert, kein Formular.
- Die Testphase (Beta) ist seit 13.12.2026 beendet; Beta-Schild und Beta-Hinweis sind entfernt.
- Quelle ausgefallen: freundlicher Hinweis mit „Nochmal messen“; Quelle langsam: nach 4 Sekunden Hinweis „antwortet langsam“ (Abbruch nach 10 s); Quelle liefert Unsinn (zum Beispiel 9999 Grad): `DP.plausible` in `logic.js` zählt das als Ausfall, nicht als Ergebnis.

## App

Die Daumenprobe gibt es auch als App für iPhone und iPad. Die App-Hülle liegt in einem eigenen, privaten Repo und bindet dieses Repo als Untermodul ein; das Spiel selbst bleibt hier.

## Lizenz

Programme unter MIT ([`LICENSE`](LICENSE)), Texte unter CC BY 4.0, Bilder und Siegel mit allen Rechten vorbehalten, Daten fremder Quellen nach deren Bedingungen. Einzelheiten in [`LIZENZ.md`](LIZENZ.md).
