// Die übrigen Figuren: jede hat eigene kleine Skripte. Alles Sichtbare ist Englisch.
// zustand: 0 Start, 1 Fahrt, 2 Sturz, 3 Ziel, 4 Level laden, 5 Level-Auswahl, 6 Shop, 7 Code
export const FIGUREN = {
  Bike: `
onFlag(() => { hide(); rotation("all around"); });
on("frame", () => {
  if (zustand == 2 || zustand == 5) { hide(); return; }
  if (zustand == 0 || zustand == 7) {
    costume(bike_nr);
    setSize(48);
    point(90);
    goTo(0, 12 + sin(bild_nr * 6) * 1.5);
  } else {
    if (zustand == 6) {
      costume(zeig_bike);
      setSize(40);
      point(90 - sin(bild_nr * 4) * 5);
      goTo(-118, 38);
    } else {
      costume(bike_nr);
      setSize(mass);
      point(90 - winkel);
      goTo((cx - kam_x) * mass, (cy - kam_y) * mass);
    }
  }
  show();
});`,
  Funken: `
let klon = 0;
let px = 0;
let py = 0;
let fx = 0;
let fy = 0;
let dauer = 0;
onFlag(() => { hide(); klon = 0; });
on("crash", () => {
  if (klon == 0) {
    dauer = 24;
    for (let i = 0; i < 16; i++) { clone(); }
  }
});
on("sound", () => {
  if (klon == 0) {
    if (ton == 1 || ton == 2) { dauer = 8; clone(); clone(); clone(); clone(); }
    if (ton == 8) { dauer = 10; clone(); clone(); clone(); }
  }
});
onClone(() => {
  klon = 1;
  px = cx;
  py = cy;
  fx = random(-100, 100) / 100;
  fy = random(-60, 120) / 100;
  costume(random(1, 3));
  setSize(random(40, 110));
  if (dauer == 8) { py = y; fx = random(-60, 10) / 100 + vx / 60; fy = random(5, 50) / 100; setSize(random(25, 60)); }
  if (dauer == 10) { costume(4); fx = fx * 0.5 + vx / 40; fy = fy * 0.5 + vy / 40; }
  if (dauer == 24) { fx += vx / 60; }
  for (let i = 0; i < dauer; i++) {
    px += fx;
    py += fy;
    fy -= 0.05;
    effect("GHOST", i * 95 / dauer);
    if (abs(px - kam_x) * mass < 240 && abs(py - kam_y) * mass < 180) { show(); } else { hide(); }
    goTo((px - kam_x) * mass, (py - kam_y) * mass);
    wait(0);
  }
  deleteClone();
});`,
  Titel: `
onFlag(() => { goTo(0, 112); show(); });
on("frame", () => { if (zustand == 0 || zustand == 7) { goTo(0, 112 + sin(bild_nr * 3) * 2); show(); } else { hide(); } });`,
  Hilfe: `
onFlag(() => { goTo(0, -165); show(); });
on("frame", () => {
  if (zustand == 1 && level == 1 && t < 12) { goTo(0, 116); show(); }
  else { if (zustand == 0) { goTo(0, -165); show(); } else { hide(); } }
});`,
  Tafeln: `
onFlag(() => { hide(); goTo(0, 0); });
on("frame", () => { if (zustand == 6) { show(); } else { hide(); } });`,
  Kacheln: `
let nr = 0;
let n = 0;
let klon = 0;
onFlag(() => {
  hide();
  klon = 0;
  for (nr = 1; nr < 26; nr++) { clone(); }
  nr = 0;
});
onClone(() => {
  klon = 1;
  goTo((nr - 1) % 5 * 58 - 116, 84 - floor((nr - 1) / 5) * 47);
});
on("frame", () => {
  if (klon == 0) { return; }
  if (zustand != 5) { hide(); return; }
  n = (welt_seite - 1) * 25 + nr;
  if (n > Level_frei) { costume("locked"); effect("GHOST", 25); } else { costume(n); effect("GHOST", 0); }
  if (n == Level_frei) { setSize(108 + sin(bild_nr * 9) * 8); } else { setSize(100); }
  show();
});
onClick(() => {
  if (klon == 1 && zustand == 5) {
    if (n <= Level_frei) { level = n; zustand = 4; } else { if (ton_an == 1) { play("Locked"); } }
  }
});`,
  Namen: `
let nr = 0;
let klon = 0;
onFlag(() => {
  hide();
  klon = 0;
  for (nr = 1; nr < 4; nr++) { clone(); }
  nr = 0;
});
onClone(() => {
  klon = 1;
  if (nr == 1) { goTo(-118, -14); }
  if (nr == 2) { goTo(118, -14); }
  if (nr == 3) { goTo(0, 148); }
});
on("frame", () => {
  if (klon == 0) { return; }
  if (nr < 3 && zustand == 6) {
    if (nr == 1) { costume(zeig_bike); } else { costume(8 + zeig_spur); }
    show();
  } else {
    if (nr == 3 && zustand == 5) { costume(14 + welt_seite); show(); } else { hide(); }
  }
});`,
  Ziffern: `
let gruppe = 0;
let stelle = 0;
let klon = 0;
let text = 0;
let breite = 0;
let vorn = 0;
let px = 0;
let mx1 = 0;
let my1 = 0;
let gr = 0;
let da = 0;
onFlag(() => {
  hide();
  klon = 0;
  for (gruppe = 1; gruppe < 5; gruppe++) {
    for (stelle = 0; stelle < 6; stelle++) { clone(); }
  }
  gruppe = 0;
});
onClone(() => { klon = 1; });
function lege_fest() {
  da = 0;
  if (gruppe == 1) {
    text = level;
    if (zustand == 0) { da = 1; mx1 = 0; my1 = -64; gr = 1; }
    if (zustand > 0 && zustand < 4) { da = 1; mx1 = 0; my1 = 148; gr = 0.6; }
  }
  if (gruppe == 2 && zustand != 4 && zustand != 7) {
    text = Diamanten;
    da = 1;
    gr = 0.65;
    my1 = 160;
    mx1 = 162;
    if (zustand == 0) { mx1 = -200; }
    if (zustand == 5) { da = 0; }
  }
  if (gruppe == 3 && zustand == 6) {
    text = Bike_preis[zeig_bike];
    if (Bike_da[zeig_bike] == 0) { da = 1; }
    mx1 = -118; my1 = -50; gr = 0.8;
  }
  if (gruppe == 4 && zustand == 6) {
    text = Spur_preis[zeig_spur];
    if (Spur_da[zeig_spur] == 0) { da = 1; }
    mx1 = 118; my1 = -50; gr = 0.8;
  }
}
on("frame", () => {
  if (klon == 0) { return; }
  lege_fest();
  if (da == 0 || stelle > size(text)) { hide(); return; }
  vorn = 34;
  if (gruppe == 1) { vorn = 92; }
  breite = vorn + size(text) * 21;
  if (stelle == 0) {
    if (gruppe == 1) { costume("LEVEL"); } else { costume("diamond"); }
    px = vorn / 2 - 4 - breite / 2;
  } else {
    costume(join("z", letter(text, stelle)));
    px = vorn + (stelle - 0.5) * 21 - breite / 2;
  }
  setSize(gr * 100);
  goTo(mx1 + px * gr, my1);
  show();
});`,
  Meldung: `
on("frame", () => {
  setSize(100);
  if (zustand == 1 && popup_zeit > 0) {
    costume(join("popup", popup));
    setSize(118 - popup_zeit);
    goTo(-30, 84 + (30 - popup_zeit) / 2);
    show();
    return;
  }
  if (zustand != 2 && zustand != 3) { hide(); return; }
  if (zustand == 3) {
    if (level < Lvl_b0.length) {
      if (neu_frei == 1) { costume("unlocked"); } else { costume("done"); }
    } else { costume("all done"); }
  } else {
    costume(grund);
    if (tempo_urteil == -1) { costume("slow"); }
    if (tempo_urteil == 1) { costume("fast"); }
    if (tempo_urteil == 2) { costume("early"); }
  }
  goTo(0, 40);
  show();
});
onFlag(() => { hide(); front(); });`,
  // 1 Start  2 Level  3 Shop  4 Code  5 zurück  6/7 Welt  8/9 Bike  10/11 Spur  12 Bike kaufen  13 Spur kaufen
  Knoepfe: `
let nr = 0;
let klon = 0;
let da = 0;
onFlag(() => {
  hide();
  klon = 0;
  for (nr = 1; nr < 14; nr++) { clone(); }
  nr = 0;
});
onClone(() => {
  klon = 1;
  costume(nr);
  if (nr == 1) { goTo(0, -112); }
  if (nr == 2) { goTo(-150, -112); }
  if (nr == 3) { goTo(150, -112); }
  if (nr == 4) { goTo(158, 160); }
  if (nr == 5) { goTo(-216, 160); }
  if (nr == 6) { goTo(-196, -10); costume("left"); }
  if (nr == 7) { goTo(196, -10); costume("right"); }
  if (nr == 8) { goTo(-203, 38); costume("left"); }
  if (nr == 9) { goTo(-33, 38); costume("right"); }
  if (nr == 10) { goTo(33, 38); costume("left"); }
  if (nr == 11) { goTo(203, 38); costume("right"); }
  if (nr == 12) { goTo(-118, -92); }
  if (nr == 13) { goTo(118, -92); }
});
function zustand_kauf(hat, gewaehlt, preis) {
  if (gewaehlt == 1) { costume("in use"); }
  else {
    if (hat == 1) { costume("use"); }
    else { if (Diamanten < preis) { costume("too expensive"); } else { costume("buy"); } }
  }
}
on("frame", () => {
  if (klon == 0) { return; }
  da = 0;
  if (nr < 5 && zustand == 0) { da = 1; }
  if (nr == 5 && zustand > 0 && zustand < 7) { da = 1; }
  if ((nr == 6 || nr == 7) && zustand == 5) { da = 1; }
  if (nr > 7 && zustand == 6) { da = 1; }
  if (da == 0) { hide(); return; }
  if (nr == 1) { setSize(100 + sin(bild_nr * 8) * 4); }
  if (nr == 12) {
    da = 0;
    if (zeig_bike == bike_nr) { da = 1; }
    zustand_kauf(Bike_da[zeig_bike], da, Bike_preis[zeig_bike]);
  }
  if (nr == 13) {
    da = 0;
    if (zeig_spur == spur_nr) { da = 1; }
    zustand_kauf(Spur_da[zeig_spur], da, Spur_preis[zeig_spur]);
  }
  show();
});
onClick(() => {
  if (klon == 0) { return; }
  if (zustand == 0) {
    if (nr == 1) { zustand = 4; }
    if (nr == 2) { welt_seite = floor((level - 1) / 25) + 1; zustand = 5; }
    if (nr == 3) { zeig_bike = bike_nr; zeig_spur = spur_nr; zustand = 6; }
    if (nr == 4) { zustand = 7; send("code"); }
    return;
  }
  if (nr == 5) { zustand = 0; return; }
  if (nr == 6) { welt_seite -= 1; if (welt_seite < 1) { welt_seite = 4; } }
  if (nr == 7) { welt_seite += 1; if (welt_seite > 4) { welt_seite = 1; } }
  if (nr == 8) { zeig_bike -= 1; if (zeig_bike < 1) { zeig_bike = 8; } }
  if (nr == 9) { zeig_bike += 1; if (zeig_bike > 8) { zeig_bike = 1; } }
  if (nr == 10) { zeig_spur -= 1; if (zeig_spur < 1) { zeig_spur = 6; } }
  if (nr == 11) { zeig_spur += 1; if (zeig_spur > 6) { zeig_spur = 1; } }
  if (nr == 12) {
    if (Bike_da[zeig_bike] == 1) { bike_nr = zeig_bike; }
    else {
      if (Diamanten >= Bike_preis[zeig_bike]) {
        Diamanten -= Bike_preis[zeig_bike];
        Bike_da[zeig_bike] = 1;
        bike_nr = zeig_bike;
        if (ton_an == 1) { play("Buy"); }
      } else { if (ton_an == 1) { play("Locked"); } }
    }
  }
  if (nr == 13) {
    if (Spur_da[zeig_spur] == 1) { spur_nr = zeig_spur; }
    else {
      if (Diamanten >= Spur_preis[zeig_spur]) {
        Diamanten -= Spur_preis[zeig_spur];
        Spur_da[zeig_spur] = 1;
        spur_nr = zeig_spur;
        if (ton_an == 1) { play("Buy"); }
      } else { if (ton_an == 1) { play("Locked"); } }
    }
  }
});`,
  Code: `
let code = "";
let ziffern = "";
let pruef = 0;
let q = 0;
let ok = 0;
onFlag(() => { hide(); });
// Adds a number with a fixed count of digits to the code.
function haenge_an(zahl, stellen) {
  let k = stellen;
  let r = zahl;
  let teil = "";
  while (k > 0) {
    teil = join(r % 10, teil);
    r = floor(r / 10);
    k -= 1;
  }
  code = join(code, teil);
}
// Check number, so that typing mistakes are noticed.
function pruefzahl(text) {
  let k = 1;
  pruef = 7;
  while (k <= 15) {
    pruef = (pruef * 31 + letter(text, k) * (k + 3) + k) % 97;
    k += 1;
  }
}
// The code holds: level, diamonds, bikes, trails, chosen bike and trail.
function baue_code() {
  let k = 1;
  let m = 1;
  let summe = 0;
  code = "";
  haenge_an(Level_frei, 3);
  summe = Diamanten;
  if (summe > 99999) { summe = 99999; }
  haenge_an(summe, 5);
  summe = 0;
  for (k = 1; k <= 8; k++) { summe += Bike_da[k] * m; m = m * 2; }
  haenge_an(summe, 3);
  summe = 0;
  m = 1;
  for (k = 1; k <= 6; k++) { summe += Spur_da[k] * m; m = m * 2; }
  haenge_an(summe, 2);
  haenge_an(bike_nr, 1);
  haenge_an(spur_nr, 1);
  pruefzahl(code);
  haenge_an(pruef, 2);
}
// Reads "len" digits starting at "ab" as a number into q.
function lies(ab, len) {
  let k = 0;
  q = 0;
  for (k = 0; k < len; k++) { q = q * 10 + letter(ziffern, ab + k); }
}
function lade_code() {
  let k = 0;
  let m = 0;
  ok = 0;
  if (size(ziffern) != 17) { return; }
  pruefzahl(ziffern);
  lies(16, 2);
  if (q != pruef) { return; }
  lies(1, 3);
  if (q < 1 || q > Lvl_b0.length + 1) { return; }
  Level_frei = q;
  lies(4, 5);
  Diamanten = q;
  lies(9, 3);
  m = q;
  for (k = 1; k <= 8; k++) { Bike_da[k] = m % 2; m = floor(m / 2); }
  lies(12, 2);
  m = q;
  for (k = 1; k <= 6; k++) { Spur_da[k] = m % 2; m = floor(m / 2); }
  Bike_da[1] = 1;
  Spur_da[1] = 1;
  lies(14, 1);
  bike_nr = 1;
  if (q > 0 && q < 9) { if (Bike_da[q] == 1) { bike_nr = q; } }
  lies(15, 1);
  spur_nr = 1;
  if (q > 0 && q < 7) { if (Spur_da[q] == 1) { spur_nr = q; } }
  level = Level_frei;
  if (level > Lvl_b0.length) { level = Lvl_b0.length; }
  ok = 1;
}
// Keeps only the digits of the answer.
function nur_ziffern(text) {
  let k = 1;
  let c = "";
  ziffern = "";
  while (k <= size(text)) {
    c = letter(text, k);
    if (c == "0" || (c > 0 && c <= 9)) { ziffern = join(ziffern, c); }
    k += 1;
  }
}
function mit_strichen(text) {
  let k = 1;
  code = "";
  while (k <= 17) {
    code = join(code, letter(text, k));
    if (k == 4 || k == 8 || k == 12) { code = join(code, "-"); }
    k += 1;
  }
}
on("code", () => {
  baue_code();
  mit_strichen(code);
  ask(join("Your code: ", join(code, "  Write it down! Got an old code? Type it here:")));
  nur_ziffern(answer());
  if (size(ziffern) > 0) {
    lade_code();
    if (ok == 1) { ask("Welcome back! Your progress is loaded. (Press Enter)"); }
    else { ask("That code is not right. Please check it. (Press Enter)"); }
  }
  zustand = 0;
});`,
  Ton: `
onFlag(() => { goTo(216, 160); show(); volume(100); });
onClick(() => { ton_an = 1 - ton_an; });
on("frame", () => { costume(2 - ton_an); });
on("sound", () => { if (ton_an == 1) { play(ton); } });
on("crash", () => { if (ton_an == 1) { play(6); } });
on("finish", () => { if (ton_an == 1) { play(7); } });`,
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
