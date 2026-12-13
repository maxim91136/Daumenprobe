# Daumenprobe als App

Die Daumenprobe für iPhone, iPad und Android, gebaut mit [Capacitor](https://capacitorjs.com) 9. Das Spiel selbst ist der unveränderte Web-Code aus dem Repo-Stamm; er wird beim Bauen nach `www/` kopiert und liegt dann im App-Paket (die App lädt nicht die Webseite).

Was die App zusätzlich kann (alles in `nativ/`, nur in der App aktiv):

- echte Haptik statt `navigator.vibrate` (auf dem iPhone gibt es die Web-Vibration nicht)
- Teilen über das Teilen-Menü des Geräts
- tägliche Erinnerung um 18 Uhr Ortszeit, nur wenn man sie mit der Glocke einschaltet; reine Geräte-Mitteilung, kein Server
- Schriftgröße in drei Stufen (Knopf „Aa“): normal, groß, sehr groß
- keine Anleitung „Zum Home-Bildschirm“, die App ist ja installiert

Kein Konto, kein Tracking, keine Daten nach außen. Die Messungen laufen wie auf der Webseite direkt vom Gerät zu den offenen Quellen (Open-Meteo, NOAA, USGS, Wikipedia/Wikidata, wheretheiss.at).

App-ID: `com.dreierlabs.daumenprobe` (Schema für alle Apps: `com.dreierlabs.<projekt>`).

## Auf dem Mac starten

Einmalig: Xcode aus dem App Store, Node.js 24 oder neuer.

```
cd app
npm ci
npm run ios        # kopiert die Seite, gleicht ab und öffnet Xcode
```

In Xcode oben ein Gerät wählen (z. B. „iPhone 17“ oder „iPad“ im Simulator) und auf ▶ drücken. Für das eigene iPhone: unter „Signing & Capabilities“ das Team (Apple-Developer-Konto) wählen.

Android: `npm run android` öffnet Android Studio.

## Nach Änderungen am Spiel

`npm run sync` kopiert den neuen Stand in beide Apps. Jede Code-Änderung braucht danach einen neuen Build und eine neue Prüfung im Store; die Messdaten selbst kommen weiter live.

## Was nicht eingecheckt wird

`www/`, `node_modules/` und die kopierten Web-Dateien in den Plattform-Ordnern (siehe `.gitignore`). Die Webseite liefert den Ordner `app/` nicht aus (`.assetsignore` im Repo-Stamm).
