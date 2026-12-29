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
Neue Gäste müssen vom Gastgeber bestätigt werden. Bei der ersten Verbindung gilt der Tischcode als Einladung; beim Wiederverbinden weisen Gastgeber und Gast mit zufälligen Challenges gegenseitig den Besitz des privaten Sitz-Tokens nach, ohne dieses erneut zu übertragen. Ein Wiederverbindungstoken wird nicht an einen anderen Tischinhaber übermittelt. Ist der Sitz nicht mehr beim ursprünglichen Gastgeber gespeichert, muss der Gast die bisherige Verbindung ausdrücklich vergessen oder einen neuen Tischcode verwenden. Gastgeber und Gäste müssen dieselbe aktuelle App-Version (Protokoll 7) laden. Der Gastgeber führt das Spiel; die Web-App ist für gemeinsames Freizeitspiel, nicht für Spiele mit Geldeinsatz vorgesehen.

Eine eigene gespeicherte Runde bleibt beim Gastbeitritt erhalten. Ein neues eigenes Spiel erfordert vor dem Überschreiben eine ausdrückliche Bestätigung. Auch ein fehlgeschlagener Tischwechsel behält die bisherige gespeicherte Verbindung. Ungültige oder nicht speicherbare Spielstände werden gemeldet; ungültige Daten werden beim Lesen nicht gelöscht. Gäste können den Rundendialog auch bei einem Verbindungsverlust verlassen und später zurückkehren.

## Qualität und Offline

Der Service Worker installiert zusammengehörige App-Ressourcen in einem Versionscache. Nach dem Online-Erstladen kann allein auch ohne Verbindung gespielt werden; Multiplayer benötigt PeerJS-Signalisierung. Bei einer neuen Veröffentlichung App neu laden.

`node test.js` führt Regel-, Kartensatz-, Protokoll-, Cache-, UI- und Regressionstests aus. Nach Änderungen an App-Shell-Dateien `node update-cache-version.js` ausführen und `sw.js` mitcommitten; `node update-cache-version.js --check` und GitHub Actions erkennen eine nicht aktualisierte Cache-Version. GitHub Actions führt die Tests zusätzlich bei Push und Pull Request aus.
