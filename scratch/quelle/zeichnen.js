// ===== Bild und Ablauf =====
let bike_nr = 1;
let spur_nr = 1;
let zeig_bike = 1;
let zeig_spur = 1;
let welt_seite = 1;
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
let Ox = 0;
let Oy = 0;
let neu_frei = 0;
const Bike_da = [1, 0, 0, 0, 0, 0, 0, 0];
const Spur_da = [1, 0, 0, 0, 0, 0];
const Bike_preis = [0, 40, 80, 140, 220, 320, 450, 600];
const Spur_preis = [0, 30, 70, 120, 200, 300];
const Farbe_a = ["#1fe5ff", "#ffb32e", "#ff6fd8", "#b98cff"];
const Farbe_b = ["#ff2f92", "#ff3b4e", "#ffe14d", "#5ff0ff"];
const Farbe_innen = ["#07061a", "#120406", "#021211", "#090619"];
const Farbe_tief1 = ["#0d0a2c", "#22090d", "#04201e", "#130c30"];
const Farbe_tief2 = ["#15113f", "#350d13", "#08312e", "#1d1347"];
const Farbe_tief3 = ["#241a63", "#52141c", "#0d4742", "#2c1c69"];
const Farbe_gitter = ["#4a2a86", "#8a2430", "#1c6f63", "#4a35a0"];
const Regenbogen = ["#ff3b4e", "#ff7a2e", "#ffb32e", "#ffe14d", "#a8f04c", "#12f04c", "#1fe5b8", "#1fe5ff", "#3ea6ff", "#7a6bff", "#b98cff", "#ff6fd8"];
const Lx = [];
const Ly = [];
const Spur_x = [];
const Spur_y = [];
const Tx = [];
const Ty = [];

// Draws a line through all points in Lx, Ly.
function linie(dicke, farbe, tiefer) {
  let i = 0;
  penSize(dicke);
  penColor(farbe);
  goTo(Lx[1], Ly[1] - tiefer);
  penDown();
  for (i = 2; i <= Lx.length; i++) { goTo(Lx[i], Ly[i] - tiefer); }
  penUp();
}
// Neon line: wide and dark, then colour, then a white core.
function neon(farbe, schein) {
  linie(9, schein, 0);
  linie(5, farbe, 0);
  linie(2, "#ffffff", 0);
}
function strich(x1, y1, x2, y2) {
  goTo(x1, y1);
  penDown();
  goTo(x2, y2);
  penUp();
}
function punkt_malen(px, py, dicke) {
  penSize(dicke);
  goTo(px, py);
  penDown();
  penUp();
}
// Screen position next to the point found by "punkt": u along the track, o above it.
function ort(u, o) {
  Ox = (Ax - kam_x + u * cos(Ah) - o * sin(Ah)) * mass;
  Oy = (Ay - kam_y + u * sin(Ah) + o * cos(Ah)) * mass;
}
function pfeil(i, l, farbe) {
  let px = 0;
  let py = 0;
  punkt(i, l);
  penColor(farbe);
  ort(-0.35, 0.35);
  goTo(Ox, Oy);
  penDown();
  ort(0.35, 0.85);
  goTo(Ox, Oy);
  ort(-0.35, 1.35);
  goTo(Ox, Oy);
  penUp();
}
// Three-point decoration below the track
function zacke(u1, o1, u2, o2, u3, o3) {
  ort(u1, o1);
  goTo(Ox, Oy);
  penDown();
  ort(u2, o2);
  goTo(Ox, Oy);
  ort(u3, o3);
  goTo(Ox, Oy);
  penUp();
}
// Decorates turning parts: hub, spokes, teeth, beads, springs, cannon ...
function deko(i, n, farbe) {
  let blick = Stk_blick[n];
  let l = 0;
  let weit = 2;
  let hx = 0;
  let hy = 0;
  let k = 0;
  let r = 0;
  welt(i, Stk_px[n], Stk_py[n]);
  hx = (Wx - kam_x) * mass;
  hy = (Wy - kam_y) * mass;
  penColor(farbe);
  penSize(2);
  if (blick == 10) {
    // Swinging arm: ropes to the hook
    strich(Lx[1], Ly[1], hx, hy);
    strich(Lx[Lx.length], Ly[Ly.length], hx, hy);
  }
  if (blick == 12) {
    // Balance: stand and two pans
    zacke_fest(hx, hy);
    schale_malen(Lx[1], Ly[1]);
    schale_malen(Lx[Lx.length], Ly[Ly.length]);
    penColor(farbe);
  }
  if (blick == 2) { weit = 4; }
  if (blick == 9 || blick == 8 || blick == 6) { weit = 2.4; }
  l = weit / 2;
  while (l < Stk_len[n]) {
    punkt(i, l);
    if (blick == 0 || blick == 7 || blick == 3 || blick == 10) { zacke(-1, -0.95, 0, -0.95, 1, -0.95); }
    if (blick == 3 || blick == 11) { zacke(0, -0.3, 0, -0.6, 0, -0.95); }
    if (blick == 1) { zacke(-0.5, -0.4, 0, -1.05, 0.5, -0.4); }
    if (blick == 2) {
      ort(0, -0.3);
      strich(Ox, Oy, Ox + (hx - Ox) * 0.86, Oy + (hy - Oy) * 0.86);
      zacke(-2, -0.95, 0, -0.95, 2, -0.95);
    }
    if (blick == 4) { ort(0, -0.9); punkt_malen(Ox, Oy, 5); penSize(2); }
    if (blick == 5) { zacke(0.4, -0.4, -0.7, -1.4, -0.35, -0.4); }
    if (blick == 6) { zacke(-0.8, -0.4, 0, -1, 0.8, -0.4); }
    if (blick == 8 || blick == 12) { zacke(-1.2, -0.3, 0, -1.2, 1.2, -0.3); }
    if (blick == 9) { zacke(-0.6, -0.4, 0.6, -0.8, -0.6, -1.2); zacke(-0.6, -1.2, 0.6, -1.6, -0.6, -2); }
    if (blick == 13) { zacke(-0.3, -0.5, 0.3, -0.85, -0.3, -1.2); }
    l += weit;
  }
  if (blick == 11) {
    // Cannon barrel at the end of the track
    punkt(i, Stk_len[n]);
    penColor(Farbe_b[welt_nr]);
    penSize(3);
    zacke(-4.6, -0.6, -4.6, 2.3, 0.6, 2.3);
    zacke(-4.6, -0.6, 0.6, -0.6, 0.6, 2.6);
  } else {
    if (Stk_art[n] == 11 || Stk_art[n] == 10 || Stk_art[n] == 5) {
      penColor(farbe);
      punkt_malen(hx, hy, 9);
      penColor("#ffffff");
      punkt_malen(hx, hy, 4);
    }
  }
}
function zacke_fest(hx, hy) {
  penColor(Farbe_b[welt_nr]);
  penSize(3);
  strich(hx, hy - 5, hx - 1.5 * mass, hy - 5.5 * mass);
  strich(hx, hy - 5, hx + 1.5 * mass, hy - 5.5 * mass);
  strich(hx - 1.5 * mass, hy - 5.5 * mass, hx + 1.5 * mass, hy - 5.5 * mass);
}
function schale_malen(px, py) {
  strich(px, py, px - 1.5 * mass, py - 2.6 * mass);
  strich(px, py, px + 1.5 * mass, py - 2.6 * mass);
  strich(px - 1.5 * mass, py - 2.6 * mass, px + 1.5 * mass, py - 2.6 * mass);
}
function zeichne_stueck(i) {
  let n = St_bib[i];
  let art = Stk_art[n];
  let p = 0;
  let farbe = Farbe_a[welt_nr];
  let schein = Farbe_tief3[welt_nr];
  let l = 0;
  let ende = 0;
  if (St_aus[i] == 1 && (art == 10 || art == 12)) { return; }
  Lx.length = 0;
  Ly.length = 0;
  for (p = Stk_p0[n]; p <= Stk_p1[n]; p++) {
    welt(i, Pkt_x[p], Pkt_y[p]);
    Lx.push((Wx - kam_x) * mass);
    Ly.push((Wy - kam_y) * mass);
  }
  if (art == 1 || art == 5 || art == 7 || art > 9) { farbe = "#12f04c"; schein = "#07521f"; }
  if (art == 9 && St_bruch[i] >= 0) { farbe = Farbe_b[welt_nr]; }
  if (Stk_blick[n] > 0 || art == 11 || art == 10) {
    if (art == 9 || art == 0) { deko(i, n, Farbe_b[welt_nr]); } else { deko(i, n, "#0c9a35"); }
  }
  if (Stk_dick[n] == 1) {
    linie(12, Farbe_tief1[welt_nr], 24);
    linie(12, Farbe_tief2[welt_nr], 15);
    linie(12, Farbe_tief3[welt_nr], 7);
    // Girders inside the road
    penSize(1.5);
    penColor(Farbe_gitter[welt_nr]);
    l = 1.5;
    ende = Stk_len[n] - 1;
    if (St_x0[i] < kam_x - 250 / mass) { l = floor((kam_x - 250 / mass - St_x0[i]) / 3) * 3 + 1.5; }
    if (ende > l + 510 / mass) { ende = l + 510 / mass; }
    while (l < ende) {
      punkt(i, l);
      ort(0, 0);
      strich(Ox - 9, Oy - 25, Ox, Oy - 6);
      strich(Ox, Oy - 6, Ox + 9, Oy - 25);
      l += 3;
    }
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
  // Close the seam to the previous piece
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
    while (l < Stk_len[n]) { pfeil(i, l, "#12f04c"); l += 2; }
  }
  if (art == 8 || Stk_schuss[n] > 0) {
    penSize(3);
    pfeil(i, Stk_len[n] * 0.35, Farbe_b[welt_nr]);
    pfeil(i, Stk_len[n] * 0.6, Farbe_b[welt_nr]);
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
    if (abs(ax) < 330) {
      lage_zacken(n, Zk_x[i]);
      ax += Zx * mass;
      ay = (Zk_y[i] + Zck_ay[n] + Zy - kam_y) * mass;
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
}
function stempel(px, py, r, dreh_bild) {
  if (abs(px) < 240 + r && abs(py) < 180 + r) {
    costume("saw");
    setSize(r);
    point(dreh_bild % 360);
    goTo(px, py);
    stamp();
  }
}
function zeichne_saegen() {
  let i = 0;
  let n = 0;
  let px = 0;
  let py = 0;
  for (i = 1; i <= Sg_bib.length; i++) {
    n = Sg_bib[i];
    if (abs(Sg_x[i] - kam_x) * mass < 340) {
      lage_saege(i);
      px = (Gx - kam_x) * mass;
      py = (Gy - kam_y) * mass;
      if (Sag_kreis[n] > 0) {
        costume("wide");
        penSize(4);
        penColor("#a30508");
        strich((Sg_x[i] - kam_x) * mass, (Sg_y[i] - kam_y) * mass, px, py);
      }
      stempel(px, py, Sag_r[n] * mass, bild_nr * 10);
    }
  }
  if (jagd_weg >= 0) {
    n = Jg_bib[jagd_nr];
    stempel((Jx - kam_x) * mass, (Jy - kam_y) * mass, Jagd_r[n] * mass, bild_nr * 24);
  }
  // Size first, then costume: Scratch limits the size of big costumes.
  costume("saw");
  setSize(100);
  costume("wide");
  point(90);
}
// Diamonds glitter and float a little.
function zeichne_diamanten() {
  let i = 0;
  let px = 0;
  let py = 0;
  for (i = such_ab; i <= Dm_x.length; i++) {
    if (Dm_da[i] == 1) {
      px = (Dm_x[i] - kam_x) * mass;
      if (abs(px) < 250) {
        py = (Dm_y[i] - kam_y) * mass + sin(bild_nr * 9 + i * 50) * 2;
        if (abs(py) < 190) {
          costume("diamond");
          setSize(mass * 6.2 + sin(bild_nr * 9 + i * 50) * 5);
          goTo(px, py);
          stamp();
        }
      }
    }
  }
  setSize(100);
  costume("wide");
}
// Zero-gravity zones: rising dots
function zeichne_felder() {
  let i = 0;
  let k = 0;
  let q = 0;
  penColor("#5ff0ff");
  for (i = 1; i <= Fd_x0.length; i++) {
    if (Fd_x1[i] > kam_x - 250 / mass && Fd_x0[i] < kam_x + 250 / mass && Fd_g[i] < 1) {
      for (k = 1; k <= 26; k++) {
        q = (k * 5.7 + bild_nr * 0.12) % 14 - 7;
        punkt_malen((Fd_x0[i] + (Fd_x1[i] - Fd_x0[i]) * (k * 0.618 % 1) - kam_x) * mass, (Fd_y[i] + q - kam_y) * mass, 1 + k % 3);
      }
    }
  }
}
function zeichne_ziel() {
  let i = 0;
  let px = (ziel_x - kam_x) * mass;
  let py = (ziel_y - kam_y) * mass;
  let k = 0;
  if (abs(px) > 330) { return; }
  penColor("#ffffff");
  penSize(3);
  strich(px, py, px, py + 90);
  strich(px + 66, py, px + 66, py + 90);
  for (i = 0; i <= 7; i++) {
    for (k = 0; k <= 1; k++) {
      penColor("#ffffff");
      if ((i + k) % 2 == 0) { penColor(Farbe_b[welt_nr]); }
      punkt_malen(px + 5 + i * 8, py + 86 - k * 8, 8);
    }
  }
}
// Draws the light trail through Tx, Ty (old to new).
function male_spur(art) {
  let i = 0;
  let u = 0;
  let n = Tx.length;
  let q = 0;
  if (n < 3) { return; }
  if (art == 6) {
    // Aurora: shimmering curtain
    for (i = 2; i <= n; i++) {
      u = i / n;
      q = (9 + sin(i * 40 + bild_nr * 12) * 4) * u;
      penSize(5);
      penColor("#1c6f63");
      if (i % 2 == 0) { penColor("#4a35a0"); }
      strich(Tx[i], Ty[i] - q, Tx[i], Ty[i] + q);
    }
  }
  goTo(Tx[1], Ty[1]);
  penColor(Farbe_b[welt_nr]);
  for (i = 2; i <= n; i++) {
    u = i / n;
    if (art == 1) { penSize(5 * u); strich(Tx[i - 1], Ty[i - 1], Tx[i], Ty[i]); }
    if (art == 2) {
      penSize(1 + 1.5 * u);
      penColor("#1fe5ff");
      strich(Tx[i - 1], Ty[i - 1] + 4, Tx[i], Ty[i] + 4);
      penColor("#ff2f92");
      strich(Tx[i - 1], Ty[i - 1] - 4, Tx[i], Ty[i] - 4);
    }
    if (art == 3 && i % 2 == 0) {
      penColor(Farbe_a[welt_nr]);
      if (i % 4 == 0) { penColor("#ffffff"); }
      punkt_malen(Tx[i], Ty[i], 1 + 6 * u);
    }
    if (art == 4) {
      penSize(1 + 6 * u);
      penColor(Regenbogen[floor(i - bild_nr / 2) % 12 + 1]);
      strich(Tx[i - 1], Ty[i - 1], Tx[i], Ty[i]);
    }
    if (art == 5) {
      penSize(2.5);
      penColor("#ffe14d");
      if (i % 3 == 0) { penColor("#ffffff"); }
      q = random(-60, 60) / 10 * (1.2 - u);
      strich(Tx[i - 1], Ty[i - 1] + Ox, Tx[i], Ty[i] + q);
      Ox = q;
    }
    if (art == 6) { penSize(2); penColor("#ffffff"); strich(Tx[i - 1], Ty[i - 1], Tx[i], Ty[i]); }
  }
}
function zeichne_spur() {
  let i = 0;
  Spur_x.push(x - cos(winkel) * 0.9 - sin(winkel) * 0.5);
  Spur_y.push(y - sin(winkel) * 0.9 + cos(winkel) * 0.5);
  if (Spur_x.length > 16) { Spur_x.shift(); Spur_y.shift(); }
  Tx.length = 0;
  Ty.length = 0;
  for (i = 1; i <= Spur_x.length; i++) {
    Tx.push((Spur_x[i] - kam_x) * mass);
    Ty.push((Spur_y[i] - kam_y) * mass);
  }
  Ox = 0;
  male_spur(spur_nr);
}
// Trail behind the parked bike or in the shop
function zeige_spur(px, py, breite, art, wellig) {
  let i = 0;
  Tx.length = 0;
  Ty.length = 0;
  for (i = 0; i <= 16; i++) {
    Tx.push(px + breite * i / 16);
    Ty.push(py + sin(i * 28 - bild_nr * 7) * wellig);
  }
  Ox = 0;
  male_spur(art);
}
function zeichne_kulisse() {
  let px = 0 - kam_x * 1.5 % 640;
  let py = -30 - kam_y * 0.4;
  if (py < -70) { py = -70; }
  if (py > 0) { py = 0; }
  costume(welt_nr);
  if (px > -555) { goTo(px, py); stamp(); }
  if (px < -80) { goTo(px + 640, py); stamp(); }
  costume("wide");
}
function zeichne_fortschritt() {
  let q = x / ziel_x;
  if (q < 0) { q = 0; }
  if (q > 1) { q = 1; }
  penSize(8);
  penColor("#1a1838");
  strich(-100, 168, 100, 168);
  penSize(5);
  penColor(Farbe_a[welt_nr]);
  strich(-100, 168, -100 + 200 * q, 168);
  penColor("#ffffff");
  punkt_malen(-100 + 200 * q, 168, 8);
}
// Paints the whole picture: scenery, track, dangers, trail.
function zeichne() {
  let i = unten;
  erase();
  penUp();
  zeichne_kulisse();
  if (zustand == 0 || zustand == 7) {
    Lx.length = 0;
    Ly.length = 0;
    Lx.push(-250); Ly.push(-18);
    Lx.push(250); Ly.push(-18);
    linie(12, Farbe_tief1[welt_nr], 24);
    linie(12, Farbe_tief2[welt_nr], 15);
    linie(12, Farbe_tief3[welt_nr], 7);
    penSize(1.5);
    penColor(Farbe_gitter[welt_nr]);
    for (i = 0; i <= 13; i++) {
      Ox = i * 39 - 240 - bild_nr * 6 % 39;
      strich(Ox - 9, -43, Ox, -24);
      strich(Ox, -24, Ox + 9, -43);
    }
    neon(Farbe_a[welt_nr], Farbe_tief3[welt_nr]);
    zeige_spur(-190, 2, 150, spur_nr, 1.5);
    return;
  }
  if (zustand == 5) { return; }
  if (zustand == 6) {
    zeige_spur(48, 38, 140, zeig_spur, 12);
    return;
  }
  zeichne_ziel();
  zeichne_felder();
  naht_x = 9999;
  while (i <= St_bib.length) {
    if (St_x0[i] > kam_x + 80) {
      i = St_bib.length;
    } else {
      if (St_x0[i] < kam_x + 270 / mass && St_x1[i] > kam_x - 270 / mass && St_dy[i] > -25) { zeichne_stueck(i); }
    }
    i += 1;
  }
  zeichne_stacheln();
  if (zustand != 2) { zeichne_spur(); }
  zeichne_diamanten();
  zeichne_saegen();
  zeichne_fortschritt();
}
// Camera: follows the bike and zooms out where you need to see further ahead.
function bewege_kamera() {
  let q = 13;
  bild_nr += 1;
  if (zustand != 1 && zustand != 2 && zustand != 3) {
    kam_x += 0.25;
    kam_y = 0;
    mass = 13;
    return;
  }
  while (zoom_nr <= Sicht_x0.length && cx > Sicht_x1[zoom_nr]) { zoom_nr += 1; }
  if (zoom_nr <= Sicht_x0.length) {
    if (cx > Sicht_x0[zoom_nr]) { q = 9.5; }
  }
  mass += (q - mass) * 0.06;
  kam_x = cx + 143 / mass;
  q = cy + 1.5 - kam_y;
  kam_y += q * 0.16;
  if (q > 9) { kam_y = cy + 1.5 - 9; }
  if (q < -9) { kam_y = cy + 1.5 + 9; }
  if (zustand == 2 && warte < 9) {
    // Shake after a crash
    kam_x += random(-50, 50) / 100 * (1 - warte / 9);
    kam_y += random(-50, 50) / 100 * (1 - warte / 9);
  }
}
function beginne() {
  an_den_start();
  kam_y = cy + 1.5;
  mass = 13;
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
// Finished: the next level is unlocked, with 10 extra diamonds the first time.
function schalte_frei() {
  neu_frei = 0;
  if (level == Level_frei) {
    Level_frei += 1;
    Diamanten += 10;
    neu_frei = 1;
  }
}
// Main loop: input, riding, painting. Runs 30 times per second.
onFlag(() => {
  hide();
  penUp();
  costume("saw");
  setSize(100);
  costume("wide");
  point(90);
  zustand = 0;
  level = Level_frei;
  if (level > Lvl_b0.length) { level = Lvl_b0.length; }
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
    if (zustand == 5) { welt_nr = welt_seite; }
    if (zustand == 4) {
      if (level > Level_frei) { zustand = 0; } else {
        mischung = random(1, 2147483646);
        lade_level(level);
        beginne();
      }
    }
    if (zustand == 1) {
      fahre_ein_bild();
      if (ton > 0) { send("sound"); }
      if (zustand == 2) { warte = 0; send("crash"); }
      if (zustand == 3) { warte = 0; schalte_frei(); send("finish"); }
    } else {
      if (zustand == 2 || zustand == 3) { warte += 1; }
      if (zustand == 2 && warte > 15 && gedrueckt == 1 && vorher == 0) { beginne(); }
      if (zustand == 3) {
        if (warte > 25 && gedrueckt == 1 && vorher == 0) {
          if (level < Lvl_b0.length) { level += 1; zustand = 4; } else { zustand = 0; }
        } else {
          gedrueckt = 0;
          if (warte < 150) { fahre_ein_bild(); }
        }
      }
    }
    if (welt_gezeigt != welt_nr) { welt_gezeigt = welt_nr; backdrop(welt_nr); }
    bewege_kamera();
    zeichne();
    send("frame");
  }
});
