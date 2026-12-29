// ===== Fahrgefühl (Werte aus dem Web-Spiel) =====
let Motor = 27;
let Tempo_max = 22;
let Schwerkraft = 15;
let Drehtempo = 487;
let Drehpause = 0.2;
// ===== Zustand =====
let zustand = 0;
let level = 1;
let welt_nr = 1;
let gedrueckt = 0;
let t = 0;
let x = 0;
let y = 0;
let cx = 0;
let cy = 0;
let winkel = 0;
let v = 0;
let vx = 0;
let vy = 0;
let dreh = 0;
let gedreht = 0;
let boden = 1;
let stueck = 1;
let s = 0;
let neigung = 0;
let neigung_v = 0;
let luftzeit = 0;
let schonzeit = 0;
let schon_stueck = 0;
let frei = 0;
let mx = 0;
let mv = 0;
let unten = 1;
let bewegt_ab = 1;
let tempo_urteil = 0;
let grund = 0;
let checkpunkt = 0;
let ziel_x = 0;
let ziel_y = 0;
let start_x = 0;
let ton = 0;
let perfekt = 0;
let baustein_x = 0;
let baustein_y = 0;
// ===== Ergebnisse von Blöcken =====
let Wx = 0;
let Wy = 0;
let verbunden = 0;
let Ax = 0;
let Ay = 0;
let Ah = 0;
let Ak = 0;
let Aloop = 0;
let Rw = 0;
let Vx = 0;
let Vy = 0;
let treffer = 0;
let treffer_s = 0;
let unter_da = 0;
let unter_y = 0;
let unter_h = 0;
let Gx = 0;
let Gy = 0;
let urteil = 0;
// ===== Das geladene Level =====
const St_bib = [];
const St_x = [];
const St_y = [];
const St_x0 = [];
const St_x1 = [];
const St_bew = [];
const St_ang = [];
const St_cos = [];
const St_sin = [];
const St_dx = [];
const St_dy = [];
const St_va = [];
const St_vx = [];
const St_vy = [];
const St_zeit = [];
const St_aus = [];
const St_weg = [];
const St_bruch = [];
const Beweglich = [];
const Sg_bib = [];
const Sg_x = [];
const Sg_y = [];
const Zk_bib = [];
const Zk_x = [];
const Zk_y = [];

const Fl_x = [];
const Fl_y = [];
const Kp_x = [];
const Kp_stueck = [];
const Kp_y = [];

// ===== Level bauen =====
// Setzt einen Baustein ans Ende der Strecke, z. B. "H20" = Hügel, Stufe 2, Variante 0.
function baue(name) {
  let n = find(Bst_name, name);
  let i = 0;
  if (n == 0) { return; }
  for (i = Bst_s0[n]; i <= Bst_s1[n]; i++) {
    St_bib.push(i);
    St_x.push(baustein_x);
    St_y.push(baustein_y);
    St_x0.push(baustein_x + Stk_x0[i]);
    St_x1.push(baustein_x + Stk_x1[i]);
    St_bew.push(0);
    St_ang.push(0);
    St_cos.push(1);
    St_sin.push(0);
    St_dx.push(0);
    St_dy.push(0);
    St_va.push(0);
    St_vx.push(0);
    St_vy.push(0);
    St_zeit.push(-1);
    St_aus.push(0);
    St_weg.push(0);
    St_bruch.push(-1);
    if (Stk_art[i] > 0) { Beweglich.push(St_bib.length); }
  }
  for (i = Bst_w0[n]; i <= Bst_w1[n]; i++) {
    Sg_bib.push(i);
    Sg_x.push(baustein_x + Sag_x[i]);
    Sg_y.push(baustein_y + Sag_y[i]);
  }
  for (i = Bst_z0[n]; i <= Bst_z1[n]; i++) {
    Zk_bib.push(i);
    Zk_x.push(baustein_x);
    Zk_y.push(baustein_y);
  }
  for (i = Bst_f0[n]; i <= Bst_f1[n]; i++) {
    Fl_x.push(baustein_x + Flg_x[i]);
    Fl_y.push(baustein_y + Flg_y[i]);
  }
  baustein_x += Bst_ex[n];
  baustein_y += Bst_ey[n];
}
// Baut das Level aus der Liste "Level_Strecke". Jeder Buchstabe ist ein Baustein, | ist ein Kontrollpunkt. Du kannst dort eigene Strecken eintragen!
function lade_level(nr) {
  let i = 0;
  let c = 0;
  let d = 0;
  St_bib.length = 0; St_x.length = 0; St_y.length = 0; St_x0.length = 0; St_x1.length = 0;
  St_bew.length = 0; St_ang.length = 0; St_cos.length = 0; St_sin.length = 0; St_dx.length = 0; St_dy.length = 0;
  St_va.length = 0; St_vx.length = 0; St_vy.length = 0; St_zeit.length = 0; St_aus.length = 0; St_weg.length = 0; St_bruch.length = 0;
  Beweglich.length = 0;
  Sg_bib.length = 0; Sg_x.length = 0; Sg_y.length = 0;
  Zk_bib.length = 0; Zk_x.length = 0; Zk_y.length = 0;
  Fl_x.length = 0; Fl_y.length = 0;
  Kp_x.length = 0; Kp_stueck.length = 0; Kp_y.length = 0;
  baustein_x = -22;
  baustein_y = 0;
  baue("<");
  for (i = 1; i <= size(Level_Strecke[nr]); i++) {
    c = letter(Level_Strecke[nr], i);
    if (c == "|") {
      Kp_x.push(baustein_x + 9);
      Kp_stueck.push(St_bib.length + 1);
      Kp_y.push(baustein_y);
      baue("|");
    } else {
      // Schwierigkeit 0 bis 5; Zwischenwerte werden fest über die Strecke verteilt
      d = floor(Level_Schwere[nr] * 5 + (i * 7 + nr * 3) % 10 / 10);
      if (d > 5) { d = 5; }
      baue(join(c, join(d, (i + nr) % 2)));
    }
  }
  ziel_x = baustein_x + 12;
  ziel_y = baustein_y;
  baue(">");
  welt_nr = floor((nr - 1) / 25) % 4 + 1;
  checkpunkt = 0;
  start_am_checkpunkt();
}
// Stellt alle beweglichen Teile zurück und das Bike an den letzten Kontrollpunkt.
function start_am_checkpunkt() {
  let i = 0;
  let k = 0;
  let n = 0;
  for (k = 1; k <= Beweglich.length; k++) {
    i = Beweglich[k];
    n = St_bib[i];
    St_ang[i] = 0; St_cos[i] = 1; St_sin[i] = 0;
    St_dx[i] = 0; St_dy[i] = 0; St_va[i] = 0; St_vx[i] = 0; St_vy[i] = 0;
    St_zeit[i] = -1; St_aus[i] = 0; St_weg[i] = 0; St_bruch[i] = -1;
    St_bew[i] = 1;
    if (Stk_art[n] == 9) { St_bew[i] = 0; }
    if (Stk_art[n] == 1) { St_aus[i] = 1; drehe_stueck(i, Stk_a[n]); }
    if (Stk_art[n] == 7) { drehe_stueck(i, Stk_a[n]); }
  }
  t = 0;
  v = 0; vx = 0; vy = 0; dreh = 0; gedreht = 0;
  boden = 1; neigung = 0; neigung_v = 0;
  luftzeit = 0; schonzeit = 0; schon_stueck = 0; frei = 0;
  tempo_urteil = 0; grund = 0; perfekt = 0;
  winkel = 0;
  unten = 1;
  bewegt_ab = 1;
  if (checkpunkt == 0) { stueck = 1; s = 22; }
  else { stueck = Kp_stueck[checkpunkt]; s = 9; }
  setze_auf_bahn();
  mx = cx;
  start_x = cx;
}

// ===== Fahrbahn =====
function drehe_stueck(i, grad) {
  St_ang[i] = grad;
  St_cos[i] = cos(grad);
  St_sin[i] = sin(grad);
}
// Rechnet einen Punkt des Stücks i in die Welt um: Ergebnis in Wx, Wy.
function welt(i, lx, ly) {
  let n = 0;
  let ux = 0;
  let uy = 0;
  if (St_bew[i] == 0) {
    Wx = St_x[i] + lx;
    Wy = St_y[i] + ly;
  } else {
    n = St_bib[i];
    ux = lx - Stk_px[n];
    uy = ly - Stk_py[n];
    Wx = St_x[i] + Stk_px[n] + St_dx[i] + ux * St_cos[i] - uy * St_sin[i];
    Wy = St_y[i] + Stk_py[n] + St_dy[i] + ux * St_sin[i] + uy * St_cos[i];
  }
}
// Schließt Stück i+1 gerade fahrbar an Stück i an?
function pruefe_verbunden(i) {
  let ex = 0;
  let ey = 0;
  let p = 0;
  verbunden = 0;
  if (i < 1 || i >= St_bib.length) { return; }
  if (St_aus[i] + St_weg[i] + St_aus[i + 1] + St_weg[i + 1] > 0) { return; }
  p = Stk_p1[St_bib[i]];
  welt(i, Pkt_x[p], Pkt_y[p]);
  ex = Wx;
  ey = Wy;
  p = Stk_p0[St_bib[i + 1]];
  welt(i + 1, Pkt_x[p], Pkt_y[p]);
  if (abs(ex - Wx) < 0.3 && abs(ey - Wy) < 0.3) { verbunden = 1; }
}
// Punkt auf der Fahrbahn bei Strecke l von Stück i: Ax, Ay, Richtung Ah, Krümmung Ak.
function punkt(i, l) {
  let k = i;
  let r = l;
  let weiter = 1;
  let n = 0;
  let lo = 0;
  let hi = 0;
  let m = 0;
  let u = 0;
  while (weiter == 1) {
    weiter = 0;
    if (r > Stk_len[St_bib[k]]) {
      pruefe_verbunden(k);
      if (verbunden == 1) {
        r -= Stk_len[St_bib[k]];
        k += 1;
        weiter = 1;
      }
    } else {
      if (r < 0) {
        pruefe_verbunden(k - 1);
        if (verbunden == 1) {
          k -= 1;
          r += Stk_len[St_bib[k]];
          weiter = 1;
        }
      }
    }
  }
  n = St_bib[k];
  lo = Stk_p0[n];
  hi = Stk_p1[n];
  while (hi - lo > 1) {
    m = floor((lo + hi) / 2);
    if (Pkt_s[m] <= r) { lo = m; } else { hi = m; }
  }
  u = (r - Pkt_s[lo]) / (Pkt_s[hi] - Pkt_s[lo]);
  welt(k, Pkt_x[lo] + (Pkt_x[hi] - Pkt_x[lo]) * u, Pkt_y[lo] + (Pkt_y[hi] - Pkt_y[lo]) * u);
  Ax = Wx;
  Ay = Wy;
  Ak = Pkt_k[lo] + (Pkt_k[hi] - Pkt_k[lo]) * u;
  if (u < 0) { u = 0; Ak = 0; }
  if (u > 1) { u = 1; Ak = 0; }
  Ah = Pkt_h[lo] + (Pkt_h[hi] - Pkt_h[lo]) * u + St_ang[k];
  Aloop = Stk_loop[n];
}
// Winkel eines Pfeils (dx, dy) in Grad: Ergebnis in Rw.
function richtung(dx, dy) {
  if (dx == 0) {
    Rw = 90;
    if (dy < 0) { Rw = -90; }
  } else {
    Rw = atan(dy / dx);
    if (dx < 0) { Rw += 180; }
  }
}
// Tempo eines Punkts auf einem beweglichen Stück: Vx, Vy.
function tempo_bei(i, px, py) {
  Vx = 0;
  Vy = 0;
  if (St_bew[i] == 1) {
    Vx = St_vx[i] - St_va[i] / 57.29578 * (py - St_y[i] - Stk_py[St_bib[i]] - St_dy[i]);
    Vy = St_vy[i] + St_va[i] / 57.29578 * (px - St_x[i] - Stk_px[St_bib[i]] - St_dx[i]);
  }
}
// Stellt das Bike mit beiden Rädern auf die Fahrbahn.
function setze_auf_bahn() {
  let rx = 0;
  let ry = 0;
  let heben = 0;
  punkt(stueck, s - 0.7);
  rx = Ax;
  ry = Ay;
  punkt(stueck, s + 0.7);
  richtung(Ax - rx, Ay - ry);
  heben = 0.7 * abs(sin(neigung));
  x = (rx + Ax) / 2 - sin(Rw) * heben;
  y = (ry + Ay) / 2 + cos(Rw) * heben;
  Rw += neigung - winkel;
  winkel += Rw - 360 * round(Rw / 360);
  cx = x - sin(winkel) * 0.62;
  cy = y + cos(winkel) * 0.62;
}
function folge_mitte() {
  x = cx + sin(winkel) * 0.62;
  y = cy - cos(winkel) * 0.62;
}
// Passt das Tempo? -1 zu langsam, 0 richtig, 1 zu schnell.
function beurteile_tempo(i) {
  let n = St_bib[i];
  let hoch = 0;
  let q = 0;
  urteil = 0;
  if (Stk_vhi[n] == 0) { return; }
  hoch = St_y[i] + Stk_kante[n] - y;
  if (hoch < 0) { hoch = 0; }
  q = v * v - 2 * Schwerkraft * hoch;
  if (q < 0) { q = 0; }
  q = sqrt(q);
  if (q < Stk_vlo[n]) { urteil = -1; }
  if (q > Stk_vhi[n]) { urteil = 1; }
}

// ===== Bewegliche Teile =====
// Aufzüge, Schaukeln und Sägen hängen an der Position des Bikes, nicht an der Uhr. So stehen sie bei der Ankunft immer gleich.
function bewege_teile() {
  let j = 0;
  let i = 0;
  let n = 0;
  let art = 0;
  let u = 0;
  let q = 0;
  let nah = 0;
  mv = (cx - mx) * 120;
  mx = cx;
  while (unten < St_bib.length && St_x1[unten] < x - 35) { unten += 1; }
  while (bewegt_ab < Beweglich.length && St_x1[Beweglich[bewegt_ab]] < x - 45) { bewegt_ab += 1; }
  j = bewegt_ab;
  while (j <= Beweglich.length) {
    i = Beweglich[j];
    j += 1;
    if (St_x0[i] > x + 60) {
      j = Beweglich.length + 1;
    } else {
      n = St_bib[i];
      art = Stk_art[n];
      if (art == 1) {
        if (St_zeit[i] < 0) {
          nah = 0;
          if (Stk_d[n] == 1) {
            if (boden == 0 && vy < 11 && cx > St_x0[i] - 8 && cy > St_y[i] + Stk_py[n] - 6) { nah = 1; }
          } else {
            q = vx;
            if (boden == 1) { q = v; }
            q = q * Stk_c[n];
            if (q < 16) { q = 16; }
            if (St_x0[i] - cx < q) { nah = 1; }
          }
          if (nah == 1) { St_zeit[i] = 0; ton = 4; }
        }
        if (St_zeit[i] >= 0 && St_aus[i] == 1) {
          St_zeit[i] += 1 / 120;
          u = St_zeit[i] / Stk_b[n];
          if (u >= 1) {
            St_aus[i] = 0;
            St_bew[i] = 0;
            St_va[i] = 0;
            drehe_stueck(i, 0);
          } else {
            drehe_stueck(i, Stk_a[n] * (1 - u * u * (3 - 2 * u)));
          }
        }
      }
      if (art == 2 || art == 3 || art == 6) {
        q = Stk_b[n] * (cx - St_x0[i]) / 17 + Stk_c[n];
        u = Stk_a[n] * Stk_b[n] / 57.29578 * cos(q) * mv / 17;
        q = Stk_a[n] * sin(q);
        if (art == 2) { St_dy[i] = q; St_vy[i] = u; }
        if (art == 3) { St_dx[i] = q; St_vx[i] = u; }
        if (art == 6) { drehe_stueck(i, q); St_va[i] = u; }
      }
      if (art == 4) {
        if (St_zeit[i] < 0 && St_x0[i] - cx < Stk_c[n]) { St_zeit[i] = 0; }
        if (St_zeit[i] >= 0 && St_zeit[i] < Stk_b[n]) {
          St_zeit[i] += 1 / 120;
          u = St_zeit[i] / Stk_b[n];
          if (u > 1) { u = 1; }
          drehe_stueck(i, Stk_a[n] * u * u * (3 - 2 * u));
          St_va[i] = Stk_a[n] * 6 * u * (1 - u) / Stk_b[n];
        }
      }
      if (art == 5) {
        if (boden == 1 && stueck == i) {
          u = s / Stk_len[n];
          if (u < 0) { u = 0; }
          if (u > 1) { u = 1; }
          St_va[i] = Stk_a[n] / Stk_len[n] * v * u * (4 - 3 * u);
          drehe_stueck(i, Stk_a[n] * u * u * (2 - u));
          St_zeit[i] = 0;
        } else {
          if (St_zeit[i] >= 0) {
            St_va[i] = St_va[i] * (1 - 1 / 120);
            drehe_stueck(i, St_ang[i] + St_va[i] / 120);
          }
        }
      }
      if (art == 7) {
        q = (Stk_a[n] - St_ang[i]) * 14 - St_va[i] * 7;
        if (boden == 1 && stueck == i) { q = 0 - (x - St_x[i] - Stk_px[n]) * 28.6479 - St_va[i] * 3; }
        St_va[i] += q / 120;
        q = St_ang[i] + St_va[i] / 120;
        if (q > Stk_a[n]) { q = Stk_a[n]; St_va[i] = 0; }
        if (q < 0 - Stk_a[n]) { q = 0 - Stk_a[n]; St_va[i] = 0; }
        drehe_stueck(i, q);
      }
      if (art == 8 && St_zeit[i] >= 0) {
        St_zeit[i] += 1 / 120;
        if (St_zeit[i] < 0.12) { drehe_stueck(i, St_zeit[i] / 0.12 * 54); }
        else { drehe_stueck(i, St_ang[i] * 0.9876); }
      }
      if (art == 9 && St_bruch[i] >= 0 && t > St_bruch[i]) {
        if (St_weg[i] == 0) { St_weg[i] = 1; St_bew[i] = 1; }
        St_vy[i] -= 24 / 120;
        St_va[i] += 401 / 120;
        St_dy[i] += St_vy[i] / 120;
        drehe_stueck(i, St_ang[i] + St_va[i] / 120);
      }
    }
  }
}
// Startet die Bruchwelle: Die Platten brechen der Reihe nach hinter dem Bike weg.
function brich_platten(i) {
  let k = i;
  let welle = Stk_welle[St_bib[i]];
  while (k <= St_bib.length && Stk_art[St_bib[k]] == 9) {
    St_bruch[k] = t + (k - i + 1) * welle + 0.02;
    k += 1;
  }
  k = i - 1;
  while (k > 0 && Stk_art[St_bib[k]] == 9) {
    St_bruch[k] = t + (i - k) * 0.05;
    k -= 1;
  }
}

// ===== Fahren =====
function springe_ab(kante) {
  let art = 0;
  punkt(stueck, s);
  art = Stk_art[St_bib[stueck]];
  tempo_bei(stueck, Ax, Ay);
  if (St_weg[stueck] == 1 || art == 6 || art == 7) { Vx = 0; Vy = 0; }
  beurteile_tempo(stueck);
  tempo_urteil = urteil;
  if (St_weg[stueck] == 1 && Stk_vhi[St_bib[stueck]] > 0) { tempo_urteil = -1; }
  boden = 0;
  vx = cos(Ah) * v + Vx;
  vy = sin(Ah) * v + Vy;
  dreh = Ak * v * 28.6479 + neigung_v;
  if (dreh > 68.75) { dreh = 68.75; }
  if (dreh < -114.6) { dreh = -114.6; }
  gedreht = 0;
  luftzeit = 0;
  schonzeit = 0.1;
  if (kante == 1) { schonzeit = 0.3; }
  schon_stueck = stueck;
  neigung = 0;
  neigung_v = 0;
  frei = 0;
}
// Ein Zeitschritt am Boden: Halten gibt Gas, Loslassen lässt ausrollen.
function schritt_boden() {
  let n = 0;
  let q = 0;
  punkt(stueck, s);
  q = Schwerkraft * sin(Ah);
  if (Aloop == 1 && gedrueckt == 1) { q = q * 0.3; }
  v -= q / 120;
  if (gedrueckt == 1) {
    if (v < Tempo_max) {
      q = v / Tempo_max;
      if (q < 0) { q = 0; }
      v += Motor * (1 - 0.6 * q) / 120;
    }
  } else {
    q = abs(v) * 10;
    if (q > 0.6) { q = 0.6; }
    if (v < 0) { q = 0 - q; }
    v -= (v * 0.35 + q) / 120;
  }
  if (v > Tempo_max) { v -= (v - Tempo_max) * 0.9 / 120; }
  n = St_bib[stueck];
  if (Stk_min[n] > 0 && v > 0 && v < Stk_min[n]) {
    v += 0.5;
    if (v > Stk_min[n]) { v = Stk_min[n]; }
  }
  if (Stk_max[n] > 0 && v > Stk_max[n]) {
    v -= 0.5;
    if (v < Stk_max[n]) { v = Stk_max[n]; }
  }
  s += v / 120;
  if (Stk_schub[n] > 0 && v > 0 && v < Stk_schub[n]) {
    if (v < Stk_schub[n] - 2) { ton = 3; }
    v = Stk_schub[n];
  }
  if (Stk_art[n] == 9 && St_bruch[stueck] < 0) { brich_platten(stueck); }
  if (Stk_art[n] == 8 && St_zeit[stueck] < 0 && s > Stk_len[n] / 2) {
    springe_ab(1);
    St_zeit[stueck] = 0;
    St_aus[stueck] = 1;
    vx = vx * 0.8;
    if (vx < 9) { vx = 9; }
    vy = Stk_a[n];
    dreh = Stk_b[n];
    frei = 1;
    ton = 3;
    return;
  }
  if (St_weg[stueck] == 1) { springe_ab(1); return; }
  if (s > Stk_len[n]) {
    pruefe_verbunden(stueck);
    if (verbunden == 1) {
      s -= Stk_len[n];
      stueck += 1;
    } else {
      s = Stk_len[n];
      springe_ab(1);
      cx += vx / 120;
      cy += vy / 120;
      folge_mitte();
      return;
    }
  } else {
    if (s < 0) {
      pruefe_verbunden(stueck - 1);
      if (verbunden == 1) {
        stueck -= 1;
        s += Stk_len[St_bib[stueck]];
      } else {
        s = 0;
        v = 0;
      }
    }
  }
  neigung_v += (-160 * neigung - 20 * neigung_v) / 120;
  neigung += neigung_v / 120;
  setze_auf_bahn();
  punkt(stueck, s);
  q = v * v * Ak + Schwerkraft * cos(Ah);
  if (Aloop == 1 && gedrueckt == 1) { q += 6; }
  if (q < -0.5) { springe_ab(0); }
}
// Fahrbahn unter dem Bike suchen: unter_da, unter_y, unter_h.
function suche_boden(px, py) {
  let k = unten;
  let n = 0;
  let p = 0;
  let ax = 0;
  let ay = 0;
  let q = 0;
  unter_da = 0;
  while (k <= St_bib.length) {
    if (St_x0[k] > px + 12) { return; }
    n = St_bib[k];
    if (St_weg[k] == 0 && St_aus[k] == 0 && Stk_loop[n] == 0 && px > St_x0[k] - 5 && px < St_x1[k] + 5) {
      p = Stk_p0[n];
      welt(k, Pkt_x[p], Pkt_y[p]);
      while (p < Stk_p1[n]) {
        ax = Wx;
        ay = Wy;
        p += 1;
        welt(k, Pkt_x[p], Pkt_y[p]);
        if (px >= ax && px < Wx) {
          q = ay + (Wy - ay) * (px - ax) / (Wx - ax);
          if (q <= py + 0.5 && (unter_da == 0 || q > unter_y)) {
            unter_da = 1;
            unter_y = q;
            unter_h = Pkt_h[p] + St_ang[k];
          }
        }
      }
    }
    k += 1;
  }
}
// Berührt der Punkt (px, py) eine Fahrbahn von oben? Ergebnis: treffer = Nummer des Stücks oder 0.
function beruehrt(px, py) {
  let k = unten;
  let n = 0;
  let lx = 0;
  let ly = 0;
  let gx = 0;
  let gy = 0;
  let ux = 0;
  let uy = 0;
  let p = 0;
  let ende = 0;
  let ex = 0;
  let ey = 0;
  let l = 0;
  let u = 0;
  let d = 0;
  let vn = 0;
  treffer = 0;
  while (k <= St_bib.length) {
    if (St_x0[k] > px + 12) { return; }
    if (px > St_x0[k] - 5 && px < St_x1[k] + 5 && St_weg[k] + St_aus[k] == 0) {
      n = St_bib[k];
      lx = px - St_x[k];
      ly = py - St_y[k];
      if (St_bew[k] == 1 || (ly > Stk_y0[n] - 1 && ly < Stk_y1[n] + 1)) {
        if (k != schon_stueck || schonzeit <= 0) {
          gx = vx - dreh / 57.29578 * (py - cy);
          gy = vy + dreh / 57.29578 * (px - cx);
          if (St_bew[k] == 1) {
            tempo_bei(k, px, py);
            ux = lx - Stk_px[n] - St_dx[k];
            uy = ly - Stk_py[n] - St_dy[k];
            lx = Stk_px[n] + ux * St_cos[k] + uy * St_sin[k];
            ly = Stk_py[n] - ux * St_sin[k] + uy * St_cos[k];
            ux = gx - Vx;
            uy = gy - Vy;
            gx = ux * St_cos[k] + uy * St_sin[k];
            gy = uy * St_cos[k] - ux * St_sin[k];
          }
          p = Stk_p0[n];
          ende = Stk_p1[n];
          while (p < ende) {
            ex = Pkt_x[p + 1] - Pkt_x[p];
            ey = Pkt_y[p + 1] - Pkt_y[p];
            ux = lx - Pkt_x[p];
            uy = ly - Pkt_y[p];
            l = ex * ex + ey * ey;
            u = ux * ex + uy * ey;
            if (u >= 0 && u <= l) {
              l = sqrt(l);
              d = (uy * ex - ux * ey) / l;
              if (d < 0 && d > -1.5) {
                vn = (gy * ex - gx * ey) / l;
                if (vn < 0 && d - vn / 120 > -0.4) {
                  treffer = k;
                  treffer_s = Pkt_s[p] + u / l;
                  return;
                }
              }
            }
            p += 1;
          }
        }
      }
    }
    k += 1;
  }
}
// Räder berühren die Bahn: Bike richtet sich auf und fährt weiter.
function lande() {
  let i = treffer;
  let diff = 0;
  let gx = 0;
  let gy = 0;
  let zaehlt = 0;
  punkt(i, treffer_s);
  tempo_bei(i, Ax, Ay);
  gx = vx - Vx;
  gy = vy - Vy;
  diff = winkel - Ah;
  diff = diff - 360 * round(diff / 360);
  if (luftzeit > 0.4 || gedreht > 180) { zaehlt = 1; }
  boden = 1;
  stueck = i;
  s = treffer_s + (x - Ax) * cos(Ah) + (y - Ay) * sin(Ah);
  if (s < 0) { s = 0; }
  if (s > Stk_len[St_bib[i]]) { s = Stk_len[St_bib[i]]; }
  v = (gx * cos(Ah) + gy * sin(Ah)) * (1 - 0.25 * abs(diff) / 180);
  neigung = diff;
  neigung_v = dreh;
  if (neigung_v > 172) { neigung_v = 172; }
  if (neigung_v < -172) { neigung_v = -172; }
  dreh = 0;
  if (zaehlt == 1) {
    ton = 1;
    if (abs(diff) <= 11) { v += 3; perfekt = 24; ton = 2; }
  }
  setze_auf_bahn();
}
// Ein Zeitschritt in der Luft: Halten dreht das Bike nach kurzer Pause rückwärts um seine Mitte.
function schritt_luft() {
  let q = 0;
  let k = 0;
  let c = 0;
  let sn = 0;
  let rx = 0;
  let ry = 0;
  let fx = 0;
  let fy = 0;
  let n = 0;
  let tief = 0;
  luftzeit += 1 / 120;
  schonzeit -= 1 / 120;
  vy -= Schwerkraft / 120;
  cx += vx / 120;
  cy += vy / 120;
  if (gedrueckt == 1 && luftzeit < Drehpause) {
    if (frei == 0) { dreh -= dreh * 12 / 120; }
  } else {
    if (gedrueckt == 1) {
      frei = 0;
      dreh += Drehtempo * 2.4 / 120;
      if (dreh > Drehtempo) { dreh = Drehtempo; }
    } else {
      if (frei == 0) {
        dreh -= dreh * 5 / 120;
        q = 0 - winkel;
        if (unter_da == 1) { q += unter_h; }
        q = q - 360 * round(q / 360);
        if (abs(q) < 75) { dreh += q * 2 / 120; }
      }
    }
  }
  winkel += dreh / 120;
  gedreht += dreh / 120;
  folge_mitte();
  c = cos(winkel);
  sn = sin(winkel);
  beruehrt(x - sn * 1.1, y + c * 1.1);
  if (treffer > 0) { grund = 1; return; }
  rx = x - c * 0.7;
  ry = y - sn * 0.7;
  fx = x + c * 0.7;
  fy = y + sn * 0.7;
  beruehrt(rx, ry);
  if (treffer == 0) { beruehrt(fx, fy); }
  if (treffer > 0) { lande(); return; }
  // Vor einer Wand prallt das Bike ab und fällt in die Lücke.
  k = unten;
  if (k < 2) { k = 2; }
  while (k <= St_bib.length) {
    if (St_x0[k] > x + 10) {
      k = St_bib.length;
    } else {
      n = St_bib[k];
      if (vx > 0 && St_weg[k] + St_aus[k] + Stk_offen[n] == 0 && abs(St_x0[k] - x) < 8) {
        welt(k, Pkt_x[Stk_p0[n]], Pkt_y[Stk_p0[n]]);
        q = 1.2;
        if (Stk_dick[n] == 1) { q = 7; }
        let ux = (vx - St_vx[k]) / 120;
        if ((fx > Wx && fx - ux <= Wx && Wy - fy > 0.35 && Wy - fy < q) || (rx > Wx && rx - ux <= Wx && Wy - ry > 0.35 && Wy - ry < q)) {
          pruefe_verbunden(k - 1);
          if (verbunden == 0) {
            q = fx - Wx;
            if (q < 0 || fx - ux > Wx) { q = rx - Wx; }
            vx = vx * -0.25;
            cx -= q;
            folge_mitte();
            return;
          }
        }
      }
    }
    k += 1;
  }
}
// Lage der Säge i: Gx, Gy.
function lage_saege(i) {
  let n = Sg_bib[i];
  let q = Sag_w[n] * (cx - Sg_x[i]) / 17 + Sag_ph[n];
  Gx = Sg_x[i];
  Gy = Sg_y[i];
  if (Sag_kreis[n] > 0) {
    Gx += Sag_kreis[n] * cos(q);
    Gy += Sag_kreis[n] * sin(q);
  } else {
    Gy += Sag_amp[n] * sin(q);
  }
}
function pruefe_gefahren() {
  let i = 0;
  let n = 0;
  let q = 0;
  let ax = 0;
  let ay = 0;
  let ex = 0;
  let ey = 0;
  let u = 0;
  for (i = 1; i <= Sg_bib.length; i++) {
    if (abs(Sg_x[i] - cx) < 12) {
      lage_saege(i);
      q = Sag_r[Sg_bib[i]] + 0.45;
      if ((Gx - cx) * (Gx - cx) + (Gy - cy) * (Gy - cy) < q * q) { grund = 2; return; }
    }
  }
  for (i = 1; i <= Zk_bib.length; i++) {
    n = Zk_bib[i];
    ax = Zk_x[i] + Zck_ax[n];
    if (abs(ax - cx) < 5) {
      ay = Zk_y[i] + Zck_ay[n];
      ex = Zck_bx[n] - Zck_ax[n];
      ey = Zck_by[n] - Zck_ay[n];
      u = ((cx - ax) * ex + (cy - ay) * ey) / (ex * ex + ey * ey);
      if (u < 0) { u = 0; }
      if (u > 1) { u = 1; }
      ax += ex * u;
      ay += ey * u;
      if ((cx - ax) * (cx - ax) + (cy - ay) * (cy - ay) < 1.1025) { grund = 3; return; }
    }
  }
}
// Tiefster Punkt der Strecke in der Nähe: Wer weit darunter ist, ist abgestürzt.
function pruefe_absturz() {
  let k = unten;
  let tief = 99999;
  let q = 0;
  while (k <= St_bib.length) {
    if (St_x0[k] > x + 20) {
      k = St_bib.length;
    } else {
      if (St_weg[k] == 0 && St_x1[k] > x - 20) {
        q = St_y[k] + Pkt_y[Stk_p0[St_bib[k]]];
        if (q < tief) { tief = q; }
      }
    }
    k += 1;
  }
  if (y < tief - 6) { grund = 4; }
}
// Ein Bild = 4 kleine Zeitschritte. zustand: 0 Menü, 1 Fahrt, 2 Sturz, 3 Ziel.
function fahre_ein_bild() {
  let i = 0;
  if (boden == 0) {
    suche_boden(cx, cy);
    if (unter_da == 0) { pruefe_absturz(); }
  }
  for (i = 1; i <= 4; i++) {
    if (grund == 0) {
      t += 1 / 120;
      bewege_teile();
      if (boden == 1) { schritt_boden(); } else { schritt_luft(); }
      if (grund == 0) { pruefe_gefahren(); }
    }
  }
  if (perfekt > 0) { perfekt -= 1; }
  if (grund > 0) { zustand = 2; return; }
  if (checkpunkt < Kp_x.length && boden == 1) {
    if (x >= Kp_x[checkpunkt + 1]) { checkpunkt += 1; ton = 5; }
  }
  if (boden == 1 && x > ziel_x) { zustand = 3; }
}
