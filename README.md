# Rider

Prototyp für ein Motorrad-Stuntspiel mit einem Finger. Er deckt Schritt 1 des
Konzepts ab: ein Fahrzeug, vier Bausteine, graue Formen. Die Frage dahinter:
Fühlt sich das Fahren gut an?

## Spielen

`index.html` im Browser öffnen, am besten am Handy im Hochformat. Es gibt keinen
Build-Schritt und keine Abhängigkeiten.

- Am Boden halten: Gas. Loslassen: ausrollen.
- In der Luft halten: nach einer kurzen Pause rückwärts drehen. Loslassen: Drehung
  bremst ab.
- Die Runde endet nur auf dem Dach oder in einer Lücke.
- Am Rechner gehen Maus, Leertaste und Pfeil nach oben.

„Fahrgefühl einstellen“ öffnet Regler für Motorkraft, Tempo, Schwerkraft,
Drehtempo und die Pause vor der Drehung. Die Startwerte stehen als `DEFAULTS` in `src/sim.js`.

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `src/sim.js` | Strecke, Fahrphysik, Punkte. Ohne Darstellung, fester Takt von 120 Hz |
| `src/game.js` | Zeichnen, Eingabe, Kamera, Regler, Testwerte |
| `test/bot.mjs` | Testfahrer, der prüft, ob zufällige Strecken schaffbar sind |

## Testen

```sh
node test/bot.mjs            # alle Fahrweisen
node test/bot.mjs 40 60 langsam   # 40 Runden zu 60 Sekunden, eine Fahrweise
```

`dauergas` hält immer und soll stürzen. Alle anderen Fahrweisen müssen
durchkommen.
