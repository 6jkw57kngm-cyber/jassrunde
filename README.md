# Jassrunde

Schieber und Tschau Sepp mit Deutschschweizer Karten, als Web-App für iPhone und iPad.

## Installieren
GitHub Pages einschalten (Settings, Pages, Branch `main`), Adresse in Safari öffnen, Teilen, «Zum Home-Bildschirm».

## Zusammen spielen
Ein Gerät tippt auf «Tisch eröffnen», die anderen geben die Tischnummer ein. Freie Plätze übernimmt der Computer.
Die Geräte finden sich über den öffentlichen Vermittlungsserver von PeerJS und verbinden sich danach wenn möglich direkt.
Dafür braucht es Internet. «Allein spielen» geht nach dem ersten Laden auch offline.

## Dateien
`engine.js` Regeln und Computergegner, `cards.js` und `karten/` Klassisch-moderner Kartensatz (eigene Gestaltung, siehe `karten/QUELLE.md`), `net.js` Verbindung, `motion.js` Federn und Kartenflug, `ui.js` Oberfläche, `test.js` Regel-, Regressions- und Kartensatztests (`node test.js`).
PeerJS 1.5.4 ist unter der MIT-Lizenz eingebunden (`peerjs-LICENSE.txt`).
