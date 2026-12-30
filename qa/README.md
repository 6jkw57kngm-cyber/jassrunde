# Automatisierte Tiefenprüfung

Der bestehende Workflow `Jassrunde quality checks` bleibt unverändert.
`Jassrunde deep quality` ergänzt ihn bei Push auf `main` oder `ci/deep-quality`,
bei Pull Requests gegen `main`, manuell und (nach Merge) wöchentlich.
Die App-Dateien und der Service-Worker-Cache bleiben unverändert.

| Prüfung | Zweck / Resultat |
| --- | --- |
| CodeQL | JavaScript-Sicherheitsanalyse mit erweiterten Security-Queries; Findings im GitHub-Tab Security. Ein erfolgreicher Scan ist **kein** Beweis für null Findings. |
| Semgrep CE | Regelbasierte Quellcode- und Secret-Prüfung; Findings/Scanfehler lassen den Job fehlschlagen; JSON-Report als Artefakt. Keine Semgrep-Anmeldung nötig. |
| Playwright | Reale Browser: Chromium, Firefox, WebKit mit iPhone- und iPad-Profil; Startseite, Dialoge, drei Spiele, Schieber-Ausspiel, Persistenz und Offline-PWA (Chromium). Fehlerbericht, Screenshots und Trace. |
| Lighthouse CI | Je drei Messungen auf Mobile und Desktop, lokale HTML-/JSON-Berichte; Accessibility < 0.90 blockiert, Performance < 0.80 und Best Practices < 0.90 warnen zunächst. |
| PeerJS-Audit | Prüft die dokumentierte PeerJS-Version 1.5.4 und frisch aufgelöste npm-Abhängigkeiten auf bekannte Advisories; High/Critical blockieren. Kein Nachweis der genauen ursprünglichen Bundle-Abhängigkeiten. |
| SonarQube Cloud | Läuft separat als automatische Analyse (`.sonarcloud.properties`), nicht in diesem Workflow. |

Alle E2E-/Lighthouse-Prüfungen laufen gegen eine lokale Kopie unter
`http://127.0.0.1:4173/jassrunde/`, nicht gegen die veröffentlichte Website.
Kein externer Report-Hosting-Dienst; Berichte bleiben als Actions-Artefakte für 14 Tage.
Browser-Tests verbinden sich nicht mit dem öffentlichen PeerJS-Server:
Protokoll- und Netzwerklogik bleibt über die vorhandenen Mock-/Regressionstests
geprüft. WebKit-Emulation ersetzt keine Prüfung auf realen iOS-Geräten.

## Lokal ausführen

Ab Repository-Wurzel, Node.js 22 und npm, für Lighthouse ein installiertes Chrome:

```sh
node update-cache-version.js --check
node test.js
npm ci --prefix qa --ignore-scripts
npm --prefix qa run install:browsers
npm --prefix qa test
qa/node_modules/.bin/lhci collect --config=qa/lighthouserc.js
qa/node_modules/.bin/lhci assert --config=qa/lighthouserc.js
```

Die npm-Werkzeuge sind über `qa/package-lock.json` auf feste Versionen gesperrt
(nach Versionswechsel `npm install --prefix qa --package-lock-only` und Datei
mit einchecken). Semgrep hat kein Lockfile, und seine Registry-Regeln können
sich aktualisieren. Die enthaltene vendorte, minifizierte PeerJS-Datei wird
nicht als eigener Anwendungscode analysiert (separater Versions-Audit).
Tests decken nicht alle Spielverläufe oder echte Mehrgeräte-/WebRTC-Verbindungen ab.

## Vor einer Übernahme nach main

Ersten Lauf unter Actions prüfen; echte Findings beheben und Fehlalarme nur
begründet ausschliessen. Falls bereits CodeQL Default Setup aktiviert ist,
Advanced Setup nicht gleichzeitig verwenden. Branch-Schutz/Required Checks
sind bewusst nicht eingerichtet: erst nach erfolgreichem Baseline-Lauf konfigurieren.
