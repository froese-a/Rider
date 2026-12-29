# Neon-Stunt-Arcade

Motorrad-Stuntspiel mit einem Finger, fürs Handy im Hochformat. 16 Level in vier
Welten, ein Endlosmodus und eine Garage mit Bikes und Leuchtspuren. Läuft im Browser, ohne Build-Schritt und ohne
Abhängigkeiten: `index.html` öffnen.

## Steuerung

- Am Boden halten: Gas. Loslassen: ausrollen.
- In der Luft halten: nach einer kurzen Pause rückwärts drehen. Loslassen: Drehung
  bremst ab.
- Die Runde endet nur auf dem Dach oder in der Tiefe.
- Am Rechner gehen Maus, Leertaste und Pfeil nach oben.

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `src/sim.js` | Bausteine, Fahrphysik, Punkte. Ohne Darstellung, fester Takt von 120 Hz |
| `src/levels.js` | Die 16 Level: Reihenfolge der Bausteine, Schwierigkeit, Ziele |
| `src/bikes.js` | Bikes und Leuchtspuren samt Preisen, reine Optik |
| `src/art.js` | Vier Welten: Farben, Himmel, Kulissen |
| `src/audio.js` | Erzeugte Musik und Klänge |
| `src/game.js` | Zeichnen, Lichtschein, Kamera, Eingabe, Menüs |
| `test/bot.mjs` | Testfahrer, der prüft, ob alles schaffbar ist |

Das Fahrgefühl steht als `DEFAULTS` in `src/sim.js`. Ein neues Level ist eine Zeile in
`src/levels.js`, zum Beispiel `track: 'HGHL'` für Hügel, Lücke, Hügel, Looping.

Abweichung vom Konzept: Die Farbwelt wechselt im Endlosmodus alle 100 statt 25 Punkte,
weil Flips und Multiplikator sonst alle paar Sekunden einen Wechsel auslösen.

## Testen

`flips` und `perfekt` planen voraus und müssen ankommen. `vollgas` gibt am Boden immer Gas
und tut in der Luft nichts: Ab Level 3 muss er scheitern, sonst ist das Level zu leicht.

```sh
node test/bot.mjs level            # alle Level
node test/bot.mjs level 5 8        # Level 5 bis 8
node test/bot.mjs endlos flips 6 40   # 6 Runden zu 40 Sekunden
```
