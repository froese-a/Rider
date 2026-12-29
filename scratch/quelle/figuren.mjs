// Die übrigen Figuren: jede hat eigene kleine Skripte.
export const FIGUREN = {
  Bike: `
onFlag(() => { hide(); rotation("all around"); });
on("bild", () => {
  if (zustand == 2) { hide(); return; }
  costume(bike_nr);
  if (zustand == 0) {
    setSize(45);
    point(90);
    goTo(0, 10 + sin(bild_nr * 6) * 1.5);
  } else {
    setSize(mass);
    point(90 - winkel);
    goTo((cx - kam_x) * mass, (cy - kam_y) * mass);
  }
  show();
});`,
  Funken: `
let nr = 0;
let px = 0;
let py = 0;
let fx = 0;
let fy = 0;
onFlag(() => { hide(); nr = 0; });
on("sturz", () => {
  if (nr == 0) {
    for (let i = 0; i < 14; i++) { clone(); }
  }
});
onClone(() => {
  nr = 1;
  px = cx;
  py = cy;
  fx = random(-100, 100) / 100 + vx / 60;
  fy = random(-60, 120) / 100;
  costume(random(1, 3));
  setSize(random(40, 110));
  for (let i = 0; i < 24; i++) {
    px += fx;
    py += fy;
    fy -= 0.05;
    effect("GHOST", i * 4);
    if (abs(px - kam_x) * mass < 240 && abs(py - kam_y) * mass < 180) { show(); } else { hide(); }
    goTo((px - kam_x) * mass, (py - kam_y) * mass);
    wait(0);
  }
  deleteClone();
});`,
  Titel: `
onFlag(() => { goTo(0, 118); show(); });
on("bild", () => { if (zustand == 0) { show(); } else { hide(); } });`,
  Hilfe: `
onFlag(() => { goTo(0, -163); show(); });
on("bild", () => {
  if (zustand == 0) { goTo(0, -163); show(); }
  else {
    if (zustand == 1 && level == 1 && checkpunkt == 0) { goTo(0, 120); show(); } else { hide(); }
  }
});`,
  Ziffern: `
let nr = 0;
let klon = 0;
let breite = 0;
let px = 0;
onFlag(() => {
  hide();
  klon = 0;
  for (nr = 1; nr < 5; nr++) { clone(); }
  nr = 0;
});
onClone(() => { klon = 1; });
on("bild", () => {
  if (klon == 0) { return; }
  if (nr - 1 > size(level)) { hide(); return; }
  breite = 92 + size(level) * 22;
  if (nr == 1) { costume("LEVEL"); px = 41 - breite / 2; }
  else { costume(join("z", letter(level, nr - 1))); px = 92 + (nr - 1.5) * 22 - breite / 2; }
  if (zustand == 0) { setSize(100); goTo(px, -73); }
  else { setSize(60); goTo(px * 0.6, 150); }
  show();
});`,
  Meldung: `
on("bild", () => {
  if (zustand < 2 || zustand > 3) {
    if (zustand == 1 && perfekt > 0) { costume("perfekt"); goTo(-40, 90); show(); } else { hide(); }
    return;
  }
  if (zustand == 3) {
    if (level < Level_Strecke.length) { costume("geschafft"); } else { costume("alle"); }
  } else {
    costume(grund);
    if (tempo_urteil < 0) { costume("langsam"); }
    if (tempo_urteil > 0) { costume("schnell"); }
  }
  goTo(0, 40);
  show();
});
onFlag(() => { hide(); front(); });`,
  Start: `
onFlag(() => { goTo(0, -121); show(); });
onClick(() => { if (zustand == 0) { zustand = 4; } });
on("bild", () => { if (zustand == 0) { setSize(100 + sin(bild_nr * 8) * 4); show(); } else { hide(); } });`,
  Pfeile: `
let nr = 0;
let klon = 0;
onFlag(() => {
  hide();
  klon = 0;
  for (nr = 1; nr < 7; nr++) { clone(); }
  nr = 0;
});
onClone(() => {
  klon = 1;
  costume(nr);
  if (nr == 1) { goTo(-150, 12); }
  if (nr == 2) { goTo(150, 12); }
  if (nr == 3) { goTo(-170, -73); }
  if (nr == 4) { goTo(-115, -73); }
  if (nr == 5) { goTo(115, -73); }
  if (nr == 6) { goTo(170, -73); }
});
on("bild", () => { if (klon == 1 && zustand == 0) { show(); } else { hide(); } });
onClick(() => {
  if (zustand != 0) { return; }
  if (nr == 1) { bike_nr -= 1; }
  if (nr == 2) { bike_nr += 1; }
  if (nr == 3) { level -= 10; }
  if (nr == 4) { level -= 1; }
  if (nr == 5) { level += 1; }
  if (nr == 6) { level += 10; }
  if (bike_nr < 1) { bike_nr = 8; }
  if (bike_nr > 8) { bike_nr = 1; }
  if (level < 1) { level += Level_Strecke.length; }
  if (level > Level_Strecke.length) { level -= Level_Strecke.length; }
});
onKey("left arrow", () => { if (nr == 0 && zustand == 0) { level -= 1; if (level < 1) { level = Level_Strecke.length; } } });
onKey("right arrow", () => { if (nr == 0 && zustand == 0) { level += 1; if (level > Level_Strecke.length) { level = 1; } } });`,
  Menue: `
onFlag(() => { goTo(-216, 160); hide(); });
onClick(() => { zustand = 0; });
on("bild", () => { if (zustand == 0) { hide(); } else { show(); } });`,
  Ton: `
onFlag(() => { goTo(216, 160); show(); volume(100); });
onClick(() => { ton_an = 1 - ton_an; });
on("bild", () => { costume(2 - ton_an); });
on("klang", () => { if (ton_an == 1) { play(ton); } });
on("sturz", () => { if (ton_an == 1) { play(6); } });
on("geschafft", () => { if (ton_an == 1) { play(7); } });`,
  Musik: `
let laeuft = 0;
let ende = 0;
onFlag(() => {
  hide();
  volume(55);
  while (true) {
    if (ton_an == 1) {
      laeuft = welt_nr;
      play(welt_nr);
      ende = timer() + Liedlaenge[welt_nr];
      while (timer() < ende && laeuft == welt_nr && ton_an == 1) { }
      if (timer() < ende) { stopSounds(); }
    }
  }
});`,
};
