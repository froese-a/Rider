# Neon-Stunt-Arcade

Motorrad-Stuntspiel mit einem Finger, fürs Handy im Hochformat. 100 Level
in vier Welten, ein Endlosmodus und eine Garage mit Bikes, Leuchtspuren und Explosionen. Läuft im Browser, ohne Build-Schritt und ohne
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
| `src/drehteile.js` | 150 Abschnitte aus Drehteilen, Bögen, Trampolinen, Kanonen, Wippen und mehr als reine Daten, gebaut von `buildRide` in `src/sim.js` |
| `src/maschinen.js` | 24 Maschinen mit eigener Steuerung (Seil, Drehkanone, Planeten, Rakete …) und die Ketten daraus, reine Rechnung |
| `src/geraete.js` | Aussehen der Maschinen |
| `src/abschnitte.js` | Die Fahrten und die 450 Maschinenketten der Level, geschrieben von `test/auswahl.mjs` |
| `src/levels.js` | Die 100 Level: feste Auswahl der Abschnitte, Schwierigkeit, Mischen |
| `src/bikes.js` | Bikes, Leuchtspuren und Explosionen samt Preisen, reine Optik |
| `src/art.js` | Vier Welten: Farben, Himmel, Kulissen |
| `src/audio.js` | Musik und Klänge, alles berechnet, keine Audiodateien |
| `src/game.js` | Zeichnen, Lichtschein, Kamera, Eingabe, Menüs |
| `test/bot.mjs` | Testfahrer, der prüft, ob alles schaffbar ist |
| `test/auswahl.mjs` | Erzeugt die Ketten, gibt jedem Level seine eigenen Maschinen und prüft sie (`pruefe` zählt nur nach) |

Jede Datei in `src/` steckt in einer Funktion `(() => { … })();`. Ein bloßer Block `{ … }` reicht nicht: Safari 16 findet
darin manche Variablen nicht (`Can't find variable`), und das Spiel startet dann nicht.

Das Fahrgefühl steht als `DEFAULTS` in `src/sim.js`. Ein neuer Abschnitt ist eine Zeile in
`src/drehteile.js`. Jeder Abschnitt passt hinter jeden.
Jedes Level hat seine festen Abschnitte (`KEYS` in `src/levels.js`), jeder Abschnitt kommt in genau einem Level vor, und jeder davon sieht dort immer gleich aus.
Jedes Level hat eine eigene Idee: drei Maschinen, die so zusammen nur einmal vorkommen, einzeln und zu Ketten verbunden.
Jede Maschine fährt sich beim Bauen einmal selbst ab, und Hindernisse stehen nur neben diesem Weg. Deshalb ist jede schaffbar.
Bei jedem Versuch, auch nach einem Sturz, wird die Reihenfolge neu gemischt, und es geht am Levelanfang los.
Sägen, Aufzüge und Stufen hängen an der Position des Motorrads, nicht an der Uhr. Bei der Ankunft
stehen sie deshalb immer gleich (`phase` in `src/sim.js`).
In den Tempo-Abschnitten (`tempo` am Fahrbahnstück) enden zu langsam und zu schnell im Sturz. Anzeigen gibt es
bewusst keine. Dafür zoomt die Kamera vorher heraus (`view`), damit man die Stelle früh sieht.

Auf den großen Wippen (`waage` und `SCALES` in `src/sim.js`) bleibt man ohne Gas stehen. Die Seite unter dem Motorrad
sinkt, außen schneller als an der Mitte, und wird zur Rampe. Einen Anschlag gibt es nicht: Ab der passenden Neigung kippt
sie langsam weiter, und wer zu lange wartet, rutscht ab, hinten wie vorne.

Plattformen sind von unten fest (`touch(…, true)` in `src/sim.js`). Bei der Landung stürzt man nur auf dem Dach.
„Perfekt“ ist jede Landung bis 11 Grad neben der Bahn, mit und ohne Salto.

Geschafft ist ein Level, wenn man ankommt. Flips und perfekte Landungen bringen nur Punkte.

Abweichung vom Konzept: Die Farbwelt wechselt im Endlosmodus alle 100 statt 25 Punkte,
weil Flips und Multiplikator sonst alle paar Sekunden einen Wechsel auslösen.

## Leichte Version für alte Geräte

`index.html?leicht`, gedacht für Geräte wie das iPhone X mit iOS 16. Regeln, Level, Spielstand und Konto sind dieselben, nur
das Zeichnen ist sparsamer (`lite` in `src/game.js`): keine Lichtschein-Ebenen, höchstens 1,5-fache Auflösung, weniger
Funken, nur sichtbare Streckenteile und keine weichen Schatten. In den Einstellungen wechselt man zwischen beiden Versionen.

## Sound

`src/audio.js` berechnet jeden Klang (`SOUNDS`) einmal nach dem Laden in kleinen Portionen und spielt ihn danach nur noch ab. Das hält
auch alte Geräte flüssig. Jede Welt hat ihr eigenes Lied (`SONGS`): Tempo, Akkorde, Bass, Schlagzeug und Melodie. Im Menü läuft nur eine
ruhige Fläche, beim Fahren kommt der Takt dazu, und mit dem Multiplikator wächst die Zahl der Spuren. Töne von Flips, perfekten Landungen
und Zielankunft stammen aus dem Akkord, der gerade läuft. Der Motor hat vier Gänge und dreht in der Luft hoch, solange man hält.
Die leichte Version lässt den Hall weg.

## Spielstand und Games-Konto

Level, Rekord, Punkte, Diamanten und Garage liegen zusammen in einem Eintrag im Browser (`rider2.stand`). Mit dem
Games-Konto liegen sie zusätzlich im Konto und gelten auf jedem Gerät. Das Spiel lädt dafür `../Games/konto/konto.js`
von der [Games-Seite](https://github.com/froese-a/Games). Fehlt die Datei, zum Beispiel im Claude-Artifact, gibt es
keinen Konto-Knopf und alles bleibt im Browser. Die Einstellungen bleiben immer auf dem Gerät.

Ein neuer Name in `STORE` setzt nur Spieler ohne Konto zurück. Angemeldete bekommen ihren Stand aus dem Konto wieder.

## Testen

Der Testfahrer plant voraus und muss jeden Abschnitt jedes Levels schaffen, langsam und schnell ankommend. `vollgas` gibt am Boden immer Gas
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
Die Preise der Bikes, Leuchtspuren und Explosionen stehen in `src/bikes.js`.
