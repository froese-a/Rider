# Neon Stunt für Scratch

Baut aus dem Web-Spiel ein echtes Scratch-3-Projekt (`neon-stunt.sb3`), nur aus normalen Blöcken und dem Malstift.

```sh
npm install
node bauen.mjs            # schreibt neon-stunt.sb3 (braucht Playwright mit Chromium)
./pruefe-alle.sh 1        # Testfahrer: alle 100 Level müssen schaffbar sein (1 = Mischung der Abschnitte)
```

| Datei | Inhalt |
| --- | --- |
| `quelle/spiel.js` | Fahrphysik, bewegliche Teile, Level laden |
| `quelle/zeichnen.js` | Malstift-Grafik, Kamera, Hauptschleife |
| `quelle/figuren.mjs` | Bike, Startbild, Level-Übersicht, Shop, Speicher-Code, Meldungen, Ton |
| `englisch.mjs` | gibt Variablen, Listen und Blöcken beim Bauen englische Namen |
| `uebersetzer.mjs` | übersetzt den Quelltext in Scratch-Blöcke |
| `strecke.mjs` | holt Bausteine und Level aus `../src` |
| `medien.mjs` | Bilder und Klänge |

Scratch speichert nichts über das Neuladen hinweg. Deshalb zeigt der Knopf CODE einen Code mit Level, Diamanten,
Bikes und Leuchtspuren, den man später wieder eingeben kann.

Das Fahrgefühl steht oben in `quelle/spiel.js`. Ändert sich das Web-Spiel, übernimmt ein neuer Bau die Bausteine
und Level; neue Bewegungsarten oder geänderte Fahrphysik müssen in `quelle/spiel.js` nachgezogen werden.

Schriften: Racing Sans One und Exo 2, beide SIL Open Font License 1.1.
