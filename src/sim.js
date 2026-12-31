// Spiellogik ohne Darstellung: Strecke, Fahrphysik, Punkte.
// Läuft im Browser (globalThis.RiderSim) und in Node (test/bot.mjs).
// Einheiten: Radstand = 1.4, y zeigt nach oben, Winkel im Bogenmaß.
(() => {
  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;
  const DT = 1 / 120;
  const WB = 1.4; // Radstand
  const CG = 0.62; // Mittelpunkt des Motorrads über der Fahrbahn, Drehpunkt in der Luft
  const HEAD = 1.1; // Höhe des Dachs über der Fahrbahn
  const STEP = 0.25; // Punktabstand auf der Strecke

  // Von Andreas erfahrene Werte, Höchsttempo danach von 25 auf 22 gesenkt.
  const DEFAULTS = {
    engine: 27, // Beschleunigung am Boden
    vmax: 22, // Höchsttempo aus eigener Kraft
    gravity: 15,
    spin: 8.5, // maximale Drehgeschwindigkeit in der Luft
    delay: 0.2, // Sekunden nach dem Absprung, bevor die Drehung beginnt
  };
  const PERFECT = 11 * DEG;
  const UNDER = 0.35; // so weit unter der Fahrlinie ist eine Plattform fest
  const LAND_BOOST = 3;
  const TURBO = 29;
  const CHASE = 0.97; // Bruchwelle auf den Platten, als Anteil am Höchsttempo
  const FLAP_LEAD = 1.25; // Sekunden vor dem Motorrad, in denen eine Brücke aufklappt
  // Sägen, Aufzüge und Stufen bewegen sich mit dem Motorrad, nicht mit
  // der Uhr: Bei der Ankunft stehen sie immer gleich, egal wie schnell man fährt.
  const PACE = 17; // so viel Strecke entspricht einer Sekunde Bewegung
  const FLIP_POINTS = [0, 2, 5, 10];

  // Kürzel, Freischaltung im Endlosmodus (Punkte), schwer = zählt für die Atempause
  const TYPES = {
    huegel: { key: 'H', at: 0, hard: false },
    luecke: { key: 'G', at: 5, hard: true },
    stufen: { key: 'Z', at: 10, hard: true },
    boegen: { key: 'O', at: 30, hard: true },
    saege: { key: 'Q', at: 50, hard: true },
    roehre: { key: 'V', at: 90, hard: true },
    schacht: { key: 'N', at: 110, hard: true },
    ring: { key: 'X', at: 130, hard: true },
    schale: { key: 'E', at: 20, hard: true },
    kaskade: { key: 'U', at: 35, hard: true },
    schuessel: { key: 'Y', at: 55, hard: true },
    kletter: { key: 'J', at: 70, hard: true },
    schaukel: { key: 'M', at: 95, hard: true },
    kreisel: { key: 'F', at: 115, hard: true },
    looping: { key: 'L', at: 15, hard: true },
    klappe: { key: 'K', at: 25, hard: false },
    platte: { key: 'P', at: 40, hard: true },
    klapprampe: { key: 'R', at: 60, hard: true },
    lift: { key: 'A', at: 80, hard: true },
    wippe: { key: 'W', at: 100, hard: true },
    turbo: { key: 'T', at: 120, hard: false },
    katapult: { key: 'C', at: 140, hard: true },
    gleiter: { key: 'S', at: 150, hard: true },
    wender: { key: 'D', at: 180, hard: true },
    insel: { key: 'I', at: 220, hard: true },
    tor: { key: 'B', at: 65, hard: true },
    trittsteine: { key: '1', at: 105, hard: true },
    bremsplatten: { key: '2', at: 135, hard: true },
    deckel: { key: '3', at: 85, hard: true },
    weiche: { key: '4', at: 45, hard: true },
    weichenbogen: { key: '5', at: 75, hard: true },
    doppelweiche: { key: '6', at: 125, hard: true },
    kipper: { key: '7', at: 62, hard: true },
    gipfel: { key: '8', at: 28, hard: true },
  };
  // Die 50 Abschnitte mit Drehteilen aus drehteile.js
  const RIDES = globalThis.RiderRides;
  RIDES.forEach((q, i) => { TYPES['dreh' + (i + 1)] = { key: q.key, at: 160 + i * 2, hard: true }; });
  // Ketten aus Maschinen: 'seil fass' in abschnitte.js, gebaut in maschinen.js
  const MACHINES = globalThis.RiderMachines;
  (globalThis.RiderChains || []).forEach((q, i) => { TYPES['kette' + (i + 1)] = { key: q.key, at: 60 + i * 9, hard: true, chain: q }; });
  const BY_KEY = Object.fromEntries(Object.entries(TYPES).map(([k, t]) => [t.key, k]));

  const wrap = (a) => a - TAU * Math.round(a / TAU);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const flipPoints = (n) => (n <= 3 ? FLIP_POINTS[n] : 10 + (n - 3) * 5);

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---- Streckenbau ----
  // Der Stift wandert nach rechts und legt Fahrbahnstücke ("strips") ab.
  // Bewegliche Stücke tragen mv = { type, ... } und werden in ihrer Endlage gebaut.
  class Pen {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.strips = [];
      this.gems = [];
      this.saws = [];
      this.spikes = [];
      this.zones = []; // Schwebefelder: { x0, x1, g, y }
      this.hunts = []; // Verfolgersägen
      this.gear = []; // Maschinen, siehe maschinen.js
      this.cur = null;
      this.extra = {};
      this.moved = 0;
    }
    set(extra) {
      this.extra = extra;
      return this;
    }
    move(dx, dy) {
      this.x += dx;
      this.y += dy;
      this.moved = dx;
      return this;
    }
    curve(len, f) {
      if (!this.cur) {
        this.cur = { pts: [{ x: this.x, y: this.y }], loops: [], gap: this.moved > 1, ...this.extra };
        this.extra = {};
        this.moved = 0;
      }
      const n = Math.max(2, Math.ceil(len / STEP));
      const { x, y } = this;
      for (let i = 1; i <= n; i++) {
        const p = f(i / n);
        this.cur.pts.push({ x: x + p[0], y: y + p[1] });
      }
      const e = this.cur.pts[this.cur.pts.length - 1];
      this.x = e.x;
      this.y = e.y;
      return this;
    }
    flat(len) {
      return this.curve(len, (t) => [len * t, 0]);
    }
    hill(len, h) {
      return this.curve(len, (t) => [len * t, (h * (1 - Math.cos(TAU * t))) / 2]);
    }
    ramp(len, h) {
      return this.curve(len, (t) => [len * t, h * t * t]);
    }
    runout(len, h) {
      return this.curve(len, (t) => [len * t, h * ((1 - t) * (1 - t) - 1)]);
    }
    to(x, y) {
      return this.move(x - this.x, y - this.y);
    }
    // Kreisbogen, Winkel ab dem tiefsten Punkt gegen den Uhrzeigersinn
    bend(rad, a0, a1, shift = 0) {
      const f = (a) => [rad * Math.sin(a) + (shift * clamp(a, 0, TAU)) / TAU, -rad * Math.cos(a)];
      const o = f(a0);
      return this.curve(rad * Math.abs(a1 - a0), (t) => {
        const q = f(a0 + (a1 - a0) * t);
        return [q[0] - o[0], q[1] - o[1]];
      });
    }
    // Pendelnde Säge auf der Flugbahn eines Sprungs mit Tempo v, dx hinter der Kante.
    // off: Abstand zur Flugbahn bei der Ankunft. 0 = genau im Weg.
    cross(dx, slope, v, g, rad, off, amp, w) {
      const y = flight(dx, slope, v, g);
      this.saws.push({ x: this.x + dx, y: this.y + y + off, r: rad, amp, w, ph: 0 });
      return this;
    }
    // Stachelleiste ab (dx, dy) um (lx, ly), die Spitzen zeigen nach (nx, ny)
    wall(dx, dy, lx, ly, nx, ny) {
      const n = Math.ceil(Math.hypot(lx, ly) / 1.2);
      const at = (i) => ({ x: this.x + dx + (lx * i) / n, y: this.y + dy + (ly * i) / n });
      for (let i = 0; i < n; i++) this.spikes.push({ a: at(i), b: at(i + 1), nx, ny });
      return this;
    }
    // Zwei Stachelkämme an der Decke, die von links und rechts über dem Motorrad
    // zusammenfahren. Sie treffen sich dx weiter, genau wenn es dort ankommt.
    jaws(dx, dy, half, out) {
      const i0 = this.spikes.length;
      this.wall(dx - half, dy, 2 * half, 0, 0, -1);
      for (const s of this.spikes.slice(i0)) {
        const left = (s.a.x + s.b.x) / 2 < this.x + dx;
        s.jaw = { x0: this.x + dx - 11, x1: this.x + dx - 0.5, ox: left ? -out : out, oy: 0, meet: null };
      }
      this.spikes[i0].jaw.meet = { x: this.x + dx, y: this.y + dy };
      return this;
    }
    // Merkt die Punkte ab hier als Looping (für Haftung und Darstellung)
    loopFrom(a) {
      this.cur.loops.push([a, this.cur.pts.length - 1]);
      return this;
    }
    saw(dx, dy, rad, amp = 0, w = 0, ph = 0) {
      this.saws.push({ x: this.x + dx, y: this.y + dy, r: rad, amp, w, ph });
      return this;
    }
    // Edelsteine entlang der Flugbahn eines Sprungs mit Tempo v
    arc(slope, v, g, n, lift = 0) {
      const a = Math.atan(slope);
      const vx = v * Math.cos(a);
      const vy = v * Math.sin(a);
      for (let i = 0; i < n; i++) {
        const t = ((0.35 + (0.9 * i) / n) * 2 * vy) / g;
        this.gems.push({ x: this.x + vx * t, y: this.y + CG + vy * t - (g * t * t) / 2 + lift });
      }
      return this;
    }
    row(dx, n) {
      for (let i = 0; i < n; i++) this.gems.push({ x: this.x + dx + i * 1.8, y: this.y + 0.9 });
      return this;
    }
    cut() {
      const c = this.cur;
      const p = c.pts;
      let s = 0;
      p.forEach((q, i) => {
        if (i) s += Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y);
        q.s = s;
      });
      let h = 0;
      for (let i = 0; i < p.length; i++) {
        const a = p[Math.max(0, i - 1)];
        const b = p[Math.min(p.length - 1, i + 1)];
        h += wrap(Math.atan2(b.y - a.y, b.x - a.x) - h);
        p[i].h = h;
      }
      for (let i = 0; i < p.length; i++) {
        const a = p[Math.max(0, i - 2)];
        const b = p[Math.min(p.length - 1, i + 2)];
        p[i].k = (b.h - a.h) / (b.s - a.s);
      }
      c.len = s;
      c.x0 = Math.min(...p.map((q) => q.x));
      c.x1 = Math.max(...p.map((q) => q.x));
      // Lage und Tempo beweglicher Stücke
      c.ang = c.dx = c.dy = c.va = c.vx = c.vy = 0;
      c.px = c.py = 0;
      c.mt = -1; // Zeit seit Auslösung
      c.touched = -1;
      c.off = c.gone = false;
      c.posed = false; // Lage weicht von der gebauten ab
      if (c.ghost) c.off = true; // zweite Stellung einer Weiche
      const m = c.mv;
      if (m) {
        const e = p[p.length - 1];
        const u = m.pivot === undefined ? 0.5 : m.pivot;
        c.px = p[0].x + (e.x - p[0].x) * u;
        c.py = p[0].y + (e.y - p[0].y) * u;
        if (m.type === 'gear') {
          c.px = p[0].x;
          c.py = p[0].y + m.r;
          c.posed = true;
        }
        if (m.type === 'gate') {
          [c.px, c.py] = [m.cx, m.cy];
          c.posed = true;
          c.u = 0;
        }
        if (m.type === 'turn') {
          if (m.cx !== undefined) [c.px, c.py] = [m.cx, m.cy];
          c.posed = true;
          c.u = c.u0 = c.du = 0; // Fortschritt der Drehung
          c.from = -1; // wo das Motorrad aufgesetzt hat
          const e = Math.cos(m.turn);
          const f = Math.sin(m.turn);
          for (const q of p) {
            const x = c.px + (q.x - c.px) * e - (q.y - c.py) * f + (m.tx || 0);
            c.x0 = Math.min(c.x0, x);
            c.x1 = Math.max(c.x1, x);
          }
        }
        if (m.type === 'flap') {
          c.off = c.posed = true;
          c.ang = m.from;
        }
        if (m.type === 'see' || m.type === 'scale') {
          c.posed = true;
          c.ang = m.rest;
        }
        if (m.type === 'slide' || m.type === 'lift' || m.type === 'kick') c.posed = true;
      }
      this.strips.push(c);
      this.cur = null;
      return this;
    }
  }

  // Höhe des Mittelpunkts dx hinter der Kante, nach einem Absprung mit Tempo v
  const flight = (dx, slope, v, g) => CG + slope * dx - (g * dx * dx * (1 + slope * slope)) / (2 * v * v);
  // So weit fliegt, wer mit Tempo v über eine Rampe springt.
  const reach = (q, slope, drop, v = q.vmax + 1) => {
    const a = Math.atan(slope);
    const vy = v * Math.sin(a);
    return (v * Math.cos(a) * (vy + Math.sqrt(vy * vy + 2 * q.gravity * drop))) / q.gravity;
  };

  // Absprung auf eine bewegliche Plattform, danach tiefer auf festen Grund.
  // Je schwerer, desto kürzer ist sie und desto weiter bewegt sie sich.
  function platform(p, r, d, q, mv, amp) {
    const h = 2.2 + r() * 0.6;
    p.flat(16).ramp(h * 3.6, h).arc(0.55, q.vmax * 0.93, q.gravity, 3).cut();
    const drop = 2.2 + amp;
    const far = reach(q, 0.55, drop);
    const g = far * (0.5 + 0.08 * d);
    p.move(g, -drop).set({ slab: true, mv }).flat(far * (1.12 - 0.12 * d) - g).cut();
    p.move(5 + d * 4, -2 - amp).runout(10, 2).flat(16).cut();
  }

  // Teile für buildRide. T = wie weit sich die Richtung insgesamt dreht.
  // segs: [Länge, Richtungsänderung]. turn: Anteil, den das Drehen übernimmt.
  // hub: Drehpunkt, entweder Mittelpunkt von Stück i ('c1') oder Anteil an der Länge.
  const SHAPES = {
    // Trampolin, Kanone, Aufzug, Pendelarm, brechender Bogen
    tramp: () => ({ segs: [[4.5, 0], [4.5, 0]], bounce: true }),
    kanone: (T, R) => ({ segs: [[4, 0], [(R || 9) * T, T], [5, 0]], shot: 25 }),
    aufzug: (T, R) => ({ turn: 0, hub: 0.5, tx: 2, ty: R || 7, segs: [[13, -0.0001], [8 * T, T]] }),
    fallbrett: (T, R) => ({ turn: 0, hub: 0.5, tx: 2, ty: -(R || 8), segs: [[13, -0.0001], [8 * T, T]] }),
    pendel: (T, R) => ({ turn: T, hub: 0.5, arm: R || 11, segs: [[21, 0]] }),
    bruchbogen: (T, R) => ({ plates: true, segs: [[3.5, 0], [(R || 17) * T, T]] }),
    abhang: (T, R) => ({ block: true, segs: [[8, 0], [(R || 15) * T, T], [20, 0]] }),
    // feste Bögen
    bogen: (T, R) => ({ segs: [[3.5, 0], [(R || 9) * T, T]] }),
    mulde: (T, R) => ({ segs: [[3, 0], [(R || 14) * T, T]] }),
    steilbogen: (T, R) => ({ segs: [[4, 0], [(R || 7.5) * T, T], [1.5, 0]] }),
    knick: (T) => ({ segs: [[5, 0], [4 * T, T / 2], [4.5, 0], [4 * T, T / 2], [2, 0]] }),
    schwung: (T) => ({ segs: [[4, 0], [5 * T, T * 0.6], [7, 0], [4 * T, T * 0.4]] }),
    doppelbogen: (T) => ({ segs: [[3, 0], [8, 1], [9.5, -0.7], [8 * (T - 0.3), T - 0.3]] }),
    // Drehteile
    schale: (T, R) => ({ turn: 0.55, hub: 'c1', segs: [[4.5, 0], [(R || 12) * (T - 0.55), T - 0.55], [3, 0]] }),
    wanne: (T, R) => ({ turn: 0.75, hub: 'c1', segs: [[6, 0], [(R || 15) * (T - 0.75), T - 0.75], [7, 0]] }),
    wiege: (T, R) => ({ turn: 0.55, hub: 0.5, segs: [[4, 0], [(R || 10) * (T - 0.55), T - 0.55], [3, 0]] }),
    balken: (T) => ({ turn: T, hub: 0.55, segs: [[23, 0]] }),
    haken: (T, R) => ({ turn: 0.5, hub: 0.2, segs: [[11, 0], [(R || 6) * (T - 0.5), T - 0.5]] }),
    loeffel: (T, R) => ({ turn: 0.5, hub: 0.8, segs: [[3.5, 0], [(R || 6.5) * (T - 0.5), T - 0.5], [8, 0]] }),
    winkel: (T) => ({ turn: 0.6, hub: 0.5, segs: [[8, 0], [3.5 * (T - 0.6), T - 0.6], [8, 0]] }),
    welle: (T) => ({ turn: 0.55, hub: 0.5, segs: [[3, 0], [7, 0.65], [13, -0.45], [8 * (T - 0.75), T - 0.75]] }),
    schnecke: (T) => ({ turn: 0.6, hub: 'c2', segs: [[3, 0], [14 * (T - 0.6) * 0.45, (T - 0.6) * 0.45], [6 * (T - 0.6) * 0.55, (T - 0.6) * 0.55], [5, 0]] }),
    halbrad: (T, R) => ({ turn: 0.85, hub: 'c1', segs: [[5, 0], [(R || 14) * (T - 0.85), T - 0.85], [8, 0]] }),
    sichel: (T, R) => ({ turn: 0.7, hub: 'c1', segs: [[4, 0], [(R || 9.5) * (T - 0.7), T - 0.7], [3, 0]] }),
    senke: (T, R) => ({ turn: -0.4, hub: 'c1', segs: [[3, 0], [(R || 9) * (T + 0.4), T + 0.4]] }),
    // Die Öffnung ist gut ein Drittel des Rads, damit man bequem hineinfliegt.
    rad: (T, R) => ({ turn: 2.45, hub: 'c1', loop: true, segs: [[2.5, 0], [(R || 8) * (T + TAU - 2.45), T + TAU - 2.45]] }),
  };

  // Setzt den Stift dorthin, wo ein Bogen beginnen muss, damit das Motorrad t Sekunden
  // nach dem Absprung (Richtung a, Tempo v) fast ohne Winkel aufsetzt. lead = so weit
  // vor dem Aufsetzpunkt, soft = Winkel zur Flugbahn. Liefert die Richtung am Anfang.
  function meet(p, a, v, g, t, lead, soft) {
    const vx = v * Math.cos(a);
    const vy = v * Math.sin(a) - g * t;
    const h = Math.atan2(vy, vx) + soft;
    p.to(
      p.x - Math.sin(a) * CG + vx * t + Math.sin(h) * CG - Math.cos(h) * lead,
      p.y + Math.cos(a) * CG + (v * Math.sin(a) - (g * t) / 2) * t - Math.cos(h) * CG - Math.sin(h) * lead,
    );
    return h;
  }
  // Eckige Räder: n Ecken mit geraden Seiten, innen befahren
  const wheel = (T, n, side) => {
    const B = T + TAU - 2.3;
    const segs = [[2.5, 0]];
    for (let i = 0; i < n; i++) segs.push([(n > 4 ? 4.4 : 4) * (B / n), B / n], ...(i < n - 1 ? [[side, 0]] : []));
    return { turn: 2.3, hub: 'mitte', loop: true, segs };
  };
  Object.assign(SHAPES, {
    // Dreiecke und andere Ecken
    keil: (T) => ({ segs: [[8, 0], [3.6 * T, T], [6.5, 0]] }),
    dreieck: (T) => ({ turn: 0.85, hub: 'ecken', segs: [[8.5, 0], [3.2 * (T - 0.85), T - 0.85], [8.5, 0]] }),
    raddrei: (T) => wheel(T, 3, 8.5),
    radvier: (T) => wheel(T, 4, 6),
    radsechs: (T) => wheel(T, 6, 3.6),
    scherben: (T) => ({ plates: true, segs: [[9, 0], [5 * T, T], [8, 0]] }),
    // Bretter, die an einem Ende hängen oder fahren
    kippbrett: (T) => ({ turn: T, hub: 0.04, segs: [[18, 0]] }),
    wippbrett: (T) => ({ turn: T, hub: 0.9, segs: [[20, 0]] }),
    gleitbrett: (T, R) => ({ turn: 0, hub: 0.5, tx: R || 12, ty: 0.01, segs: [[12, -0.0001], [8 * T, T]] }),
    schraeglift: (T, R) => ({ turn: 0, hub: 0.5, tx: R || 9, ty: 7, segs: [[12, -0.0001], [8 * T, T]] }),
    armbogen: (T, R) => ({ turn: T * 0.55, hub: 0.5, arm: R || 9, segs: [[6, 0], [11 * T * 0.45, T * 0.45], [6, 0]] }),
    // Kanonen auf Drehteil und Aufzug
    drehkanone: (T) => ({ turn: 0.5, hub: 'c1', shot: 25, segs: [[4, 0], [9 * (T - 0.5), T - 0.5], [5, 0]] }),
    liftkanone: (T) => ({ turn: 0, hub: 0.5, tx: 2, ty: 7, shot: 25, segs: [[9, -0.0001], [8 * T, T], [5, 0]] }),
    // Sehr enger und sehr weiter Bogen
    halbmond: (T, R) => ({ segs: [[3, 0], [(R || 5.4) * T, T]] }),
    tal: (T, R) => ({ segs: [[3, 0], [(R || 21) * T, T]] }),
  });

  // Landung 5.5 tiefer nach einem Absprung mit Richtung a
  function landing(p, a, v, g) {
    const vy = v * Math.sin(a);
    const t = (vy + Math.sqrt(vy * vy + 2 * g * 5.5)) / g;
    p.move(Math.max(4, v * Math.cos(a) * t - 7.5), -3).runout(12, 3).flat(22).cut();
  }
  // Später eine Säge an der Flugbahn des letzten Sprungs, mal darüber, mal darunter
  function guard(p, r, d, a, v, g, dx) {
    if (d < 0.3) return;
    const rad = 1 + d * 0.5;
    p.cross(dx, Math.tan(a), v, g, rad, (r() < 0.6 ? 1 : -1) * (rad + 2.4 - d * 0.7), 0, 0);
  }
  // Anfangs hält der Looping das Tempo von selbst, später braucht er Gas.
  const hold = (d) => 15 - Math.max(0, d - 0.2) * 7;
  const line = (p, len, a) => p.curve(len, (t) => [len * Math.cos(a) * t, len * Math.sin(a) * t]);
  const inner = (p, us) => {
    const q = p.cur.pts;
    for (const u of us) {
      const i = Math.round((q.length - 2) * u);
      const l = Math.hypot(q[i + 1].x - q[i].x, q[i + 1].y - q[i].y);
      p.gems.push({ x: q[i].x - (q[i + 1].y - q[i].y) / l, y: q[i].y + (q[i + 1].x - q[i].x) / l });
    }
  };

  // Looping mit gerader Weiche: Der grüne Balken führt in Richtung a hinein, dreht
  // sich um seine Mitte und führt in Richtung b (nach unten) wieder hinaus.
  // shape: Umriss als [Länge, Drehung], zusammen TAU + b - a.
  function gateBar(p, shape, a, b, look, min, mag = 0) {
    const segs = Array.isArray(shape) ? shape : [[shape * (TAU + b - a), TAU + b - a]];
    // Wo endet der Umriss? Daraus folgt, wie weit er vom Drehpunkt weg liegt.
    let h = a;
    let dx = 0;
    let dy = 0;
    for (const [len, turn] of segs) {
      for (let k = 0; k < 40; k++) {
        dx += (Math.cos(h + (turn * (k + 0.5)) / 40) * len) / 40;
        dy += (Math.sin(h + (turn * (k + 0.5)) / 40) * len) / 40;
      }
      h += turn;
    }
    const det = Math.cos(a) * Math.sin(b) - Math.cos(b) * Math.sin(a);
    const l1 = (-dx * Math.sin(b) + dy * Math.cos(b)) / det;
    const l2 = (-dy * Math.cos(a) + dx * Math.sin(a)) / det;
    const half = Math.min(l1, l2, 7) - 1.6;
    const mv = { type: 'gate', turn: b - a, cx: p.x + half * Math.cos(a), cy: p.y + half * Math.sin(a) };
    p.set({ slab: true, arc: true, open: true, look, min, mv });
    line(p, 2 * half, a).cut();
    p.set({ slab: true, arc: true, open: true, min, mag });
    line(p, l1 - half, a);
    h = a;
    for (const [len, turn] of segs) {
      if (turn) p.bend(len / turn, h, h + turn);
      else line(p, len, h);
      h += turn;
    }
    line(p, l2 - half, b).loopFrom(0);
    inner(p, [0.3, 0.45, 0.6]);
    p.cut().set({ slab: true, arc: true, open: true, look, ghost: true, min });
    line(p, 2 * half, b).cut();
  }
  // Umrisse für Loopings, T = gesamte Drehung, a = Richtung am Anfang
  const LOOPS = {
    oval: (T, a) => [[5 * (Math.PI - a), Math.PI - a], [9, 0], [5 * (T - Math.PI + a), T - Math.PI + a]],
    dreieck: (T) => [[3.8 * (T / 3), T / 3], [7, 0], [3.8 * (T / 3), T / 3], [7, 0], [3.8 * (T / 3), T / 3]],
    tropfen: (T) => [[11 * 0.4, 0.4], [7 * (T - 0.8), T - 0.8], [11 * 0.4, 0.4]],
    wabe: (T) => Array.from({ length: 9 }, (_, i) => (i % 2 ? [3.4, 0] : [3.6 * (T / 5), T / 5])),
  };
  // Looping mit gebogener Weiche: Das grüne Bodenstück gleitet auf dem Kreis zurück.
  // Hinein in Richtung a, hinaus in Richtung b, w = Länge des Stücks als Winkel.
  // Abgesprungen wird direkt vom Ende des grünen Stücks, exit = Tempo dabei.
  function gateArc(p, R, a, b, w, look, min, exit) {
    const mv = { type: 'gate', turn: b - w - a, cx: p.x - R * Math.sin(a), cy: p.y + R * Math.cos(a) };
    p.set({ slab: true, arc: true, open: true, look, min, mv }).bend(R, a, a + w).cut();
    p.set({ slab: true, arc: true, open: true, min }).bend(R, a + w, TAU + b - w).loopFrom(0);
    inner(p, [0.25, 0.42, 0.6]);
    p.cut().set({ slab: true, arc: true, open: true, look, ghost: true, min, ...exit }).bend(R, b - w, b).cut();
  }

  // Große Wippen: halbe Länge, wie schnell sie kippen (Bogenmaß je Sekunde ganz außen)
  // und Neigung und Tempo beim Absprung, auf die der nächste Teil ausgelegt ist
  const SCALES = {
    k: { L: 9.5, w: 1.35, out: 0.5, v: 16.1 },
    m: { L: 11.5, w: 1.2, out: 0.52, v: 17 },
    g: { L: 14.5, w: 1, out: 0.52, v: 17 },
  };
  const RAMP = 0.5; // ab hier kippt sie nur noch gemächlich weiter, damit man die Neigung einstellen kann
  const SLIP = 0.95; // steiler hält sich das Motorrad hinten nicht mehr auf der Wippe
  const GRIP = 0.45; // so steil bergab halten die Bremsen noch voll, danach rutscht es nach vorn ab
  // Legt eine Wippe so hin, dass das Motorrad bei (x, y) auf ihrer linken Seite aufsetzt.
  // Zuerst hängt sie nach rechts. Links wird sie zur Rampe, je länger, desto steiler, ohne Anschlag.
  function scale(p, size, x, y, lead, d, r) {
    const { L, w, out } = SCALES[size];
    const rest = -0.16 - d * 0.06;
    const cx = x + (L - lead) * Math.cos(rest);
    const cy = y + (L - lead) * Math.sin(rest);
    p.to(cx - L, cy);
    p.set({ slab: true, arc: true, open: true, look: 'wippe', cap: 17, brake: 26, mv: { type: 'scale', rest, w, pivot: 0.5 } });
    p.flat(2 * L).cut();
    p.gems.push({ x: cx - L * 0.7, y: cy + 0.9 }, { x: cx + L * 0.6, y: cy + L * 0.6 * Math.sin(out) + 1 });
    return p.to(cx + L * Math.cos(out), cy + L * Math.sin(out)) && out;
  }

  // Dreieckige Hügel: gerade hinauf, scharfe Spitze, gerade hinunter
  function peaks(p, n, h, w) {
    for (let i = 0; i < n; i++) p.curve(w, (t) => [w * t, h * t]).curve(w, (t) => [w * t, -h * t]).flat(2.5);
  }
  // Auffahrten. Jede endet an einer Kante und liefert [Richtung, Tempo].
  const ways = {
    rampe: (p, o) => (p.flat(10).cut().set(o).flat(10).bend(9, 0, 0.85).cut(), [0.85]),
    steil: (p, o) => (p.flat(10).cut().set(o).flat(10).bend(9, 0, 1.05).cut(), [1.05]),
    flach: (p, o) => (p.flat(10).cut().set(o).flat(10).bend(9, 0, 0.5).cut(), [0.5]),
    kante: (p, o) => (p.flat(10).cut().set(o).flat(10).cut(), [0]),
    turbo: (p) => (p.flat(14).cut().set({ boost: 25 }).flat(6).bend(15, 0, 0.6).cut(), [0.6, 25]),
    looping(p, o, d, r, spec) {
      const a = 1.2;
      const b = -0.38;
      p.flat(14).cut().set({ boost: 21, min: 16 }).flat(3).bend(8, 0, a).cut();
      gateBar(p, LOOPS[spec.shape](TAU + b - a, a), a, b, spec.look, 15, 30);
      p.set({ ...o, slab: true, arc: true, open: true }).bend(9, b, 0.7).cut();
      return [0.7];
    },
    waage(p, o, d, r, spec) {
      let { v } = SCALES[spec.shape[0]];
      p.view = 40;
      p.flat(12).cut().set({ cap: 13 }).flat(9).cut();
      let a = scale(p, spec.shape[0], p.x + 3, p.y - 0.6, 2.4, d, r);
      for (const size of [...spec.shape].slice(1)) {
        // Gut eingestellt landet man auf der linken Hälfte der nächsten Wippe.
        const vx = v * Math.cos(a);
        const vy = v * Math.sin(a);
        const t = (vy + 0.42 * vx) / 15;
        for (const u of [0.3, 0.6]) p.gems.push({ x: p.x + vx * t * u, y: p.y + CG + vy * t * u - 7.5 * (t * u) ** 2 });
        if (d > 0.4) guard(p, r, d, a, v, 15, vx * t * 0.5);
        a = scale(p, size, p.x + vx * t, p.y + vy * t - 7.5 * t * t, 3.4 - d * 0.6, d, r);
        v = SCALES[size].v;
      }
      p.view = p.x - p.strips[0].pts[0].x;
      return [a, v];
    },
    jagd(p, o, d, r) {
      // Hügelstraße mit einer großen Säge im Nacken: wer trödelt, wird eingeholt.
      p.flat(16);
      for (let i = 0; i < 3; i++) p.hill(20 + r() * 6, 1 + r() * 0.8).flat(3);
      const rad = 2.3;
      const pts = p.cur.pts.map((q) => ({ x: q.x, y: q.y + rad }));
      p.hunts.push({ from: p.cur.pts[0].x + 11, pts: pts.slice(8), r: rad, v: 15.2 + d * 1.6 });
      p.cut();
      return ways.rampe(p, o);
    },
    hoehle(p, o, d) {
      // Buckel unter einer Stacheldecke: zu schnell heißt abheben.
      p.view = 60;
      p.flat(22).cut().set({ cap: 20 });
      const n = 3 + Math.round(d);
      const y = 1.9 + CG + 1.05 + 1.35 - Math.min(0.4, d * 0.55);
      for (let i = 0; i < n; i++) p.jaws(7 + i * 14, y, 4.8, 4.6);
      for (let i = 0; i < n; i++) p.hill(14, 1.9);
      p.cut();
      return ways.rampe(p, o);
    },
    pyramiden(p, o, d, r) {
      // Dreieckige Hügel mit scharfer Spitze
      p.flat(12).cut().set({ cap: 16.5, min: 14 });
      peaks(p, 3 + Math.round(d), 1.7 + r() * 0.5, 6 + r());
      p.flat(5).cut();
      return ways.rampe(p, o);
    },
    schanze(p, o, d, r) {
      // Erst tief hinunter, dann über eine Schanze hinaus
      const h = 5 + r() * 3;
      p.flat(10).cut().set({ cap: 17 }).curve(h * 3.4, (t) => [h * 3.4 * t, (-h * (1 - Math.cos(Math.PI * t))) / 2]).cut();
      p.set(o).flat(5).bend(11, 0, 0.92).cut();
      return [0.92];
    },
    klappen(p, o, d, r) {
      p.flat(12).cut();
      for (let i = 0; i < 3 + Math.round(d); i++) p.set({ slab: true, mv: { type: 'flap', from: i % 2 ? 1.5 : -1.5, pivot: 0, dur: 0.9 } }).flat(7 + r() * 2).cut();
      return ways.rampe(p, o);
    },
    kipp(p, o, d, r, spec) {
      // Lange grüne Bahn, die mit dem Motorrad zur Rampe kippt
      const end = 0.62;
      const len = 19 + r() * 3;
      p.flat(16).cut();
      const { x, y } = p;
      p.set({ slab: true, arc: true, open: true, look: spec.look, ...o, mv: { type: 'turn', turn: end, cx: x, cy: y } }).flat(len).cut();
      p.to(x + len * Math.cos(end), y + len * Math.sin(end));
      return [end];
    },
    huepfer(p, o, d, r) {
      // Zwei kleine Sprünge zum Anlauf
      p.flat(10).cut();
      for (let i = 0; i < 2; i++) p.set(o).flat(4).ramp(6, 1.6).cut().move(8 + r() * 2, -2.2).set(o).flat(12).cut();
      return ways.flach(p, o);
    },
    grube(p, o, d, r) {
      // Kurze Säulen über einer Grube voller Stacheln
      p.flat(16).cut();
      const y = p.y - 6.5;
      const x = p.x;
      const n = 4 + Math.round(d * 2);
      for (let i = 0; i < n; i++) p.move(3.4 + d * 0.6, -0.7).set({ slab: true }).flat(5.2 - d * 0.6).cut();
      const to = p.x;
      p.move(3.2, -0.9);
      p.wall(x + 1 - p.x, y - p.y, to - x, 0, 0, 1);
      p.flat(6).cut();
      return ways.rampe(p, o);
    },
    dreisprung(p, o, d, r) {
      // Schwebende Keile, von einem zum nächsten
      p.flat(10).cut().set(o).flat(10).ramp(4.5, 1.125).cut();
      for (let i = 0; i < 2 + Math.round(r() * 0.6 + d * 0.6); i++) {
        p.arc(0.5, 16.3, 15, 2).move(12.6, -1.5).set({ slab: true, arc: true, look: 'dreieck', ...o }).flat(5).ramp(4.5, 1.125).cut();
      }
      p.arc(0.5, 16.3, 15, 2).move(12, -2.4).set(o).flat(14).cut();
      return ways.steil(p, o);
    },
    saegengasse(p, o, d, r) {
      // Unter einer Reihe von Sägen hindurch: am Boden bleiben
      p.flat(16).cut().set({ cap: 18 });
      const n = 4 + Math.round(d * 2);
      for (let i = 0; i < n; i++) p.saws.push({ x: p.x + 5 + i * 6.5, y: p.y + 4.6, r: 1.5, amp: i % 2 ? 0.5 : -0.5, w: 2.2, ph: 0 });
      p.flat(n * 6.5 + 6).cut();
      return ways.rampe(p, o);
    },
    wellen(p, o, d, r) {
      p.flat(8);
      for (let i = 0; i < 4; i++) p.hill(13 + r() * 4, 1.6 + r() * 0.8);
      p.cut();
      return ways.rampe(p, o);
    },
    bruch(p, o, d, r) {
      p.flat(12).cut();
      const n = 6 + Math.round(r() * 2 + d * 3);
      for (let i = 0; i < n; i++) {
        p.set({ slab: true, plate: true, pace: 13 }).flat(3.25).cut();
      }
      return ways.rampe(p, o);
    },
    saeulen(p, o, d, r) {
      // Felssäulen, über die man mit Schwung hinwegrollt
      p.flat(16).cut();
      const n = 4 + Math.round(r() + d * 2);
      for (let i = 0; i < n; i++) p.move(3.2 + d, -0.7 - r() * 0.3).flat(5.5 - d).cut();
      p.move(3.2, -0.9).flat(6).cut();
      return ways.rampe(p, o);
    },
  };

  // Hindernisse an der Flugbahn at(0..1): ^ Stacheltor, * Säge oben und unten,
  // @ zwei kreisende Sägen, = Stachelwände, die sich hinter einem schließen
  function hazard(p, kind, at, d) {
    const m = at(0.5);
    if (kind === '^') {
      const half = 3.6 - d * 0.7;
      p.wall(m.x - p.x, m.y + half - p.y, 0, 6, -1, 0).wall(m.x - p.x, m.y - half - p.y, 0, -6, -1, 0);
    } else if (kind === '*') {
      const rad = 1.3 + d * 0.3;
      for (const e of [-1, 1]) p.saws.push({ x: m.x, y: m.y + e * (rad + 3 - d * 0.5), r: rad, amp: 0, w: 0, ph: 0 });
    } else if (kind === '@') {
      for (const k of [0, Math.PI]) p.saws.push({ x: m.x, y: m.y, r: 1.1 + d * 0.2, amp: 0, orb: 4.8, w: 1.6, ph: Math.PI / 2 + k });
    } else {
      const half = 3.5 - d * 0.4;
      for (let u = 0.32; u < 0.74; u += 0.07) {
        for (const e of [-1, 1]) {
          const a = at(u);
          const b = at(u + 0.06);
          const l = Math.hypot(b.x - a.x, b.y - a.y);
          const nx = (e * (b.y - a.y)) / l;
          const ny = (-e * (b.x - a.x)) / l;
          const off = (q) => ({ x: q.x - nx * half, y: q.y - ny * half });
          p.spikes.push({ a: off(a), b: off(b), nx, ny, jaw: { x0: b.x + 2, x1: b.x + 6.5, ox: 0, oy: 0, tx: nx * (half - 0.7), ty: ny * (half - 0.7), meet: null } });
        }
      }
    }
  }

  // Baut eine Kette aus Teilen. Jedes liegt genau dort, wo das Motorrad nach dem
  // vorigen ankommt.
  function buildRide(p, r, d, q, spec) {
    const { v } = spec;
    // Später ist etwas mehr Tempo möglich, als gut ist.
    const o = { cap: v + 0.3 + Math.max(0, d - 0.25) * (0.1 + r() * 0.5), min: v - 0.5 };
    const [a0, v0 = v - 0.25] = ways[spec.from](p, o, d, r, spec);
    let a = a0;
    let vx = v0 * Math.cos(a);
    let vy = v0 * Math.sin(a);
    let from = null; // Abflugpunkt nach einem Trampolin
    let g = q.gravity;
    // Mittelpunkt des Motorrads t Sekunden nach dem Absprung
    const fly = (t) => ({
      x: (from ? from.x : p.x - Math.sin(a) * CG) + vx * t,
      y: (from ? from.y : p.y + Math.cos(a) * CG) + vy * t - (g * t * t) / 2,
    });
    const trim = 1 - 0.12 * Math.max(0, d - 0.3);
    const place = (part) => {
      g = q.gravity * (part.float ? 0.42 : 1);
      const dive = part.dive + (r() - 0.5) * 0.06;
      const t = (vy + Math.tan(dive) * vx) / g;
      const s = SHAPES[part.kind](part.out + dive - 0.24, part.rad);
      const h0 = s.bounce ? 0 : 0.24 - dive; // etwas flacher als der Flug, damit man sanft aufsetzt
      const c = fly(t);
      if (part.float) p.zones.push({ x0: fly(0).x + 0.6, x1: c.x - 0.5, y: fly(t / 2).y, g: 0.42 });
      for (let i = 1; i <= 3; i++) p.gems.push(fly((t * i) / 4));
      if (part.air) hazard(p, part.air, (u) => fly(t * u), d);
      else if (d > 0.35 && r() < 0.1 + d * 0.65) {
        // Säge neben der Flugbahn, feststehend
        const m = fly(t * 0.5);
        const rad = 1 + d * 0.4;
        p.saws.push({ x: m.x, y: m.y + (r() < 0.6 ? 1 : -1) * (rad + 2.7 - d * 0.5), r: rad, amp: 0, w: 0, ph: 0 });
      }
      const lead = s.bounce ? 4.5 : s.block ? 6.4 : 2.6;
      const start = { x: c.x + Math.sin(h0) * CG - Math.cos(h0) * lead, y: c.y - Math.cos(h0) * CG - Math.sin(h0) * lead };
      // Umriss aus Geraden und Kreisbögen
      const pts = [{ x: 0, y: 0 }];
      let h = h0;
      let hub = null;
      const joints = [];
      s.segs.forEach(([len, turn], i) => {
        const l = i === 0 || s.block ? len : len * trim;
        const e0 = pts[pts.length - 1];
        joints.push(pts.length - 1);
        if (s.hub === 'c' + i) hub = { x: e0.x - (Math.sin(h) * l) / turn, y: e0.y + (Math.cos(h) * l) / turn };
        const n = Math.max(2, Math.ceil(l / STEP));
        for (let k = 1; k <= n; k++) {
          const u = h + (turn * (k - 0.5)) / n;
          const e = pts[pts.length - 1];
          pts.push({ x: e.x + (Math.cos(u) * l) / n, y: e.y + (Math.sin(u) * l) / n });
        }
        h += turn;
      });
      const N = pts.length - 1;
      if (s.hub === 'mitte') hub = { x: pts.reduce((z, e) => z + e.x, 0) / (N + 1), y: pts.reduce((z, e) => z + e.y, 0) / (N + 1) };
      if (s.hub === 'ecken') {
        // Schwerpunkt des Dreiecks, dessen zwei Seiten die Bahn sind
        const e = pts[joints[1]];
        hub = { x: (e.x + pts[N].x) / 3, y: (e.y + pts[N].y) / 3 };
      }
      if (typeof s.hub === 'number') hub = { ...pts[Math.round(N * s.hub)] };
      if (s.arm) {
        hub.x -= Math.sin(h0) * s.arm;
        hub.y += Math.cos(h0) * s.arm;
      }
      p.to(start.x, start.y);
      const lay = (i0, i1) => p.curve((i1 - i0) * STEP, (u) => {
        const e = pts[i0 + Math.round(u * (i1 - i0))];
        return [e.x - pts[i0].x, e.y - pts[i0].y];
      });
      const base = { slab: true, arc: true, open: true, look: part.look, ...o };
      if (s.block) {
        lay(0, N).cut();
        a = 0;
        return;
      }
      if (s.plates) {
        // Der Bogen besteht aus Platten, die hinter dem Motorrad wegbrechen.
        const n = Math.round(N / 12);
        for (let i = 0; i < n; i++) {
          p.set({ slab: true, open: true, plate: true, pace: 12, run: start.x, ...o });
          lay(Math.round((N * i) / n), Math.round((N * (i + 1)) / n)).cut();
        }
      } else {
        const mv = hub && { type: 'turn', turn: s.turn, cx: start.x + hub.x, cy: start.y + hub.y, tx: s.tx || 0, ty: s.ty || 0 };
        if (s.bounce) p.set({ ...base, look: 'feder', bounce: [part.rad || 12, part.out > 0.9 ? 17 : 14] });
        else p.set({ ...base, mv: mv || undefined, shot: s.shot, look: s.shot ? 'rohr' : s.arm ? 'seil' : part.look });
        lay(0, N);
        if (s.loop) p.loopFrom(joints[1]);
        p.cut();
        if (mv) {
          // Weiter geht es von der Endlage aus
          const x = p.x - mv.cx;
          const y = p.y - mv.cy;
          p.to(mv.cx + x * Math.cos(s.turn) - y * Math.sin(s.turn) + mv.tx, mv.cy + x * Math.sin(s.turn) + y * Math.cos(s.turn) + mv.ty);
          h += s.turn;
        }
      }
      a = wrap(h);
      from = null;
      vx = (s.shot || v - 0.25) * Math.cos(a);
      vy = (s.shot || v - 0.25) * Math.sin(a);
      if (s.bounce) {
        from = c;
        vx = part.rad || 12;
        vy = part.out > 0.9 ? 17 : 14;
      }
    };
    spec.parts.forEach(place);
    g = q.gravity;
    for (let i = 1; i <= 3; i++) p.gems.push(fly(i * 0.35));
    if (spec.end === 'gipfel') place({ kind: 'abhang', out: 0, dive: 1, look: '', rad: 0 });
    else if (spec.end === 'fall') place({ kind: 'abhang', out: 0, dive: 1.12, look: '', rad: 22 });
    else {
      // Landung 5.5 tiefer, als Straße, Bruchplatten oder Treppe
      const c = fly((vy + Math.sqrt(vy * vy + 2 * g * 5.5)) / g);
      const y = c.y - CG;
      if (spec.end === 'bruch') {
        p.to(c.x - 7, y);
        for (let i = 0; i < 8; i++) p.set({ slab: true, open: true, plate: true, pace: 11 }).flat(3.25).cut();
        p.flat(22).cut();
      } else if (spec.end === 'treppe') {
        p.to(c.x - 7, y);
        for (let i = 0; i < 4; i++) p.flat(i ? 8 : 15).cut().move(2.4, -1.8);
        p.runout(8, 1).flat(20).cut();
      } else {
        p.to(Math.max(p.x + 3, c.x - 7.5), y + 2.5).runout(12, 3);
        if (spec.end === 'pyramiden') {
          p.flat(14).cut().set({ cap: 16.5 });
          peaks(p, 2 + Math.round(d), 1.8, 6.5);
          p.flat(16).cut();
        } else if (spec.end === 'inseln') {
          p.flat(16).cut();
          for (let i = 0; i < 4; i++) p.move(3.2 + d * 0.6, -0.8).set({ slab: true }).flat(5.6 - d * 0.6).cut();
          p.move(3.2, -0.9).flat(18).cut();
        } else if (spec.end === 'klappen') {
          p.flat(14).cut();
          for (let i = 0; i < 3; i++) p.set({ slab: true, mv: { type: 'flap', from: i % 2 ? 1.5 : -1.5, pivot: 0, dur: 0.9 } }).flat(8).cut();
          p.flat(14).cut();
        } else if (spec.end === 'rutsche') {
          p.flat(8).curve(26, (t) => [26 * t, -4.5 * (1 - Math.cos(Math.PI * t))]).flat(16).cut();
        } else p.flat(22).cut();
      }
    }
  }

  const PIECES = {
    start(p) {
      p.flat(30).cut();
    },
    huegel(p, r, d, q) {
      p.flat(6);
      if (r() < 0.65) p.hill(22 + r() * 6, 1.5 + r());
      const h = 2.6 + r() * 1.4;
      const k = 2.9 + r() * 0.5;
      const drop = 3 + r() * 2 + r() * d * 8;
      p.flat(4).ramp(h * k, h).arc(2 / k, q.vmax * 0.95, q.gravity, 3, 0.4).cut();
      p.move(0, -drop).runout(10, 2).flat(reach(q, 2 / k, drop) * 0.85 - 10).cut();
    },
    luecke(p, r, d, q) {
      const h = 2 + r() * 0.6;
      const w = 12 + r() * 4 + d * 5;
      const drop = 1 + r() * 2;
      // Später steht eine Säge an der Flugbahn: mal muss man schnell, mal langsamer sein.
      const saw = d > 0.3;
      const slow = saw && w < 17.5 && r() < 0.25 + d * 0.3;
      if (saw) p.view = 44;
      p.flat(saw ? 34 : 16).ramp(h * 3.6, h).arc(0.55, q.vmax * (slow ? 0.8 : 0.95), q.gravity, 4).cut();
      const rad = 1.1 + d * 0.4;
      if (saw) p.cross(13, 0.55, q.vmax, q.gravity, rad, slow ? 0.9 : r() < 0.6 ? -rad - 1.5 : rad + 1.4, 5, 1.2 + d * 0.4);
      p.move(w, -drop).runout(10, 2);
      p.flat(Math.max(14, reach(q, 0.55, drop) * 0.85 - w - 10)).cut();
    },
    looping(p, r, d, q) {
      // Offener Looping in der Luft. Wo sich Hin- und Rückweg kreuzen würden, ist
      // keine Bahn: durch die Lücke hinein, herum, durch dieselbe Lücke hinaus.
      const R = 4.6 + r() * 0.6;
      const up = 1.25; // Richtung hinein
      const down = TAU - 0.52; // Richtung hinaus
      const gap = 3.5 + d * 0.3;
      p.flat(16).cut();
      const v = 24 - d * 3;
      p.set({ boost: v, cap: v }).flat(3).bend(6.5, 0, up).curve(1.5, (t) => [1.5 * Math.cos(up) * t, 1.5 * Math.sin(up) * t]).cut();
      const long = R * 1.226 - gap; // gerade Stücke bis kurz vor die Kreuzung
      const line = (a) => p.curve(long, (t) => [long * Math.cos(a) * t, long * Math.sin(a) * t]);
      // Der Einflug liegt auf der Flugbahn, die Bahn legt sich von rechts an die Räder.
      const h = meet(p, up, v, q.gravity, (2 * gap + 1.5) / v, 2.4, 0.13);
      p.set({ slab: true, arc: true, open: true });
      line(h).bend(R, h, down).loopFrom(0);
      const n = p.cur.pts.length;
      for (const u of [0.3, 0.42, 0.54, 0.66]) {
        const e = p.cur.pts[Math.round(n * u)];
        const o = p.cur.pts[Math.round(n * u) + 1];
        const l = Math.hypot(o.x - e.x, o.y - e.y);
        p.gems.push({ x: e.x - (o.y - e.y) / l, y: e.y + (o.x - e.x) / l });
      }
      p.cut();
      // Das letzte Stück gibt immer dasselbe Tempo mit, deshalb passt der nächste Bogen genau.
      const w = 18;
      p.set({ slab: true, arc: true, open: true, min: w - 0.5, cap: w + 0.5 });
      line(down).loopFrom(0).cut();
      const e = meet(p, down - TAU, w, q.gravity, 0.62, 3.4, 0.16);
      p.set({ slab: true, arc: true, open: true }).curve(4.5, (t) => [4.5 * Math.cos(e) * t, 4.5 * Math.sin(e) * t]).bend(11, e, 0.55).cut();
      p.move(11 + d * 3, -4).runout(12, 3).flat(24).cut();
    },
    klappe(p, r, d) {
      // Die Straße klappt Stück für Stück vor dem Fahrer auf.
      const n = 4 + Math.round(r() + d * 2);
      p.flat(12).cut();
      for (let i = 0; i < n; i++) {
        const from = i % 2 ? 1.5 : -1.5;
        p.set({ slab: true, mv: { type: 'flap', from, pivot: 0, dur: 0.9 } });
        p.flat(8).cut();
      }
      p.flat(16).cut();
    },
    platte(p, r, d) {
      // Nur mit Vollgas: Die Platten brechen direkt hinter dem Motorrad weg.
      const n = 8 + Math.round(r() * 2 + d * 6);
      p.view = 24;
      p.flat(24).cut();
      p.row(4, 3 + Math.round(d * 3));
      for (let i = 0; i < n; i++) p.set({ slab: true, plate: true }).flat(3.25).cut();
      p.flat(16).cut();
    },
    katapult(p, r, d, q) {
      // Schleudert das Motorrad in eine langsame Drehung. Wer nichts tut,
      // landet auf dem Dach, wer hält, vollendet den Salto.
      p.flat(16).cut();
      p.set({ slab: true, mv: { type: 'kick', pivot: 0, vy: 13, spin: 1.9 } }).flat(5).cut();
      p.arc(0.8, 21, q.gravity, 4);
      p.move(12 + d * 3, -3).runout(10, 2).flat(18).cut();
    },
    insel(p, r, d, q) {
      // Mit Vollgas fliegt man über die Insel hinweg. Vorher Gas wegnehmen.
      const h = 2.4;
      const near = reach(q, 0.55, 2.5, q.vmax - 1);
      const land = reach(q, 0.55, 6.5, q.vmax - 0.5) + 6.5;
      p.view = 34;
      p.flat(24).ramp(h * 3.6, h).arc(0.55, q.vmax * 0.74, q.gravity, 3).cut();
      const len = near * (0.6 - d * 0.1);
      p.move(near * 0.42, -2.5).flat(len - 6).ramp(6, 1.8).cut();
      p.move(land - near * 0.42 - len, -5.8).runout(10, 2).flat(18).cut();
    },
    klapprampe(p, r, d, q) {
      const h = 3 + r();
      const w = 13 + r() * 4 + d * 4;
      p.flat(16).cut();
      p.set({ slab: true, mv: { type: 'flap', from: -1.3, pivot: 0, dur: 0.9 } });
      p.ramp(h * 3.2, h).cut();
      p.move(w, -2).runout(10, 2).flat(reach(q, 0.62, 2) * 0.85 - w - 10).cut();
    },
    lift(p, r, d, q) {
      platform(p, r, d, q, { type: 'lift', amp: 1.6 + d, w: 1.5 + r() * 0.6, ph: r() * TAU }, 1.6 + d);
    },
    gleiter(p, r, d, q) {
      platform(p, r, d, q, { type: 'slide', amp: 2.5 + d, w: 1.3 + r() * 0.6, ph: r() * TAU }, 0);
    },
    wender(p, r, d, q) {
      // Das Brett liegt schräg und dreht sich unter dem Motorrad nach oben.
      buildRide(p, r, d, q, { from: 'flach', v: 16.5, parts: [
        { kind: 'balken', out: 0.5, look: 'gewicht', rad: 0, dive: 0.7 },
        { kind: 'balken', out: 0.55, look: 'gewicht', rad: 0, dive: 0.75 },
      ] });
    },
    wippe(p, r, d, q) {
      const L = 8;
      const a = 0.2 + r() * 0.05;
      p.flat(16).cut();
      p.move(L * Math.cos(a) - L, L * Math.sin(a));
      p.set({ slab: true, mv: { type: 'see', rest: a, pivot: 0.5 } }).flat(2 * L).cut();
      p.move(5 + r() * 2, -5.4).runout(10, 2);
      p.flat(reach(q, a, 5) * 0.85 - 12).cut();
    },
    turbo(p, r, d, q) {
      p.flat(d > 0.32 ? 24 : 10).cut();
      p.flat(9);
      const h = 5 + r();
      const w = 26 + d * 6;
      p.flat(7).cut().set({ boost: true }).ramp(h * 2.6, h).cut();
      if (d > 0.32) p.cross(30, 0.77, 29, 15, 1.3 + d * 0.7, (r() < 0.5 ? -1 : 1) * (3.6 + d * 0.3), 6, 1.2 + d * 0.4);
      p.move(w, -7).runout(16, 4).flat(reach(q, 0.77, 9, 29) - w - 14).cut();
    },
    stufen(p, r, d) {
      // Einzelne Rampen in der Luft, jede höher als die davor. Später sind sie
      // kürzer und schweben auf und ab.
      const n = 2 + Math.round(r() + d * 2.5);
      p.flat(14).bend(12, 0, Math.PI / 4).curve(2, (t) => [2 * t, 2 * t]).cut();
      const len = 9.5 - d * 3;
      const amp = Math.max(0, d - 0.25) * 1.2;
      const ph = r() * TAU;
      for (let i = 0; i < n; i++) {
        p.gems.push({ x: p.x + 3.4, y: p.y + 3.4 });
        const mv = amp ? { type: 'lift', amp, w: 1.6 + d, ph: ph + i * 0.9 } : undefined;
        p.move(6, 1).set({ slab: true, arc: true, mv });
        p.curve(len, (t) => [len * t, len * t]).cut();
      }
      p.arc(1, 18, 15, 5);
      p.move(11, -8).runout(12, 3).flat(20).cut();
    },
    boegen(p, r, d) {
      // Frei schwebende Bögen, von einem in den nächsten springen.
      // Später bremsen sie weniger ab, dann muss man das Gas selbst dosieren.
      const n = 2 + Math.round(r() * 0.8 + d * 2);
      const up = 0.87;
      const cap = 17 + Math.max(0, d - 0.25) * (0.4 + r() * 2.4);
      const amp = Math.max(0, d - 0.25) * 1.2;
      p.flat(10).cut().set({ cap, min: 16.5 }).flat(8).bend(9, 0, up).cut();
      for (let i = 0; i < n; i++) {
        p.arc(1.15, 17, 15, 3);
        const mv = amp ? { type: 'slide', amp, w: 1.4 + d * 0.6, ph: r() * TAU } : undefined;
        const h = meet(p, up, 16.8, 15, 1.6, 3.6, 0.18);
        const rad = 8.6 + r() * 0.8;
        p.set({ slab: true, arc: true, cap, min: 16.5, mv }).curve(4, (t) => [4 * Math.cos(h) * t, 4 * Math.sin(h) * t]).bend(rad, h, up).cut();
      }
      p.arc(1.15, 17, 15, 3);
      p.move(8, -5).runout(12, 3).flat(22).cut();
    },
    saege(p, r, d) {
      const h = 4;
      const saw = d > 0.25;
      const slow = saw && r() < 0.25 + d * 0.35;
      if (saw) p.view = 44;
      p.flat(saw ? 34 : 16).cut();
      if (!saw) p.set({ boost: 21 });
      p.ramp(h * 2.67, h).arc(0.75, slow ? 18 : 21, 15, 4).cut();
      const amp = Math.max(0, d - 0.2) * 1.2;
      p.saw(7, -1.6 - amp, 3, amp, 2.4, r() * TAU).saw(15.5, -3.2 - amp, 3, amp, 2.4, r() * TAU);
      // Eine dritte Säge steht an der Flugbahn. Im Weg heißt: langsamer abspringen.
      const rad = 1.2 + d * 0.5;
      if (saw) p.cross(16, 0.75, 21.5, 15, rad, slow ? 1 : r() < 0.6 ? -rad - 1.6 : rad + 1.5, 5, 1.3 + d * 0.4);
      p.move(slow ? 18 : 20 + d * 3, -3.5).runout(12, 3).flat(22).cut();
    },
    roehre(p, r, d) {
      // Steil nach oben auf einen schrägen Balken, der sich beim Darüberfahren dreht.
      p.flat(8).cut();
      p.set({ boost: 22 }).flat(8).cut();
      p.set({ boost: 18 }).flat(3).bend(7, 0, 1.4).cut();
      for (let i = 0; i < 4; i++) p.gems.push({ x: p.x + 0.8 + i * 0.7, y: p.y + 3 + i * 2.6 });
      p.move(3, 8);
      const len = 17 - d * 4;
      p.set({ slab: true, arc: true, open: true, look: 'speichen', min: 12, mv: { type: 'turn', turn: 0.62 } });
      p.curve(len, (t) => [len * Math.cos(0.37) * t, -len * Math.sin(0.37) * t]).cut();
      p.move(5, -3.5).runout(10, 2).flat(20).cut();
    },
    schacht(p, r, d, q) {
      // Sturzflug zwischen zwei Stachelreihen. Wer bremst oder zu früh Gas
      // wegnimmt, fällt zu steil.
      const v = 12;
      // Später bremst die Bahn nicht mehr ganz ab, dann muss man selbst vom Gas.
      const slow = d > 0.4;
      p.view = 34;
      p.flat(slow ? 24 : 12).cut();
      p.set({ cap: v + Math.max(0, d - 0.4) * (0.9 + r() * 1.9) }).flat(12).cut();
      const half = 3.5 - d * 0.55;
      const at = (t, side) => {
        const l = Math.hypot(v, q.gravity * t);
        return {
          x: p.x + v * t + (side * q.gravity * t) / l * half,
          y: p.y + CG - (q.gravity * t * t) / 2 + (side * v) / l * half,
        };
      };
      for (let t = 0.75; t < 1.6; t += 0.12) {
        for (const side of [-1, 1]) {
          const a = at(t, side);
          const b = at(t + 0.1, side);
          const l = Math.hypot(b.x - a.x, b.y - a.y);
          // Hinter dem Motorrad, also über ihm, fahren beide Wände zusammen.
          const nx = (side * (b.y - a.y)) / l;
          const ny = (-side * (b.x - a.x)) / l;
          const shut = half - 0.7;
          p.spikes.push({ a, b, nx, ny, jaw: { x0: b.x + 2, x1: b.x + 6.5, ox: 0, oy: 0, tx: nx * shut, ty: ny * shut, meet: null } });
        }
        if (p.spikes.length % 4 === 0) p.gems.push(at(t, 0));
      }
      p.move(17, -26).runout(14, 4).flat(18).cut();
    },
    ring(p, r, d) {
      // Der Ring dreht sich mit und wirft das Motorrad rechts wieder heraus.
      const R = 7;
      p.flat(18).cut();
      const { x, y } = p;
      p.saw(0, R, 2.4 + d * 1.6);
      for (const a of [1.2, 2.4, 3.6]) p.gems.push({ x: x + Math.sin(a) * (R - 1), y: y + R - Math.cos(a) * (R - 1) });
      p.set({ slab: true, arc: true, cap: 15, mv: { type: 'gear', r: R, turn: 1.75 } });
      p.bend(R, 0, TAU * 0.83).loopFrom(0).cut();
      p.to(x + 15, y - 2.5).runout(12, 2).flat(20).cut();
    },
    kaskade(p, r, d) {
      // Senkrecht hoch in einen Halbkreis, der wirft nach unten in einen zweiten,
      // der wieder hoch in einen dritten, und der führt auf die Bahn.
      const r1 = 3.3 + r() * 0.5;
      const R = 2 * r1;
      const Q = Math.PI / 2;
      p.flat(14).cut().set({ boost: 25 - d }).flat(3).bend(6.5, 0, Q).cut();
      const x0 = p.x;
      const cy = p.y + 2.6 + R;
      const arc = (extra) => p.set({ slab: true, arc: true, open: true, ...extra });
      p.to(x0 + 0.15, cy + 0.6 + d);
      arc();
      for (const a of [2.1, 3.1, 4.1]) p.gems.push({ x: x0 - r1 + Math.sin(a) * (r1 - 1), y: cy + 0.6 + d - Math.cos(a) * (r1 - 1) });
      p.bend(r1, Q, 3 * Q).loopFrom(0).cut();
      // Der untere Halbkreis hat dort eine Lücke, wo es vorher hochging.
      const a = Math.asin(3 / R);
      p.to(x0 - 2 * r1, cy);
      arc({ min: 21, cap: 21.5 }).bend(R, -Q, -a).cut();
      const b = meet(p, -a, 21.3, 15, 0.26, 2, 0.16);
      arc({ min: 20.5, cap: 21 }).bend(R, b, 1.1).cut();
      p.arc(1.7, 20.8, 15, 4);
      if (d > 0.3) p.cross(13, 1.96, 20.8, 15, 0.9 + d * 0.7, (r() < 0.5 ? -1 : 1) * (3.4 + d * 0.4), 5, 1.4 + d * 0.4);
      const h = meet(p, 1.1, 20.8, 15, 2.2, 4.6, 0.18);
      arc().curve(5.6, (t) => [5.6 * Math.cos(h) * t, 5.6 * Math.sin(h) * t]).bend(12, h, 0).flat(4).cut();
      p.flat(16).cut();
    },
    schale(p, r, d, q) {
      // Grüne Schalen drehen sich beim Durchfahren mit und werfen in die nächste.
      const n = 2 + Math.round(r() * 0.7 + d);
      buildRide(p, r, d, q, { from: 'rampe', v: 16.5, parts: Array.from({ length: n }, () => ({ kind: 'schale', out: 0.85, look: '', rad: 0, dive: 0.78 })) });
    },
    schaukel(p, r, d, q) {
      // Ein Balken kippt unter dem Motorrad und wirft es in einen Bogen.
      buildRide(p, r, d, q, { from: 'rampe', v: 16.5, parts: [
        { kind: 'balken', out: 0.6, look: 'kranz', rad: 0, dive: 0.75 },
        { kind: 'mulde', out: 0.75, look: '', rad: 0, dive: 0.78 },
      ] });
    },
    kletter(p, r, d) {
      // Steile Kurven werfen von Absatz zu Absatz nach oben, dann geht es tief hinab.
      const n = 2 + Math.round(r() * 0.6 + d);
      const up = 1.22;
      p.flat(12).cut();
      for (let i = 0; i < n; i++) {
        p.set({ boost: 19, slab: i > 0 }).flat(2).bend(5, 0, up).cut();
        for (const t of [0.5, 0.9, 1.4]) p.gems.push({ x: p.x + 6.6 * t, y: p.y + CG + 17.8 * t - 7.5 * t * t });
        if (d > 0.35) p.saw(8, 16.6 + d * 0.4, 1.2 + d * 0.5, 2, 1.2 + d * 0.6);
        p.move(6.5, 6 - d * 0.6).set({ slab: true, ...(i === n - 1 ? { cap: 15, min: 13.5 } : {}) }).flat(i === n - 1 ? 21 - d * 3 : 12 - d * 2).cut();
      }
      p.move(10, -8).set({ slab: true, arc: true }).bend(14, -1, 0).flat(3).cut().flat(16).cut();
    },
    schuessel(p, r, d) {
      // Sturz in eine große Schüssel, mit viel Schwung auf der anderen Seite hinaus.
      const R = 12 + r() * 2;
      p.flat(d > 0.25 ? 26 : 12).cut().set({ cap: 13 + d }).flat(8).cut();
      const h = meet(p, 0, 13 + d * 0.5, 15, 1.15, 3, 0.16);
      p.set({ slab: true, arc: true, open: true }).curve(3.5, (t) => [3.5 * Math.cos(h) * t, 3.5 * Math.sin(h) * t]).bend(R, h, 0.9).cut();
      p.arc(1.26, 21, 15, 5);
      if (d > 0.25) p.cross(14, 1.26, 22, 15, 0.9 + d * 0.6, (r() < 0.6 ? -1 : 1) * (3.7 + d * 0.3), 5, 1.4 + d * 0.4);
      p.move(19 + d, -5).runout(12, 3).flat(22).cut();
    },
    kreisel(p, r, d) {
      // Zwei Sägen kreisen in der Flugbahn. Den Moment abpassen und hindurch.
      const h = 4;
      p.view = 30;
      p.flat(26).cut().flat(4).ramp(h * 2.67, h).arc(0.75, 21, 15, 4).cut();
      // Bei der Ankunft steht eine Säge oben und eine unten.
      const ph = Math.PI / 2 + (r() - 0.5) * (0.3 + d * 0.15);
      for (const k of [0, Math.PI]) p.saws.push({ x: p.x + 13, y: p.y + 6.2, r: 0.9 + d * 0.5, amp: 0, orb: 5, w: 1.7 + d * 0.5, ph: ph + k });
      p.move(20 + d * 3, -3.5).runout(12, 3).flat(20).cut();
    },
    // ---- Tempo-Abschnitte: zu langsam und zu schnell enden beide im Sturz ----
    // tempo = Bereich an der Absprungkante; die Fahrbahn zeigt, ob man darin liegt.
    tor(p, r, d, q) {
      // Durch die Öffnung in einer Stachelwand. Zu langsam: untere Wand, zu schnell: obere.
      const g = q.gravity;
      const v = 15.5 + r() * 2;
      const D = 15;
      const half = 3.4 - d * 0.8;
      p.view = 48;
      p.flat(6).cut().set({ tempo: [v - 1.6 + d * 0.6, v + 1.6 - d * 0.6], cap: 20 }).flat(40).ramp(8, 2.2).cut();
      const y = flight(D, 0.55, v, g) - 0.8;
      p.wall(D, y + half, 0, 9, -1, 0).wall(D, y - half, 0, -8, -1, 0);
      p.gems.push({ x: p.x + D, y: p.y + y, keep: true });
      p.move(D + 3, flight(D + 6, 0.55, v, g) - 2.2).runout(12, 3).flat(22).cut();
    },
    trittsteine(p, r, d, q) {
      // Kurze Inseln, jede will wieder das mittlere Tempo.
      const v = 16.5;
      const n = 2 + Math.round(r() * 0.6 + d);
      const tempo = [v - 2, v + 2.4 - d * 0.6];
      p.view = 44;
      p.flat(6).cut().set({ tempo, cap: 20.5 }).flat(38).ramp(4.5, 1.125).cut();
      for (let i = 0; i <= n; i++) {
        p.arc(0.5, v, q.gravity, 2);
        if (i < n) p.move(13, -1.6).set({ slab: true, tempo }).flat(4.4 - d * 0.8).ramp(4.5, 1.125).cut();
      }
      p.move(13, -2.5).runout(10, 2).flat(24).cut();
    },
    bremsplatten(p, r, d, q) {
      // Hinter dem Motorrad bricht die Bahn weg, vor ihm hängen Sägen in der Flugbahn der Schnellen.
      const g = q.gravity;
      const v = 17;
      const tempo = [v - 1.7, v + 2.3 - d * 0.7];
      const D = 14;
      p.view = 70;
      p.flat(6).cut().set({ tempo }).flat(26).cut();
      const n = 6 + Math.round(r() * 2 + d * 3);
      for (let i = 0; i < n; i++) p.set({ slab: true, plate: true, pace: 14.5, tempo }).flat(3.25).cut();
      p.set({ slab: true, tempo }).ramp(7, 1.9).cut();
      tempo.push(p.y); // Höhe der Kante, gilt schon ab der Anfahrt
      const rad = 1.5;
      const y = flight(D, 0.55, v, g) + rad + 0.45 + 1.7 - d * 0.6;
      for (let i = 0; i < 3; i++) p.saw(D + i * 0.4, y + i * 2.7, rad);
      p.gems.push({ x: p.x + D, y: p.y + flight(D, 0.55, v, g), keep: true });
      p.move(D + 3, flight(D + 3, 0.55, v - 1.8, g) - 0.4).runout(12, 3).flat(22).cut();
    },
    deckel(p, r, d, q) {
      // Steil hinauf auf einen Absatz unter einer Stacheldecke.
      const v = 16 + r();
      const a = 1.2;
      const s = Math.tan(a);
      p.view = 40;
      const top = CG + (v * Math.sin(a)) ** 2 / (2 * q.gravity);
      p.flat(6).cut().set({ tempo: [v - 1, v + 2.2 - d * 0.8] }).flat(34).bend(6, 0, a).cut();
      p.wall(-1, top + 2.7 - d * 0.6, 15, 0, 0, -1);
      p.gems.push({ x: p.x + 6, y: p.y + top, keep: true });
      p.move(7, top - 3).set({ slab: true }).flat(14).curve(16, (t) => [16 * t, -3 * (1 - Math.cos(Math.PI * t))]).cut();
      p.flat(16).cut();
    },
    // ---- Weichen und lange Kippbahn ----
    weiche(p, r, d, q) {
      const R = 5.2 + r() * 1.2;
      const a = 1.15 + r() * 0.15;
      const b = -0.38;
      p.flat(14).cut().set({ boost: 21, min: 16 }).flat(3).bend(8, 0, a).cut();
      gateBar(p, R, a, b, r() < 0.5 ? 'leiter' : '', hold(d));
      // Schwung holen und hinaus
      p.set({ slab: true, arc: true, open: true, min: 16.5 - d * 2.5, cap: 17.5 + d * 2 }).bend(9, b, 0.6).cut();
      guard(p, r, d, 0.6, 17, q.gravity, 11);
      landing(p, 0.6, 17, q.gravity);
    },
    weichenbogen(p, r, d, q) {
      const R = 7 + r() * 1.5;
      const out = 0.25 + r() * 0.2;
      p.flat(14).cut().set({ boost: 21, min: 16 }).flat(3).bend(9, 0, 0.45).cut();
      p.arc(0.48, 20, q.gravity, 3);
      // Sprung auf den Anfang, der schräg nach unten in den Looping führt
      const t = (20 * Math.sin(0.45) + 20 * Math.cos(0.45) * 0.36) / q.gravity;
      p.move(20 * Math.cos(0.45) * t - 5, 20 * Math.sin(0.45) * t - (q.gravity * t * t) / 2 + 0.9);
      p.set({ slab: true, arc: true, open: true, min: 16 });
      line(p, 17, -0.26).cut();
      gateArc(p, R, -0.26, out, 2.1, r() < 0.5 ? 'zahn' : '', hold(d), { min: 16 - d * 2.5, cap: 17 + d * 2 });
      guard(p, r, d, out, 16.7, q.gravity, 9);
      landing(p, out, 16.7, q.gravity);
    },
    doppelweiche(p, r, d, q) {
      // Kleiner Looping mit gerader Weiche, direkt dahinter ein großer mit gebogener
      const look = ['', 'leiter', 'doppel'][Math.floor(r() * 3)];
      const b = -0.38;
      p.flat(14).cut().set({ boost: 21, min: 16 }).flat(3).bend(8, 0, 1.2).cut();
      gateBar(p, 4.9 + r() * 0.5, 1.2, b, look, hold(d));
      const a = -0.24;
      p.set({ slab: true, arc: true, open: true, min: 15 }).bend(16, b, a);
      line(p, 5.5, a).cut(); // Abstand, damit sich die Loopings nicht überschneiden
      const out = 0.26 + r() * 0.12;
      gateArc(p, 7.2 + r() * 0.8, a, out, 2.1, look, hold(d), { min: 16 - d * 2.5, cap: 17 + d * 2 });
      guard(p, r, d, out, 16.7, q.gravity, 9);
      landing(p, out, 16.7, q.gravity);
    },
    kipper(p, r, d, q) {
      // Die lange grüne Bahn liegt flach an der Straße und kippt mit dem Motorrad
      // immer steiler nach oben, bis knapp unter eine schräge Reihe Sägen.
      const len = 38 + r() * 8;
      const end = 0.72 + r() * 0.1;
      const v = 17;
      p.flat(20).cut();
      const { x, y } = p;
      const rad = 1.6;
      const up = (rad + 0.45 + CG + 0.75 - d * 0.3) / Math.cos(end); // Abstand der Sägen
      for (let s = 3; s < len - 1; s += 4.1) p.saws.push({ x: x + s * Math.cos(end), y: y + s * Math.sin(end) + up, r: rad, amp: 0, w: 0, ph: 0 });
      for (let i = 1; i <= 6; i++) {
        const u = i / 7;
        const a = end * u * u * (3 - 2 * u);
        p.gems.push({ x: x + len * u * Math.cos(a) - Math.sin(a), y: y + len * u * Math.sin(a) + Math.cos(a) });
      }
      p.set({ slab: true, arc: true, open: true, look: ['', 'leiter', 'pfeile'][Math.floor(r() * 3)], cap: v + d * 2.5, min: v - 1 - d * 4, mv: { type: 'turn', turn: end, cx: x, cy: y } }).flat(len).cut();
      p.to(x + len * Math.cos(end), y + len * Math.sin(end)).arc(Math.tan(end), v, q.gravity, 3);
      guard(p, r, d, end, v, q.gravity, 14);
      landing(p, end, v, q.gravity);
    },
    gipfel(p, r, d, q) {
      // Zwei steile Bögen, dazwischen eine Schlucht: fast senkrecht hoch und drüben hinab
      const a = 1.2 + r() * 0.08;
      const v = 14.5;
      p.flat(16).cut().set({ cap: v + d * 2, min: v - 0.5 - d * 2.5 }).flat(8).bend(10, 0, a).cut();
      for (const t of [0.35, 0.65, 0.95]) p.gems.push({ x: p.x + v * Math.cos(a) * t - 0.5, y: p.y + v * Math.sin(a) * t - (q.gravity * t * t) / 2 + 0.3 });
      p.move(4.6 + d * 0.8, 0).bend(15, -1.12, 0).flat(18).cut();
    },
    ziel(p) {
      p.flat(12).cut();
      p.flat(140).cut();
    },
  };

  RIDES.forEach((spec, i) => { PIECES['dreh' + (i + 1)] = (p, r, d, q) => buildRide(p, r, d, q, spec); });
  for (const [type, t] of Object.entries(TYPES)) if (t.chain) PIECES[type] = (p, r, d) => MACHINES.lay(p, r, d, t.chain, CG);

  class Sim {
    // opt.level: Eintrag aus levels.js. Ohne Level läuft der Endlosmodus.
    constructor(seed = 1, opt = {}) {
      this.tune = { ...DEFAULTS, ...opt.tune };
      this.level = opt.level || null;
      this.all = !!opt.all;
      this.rand = rng(this.level ? this.level.seed : seed);
      this.strips = [];
      this.pieces = [];
      this.gems = [];
      this.saws = [];
      this.zones = [];
      this.hunts = [];
      this.gear = [];
      this.mode = -1; // Maschine, in der das Motorrad steckt
      this.after = -1; // Maschine, aus der es zuletzt kam, solange es fliegt
      this.was = false; // Finger im letzten Schritt
      this.views = []; // Strecken, auf denen die Kamera weiter vorausschaut
      this.huntNo = 0; // nächste Verfolgersäge
      this.huntAt = -1; // Weg der laufenden Säge, -1 = keine unterwegs
      this.spikes = []; // Stachelleisten: Strecke a-b, Spitzen in Richtung n
      this.gemCount = 0;
      this.gemLow = 0;
      this.gemsGot = 0;
      this.seen = {};
      this.hardRow = 0;
      this.penX = -22;
      this.penY = 0;
      this.low = 0;
      this.t = 0;
      this.mx = 0; // Position, an der die Bewegungen hängen, und ihr Tempo
      this.mv = 0;
      this.score = 0;
      this.mult = 1;
      this.nextPiece = 1;
      this.dead = null;
      this.won = false;
      this.events = [];
      this.bestFlips = 0;
      this.flipsTotal = 0;
      this.perfects = 0;
      this.b = {
        ground: true, strip: 0, s: 22, v: 0, tilt: 0, tiltV: 0,
        x: 0, y: 0, cx: 0, cy: 0, a: 0, vx: 0, vy: 0, w: 0,
        rot: 0, air: 0, grace: 0, graceStrip: -1, fromLoop: false, free: false,
      };
      this.add('start');
      if (this.level) {
        const track = this.level.track;
        for (let i = 0; i < track.length; i++) {
          // Jeder Abschnitt hat im Level seine feste Gestalt, egal an welcher Stelle er kommt.
          this.rand = rng(this.level.seed * 7919 + track.codePointAt(i) * 104729);
          this.add(BY_KEY[track[i]], Math.min(1, this.level.d));
        }
        this.add('ziel');
        this.goal = this.pieces[this.pieces.length - 1].x0 + 12;
      }
      this.extend();
      this.place();
    }

    // Kopie des Stands. Ohne full bleiben ferne Stücke geteilt, das reicht dem
    // Testfahrer zum Vorausrechnen.
    clone(full = false) {
      const c = Object.assign(Object.create(Sim.prototype), this);
      c.b = { ...this.b };
      c.strips = this.strips.map((s, i) => (full || (i >= this.low && s.x0 < this.b.x + 260) ? { ...s } : s));
      c.gems = this.gems.map((q, i) => (full || (i >= this.gemLow && q.x < this.b.x + 260) ? { ...q } : q));
      if (this.gear.length) c.gear = this.gear.map((q, i) => (i === this.mode || i === this.after ? MACHINES.fork(q) : q));
      c.events = [];
      c.extend = () => {};
      return c;
    }

    add(type, level = 0) {
      const pen = new Pen(this.penX, this.penY);
      const d = this.level ? level : clamp(this.score / 400, 0, 1);
      PIECES[type](pen, this.rand, d, this.tune);
      this.strips.push(...pen.strips);
      this.saws.push(...pen.saws);
      this.spikes.push(...pen.spikes);
      this.zones.push(...pen.zones);
      this.hunts.push(...pen.hunts);
      for (const q of pen.gear) q.id = this.gear.push(q) - 1;
      if (pen.view) this.views.push([this.penX - 6, this.penX + pen.view]);
      // Nur jeder dritte bleibt: Diamanten sollen selten sein.
      this.gems.push(...pen.gems.sort((a, b) => a.x - b.x).filter((q) => q.keep || this.gemCount++ % 3 === 0));
      this.pieces.push({ type, x0: this.penX, x1: pen.x });
      this.penX = pen.x;
      this.penY = pen.y;
    }

    pick() {
      if (this.pieces.length < 2 || this.hardRow >= 2) return 'huegel';
      const open = Object.keys(TYPES).filter((k) => this.all || this.score >= TYPES[k].at);
      const fresh = open.find((k) => !this.seen[k]);
      if (fresh) return fresh; // Neues sofort zeigen
      if (this.rand() < 0.25) return 'huegel';
      return open[Math.floor(this.rand() * open.length)];
    }

    extend() {
      if (this.level) return;
      while (this.penX < this.b.x + 90) {
        const type = this.pick();
        this.seen[type] = true;
        this.hardRow = TYPES[type].hard ? this.hardRow + 1 : 0;
        this.add(type);
      }
    }

    // ---- Lage der Fahrbahn ----
    world(st, x, y) {
      if (!st.posed) return { x, y };
      const c = Math.cos(st.ang);
      const s = Math.sin(st.ang);
      const ux = x - st.px;
      const uy = y - st.py;
      return { x: st.px + ux * c - uy * s + st.dx, y: st.py + ux * s + uy * c + st.dy };
    }
    end(i, last) {
      const st = this.strips[i];
      const p = st.pts[last ? st.pts.length - 1 : 0];
      return this.world(st, p.x, p.y);
    }
    // Schließt Stück i+1 gerade fahrbar an Stück i an?
    linked(i) {
      const a = this.strips[i];
      const b = this.strips[i + 1];
      if (!a || !b || a.off || b.off || a.gone || b.gone) return false;
      const p = this.end(i, true);
      const q = this.end(i + 1, false);
      return Math.abs(p.x - q.x) < 0.3 && Math.abs(p.y - q.y) < 0.3;
    }
    // Tempo eines Punkts auf einem beweglichen Stück
    velAt(st, x, y) {
      if (!st.posed) return { x: 0, y: 0 };
      return {
        x: st.vx - st.va * (y - st.py - st.dy),
        y: st.vy + st.va * (x - st.px - st.dx),
      };
    }

    // Punkt auf der Fahrbahn; läuft über anschließende Stücke hinweg weiter.
    at(i, s) {
      const st = this.strips[i];
      if (s > st.len) {
        if (this.linked(i)) return this.at(i + 1, s - st.len);
      } else if (s < 0 && i > 0 && this.linked(i - 1)) {
        return this.at(i - 1, s + this.strips[i - 1].len);
      }
      const p = st.pts;
      let lo = 0;
      let hi = p.length - 1;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (p[m].s <= s) lo = m;
        else hi = m;
      }
      const a = p[lo];
      const b = p[hi];
      const u = (s - a.s) / (b.s - a.s);
      const c = clamp(u, 0, 1);
      const w = this.world(st, a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u);
      return {
        x: w.x,
        y: w.y,
        h: a.h + (b.h - a.h) * c + (st.posed ? st.ang : 0),
        k: u === c ? a.k + (b.k - a.k) * u : 0,
        loop: st.loops.some((l) => lo >= l[0] && hi <= l[1]),
      };
    }

    // Lage des Motorrads aus der Position auf der Fahrbahn.
    place() {
      const b = this.b;
      const r = this.at(b.strip, b.s - WB / 2);
      const f = this.at(b.strip, b.s + WB / 2);
      const h = Math.atan2(f.y - r.y, f.x - r.x);
      const lift = (WB / 2) * Math.abs(Math.sin(b.tilt));
      b.x = (r.x + f.x) / 2 - Math.sin(h) * lift;
      b.y = (r.y + f.y) / 2 + Math.cos(h) * lift;
      b.a = b.a + wrap(h + b.tilt - b.a);
      b.cx = b.x - Math.sin(b.a) * CG;
      b.cy = b.y + Math.cos(b.a) * CG;
    }

    // In der Luft bewegt sich der Mittelpunkt, die Räder kreisen um ihn.
    follow() {
      const b = this.b;
      b.x = b.cx + Math.sin(b.a) * CG;
      b.y = b.cy - Math.cos(b.a) * CG;
    }

    emit(type, data) {
      this.events.push({ type, ...data });
    }

    crash(reason) {
      if (this.dead) return;
      this.dead = reason;
      this.emit('crash', { reason });
    }

    // ---- Bewegliche Bausteine ----
    moveStrips() {
      const b = this.b;
      this.mv = (b.cx - this.mx) / DT;
      this.mx = b.cx;
      while (this.strips[this.low] && this.strips[this.low].x1 < b.x - 50) this.low++;
      for (let i = this.low; i < this.strips.length; i++) {
        const st = this.strips[i];
        if (st.x0 > b.x + 100) break;
        if (st.plate) this.movePlate(st);
        const m = st.mv;
        if (!m) continue;
        if (m.type === 'lift' || m.type === 'slide') {
          const a = this.phase(m, st.x0);
          const o = m.amp * Math.sin(a);
          const v = (m.amp * m.w * Math.cos(a) * this.mv) / PACE;
          if (m.type === 'lift') [st.dy, st.vy] = [o, v];
          else [st.dx, st.vx] = [o, v];
        } else if (m.type === 'flap') {
          const speed = b.ground ? b.v : b.vx;
          const ready = m.air
            ? !b.ground && b.vy < 11 && b.cx > st.x0 - 8 && b.cy > st.py - 6
            : st.x0 - b.cx < Math.max(16, speed * (m.lead || FLAP_LEAD));
          if (st.mt < 0 && ready) {
            st.mt = 0;
            this.emit('flap', { x: st.px, y: st.py });
          }
          if (st.mt >= 0 && st.off) {
            st.mt += DT;
            const u = Math.min(1, st.mt / m.dur);
            st.ang = m.from * (1 - u * u * (3 - 2 * u));
            st.va = u < 1 ? (-m.from * 6 * u * (1 - u)) / m.dur : 0;
            if (u === 1) {
              st.off = st.posed = false;
              st.ang = 0;
              this.emit('clack', { x: (st.x0 + st.x1) / 2, y: st.py });
            }
          }
        } else if (m.type === 'gate') {
          // Weiche: schwenkt um, während das Motorrad durch den Looping dahinter
          // fährt, und verbindet dann dessen Ende mit der Weiterfahrt.
          if (st.off || !b.ground || b.strip !== i + 1) {
            st.va = 0;
            continue;
          }
          st.u = Math.max(st.u, clamp(b.s / (this.strips[i + 1].len * 0.82), 0, 1));
          const ang = m.turn * st.u * st.u * (3 - 2 * st.u);
          st.va = (ang - st.ang) / DT;
          st.ang = ang;
          if (st.u === 1) {
            st.off = true;
            this.strips[i + 2].off = false;
            this.emit('clack', { x: st.px, y: st.py });
          }
        } else if (m.type === 'turn') {
          // Steht still, bis das Motorrad darauf ist, und dreht sich weich mit ihm mit.
          if (b.ground && this.strips[b.strip] === st) {
            if (st.from < 0) [st.from, st.u0] = [Math.min(b.s, st.len * 0.7), st.u];
            const to = st.u0 + (1 - st.u0) * clamp((b.s - st.from) / (st.len - st.from - 0.4), 0, 1);
            st.du = clamp((to - st.u) / DT, 0, (1.35 * Math.abs(b.v)) / st.len);
          } else {
            st.from = -1;
            st.du *= 1 - 4 * DT;
          }
          st.u = Math.min(1, st.u + st.du * DT);
          const w = st.u * st.u * (3 - 2 * st.u);
          st.va = (m.turn * w - st.ang) / DT;
          st.ang = m.turn * w;
          if (m.ty) {
            // Aufzug: fährt mit dem Motorrad hoch oder hinunter
            st.vx = (m.tx * w - st.dx) / DT;
            st.vy = (m.ty * w - st.dy) / DT;
            st.dx = m.tx * w;
            st.dy = m.ty * w;
          }
        } else if (m.type === 'gear') {
          if (b.ground && this.strips[b.strip] === st) {
            // Dreht sanft an und läuft danach aus
            const u = clamp(b.s / st.len, 0, 1);
            st.va = (m.turn / st.len) * b.v * u * (4 - 3 * u);
            st.ang = m.turn * u * u * (2 - u);
            st.mt = 0;
          } else if (st.mt >= 0) {
            st.va *= 1 - DT;
            st.ang += st.va * DT;
          }
        } else if (m.type === 'kick') {
          if (st.mt < 0) continue;
          st.mt += DT;
          st.ang = st.mt < 0.12 ? (st.mt / 0.12) * 0.95 : 0.95 * Math.exp(-(st.mt - 0.12) * 1.5);
        } else if (m.type === 'scale') {
          // Wippe ohne Anschlag: Die Seite, auf der man steht, sinkt, außen schneller als innen.
          const on = b.ground && this.strips[b.strip] === st;
          const arm = clamp((st.px - b.x) / (st.len / 2), -1, 1);
          const slow = clamp((RAMP + 0.08 - st.ang) / 0.2, 0.14, 1);
          const to = on ? m.w * (arm > 0 ? (0.3 + 0.7 * arm) * slow : 0.6 * arm) : clamp((m.rest - st.ang) * 1.5, -0.8, 0.8);
          st.va += (to - st.va) * 6 * DT;
          st.ang += st.va * DT;
        } else if (m.type === 'see') {
          const on = b.ground && this.strips[b.strip] === st;
          const acc = on ? -(b.x - st.px) * 0.5 : (m.rest - st.ang) * 14;
          st.va += (acc - st.va * (on ? 3 : 7)) * DT;
          st.ang += st.va * DT;
          if (Math.abs(st.ang) > m.rest) {
            st.ang = Math.sign(st.ang) * m.rest;
            st.va = 0;
          }
        }
      }
    }

    // Startet die Bruchwelle beim ersten Kontakt; sie läuft der Reihe nach durch.
    crumble(j) {
      const from = this.strips[j];
      const pace = from.len / (from.pace || this.tune.vmax * CHASE);
      for (let i = j; this.strips[i] && this.strips[i].plate && this.strips[i].run === from.run; i++) {
        this.strips[i].touched = this.t + (i - j + 1) * pace + 0.02;
      }
      for (let i = j - 1; i >= 0 && this.strips[i].plate && this.strips[i].run === from.run; i--) this.strips[i].touched = this.t + (j - i) * 0.05;
      this.emit('crack', {});
    }

    movePlate(st) {
      if (st.touched < 0 || this.t < st.touched) return;
      if (!st.gone) {
        st.gone = st.posed = true;
        st.px = st.x1;
        st.py = st.pts[0].y;
        this.emit('break', { x: (st.x0 + st.x1) / 2, y: st.py });
      }
      st.vy -= 24 * DT;
      st.va += 7 * DT;
      st.dy += st.vy * DT;
      st.ang += st.va * DT;
    }

    // ph ist die Stellung in dem Moment, in dem das Motorrad bei x ankommt.
    phase(m, x) {
      return (m.w * (this.mx - x)) / PACE + m.ph;
    }
    // Lage einer Säge: pendelt auf und ab oder kreist mit Abstand orb
    sawAt(w) {
      const a = this.phase(w, w.x);
      return w.orb ? { x: w.x + w.orb * Math.cos(a), y: w.y + w.orb * Math.sin(a) } : { x: w.x, y: w.y + w.amp * Math.sin(a) };
    }

    // Verschiebung einer Stachelleiste, die mit dem Motorrad zufährt
    jawAt(s) {
      const j = s.jaw;
      if (!j) return { x: 0, y: 0 };
      const u = clamp((this.mx - j.x0) / (j.x1 - j.x0), 0, 1);
      const w = u * u * (3 - 2 * u);
      return { x: j.ox * (1 - w) + (j.tx || 0) * w, y: j.oy * (1 - w) + (j.ty || 0) * w };
    }

    // Verfolgersäge: rollt los, sobald man vorbei ist, immer mit demselben Abstand.
    hunt() {
      const h = this.hunts[this.huntNo];
      if (!h) return;
      const b = this.b;
      if (this.huntAt < 0) {
        if (b.cx < h.from) return;
        this.huntAt = 0;
      }
      this.huntAt += h.v * DT;
      const q = this.huntPos();
      if (!q) {
        this.huntNo++;
        this.huntAt = -1;
      } else if (Math.hypot(q.x - b.cx, q.y - b.cy) < h.r + 0.45) this.crash('saw');
    }
    huntPos() {
      const h = this.hunts[this.huntNo];
      const i = Math.floor(Math.max(0, this.huntAt) / STEP);
      return h && h.pts[i];
    }

    collect() {
      const b = this.b;
      // Weit zurückschauen: Im Looping fährt man wieder nach links, an Steinen vorbei,
      // die schon hinter einem lagen.
      while (this.gems[this.gemLow] && this.gems[this.gemLow].x < b.cx - 40) this.gemLow++;
      for (let i = this.gemLow; i < this.gems.length; i++) {
        const q = this.gems[i];
        if (q.x > b.cx + 3) break;
        if (q.got || (q.x - b.cx) ** 2 + (q.y - b.cy) ** 2 > 3.2) continue;
        q.got = true;
        this.gemsGot++;
        this.emit('gem', { x: q.x, y: q.y });
      }
    }

    step(hold) {
      if (this.dead) return;
      this.t += DT;
      const b = this.b;
      const was = this.mx;
      const tap = hold && !this.was;
      this.was = hold;
      this.moveStrips();
      if (this.board()) return; // gesteuert wird ab dem nächsten Schritt
      if (this.mode >= 0) this.stepGear(hold, tap);
      else if (b.ground) this.stepGround(hold);
      else this.stepAir(hold);
      if (this.dead || this.won) return;
      for (const w of this.saws) {
        if (Math.abs(w.x - b.cx) > 12) continue;
        const q = this.sawAt(w);
        if (Math.hypot(q.x - b.cx, q.y - b.cy) < w.r + 0.45) {
          this.crash('saw');
          return;
        }
      }
      for (const s of this.spikes) {
        if (Math.abs(s.a.x - b.cx) > 10) continue;
        const { x, y } = this.jawAt(s);
        const j = s.jaw;
        if (j && j.meet && was <= j.x1 && this.mx > j.x1) this.emit('snap', j.meet);
        const ex = s.b.x - s.a.x;
        const ey = s.b.y - s.a.y;
        const u = clamp(((b.cx - s.a.x - x) * ex + (b.cy - s.a.y - y) * ey) / (ex * ex + ey * ey), 0, 1);
        if (Math.hypot(b.cx - s.a.x - x - ex * u, b.cy - s.a.y - y - ey * u) < 1.05) {
          this.crash('spike');
          return;
        }
      }
      this.hunt();
      if (this.dead) return;
      this.collect();
      while (this.pieces[this.nextPiece] && b.x > this.pieces[this.nextPiece].x1) {
        this.nextPiece++;
        this.score += 1;
        this.emit('piece', {});
      }
      if (this.level && b.ground && b.x > this.goal) {
        this.won = true;
        this.emit('won', {});
      }
      this.extend();
    }

    // ---- Maschinen ----
    // Fängt das Motorrad ein: die erste einer Kette am Ende der Straße, die nächste im Flug.
    board() {
      if (this.mode >= 0 || !this.gear.length) return false;
      const b = this.b;
      let D = this.after >= 0 && !this.gear[this.after].last ? this.gear[this.after + 1] : null;
      if (D) {
        if (Math.hypot(b.cx - D.x, b.cy - D.y) > D.catch) return false;
      } else {
        D = this.gear.find((q) => q.road && !q.used && q.x > b.cx - 3 && q.x < b.cx + 4);
        if (!D || b.cx < D.x - 0.4 || Math.abs(b.cy - D.y) > 4) return false;
      }
      this.gear[D.id] = D = MACHINES.fork(D);
      D.used = true;
      this.mode = D.id;
      this.after = -1;
      MACHINES.enter(D, b);
      this.follow();
      this.emit('catch', { x: D.x, y: D.y, kind: D.type });
      return true;
    }
    stepGear(hold, tap) {
      const b = this.b;
      const D = this.gear[this.mode];
      const out = MACHINES.run(D, b, hold, tap);
      if (tap && MACHINES.KINDS[D.type].tap) this.emit('tap', { x: b.cx, y: b.cy });
      this.follow();
      const hit = out === 'dead' ? 'spike' : MACHINES.hits(D, b);
      if (hit) {
        b.vx = clamp(b.vx, -12, 12);
        b.vy = clamp(b.vy, -12, 12);
        this.crash(hit);
        return;
      }
      if (!out) return;
      this.after = this.mode;
      this.mode = -1;
      b.air = 0;
      b.rot = 0;
      b.w = 0;
      b.grace = 0;
      b.graceStrip = -1;
      b.fromLoop = false;
      this.emit('launch', { x: b.cx, y: b.cy, kind: D.type });
    }

    takeoff(edge) {
      const b = this.b;
      const m = this.at(b.strip, b.s);
      const st = this.strips[b.strip];
      // Die Wippe schiebt nicht mit, sonst drückt sie den Fahrer in die Lücke.
      const sv = st.gone || (st.mv && ['see', 'scale', 'turn'].includes(st.mv.type)) ? { x: 0, y: 0 } : this.velAt(st, m.x, m.y);
      b.ground = false;
      b.vx = Math.cos(m.h) * b.v + sv.x;
      b.vy = Math.sin(m.h) * b.v + sv.y;
      b.w = clamp(m.k * b.v * 0.5 + b.tiltV, -2, 1.2);
      b.rot = 0;
      b.air = 0;
      b.grace = edge ? 0.3 : 0.1;
      b.graceStrip = b.strip;
      b.fromLoop = m.loop;
      b.tilt = b.tiltV = 0;
      b.free = false;
      this.emit('jump', {});
    }

    stepGround(hold) {
      const b = this.b;
      const g = this.tune.gravity;
      const m = this.at(b.strip, b.s);
      const vmax = this.tune.vmax;
      // Im Looping hilft gehaltenes Gas gegen die Schwerkraft.
      b.v -= g * Math.sin(m.h) * (m.loop && hold ? 0.3 : 1) * DT;
      if (hold) {
        if (b.v < vmax) b.v += this.tune.engine * (1 - 0.6 * Math.max(0, b.v / vmax)) * DT;
      } else {
        b.v -= (b.v * 0.35 + Math.sign(b.v) * Math.min(0.6, Math.abs(b.v) * 10)) * DT;
      }
      if (b.v > vmax) b.v -= (b.v - vmax) * 0.9 * DT;

      const { cap, min, brake } = this.strips[b.strip];
      if (brake && !hold && b.v > 0) b.v = Math.max(0, b.v - brake * clamp(1 - (-m.h - GRIP) / 0.25, 0, 1) * DT); // Auf der Wippe bleibt man ohne Gas stehen
      if (min && b.v > 0 && b.v < min) b.v = Math.min(min, b.v + 60 * DT); // Bögen halten in Schwung
      if (cap && b.v > cap) b.v = Math.max(cap, b.v - 60 * DT);
      b.s += b.v * DT;
      const st = this.strips[b.strip];
      if (st.boost && b.v > 0) {
        const top = st.boost === true ? TURBO : st.boost;
        if (b.v < top - 2) this.emit('boost', {});
        b.v = Math.max(b.v, top);
      }
      if (st.plate && st.touched < 0) this.crumble(b.strip);
      if (st.mv && st.mv.type === 'kick' && st.mt < 0 && b.s > st.len * 0.5) {
        this.takeoff(true);
        st.mt = 0;
        st.off = true;
        b.vx = Math.max(9, b.vx * 0.8);
        b.vy = st.mv.vy;
        b.w = st.mv.spin;
        b.free = true;
        this.emit('kick', {});
        return;
      }
      if (st.gone) {
        this.takeoff(true);
        return;
      }
      if (b.s > st.len) {
        if (this.linked(b.strip)) {
          b.s -= st.len;
          b.strip++;
        } else {
          b.s = st.len;
          if (st.shot) {
            b.v = st.shot; // Kanone
            this.emit('kick', {});
          }
          this.takeoff(true);
          b.cx += b.vx * DT;
          b.cy += b.vy * DT;
          this.follow();
          return;
        }
      } else if (b.s < 0) {
        if (b.strip > 0 && this.linked(b.strip - 1)) {
          b.strip--;
          b.s += this.strips[b.strip].len;
        } else {
          b.s = 0;
          if (st.mv && st.mv.type === 'scale' && st.ang > SLIP) {
            b.v = -2;
            this.takeoff(true); // zu lange gewartet: hinten hinunter
            return;
          }
          b.v = 0;
        }
      }
      // Fahrwerk: Schräglage nach der Landung federt aus.
      b.tiltV += (-160 * b.tilt - 20 * b.tiltV) * DT;
      b.tilt += b.tiltV * DT;
      this.place();

      const q = this.at(b.strip, b.s);
      const press = b.v * b.v * q.k + g * Math.cos(q.h) + (q.loop && hold ? 6 : 0) + (this.strips[b.strip].mag || 0);
      if (press < -0.5) this.takeoff(false);
    }

    // Höhe und Neigung der Fahrbahn unter x (ohne Looping).
    below(x, y) {
      let best = null;
      for (let j = this.low; j < this.strips.length; j++) {
        const st = this.strips[j];
        if (st.x0 > x + 12) break;
        if (st.gone || st.off || x < st.x0 - 5 || x > st.x1 + 5) continue;
        const p = st.pts;
        const lx = st.posed ? x - st.dx : x;
        for (let i = 1; i < p.length; i++) {
          if (p[i].x < lx - 1 || p[i - 1].x > lx + 1) continue;
          if (st.loops.some((l) => i > l[0] && i <= l[1])) continue;
          const a = this.world(st, p[i - 1].x, p[i - 1].y);
          const c = this.world(st, p[i].x, p[i].y);
          if (x < a.x || x > c.x) continue;
          const yy = a.y + ((c.y - a.y) * (x - a.x)) / (c.x - a.x || 1);
          if (yy <= y + 0.5 && (!best || yy > best.y)) {
            best = { y: yy, h: p[i].h + (st.posed ? st.ang : 0) };
          }
        }
      }
      return best;
    }

    // Berührt ein Punkt eine Fahrbahn? Von oben liefert es die Stelle zum Aufsetzen,
    // von unten (up) die Richtung und Tiefe, um die das Motorrad zurückprallt.
    touch(x, y, up = false) {
      const b = this.b;
      // Tempo dieses Punkts, einschließlich der Drehung um den Mittelpunkt
      const pvx = b.vx - b.w * (y - b.cy);
      const pvy = b.vy + b.w * (x - b.cx);
      for (let k = this.low; k < this.strips.length; k++) {
        const st = this.strips[k];
        if (st.x0 > x + 12) break;
        if (st.gone || st.off || x < st.x0 - 5 || x > st.x1 + 5) continue;
        if (k === b.graceStrip && b.grace > 0) continue;
        // In das Bezugssystem des Stücks umrechnen
        let lx = x;
        let ly = y;
        let vx = pvx;
        let vy = pvy;
        if (st.posed) {
          const c = Math.cos(-st.ang);
          const s = Math.sin(-st.ang);
          const ux = x - st.px - st.dx;
          const uy = y - st.py - st.dy;
          lx = st.px + ux * c - uy * s;
          ly = st.py + ux * s + uy * c;
          const sv = this.velAt(st, x, y);
          vx = (pvx - sv.x) * c - (pvy - sv.y) * s;
          vy = (pvx - sv.x) * s + (pvy - sv.y) * c;
        }
        const p = st.pts;
        for (let i = 1; i < p.length; i++) {
          const a = p[i - 1];
          const c = p[i];
          if (Math.abs(a.x - lx) > 1) continue;
          const ex = c.x - a.x;
          const ey = c.y - a.y;
          const l2 = ex * ex + ey * ey;
          const px = lx - a.x;
          const py = ly - a.y;
          const u = (px * ex + py * ey) / l2;
          if (u < 0 || u > 1) continue;
          const l = Math.sqrt(l2);
          const nx = -ey / l;
          const ny = ex / l;
          const d = px * nx + py * ny;
          const vn = vx * nx + vy * ny;
          const was = d - vn * DT;
          if (up) {
            if (vn <= 0 || !((was < -UNDER && d >= -UNDER) || (was < 0 && d >= 0 && k !== b.graceStrip))) continue;
            const e = Math.atan2(ny, nx) + (st.posed ? st.ang : 0);
            const o = { nx: Math.cos(e), ny: Math.sin(e), vn, deep: d + UNDER };
            // Hängt nur ein Rad unter der Kante, setzt gleich das andere oben auf.
            if ((b.cx - x) * o.nx + (b.cy - y) * o.ny + d < 0) return o;
            continue;
          }
          // An der vorderen Kante darf es etwas ungenauer sein
          if (d < 0 && vn < 0 && was > (a.s < 1 ? -0.4 : -0.15)) return { strip: k, s: a.s + u * l };
        }
      }
      return null;
    }

    stepAir(hold) {
      const b = this.b;
      const { spin, delay } = this.tune;
      let g = this.tune.gravity;
      const gear = this.gear[this.after];
      for (const z of this.zones) if (b.cx > z.x0 && b.cx < z.x1) g *= z.g;
      b.air += DT;
      b.grace -= DT;
      b.vy -= g * DT;
      b.cx += b.vx * DT;
      b.cy += b.vy * DT;
      const floor = this.below(b.cx, b.cy);
      if (hold && b.air < delay) {
        // Erst abheben lassen, dann drehen.
        if (!b.free) b.w -= b.w * 12 * DT;
      } else if (hold) {
        b.free = false;
        b.w = Math.min(spin, b.w + spin * 2.4 * DT);
      } else if (!b.free) {
        b.w -= b.w * 5 * DT;
        if (b.rot < 0.35) {
          // Ohne Salto folgt die Nase dem Flug und legt sich kurz vor dem Aufsetzen an die Bahn.
          const near = floor && b.vy < 0 && b.cy - floor.y < -b.vy * 0.4 + CG;
          const off = wrap((near ? floor.h : Math.atan2(b.vy, b.vx)) - b.a);
          if (Math.abs(off) < 100 * DEG) b.w += (clamp(off * 5, -5, 5) - b.w) * 9 * DT;
        } else {
          // Sanfter Ausgleich zur Fahrbahn, nur bei leichter Schräglage.
          const off = wrap((floor ? floor.h : 0) - b.a);
          if (Math.abs(off) < 75 * DEG) b.w += off * 2 * DT;
        }
      }
      b.a += b.w * DT;
      const before = Math.floor((b.rot + 0.5) / TAU);
      b.rot += b.w * DT;
      const flips = Math.floor((b.rot + 0.5) / TAU);
      if (flips > before && flips > 0) this.emit('flip', { n: flips });
      this.follow();

      const c = Math.cos(b.a);
      const n = Math.sin(b.a);
      if (this.touch(b.x - n * HEAD, b.y + c * HEAD)) {
        this.crash(b.fromLoop ? 'loop' : 'head');
        return;
      }
      const rear = [b.x - (c * WB) / 2, b.y - (n * WB) / 2];
      const front = [b.x + (c * WB) / 2, b.y + (n * WB) / 2];
      const hit = this.touch(...rear) || this.touch(...front);
      if (hit) {
        this.land(hit);
        return;
      }
      // Von unten sind Plattformen fest: Das Motorrad prallt ab und fällt.
      const top = this.touch(b.x - n * HEAD, b.y + c * HEAD, true) || this.touch(...rear, true) || this.touch(...front, true);
      if (top) {
        b.vx -= 1.25 * top.vn * top.nx;
        b.vy -= 1.25 * top.vn * top.ny;
        b.cx -= top.deep * top.nx;
        b.cy -= top.deep * top.ny;
        b.w *= 0.3;
        this.follow();
        this.emit('bump', { x: b.cx, y: b.cy });
      }
      // Vor einer Wand prallt das Motorrad ab und fällt in die Lücke.
      for (let i = Math.max(1, this.low); i < this.strips.length; i++) {
        const st = this.strips[i];
        if (st.x0 > b.x + 10) break;
        if (st.gone || st.off || st.open || Math.abs(st.x0 - b.x) > 8 || this.linked(i - 1)) continue;
        const e = this.end(i, false);
        for (const [x, y] of [front, rear]) {
          const under = e.y - y;
          if (b.vx > 0 && x > e.x && x - (b.vx - st.vx) * DT <= e.x && under > 0.35 &&
              under < (st.slab ? 1.2 : 7)) {
            b.vx *= -0.25;
            b.cx -= x - e.x;
            this.follow();
            this.emit('bump', {});
          }
        }
      }
      if (gear) {
        if (b.cy < gear.fall) this.crash('gap');
      } else if (!floor) {
        let low = Infinity;
        for (let i = this.low; i < this.strips.length; i++) {
          const st = this.strips[i];
          if (st.x0 > b.x + 55) break;
          if (!st.gone && st.x1 > b.x - 20) low = Math.min(low, st.pts[0].y);
        }
        if (low < Infinity && b.y < low - 6) this.crash('gap');
      }
    }

    land(hit) {
      const b = this.b;
      const st = this.strips[hit.strip];
      const q = this.at(hit.strip, hit.s);
      const sv = this.velAt(st, q.x, q.y);
      const vx = b.vx - sv.x;
      const vy = b.vy - sv.y;
      const diff = wrap(b.a - q.h);
      // Berührt ein Rad zuerst, richtet sich das Motorrad auf, auch wenn es steil aufkommt.
      // Stürzen kann es nur auf dem Dach (siehe stepAir).
      this.after = -1;
      const flips = Math.max(0, Math.round(b.rot / TAU));
      const counts = b.air > 0.4 || flips > 0;
      const perfect = counts && Math.abs(diff) <= PERFECT; // auch ohne Salto
      const impact = Math.abs(-vx * Math.sin(q.h) + vy * Math.cos(q.h));
      const along = vx * Math.cos(q.h) + vy * Math.sin(q.h);
      b.ground = true;
      b.strip = hit.strip;
      const proj = (b.x - q.x) * Math.cos(q.h) + (b.y - q.y) * Math.sin(q.h);
      b.s = clamp(hit.s + proj, 0, st.len);
      b.v = along * (1 - (0.25 * Math.abs(diff)) / Math.PI);
      b.tilt = diff;
      b.tiltV = clamp(b.w, -3, 3);
      b.w = 0;
      if (counts) {
        const mult = this.mult;
        const pts = (flipPoints(flips) + (perfect ? 1 : 0)) * mult;
        this.score += pts;
        this.flipsTotal += flips;
        if (perfect) this.perfects++;
        this.bestFlips = Math.max(this.bestFlips, flips);
        this.mult = perfect ? Math.min(5, mult + 1) : 1;
        if (perfect) b.v += LAND_BOOST;
        this.emit('land', { flips, perfect, pts, mult, impact, lost: !perfect && mult > 1 });
      } else {
        this.emit('touch', { impact });
      }
      this.place();
      if (st.bounce) {
        // Trampolin: immer derselbe Absprung, egal wie man aufkommt
        this.takeoff(false);
        [b.vx, b.vy] = st.bounce;
        b.w = clamp(-b.a, -0.6, 0.6);
        b.grace = 0.35;
        this.emit('kick', {});
      }
    }
  }

  // Für test/auswahl.mjs: einen Abschnitt unter einem Zeichen ausprobieren
  const setRide = (key, spec) => {
    const type = BY_KEY[key] || 'probe' + key;
    BY_KEY[key] = type;
    PIECES[type] = spec.chain ? (p, r, d) => MACHINES.lay(p, r, d, spec, CG) : (p, r, d, q) => buildRide(p, r, d, q, spec);
  };

  globalThis.RiderSim = { setRide, Sim, DEFAULTS, TYPES, DT, WB, CG, HEAD, TAU, wrap, clamp };
})();
