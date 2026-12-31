// 150 Abschnitte aus Drehteilen, Bögen und mehr. Reine Daten, gebaut in sim.js (buildRide).
// Weitere stehen in abschnitte.js in der Schreibweise von MIX (siehe unten).
//
// Eintrag: [Auffahrt, Tempo, 'Teil Ausgang Aussehen Radius Sturz', ...]
//   Auffahrt: rampe, steil, flach, kante (ohne Rampe hinunter)
//   Teil:     siehe SHAPES. Drehteile stehen still, bis das Motorrad darauf ist.
//   Ausgang:  Steigung beim Absprung in Grad
//   Aussehen: siehe LOOKS in game.js, "-" = schlicht
//   Radius:   0 = üblich
//   Sturz:    wie steil es zur Landung hinabgeht, in Grad (sonst 45)
(() => {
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
  // Weitere Abschnitte: "Auffahrt Tempo Ende | Teil | Teil ...", Teile wie oben.
  // Auffahrten: auch turbo, jagd (Säge im Nacken), hoehle (Stacheldecke), wellen,
  //   bruch, saeulen, looping:oval, :dreieck, :tropfen, :wabe,
  //   waage:... (große Wippen hintereinander, k = klein, m = mittel, g = groß)
  //   schanze, pyramiden, klappen, huepfer, grube, dreisprung, saegengasse, kipp:Aussehen
  // Teile: auch keil, dreieck, raddrei, radvier, radsechs und mehr (SHAPES in sim.js), tramp, kanone, aufzug, fallbrett, pendel, bruchbogen. ~ = im Schwebefeld
  // Ende: strasse, gipfel, fall, treppe, bruch, pyramiden, inseln, klappen, rutsche
  const MIX = `
rampe 16.5 strasse | tramp 40 -
rampe 16.5 strasse | tramp 40 - | tramp 40 -
flach 16.5 gipfel | tramp 60 -
rampe 16.5 strasse | bogen 48 leiter | tramp 40 - | mulde 44 -
kante 16 strasse | tramp 60 - 12 50 | schale 48 zahn
turbo 16.5 strasse | tramp 40 - | bogen 44 doppel
schanze 16.5 treppe | tramp 60 - | tramp 60 -
rampe 16.5 fall | tramp 40 - | kanone 38 -
rampe 16.5 strasse | kanone 40 -
flach 16.5 gipfel | kanone 45 -
steil 16.5 bruch | kanone 32 -
rampe 16.5 strasse | kanone 38 - | wanne 44 speichen
kante 16.5 strasse | kanone 36 - 0 55 | bogen 48 perlen
rampe 16.5 fall | mulde 44 - | kanone 42 -
rampe 16.5 strasse | ~bogen 46 perlen
flach 16.5 strasse | ~schale 48 kranz
pyramiden 16.5 gipfel | ~tramp 40 -
steil 16.5 strasse | ~mulde 46 doppel | wiege 46 perlen
rampe 16.5 strasse | bogen 44 - | ~bogen 44 leiter
kante 16 strasse | mulde 48 - 0 52 | ~rad 32 perlen
rampe 16.5 treppe | ~balken 32 pfeile
klappen 16.5 strasse | ~kanone 34 -
rampe 16.5 strasse | pendel 42 -
flach 16.5 strasse | pendel 44 - 13
rampe 16.5 gipfel | pendel 46 - | mulde 42 leiter
kante 16 strasse | pendel 44 - 11 50 | bogen 46 -
rampe 16.5 strasse | pendel 42 - | pendel 42 -
turbo 16.5 fall | pendel 45 - 14
rampe 16.5 strasse | aufzug 40 leiter
flach 16.5 fall | aufzug 34 doppel 9
rampe 16.5 strasse | aufzug 40 pfeile | bogen 46 -
steil 16.5 gipfel | aufzug 42 leiter 8
kante 16 strasse | fallbrett 45 leiter 8 50
rampe 16.5 strasse | fallbrett 46 pfeile | schale 48 pfeile
rampe 16.5 bruch | aufzug 40 perlen | fallbrett 42 perlen
rampe 16.5 treppe | fallbrett 44 gewicht 10
rampe 16.5 strasse | bruchbogen 45 -
flach 16.5 bruch | bruchbogen 40 -
rampe 16.5 strasse | bruchbogen 46 - | bogen 46 -
rampe 16.5 gipfel | bruchbogen 44 - | bruchbogen 44 -
bruch 16.5 bruch | mulde 46 -
bruch 16.5 strasse | bruchbogen 46 - | haken 46 zahn
bruch 16.5 fall | bogen 50 leiter
bruch 16.5 treppe | kanone 32 -
jagd 16.5 strasse | bogen 46 -
jagd 16.5 gipfel | mulde 44 leiter
jagd 16.5 strasse | tramp 40 -
jagd 16.5 fall | schale 48 speichen
jagd 16.5 treppe | kanone 34 -
jagd 16.5 bruch | pendel 42 -
hoehle 16.5 strasse | bogen 44 -
hoehle 16.5 gipfel | wiege 46 leiter
hoehle 16.5 fall | mulde 46 doppel
hoehle 16.5 strasse | ~schale 46 perlen
hoehle 16.5 bruch | aufzug 40 zahn
wellen 16.5 strasse | bogen 48 flossen
wellen 16.5 treppe | mulde 44 -
wellen 16.5 fall | balken 32 zahn
wellen 16.5 gipfel | tramp 40 -
wellen 16.5 strasse | rad 34 leiter
saeulen 16.5 strasse | mulde 46 -
saeulen 16.5 treppe | schale 48 doppel
saeulen 16.5 gipfel | bogen 46 perlen
saeulen 16.5 strasse | kanone 36 -
saeulen 16.5 fall | pendel 42 - 12
turbo 16.5 strasse | bogen 46 leiter
turbo 16.5 gipfel | schale 46 kranz
turbo 16.5 treppe | mulde 40 -
turbo 16.5 strasse | rad 34 zahn
turbo 16.5 bruch | bruchbogen 42 -
looping:oval 16.5 strasse | bogen 46 -
looping:oval 16.5 gipfel | tramp 40 -
looping:oval 16.5 fall | kanone 38 -
looping:dreieck 16.5 strasse | mulde 46 -
looping:dreieck 16.5 treppe | schale 46 zahn
looping:dreieck 16.5 strasse | pendel 42 -
looping:tropfen 16.5 strasse | bogen 48 perlen
looping:tropfen 16.5 fall | wiege 46 kranz
looping:tropfen 16.5 bruch | aufzug 38 leiter
looping:wabe 16.5 strasse | mulde 44 leiter
looping:wabe 16.5 gipfel | balken 32 doppel
looping:wabe 16.5 strasse | ~bogen 44 -
huepfer 16.5 fall | bogen 48 -
steil 16.5 fall | rad 34 kranz
rampe 16.5 gipfel | doppelbogen 44 leiter
flach 16.5 treppe | steilbogen 58 perlen
rampe 16.5 bruch | knick 44 doppel
kante 16.5 gipfel | sichel 56 zahn 0 60
waage:m 17 strasse
waage:k 17 gipfel
waage:g 17 strasse | bogen 46 -
waage:mm 17 strasse
waage:kk 17 fall
waage:m 17 strasse | rad 34 zahn
waage:gk 17 treppe
waage:k 17 strasse | tramp 40 -
waage:mkk 17 strasse
waage:g 17 bruch | kanone 36 -
waage:km 17 gipfel | schale 46 perlen
waage:kmg 17 treppe`;
  // Ein Zeichen je Abschnitt: a-z, griechisch, dann fortlaufend ab U+4E00
  const KEYS = [...'abcdefghijklmnopqrstuvwxyzαβγδεζηθικλμνξοπρστυφχψω'];
  const deg = Math.PI / 180;
  // Vor dem Teil steht, was auf dem Flug dorthin wartet: ~ Schwebefeld, ^ Stacheltor,
  // * Sägen oben und unten, @ kreisende Sägen, = Stachelwände, die sich schließen
  const read = (s) => {
    const [kind, out, look, rad, dive] = s.trim().split(' ');
    const air = '~^*@='.includes(kind[0]) ? kind[0] : '';
    return { kind: air ? kind.slice(1) : kind, float: air === '~', air: air === '~' ? '' : air, out: +out * deg, look: look === '-' ? '' : look, rad: +rad || 0, dive: (+dive || 45) * deg };
  };
  const line = (l) => {
    const [head, ...parts] = l.split('|');
    const [way, v, end] = head.trim().split(' ');
    const [from, shape] = way.split(':');
    return { from, shape, look: from === 'kipp' ? shape || 'leiter' : 'leiter', v: +v, end, parts: parts.map(read) };
  };
  const mixed = MIX.trim().split('\n').map(line);
  const first = RIDES.map((r) => ({ from: r[0], v: r[1], parts: r.slice(2).map(read) }));
  globalThis.RiderRides = [...first, ...mixed].map((r, i) => ({ ...r, key: KEYS[i] || String.fromCodePoint(0x4e00 + i) }));
  // Zeilen aus abschnitte.js beginnen mit ihrem Zeichen.
  for (const l of globalThis.RiderMix || []) globalThis.RiderRides.push({ ...line(l.slice(2)), key: l[0] });
  globalThis.RiderRides.read = line;
})();
