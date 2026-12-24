/* Daumenprobe: Einträge für „Was ist neu“. Einzige Quelle für den sichtbaren Block auf der Startseite und für feed.xml.
   Neuer Eintrag: oben einfügen, dann `node bau-feed.js` ausführen (schreibt feed.xml); der Test prüft, dass beides zusammenpasst.
   Nur Tatsachen zur Seite selbst, ein Satz je Eintrag. Datum = Tag der Änderung (UTC), id = dauerhaft, nie ändern. */
(function () {
  'use strict';
  const NEU = [
    { id: '2026-12-24-duell-unbegrenzt', date: '2026-12-24',
      de: { titel: 'Duelle ohne Tagesgrenze', satz: 'Duelle lassen sich jetzt beliebig oft spielen, auf jeder Stufe und auch als Revanche. Die Punkte zählen zum Punktestand.' },
      en: { titel: 'Duels without a daily limit', satz: 'You can now play as many duels as you like, on every level and as a rematch. The points count towards your score.' } },
    { id: '2026-12-24-duell-antwort', date: '2026-12-24',
      de: { titel: 'Duell: Ergebnis zurückschicken', satz: 'Nach einem Duell lässt sich das eigene Ergebnis mit einem Tipp zurückschicken, der Link zeigt dem Herausforderer den Vergleich, und unter Fortschritt stehen die letzten Duelle.' },
      en: { titel: 'Duel: send your result back', satz: 'After a duel you can send your result back with one tap, the link shows the challenger the comparison, and Progress lists the latest duels.' } },
    { id: '2026-12-23-bilder', date: '2026-12-23',
      de: { titel: 'Messungen als Bild', satz: 'Jedes Ergebnis zeigt jetzt, wie nah die Behauptung an der Wirklichkeit lag. Dazu gibt es eine Sicherheitskurve, eine Weltkarte mit Tageslicht und das Tagesergebnis als Bild.' },
      en: { titel: 'Measurements as pictures', satz: 'Every result now shows how close the claim was to reality. There is also a confidence curve, a world map with daylight and your day as a picture.' } },
    { id: '2026-12-23-feinschliff', date: '2026-12-23',
      de: { titel: 'Bessere Fragen, vollständige Sicherung', satz: 'Temperaturfragen liegen näher am Üblichen, der Mond wird genauer berechnet, und die Sicherung enthält jetzt den ganzen Spielstand mit Prüfungen, Duellen und Almanach.' },
      en: { titel: 'Better claims, complete backup', satz: 'Temperature claims sit closer to what is usual, the moon is calculated more precisely, and the backup now holds the whole game with exams, duels and almanac.' } },
    { id: '2026-12-13-beta-ende', date: '2026-12-13',
      de: { titel: 'Beta beendet', satz: 'Die Daumenprobe ist aus der Testphase raus: kein Beta-Schild und kein Beta-Hinweis mehr, „Problem melden“ bleibt im Fuß und unter jedem Ergebnis.' },
      en: { titel: 'Beta is over', satz: 'Daumenprobe is out of testing: no beta badge or beta note any more; “Report a problem” stays in the footer and under every result.' } },
    { id: '2026-12-10-unterricht', date: '2026-12-10',
      de: { titel: 'Daumenprobe im Unterricht', satz: 'Neue Seite für Lehrkräfte mit drei Ideen für den Einsatz in der Klasse, ohne Konto und ohne Tracking.' },
      en: { titel: 'Daumenprobe in the classroom', satz: 'New page for teachers with three ideas for using the game in class, without an account and without tracking.' } },
    { id: '2026-12-10-app-hinweis', date: '2026-12-10',
      de: { titel: 'Hinweis zur App-Installation', satz: 'Nach den zehn Behauptungen des Tages steht eine Anleitung, wie die Daumenprobe als App auf den Startbildschirm kommt.' },
      en: { titel: 'Note on installing the app', satz: 'After the day’s ten claims there is a short guide to adding Daumenprobe to your home screen as an app.' } },
    { id: '2026-12-09-duell-einfuegen', date: '2026-12-09',
      de: { titel: 'Duell: Einladung einfügen', satz: 'Wer die App auf dem Home-Bildschirm nutzt, kann Duell-Einladungen jetzt einfügen; im Browser gibt es „Link kopieren“.' },
      en: { titel: 'Duel: paste an invitation', satz: 'If you use the app from your home screen, you can now paste duel invitations; in the browser there is “Copy link”.' } },
    { id: '2026-12-09-nachgeschlagen', date: '2026-12-09',
      de: { titel: 'Ehrlichere Beschriftung', satz: 'Feste Wikidata-Werte heißen jetzt „nachgeschlagen“ statt „gemessen“, auf dem Knopf, im Wartetext und im Ergebnis.' },
      en: { titel: 'More honest labels', satz: 'Fixed Wikidata values are now labelled “looked up” instead of “measured”, on the button, in the waiting text and in the result.' } },
    { id: '2026-12-09-personen-abstand', date: '2026-12-09',
      de: { titel: 'Personenfragen mit Abstand', satz: 'Bei Fragen zu Personen liegen die Jahre mindestens zehn Jahre auseinander, damit streitige Geburtsjahre keine Wertung kippen.' },
      en: { titel: 'Person questions with a gap', satz: 'Questions about people now use years at least ten years apart, so disputed birth years cannot flip a result.' } },
    { id: '2026-12-06-stand-teilen', date: '2026-12-06',
      de: { titel: 'Meinen Stand teilen', satz: 'Rang, Gesamtpunkte, Serie und Trefferquote lassen sich als Text teilen oder kopieren.' },
      en: { titel: 'Share my status', satz: 'Rank, total points, streak and hit rate can be shared or copied as text.' } },
    { id: '2026-12-05-aktualisieren', date: '2026-12-05',
      de: { titel: 'Aktualisieren in der App', satz: 'Die App auf dem Home-Bildschirm erkennt neue Fassungen und lässt sich durch Herunterziehen aktualisieren.' },
      en: { titel: 'Refresh in the app', satz: 'The home-screen app detects new versions and can be refreshed by pulling down.' } }
  ];
  const N = { ENTRIES: NEU, SHOW: 5, FEED_URL: 'https://daumenprobe.com/feed.xml', SITE_URL: 'https://daumenprobe.com/' };
  if (typeof module !== 'undefined' && module.exports) module.exports = N;
  else (window.DPX = window.DPX || {}).NEU = N;
})();
