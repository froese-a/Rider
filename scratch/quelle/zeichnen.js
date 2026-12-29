// ===== Bild und Ablauf =====
let bike_nr = 1;
let ton_an = 1;
let bild_nr = 0;
let warte = 0;
let vorher = 0;
let welt_gezeigt = 0;
let mass = 13;
let kam_x = 0;
let kam_y = 0;
let naht_x = 0;
let naht_y = 0;
const Farbe_a = ["#1fe5ff", "#ffb32e", "#ff6fd8", "#b98cff"];
const Farbe_b = ["#ff2f92", "#ff3b4e", "#ffe14d", "#5ff0ff"];
const Farbe_innen = ["#07061a", "#120406", "#021211", "#090619"];
const Farbe_tief1 = ["#0d0a2c", "#22090d", "#04201e", "#130c30"];
const Farbe_tief2 = ["#15113f", "#350d13", "#08312e", "#1d1347"];
const Farbe_tief3 = ["#241a63", "#52141c", "#0d4742", "#2c1c69"];
const Lx = [];
const Ly = [];
const Spur_x = [];
const Spur_y = [];

// Zieht eine Linie durch alle Punkte in Lx, Ly.
function linie(dicke, farbe, tiefer) {
  let i = 0;
  penSize(dicke);
  penColor(farbe);
  goTo(Lx[1], Ly[1] - tiefer);
  penDown();
  for (i = 2; i <= Lx.length; i++) { goTo(Lx[i], Ly[i] - tiefer); }
  penUp();
}
// Neonlinie: breit und dunkel, dann Farbe, dann weißer Kern.
function neon(farbe, schein) {
  linie(9, schein, 0);
  linie(5, farbe, 0);
  linie(2, "#ffffff", 0);
}
// Zeichen quer über der Fahrbahn: art 1 = > (Gas), -1 = < (Gas weg), 0 = | (passt)
function zeichen(i, l, art, farbe) {
  let c = 0;
  let n = 0;
  punkt(i, l);
  c = cos(Ah) * mass;
  n = sin(Ah) * mass;
  Ax = (Ax - kam_x) * mass;
  Ay = (Ay - kam_y) * mass;
  penColor(farbe);
  goTo(Ax - 0.35 * art * c - 0.35 * n, Ay - 0.35 * art * n + 0.35 * c);
  penDown();
  goTo(Ax + 0.35 * art * c - 0.85 * n, Ay + 0.35 * art * n + 0.85 * c);
  goTo(Ax - 0.35 * art * c - 1.35 * n, Ay - 0.35 * art * n + 1.35 * c);
  penUp();
}
function zeichne_stueck(i) {
  let n = St_bib[i];
  let art = Stk_art[n];
  let p = 0;
  let farbe = Farbe_a[welt_nr];
  let schein = Farbe_tief3[welt_nr];
  let l = 0;
  Lx.length = 0;
  Ly.length = 0;
  for (p = Stk_p0[n]; p <= Stk_p1[n]; p++) {
    welt(i, Pkt_x[p], Pkt_y[p]);
    Lx.push((Wx - kam_x) * mass);
    Ly.push((Wy - kam_y) * mass);
  }
  if (art == 1 || (art > 3 && art < 8)) { farbe = "#12f04c"; schein = "#07521f"; }
  if (art == 9 && St_bruch[i] >= 0) { farbe = Farbe_b[welt_nr]; }
  if (Stk_dick[n] == 1) {
    linie(12, Farbe_tief1[welt_nr], 24);
    linie(12, Farbe_tief2[welt_nr], 15);
    linie(12, Farbe_tief3[welt_nr], 7);
  } else {
    if (Stk_bogen[n] == 1) {
      linie(13, Farbe_b[welt_nr], 0);
      linie(11, Farbe_innen[welt_nr], 0);
    } else {
      linie(9, Farbe_b[welt_nr], 5);
      linie(7, Farbe_innen[welt_nr], 5);
    }
  }
  neon(farbe, schein);
  // Naht zum vorigen Stück schließen
  if (abs(Lx[1] - naht_x) < 3 && abs(Ly[1] - naht_y) < 3) {
    p = Pkt_h[Stk_p0[n]] + St_ang[i];
    penSize(5);
    penColor(farbe);
    goTo(Lx[1] - 8 * cos(p), Ly[1] - 8 * sin(p));
    penDown();
    goTo(Lx[1], Ly[1]);
    penSize(2);
    penColor("#ffffff");
    goTo(Lx[1] - 8 * cos(p), Ly[1] - 8 * sin(p));
    penUp();
  }
  naht_x = Lx[Lx.length];
  naht_y = Ly[Ly.length];
  if (Stk_schub[n] > 0) {
    penSize(2.5);
    l = bild_nr / 6 % 2;
    while (l < Stk_len[n]) { zeichen(i, l, 1, "#12f04c"); l += 2; }
  }
  if (art == 8) {
    penSize(3);
    zeichen(i, Stk_len[n] * 0.35, 1, Farbe_b[welt_nr]);
    zeichen(i, Stk_len[n] * 0.6, 1, Farbe_b[welt_nr]);
  }
  if (Stk_vhi[n] > 0) {
    beurteile_tempo(i);
    penSize(2.5);
    l = 1.5;
    while (l < Stk_len[n]) {
      if (urteil == 0) { zeichen(i, l, 0, "#12f04c"); }
      if (urteil < 0) { zeichen(i, l, 1, "#ffffff"); }
      if (urteil > 0) { zeichen(i, l, -1, "#ff2014"); }
      l += 3;
    }
  }
}
function zeichne_stacheln() {
  let i = 0;
  let n = 0;
  let ax = 0;
  let ay = 0;
  let ex = 0;
  let ey = 0;
  let nx = 0;
  let ny = 0;
  for (i = 1; i <= Zk_bib.length; i++) {
    n = Zk_bib[i];
    ax = (Zk_x[i] + Zck_ax[n] - kam_x) * mass;
    ay = (Zk_y[i] + Zck_ay[n] - kam_y) * mass;
    if (abs(ax) < 260 && abs(ay) < 200) {
      ex = (Zck_bx[n] - Zck_ax[n]) * mass;
      ey = (Zck_by[n] - Zck_ay[n]) * mass;
      nx = Zck_nx[n] * mass * 0.75;
      ny = Zck_ny[n] * mass * 0.75;
      penSize(5);
      penColor("#a30508");
      goTo(ax, ay);
      penDown();
      goTo(ax + ex, ay + ey);
      penSize(2.5);
      penColor("#ff2014");
      goTo(ax + ex * 0.75 + nx, ay + ey * 0.75 + ny);
      goTo(ax + ex * 0.5, ay + ey * 0.5);
      goTo(ax + ex * 0.25 + nx, ay + ey * 0.25 + ny);
      goTo(ax, ay);
      penUp();
    }
  }
}
function zeichne_saegen() {
  let i = 0;
  let n = 0;
  let px = 0;
  let py = 0;
  let r = 0;
  for (i = 1; i <= Sg_bib.length; i++) {
    n = Sg_bib[i];
    if (abs(Sg_x[i] - kam_x) * mass < 340) {
      lage_saege(i);
      px = (Gx - kam_x) * mass;
      py = (Gy - kam_y) * mass;
      if (Sag_kreis[n] > 0) {
        costume("weit");
        penSize(4);
        penColor("#a30508");
        goTo((Sg_x[i] - kam_x) * mass, (Sg_y[i] - kam_y) * mass);
        penDown();
        goTo(px, py);
        penUp();
      }
      r = Sag_r[n] * mass;
      if (abs(px) < 240 + r && abs(py) < 180 + r) {
        costume("saege");
        setSize(r);
        point(bild_nr * 10 % 360);
        goTo(px, py);
        stamp();
      }
    }
  }
  costume("saege");
  // Erst Größe, dann Kostüm: Scratch begrenzt die Größe bei großen Kostümen.
  setSize(100);
  costume("weit");
  point(90);
}
// Senkrechter Lichtstrahl für Kontrollpunkt und Ziel
function strahl(px, py, farbe, hoch) {
  if (abs(px) > 260) { return; }
  penColor(farbe);
  penSize(2);
  goTo(px, py);
  penDown();
  goTo(px, py + hoch);
  penSize(7);
  goTo(px, py + hoch);
  penUp();
}
function zeichne_tore() {
  let i = 0;
  let px = 0;
  let py = 0;
  let k = 0;
  let farbe = 0;
  for (i = 1; i <= Kp_x.length; i++) {
    px = (Kp_x[i] - kam_x) * mass;
    if (abs(px) < 260) {
      farbe = Farbe_b[welt_nr];
      if (i <= checkpunkt) { farbe = "#12f04c"; }
      py = (Kp_y[i] - kam_y) * mass;
      strahl(px, py, farbe, 60);
      penSize(8);
      penColor(farbe);
      goTo(px + 5, py + 54);
      penDown();
      goTo(px + 16, py + 50);
      penUp();
    }
  }
  px = (ziel_x - kam_x) * mass;
  if (abs(px) < 330) {
    py = (ziel_y - kam_y) * mass;
    strahl(px, py, "#ffffff", 90);
    strahl(px + 66, py, "#ffffff", 90);
    penSize(8);
    for (i = 0; i <= 7; i++) {
      for (k = 0; k <= 1; k++) {
        penColor("#ffffff");
        if ((i + k) % 2 == 0) { penColor(Farbe_b[welt_nr]); }
        goTo(px + 5 + i * 8, py + 86 - k * 8);
        penDown();
        penUp();
      }
    }
  }
}
function zeichne_flugbahnen() {
  let i = 0;
  penColor("#12f04c");
  penSize(3);
  for (i = 1; i <= Fl_x.length; i++) {
    if (abs(Fl_x[i] - kam_x) * mass < 245) {
      goTo((Fl_x[i] - kam_x) * mass, (Fl_y[i] - kam_y) * mass);
      penDown();
      penUp();
    }
  }
}
// Leuchtspur hinter dem Bike
function zeichne_spur() {
  let i = 0;
  Spur_x.push(x - cos(winkel) * 0.9 - sin(winkel) * 0.5);
  Spur_y.push(y - sin(winkel) * 0.9 + cos(winkel) * 0.5);
  if (Spur_x.length > 14) { Spur_x.shift(); Spur_y.shift(); }
  penColor(Farbe_b[welt_nr]);
  goTo((Spur_x[1] - kam_x) * mass, (Spur_y[1] - kam_y) * mass);
  penDown();
  for (i = 2; i <= Spur_x.length; i++) {
    penSize(i / 3);
    goTo((Spur_x[i] - kam_x) * mass, (Spur_y[i] - kam_y) * mass);
  }
  penUp();
}
function zeichne_kulisse() {
  let px = 0 - kam_x * 1.5 % 640;
  let py = -30 - kam_y * 0.4;
  if (py < -70) { py = -70; }
  if (py > 0) { py = 0; }
  costume(welt_nr);
  if (px > -555) { goTo(px, py); stamp(); }
  if (px < -80) { goTo(px + 640, py); stamp(); }
  costume("weit");
}
function zeichne_fortschritt() {
  let q = x / ziel_x;
  if (q < 0) { q = 0; }
  if (q > 1) { q = 1; }
  penSize(7);
  penColor("#1a1838");
  goTo(-110, 168);
  penDown();
  goTo(110, 168);
  penUp();
  penSize(4);
  penColor(Farbe_a[welt_nr]);
  goTo(-110, 168);
  penDown();
  goTo(-110 + 220 * q, 168);
  penUp();
}
// Malt das ganze Bild neu: Kulisse, Strecke, Gefahren, Spur.
function zeichne() {
  let i = unten;
  erase();
  penUp();
  zeichne_kulisse();
  if (zustand == 0) {
    Lx.length = 0;
    Ly.length = 0;
    Lx.push(-250); Ly.push(-18);
    Lx.push(250); Ly.push(-18);
    linie(12, Farbe_tief1[welt_nr], 24);
    linie(12, Farbe_tief2[welt_nr], 15);
    linie(12, Farbe_tief3[welt_nr], 7);
    neon(Farbe_a[welt_nr], Farbe_tief3[welt_nr]);
    return;
  }
  zeichne_tore();
  naht_x = 9999;
  while (i <= St_bib.length) {
    if (St_x0[i] > kam_x + 42) {
      i = St_bib.length;
    } else {
      if (St_x1[i] > kam_x - 26 && St_dy[i] > -25) { zeichne_stueck(i); }
    }
    i += 1;
  }
  zeichne_flugbahnen();
  zeichne_stacheln();
  if (zustand != 2) { zeichne_spur(); }
  zeichne_saegen();
  zeichne_fortschritt();
}
function bewege_kamera() {
  let q = 0;
  bild_nr += 1;
  if (zustand == 0) {
    kam_x += 0.25;
    kam_y = 0;
    return;
  }
  kam_x = cx + 11;
  q = cy + 1.5 - kam_y;
  kam_y += q * 0.16;
  if (q > 9) { kam_y = cy + 1.5 - 9; }
  if (q < -9) { kam_y = cy + 1.5 + 9; }
}
function beginne() {
  start_am_checkpunkt();
  kam_y = cy + 1.5;
  Spur_x.length = 0;
  Spur_y.length = 0;
  warte = 0;
  zustand = 1;
}
function druecke() {
  vorher = gedrueckt;
  gedrueckt = 0;
  if (mouseDown() || key("space") || key("up arrow")) { gedrueckt = 1; }
}
// Hauptschleife: Eingabe, Fahren, Zeichnen. Läuft 30-mal pro Sekunde.
onFlag(() => {
  hide();
  penUp();
  costume("saege");
  setSize(100);
  costume("weit");
  point(90);
  zustand = 0;
  level = 1;
  bike_nr = 1;
  ton_an = 1;
  bild_nr = 0;
  kam_x = 0;
  welt_gezeigt = 0;
  gedrueckt = 0;
  while (true) {
    ton = 0;
    druecke();
    if (zustand == 0) {
      welt_nr = floor((level - 1) / 25) + 1;
      if (key("space") && vorher == 0) { zustand = 4; }
    }
    if (zustand == 4) { lade_level(level); beginne(); }
    if (zustand == 1) {
      fahre_ein_bild();
      if (ton > 0) { send("klang"); }
      if (zustand == 2) { warte = 0; send("sturz"); }
      if (zustand == 3) { warte = 0; send("geschafft"); }
    } else {
      if (zustand > 1) { warte += 1; }
      if (zustand == 2 && warte > 15 && gedrueckt == 1 && vorher == 0) { beginne(); }
      if (zustand == 3) {
        if (warte > 25 && gedrueckt == 1 && vorher == 0) {
          if (level < Level_Strecke.length) { level += 1; zustand = 4; } else { zustand = 0; }
        } else {
          gedrueckt = 0;
          if (warte < 150) { fahre_ein_bild(); }
        }
      }
    }
    if (welt_gezeigt != welt_nr) { welt_gezeigt = welt_nr; backdrop(welt_nr); }
    bewege_kamera();
    zeichne();
    send("bild");
  }
});
