# Karten-Spiel

Die Adresse und das Repository heissen weiterhin `jassrunde`, damit installierte Apps weiter funktionieren.

Schieber, Tschau Sepp und Hose abe mit Deutschschweizer Karten, als Web-App für iPhone und iPad.
Hose abe wird zu viert gespielt, mit drei Einsätzen pro Person und «Füür im Dach».

## Installieren
GitHub Pages einschalten (Settings, Pages, Branch `main`), Adresse in Safari öffnen, Teilen, «Zum Home-Bildschirm».

## Zusammen spielen
Ein Gerät tippt auf «Tisch eröffnen», die anderen geben die Tischnummer ein. Freie Plätze übernimmt der Computer.
Die Geräte finden sich über den öffentlichen Vermittlungsserver von PeerJS und verbinden sich danach wenn möglich direkt.
Dafür braucht es Internet. «Allein spielen» geht nach dem ersten Laden auch offline.

## Dateien
`engine.js` Regeln und Computergegner, `cards.js` Swiss Minimal Edition (eigenständige SVG-Karten, siehe `karten/QUELLE.md`), `net.js` Verbindung, `motion.js` Federn und Kartenflug, `ui.js` Oberfläche, `test.js` Regel-, Regressions- und Kartensatztests (`node test.js`), darin `test-rules.js` als unabhängige Zweitprüfung der Stichregeln und `test-hose.js` für Hose abe.
PeerJS 1.5.4 ist unter der MIT-Lizenz eingebunden (`peerjs-LICENSE.txt`).

## Neue Tischverbindungen und gespeicherte Runden

Neue Tischcodes haben sechs Ziffern; ältere gespeicherte Tische mit vier Ziffern bleiben möglich.
Neue Gäste müssen vom Gastgeber bestätigt werden. Ein privates Token schützt den Sitz bei der Wiederverbindung. Gastgeber und Gäste benötigen dieselbe aktuelle App-Version. Der Gastgeber führt das Spiel; die Web-App ist für gemeinsames Freizeitspiel, nicht für Spiele mit Geldeinsatz vorgesehen.

Eine eigene gespeicherte Runde bleibt beim Gastbeitritt erhalten. Ein neues eigenes Spiel erfordert vor dem Überschreiben eine ausdrückliche Bestätigung. Auch ein fehlgeschlagener Tischwechsel behält die bisherige gespeicherte Verbindung.

## Qualität und Offline

Der Service Worker installiert zusammengehörige App-Ressourcen in einem Versionscache. Nach dem Online-Erstladen kann allein auch ohne Verbindung gespielt werden; Multiplayer benötigt PeerJS-Signalisierung. Bei einer neuen Veröffentlichung App neu laden.

`node test.js` führt Regel-, Kartensatz-, Protokoll-, Cache- und Regressionstests aus. GitHub Actions führt diese zusätzlich bei Push und Pull Request aus.
