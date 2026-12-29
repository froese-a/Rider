# Neon-Stunt-Arcade

Motorrad-Stuntspiel mit einem Finger, fürs Handy im Hochformat. 100 Level
mit Kontrollpunkten in vier Welten, ein Endlosmodus und eine Garage mit Bikes und Leuchtspuren. Läuft im Browser, ohne Build-Schritt und ohne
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
| `src/drehteile.js` | 50 Abschnitte aus Drehteilen und Bögen als reine Daten, gebaut von `buildRide` in `src/sim.js` |
| `src/levels.js` | Die 100 Level: Abschnitte, Auslosung, Schwierigkeit |
| `src/bikes.js` | Bikes und Leuchtspuren samt Preisen, reine Optik |
| `src/art.js` | Vier Welten: Farben, Himmel, Kulissen |
| `src/audio.js` | Erzeugte Musik und Klänge |
| `src/game.js` | Zeichnen, Lichtschein, Kamera, Eingabe, Menüs |
| `test/bot.mjs` | Testfahrer, der prüft, ob alles schaffbar ist |

Das Fahrgefühl steht als `DEFAULTS` in `src/sim.js`. Ein neuer Abschnitt ist eine Zeile in
`src/levels.js`, zum Beispiel `'HGL'` für Hügel, Lücke, Looping. Jeder Abschnitt passt hinter jeden.
Bei jedem neuen Start werden die Abschnitte zufällig gelost, passend zur Schwierigkeit des Levels.
Nach einem Sturz bleibt die Strecke gleich. Gleiche Bausteine kommen möglichst nicht kurz hintereinander.
Sägen, Aufzüge und Stufen hängen an der Position des Motorrads, nicht an der Uhr. Bei der Ankunft
stehen sie deshalb immer gleich (`phase` in `src/sim.js`).
In den Tempo-Abschnitten (`tempo` am Fahrbahnstück) enden zu langsam und zu schnell im Sturz. Striche an der
Bahn zeigen es an: weiße Pfeile nach vorn heißen Gas, rote zurück heißen loslassen, grün passt.

Geschafft ist ein Level, wenn man ankommt. Flips und perfekte Landungen bringen nur Punkte.
Nach einem Sturz geht es am letzten Kontrollpunkt weiter.

Abweichung vom Konzept: Die Farbwelt wechselt im Endlosmodus alle 100 statt 25 Punkte,
weil Flips und Multiplikator sonst alle paar Sekunden einen Wechsel auslösen.

## Spielstand und Games-Konto

Level, Rekord, Punkte, Diamanten und Garage liegen zusammen in einem Eintrag im Browser (`rider2.stand`). Mit dem
Games-Konto liegen sie zusätzlich im Konto und gelten auf jedem Gerät. Das Spiel lädt dafür `../Games/konto/konto.js`
von der [Games-Seite](https://github.com/froese-a/Games). Fehlt die Datei, zum Beispiel im Claude-Artifact, gibt es
keinen Konto-Knopf und alles bleibt im Browser. Die Einstellungen bleiben immer auf dem Gerät.

Ein neuer Name in `STORE` setzt nur Spieler ohne Konto zurück. Angemeldete bekommen ihren Stand aus dem Konto wieder.

## Testen

Der Testfahrer plant voraus und muss ankommen, auch aus dem Stand ab jedem Kontrollpunkt. `vollgas` gibt am Boden immer Gas
und tut in der Luft nichts: Ab Level 50 muss er scheitern, sonst ist das Level zu leicht.

```sh
node test/bot.mjs level            # alle Level
node test/bot.mjs level 5 8        # Level 5 bis 8
node test/bot.mjs endlos flips 6 40   # 6 Runden zu 40 Sekunden
```

## Farben

Grün leuchtet alles, was sich unter dem Motorrad dreht. Es steht still, bis das Motorrad darauf ist. Ausnahme sind die
Weichen in den Loopings: Sie schwenken um, während man durch den Looping fährt. Grüne Pfeile beschleunigen.
Rot sind Sägen und Stacheln: Berühren heißt Sturz.

## Punkte und Diamanten

Punkte aus jeder Fahrt sammeln sich auf einem Konto. Im Shop kosten 25 Punkte einen Diamanten (`RATE` in
`src/game.js`). Dazu kommen Diamanten auf der Strecke und 10 für jedes erstmals geschaffte Level.
Die Preise der Bikes und Leuchtspuren stehen in `src/bikes.js`.
