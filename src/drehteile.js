// 50 Abschnitte aus grünen Drehteilen und Bögen. Reine Daten, gebaut in sim.js (buildRide).
//
// Eintrag: [Auffahrt, Tempo, 'Teil Ausgang Aussehen Radius Sturz', ...]
//   Auffahrt: rampe, steil, flach, kante (ohne Rampe hinunter)
//   Teil:     siehe SHAPES. Drehteile stehen still, bis das Motorrad darauf ist.
//   Ausgang:  Steigung beim Absprung in Grad
//   Aussehen: siehe LOOKS in game.js, "-" = schlicht
//   Radius:   0 = üblich
//   Sturz:    wie steil es zur Landung hinabgeht, in Grad (sonst 45)
{
  const RIDES = [
    // Einfach: ein Drehteil, ein Bogen
    ['rampe', 16.5, 'schale 48 zahn', 'bogen 48 -'],
    ['flach', 16, 'balken 28 gewicht', 'mulde 40 doppel'],
    ['kante', 15, 'wiege 45 perlen', 'bogen 42 leiter'],
    ['rampe', 16.5, 'bogen 50 -', 'haken 46 flossen'],
    ['steil', 16.5, 'wanne 46 speichen', 'knick 40 -'],
    ['rampe', 16, 'loeffel 50 kranz', 'mulde 44 -'],
    ['flach', 16.5, 'rad 32 zahn', 'bogen 45 -'],
    ['kante', 16, 'mulde 46 leiter', 'schale 50 gewicht'],
    ['rampe', 16.5, 'welle 44 doppel', 'bogen 46 perlen'],
    ['rampe', 17, 'senke 46 flossen', 'schwung 45 -'],
    // Zwei Drehteile in Folge
    ['rampe', 16.5, 'schale 46 speichen', 'schale 52 speichen'],
    ['flach', 16, 'balken 30 zahn', 'balken 34 zahn', 'bogen 45 -'],
    ['rampe', 16.5, 'wiege 48 leiter', 'bogen 46 -', 'wiege 48 leiter'],
    ['kante', 16, 'haken 48 pfeile', 'loeffel 46 pfeile'],
    ['rampe', 16.5, 'rad 34 speichen', 'mulde 44 -', 'schale 48 speichen'],
    ['steil', 16.5, 'schnecke 52 kranz', 'bogen 46 doppel'],
    ['rampe', 16.5, 'winkel 44 flossen', 'knick 44 -', 'winkel 46 flossen'],
    ['rampe', 17, 'halbrad 58 zahn', 'mulde 45 -'],
    ['flach', 16, 'welle 42 perlen', 'welle 46 perlen'],
    ['rampe', 16.5, 'sichel 62 doppel', 'bogen 42 -'],
    // Drehteile zwischen Bögen
    ['rampe', 16.5, 'bogen 46 -', 'schale 50 kranz', 'bogen 46 -'],
    ['kante', 16, 'knick 45 leiter', 'balken 32 speichen', 'knick 42 leiter'],
    ['steil', 16.5, 'mulde 48 -', 'rad 36 perlen', 'mulde 44 -'],
    ['rampe', 16.5, 'doppelbogen 44 -', 'wanne 48 gewicht'],
    ['rampe', 16.5, 'schwung 48 leiter', 'senke 48 zahn', 'bogen 44 -'],
    ['flach', 16.5, 'bogen 60 -', 'loeffel 46 flossen', 'bogen 50 -'],
    ['rampe', 16.5, 'doppelbogen 46 doppel', 'haken 50 gewicht', 'bogen 44 -'],
    ['kante', 16.5, 'steilbogen 66 -', 'wiege 44 kranz', 'mulde 44 -'],
    ['rampe', 17, 'bogen 48 perlen', 'sichel 60 speichen', 'knick 42 -'],
    ['rampe', 16.5, 'mulde 50 -', 'schnecke 50 pfeile', 'doppelbogen 42 -'],
    // Gemischte Ketten
    ['rampe', 16.5, 'rad 34 kranz', 'rad 34 kranz'],
    ['rampe', 16.5, 'schale 48 leiter', 'balken 34 leiter', 'schale 48 leiter'],
    ['flach', 16.5, 'balken 32 flossen', 'steilbogen 64 -', 'wanne 46 flossen'],
    ['steil', 17, 'halbrad 60 perlen', 'halbrad 56 perlen', 'bogen 42 -'],
    ['rampe', 16.5, 'haken 48 zahn', 'rad 32 zahn', 'bogen 46 -'],
    ['kante', 16, 'winkel 46 doppel', 'schale 46 doppel', 'winkel 44 doppel'],
    ['rampe', 16.5, 'senke 50 speichen', 'wiege 46 speichen', 'mulde 42 -'],
    ['rampe', 16.5, 'loeffel 48 leiter', 'doppelbogen 46 -', 'loeffel 46 leiter'],
    ['steil', 16.5, 'welle 44 pfeile', 'bogen 50 -', 'schnecke 46 pfeile'],
    ['rampe', 17, 'sichel 60 zahn', 'balken 32 gewicht', 'bogen 46 -'],
    // Lang: Drehteil und Bogen im Wechsel
    ['rampe', 16.5, 'schale 46 perlen', 'bogen 50 -', 'haken 46 perlen', 'bogen 44 -'],
    ['flach', 16.5, 'rad 34 doppel', 'steilbogen 62 -', 'sichel 56 doppel'],
    ['rampe', 16.5, 'balken 34 kranz', 'knick 46 -', 'balken 34 kranz', 'mulde 44 -'],
    ['steil', 16.5, 'wanne 48 zahn', 'schwung 46 -', 'rad 34 gewicht'],
    ['kante', 16.5, 'schnecke 50 flossen', 'schnecke 50 flossen', 'doppelbogen 44 -'],
    ['rampe', 17, 'halbrad 58 leiter', 'mulde 48 -', 'winkel 46 leiter', 'bogen 44 -'],
    ['rampe', 16.5, 'wiege 48 gewicht', 'welle 46 gewicht', 'steilbogen 60 -'],
    ['steil', 16.5, 'senke 48 kranz', 'schale 50 kranz', 'balken 32 kranz'],
    ['rampe', 16.5, 'rad 34 pfeile', 'bogen 46 -', 'rad 34 pfeile', 'bogen 44 -'],
    ['rampe', 17, 'schale 48 zahn', 'rad 34 speichen', 'sichel 58 kranz', 'mulde 44 -'],
  ];
  // Ein Zeichen je Abschnitt: a-z, dann griechische Buchstaben
  const KEYS = [...'abcdefghijklmnopqrstuvwxyzαβγδεζηθικλμνξοπρστυφχψω'];
  globalThis.RiderRides = RIDES.map((r, i) => ({
    key: KEYS[i],
    from: r[0],
    v: r[1],
    parts: r.slice(2).map((s) => {
      const [kind, out, look, rad, dive] = s.split(' ');
      return { kind, out: (+out * Math.PI) / 180, look: look === '-' ? '' : look, rad: +rad || 0, dive: ((+dive || 45) * Math.PI) / 180 };
    }),
  }));
}
