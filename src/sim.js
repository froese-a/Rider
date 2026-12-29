// Spiellogik ohne Darstellung: Strecke, Fahrphysik, Punkte.
// Läuft im Browser (globalThis.RiderSim) und in Node (test/bot.mjs).
// Einheiten: Radstand = 1.4, y zeigt nach oben, Winkel im Bogenmaß.
{
  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;
  const DT = 1 / 120;
  const WB = 1.4; // Radstand
  const CG = 0.8; // Mittelpunkt von Motorrad und Fahrer über der Fahrbahn, Drehpunkt in der Luft
  const HEAD = 1.35; // Höhe des Helms über der Fahrbahn
  const STEP = 0.25; // Punktabstand auf der Strecke

  // Startwerte fürs Balancing. Die Regler im Spiel überschreiben sie.
  const DEFAULTS = {
    engine: 20, // Beschleunigung am Boden
    vmax: 15, // Höchsttempo aus eigener Kraft
    gravity: 15,
    spin: 7, // maximale Drehgeschwindigkeit in der Luft
    delay: 0.2, // Sekunden nach dem Absprung, bevor die Drehung beginnt
    allPieces: false, // Bausteine sofort freischalten
  };
  const PERFECT = 11 * DEG;
  const BOOST = 3;
  const PLATE_DELAY = 0.45;
  const FLIP_POINTS = [0, 2, 5, 10];
  const UNLOCK = { huegel: 0, luecke: 5, looping: 15, platte: 25 };
  const HARD = { huegel: false, luecke: true, looping: true, platte: true };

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

  // Baut Fahrbahnstücke ("strips") mit einem Stift, der immer nach rechts wandert.
  class Pen {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.strips = [];
      this.begin(true);
    }
    begin(joined, extra) {
      this.cur = { pts: [{ x: this.x, y: this.y }], joined, loop: null, ...extra };
    }
    curve(len, f) {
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
      // Gefälle, das flach ausläuft
      return this.curve(len, (t) => [len * t, h * ((1 - t) * (1 - t) - 1)]);
    }
    loop(r, shift) {
      const a = this.cur.pts.length - 1;
      this.curve(TAU * r, (t) => [
        r * Math.sin(TAU * t) + shift * t,
        r * (1 - Math.cos(TAU * t)),
      ]);
      this.cur.loop = [a, this.cur.pts.length - 1];
      return this;
    }
    // Schließt das Stück ab. joined = nächstes Stück schließt fahrbar an.
    cut(joined, dx = 0, dy = 0, extra) {
      const p = this.cur.pts;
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
      const c = this.cur;
      c.len = s;
      c.x0 = Math.min(...p.map((q) => q.x));
      c.x1 = Math.max(...p.map((q) => q.x));
      c.dy = 0;
      c.touched = -1;
      c.gone = false;
      this.strips.push(c);
      this.x += dx;
      this.y += dy;
      this.begin(joined, { gap: dx > 1, ...extra });
      return this;
    }
  }

  // So weit fliegt, wer mit vollem Tempo über eine Rampe springt.
  const reach = (q, slope, drop) => {
    const v = q.vmax + 1;
    const vy = v * Math.sin(Math.atan(slope));
    return v * Math.cos(Math.atan(slope)) * (vy + Math.sqrt(vy * vy + 2 * q.gravity * drop)) / q.gravity;
  };

  const PIECES = {
    start(p) {
      p.flat(20).cut(true);
    },
    huegel(p, r, d, q) {
      const drop = 2.4 + r() * 2 + (r() * d * 15 * q.gravity) / 14;
      p.flat(5);
      if (r() < 0.75) p.hill(13 + r() * 4, 1.2 + r() * 0.8);
      p.flat(3);
      const h = 2.4 + r() * 1.3;
      const k = 2.9 + r() * 0.5;
      p.ramp(h * k, h).cut(false, 0, -drop);
      p.runout(7, 1.5).flat(Math.max(10 + drop, reach(q, 2 / k, drop) - 7)).cut(true);
    },
    luecke(p, r, d, q) {
      const h = 1.6 + r() * 0.5;
      // Bei wenig Schwerkraft fliegt man weiter, also wächst die Lücke mit.
      const w = (5.5 + r() * 1.5 + d * 1.5) * clamp(Math.sqrt(14 / q.gravity), 0.9, 1.6);
      const drop = 0.6 + r() * 1.2;
      p.flat(14).ramp(h * 4, h).cut(false, w, -drop);
      p.runout(8, 1.6).flat(Math.max(12, reach(q, 0.5, drop) - w - 8)).cut(true);
    },
    looping(p, r) {
      p.flat(16).loop(2.8 + r() * 0.5, 3).flat(9).cut(true);
    },
    platte(p, r, d) {
      const n = 3 + Math.round(r() + d);
      p.flat(6).cut(true, 0.12, 0, { plate: true });
      for (let i = 0; i < n; i++) {
        p.flat(4.6).cut(true, 0.12, 0, i < n - 1 ? { plate: true } : {});
      }
      p.flat(9).cut(true);
    },
  };

  class Sim {
    constructor(seed = 1, tune = {}) {
      this.tune = { ...DEFAULTS, ...tune };
      this.rand = rng(seed);
      this.strips = [];
      this.pieces = [];
      this.seen = {};
      this.hardRow = 0;
      this.penX = -14;
      this.penY = 0;
      this.t = 0;
      this.score = 0;
      this.mult = 1;
      this.nextPiece = 1;
      this.dead = null;
      this.events = [];
      this.bestFlips = 0;
      this.flipsTotal = 0;
      this.b = {
        ground: true, strip: 0, s: 14, v: 0, tilt: 0, tiltV: 0,
        x: 0, y: 0, cx: 0, cy: 0, a: 0, vx: 0, vy: 0, w: 0,
        rot: 0, air: 0, grace: 0, graceStrip: -1, load: 0,
      };
      this.add('start');
      this.extend();
      this.place();
    }

    // Leichte Kopie zum Vorausrechnen (nur für den Testfahrer).
    clone() {
      const c = Object.assign(Object.create(Sim.prototype), this);
      c.b = { ...this.b };
      c.strips = this.strips.map((s) => ({ ...s }));
      c.pieces = this.pieces.slice();
      c.seen = { ...this.seen };
      c.events = [];
      c.extend = () => {};
      return c;
    }

    add(type) {
      const pen = new Pen(this.penX, this.penY);
      PIECES[type](pen, this.rand, clamp(this.score / 80, 0, 1), this.tune);
      this.strips.push(...pen.strips);
      this.pieces.push({ type, x0: this.penX, x1: pen.x });
      this.penX = pen.x;
      this.penY = pen.y;
    }

    pick() {
      if (this.pieces.length < 2) return 'huegel';
      if (this.hardRow >= 2) return 'huegel';
      const open = Object.keys(UNLOCK).filter(
        (k) => this.tune.allPieces || this.score >= UNLOCK[k]);
      const fresh = open.find((k) => !this.seen[k]);
      if (fresh) return fresh; // Neues sofort zeigen
      const hard = open.filter((k) => HARD[k]);
      if (!hard.length || this.rand() < 0.35) return 'huegel';
      return hard[Math.floor(this.rand() * hard.length)];
    }

    extend() {
      while (this.penX < this.b.x + 60) {
        const type = this.pick();
        this.seen[type] = true;
        this.hardRow = HARD[type] ? this.hardRow + 1 : 0;
        this.add(type);
      }
    }

    // Punkt auf der Fahrbahn; läuft über anschließende Stücke hinweg weiter.
    at(i, s) {
      const st = this.strips[i];
      if (s > st.len) {
        const n = this.strips[i + 1];
        if (n && n.joined && !n.gone && n.dy === st.dy) return this.at(i + 1, s - st.len);
      } else if (s < 0 && i > 0 && st.joined) {
        const p = this.strips[i - 1];
        if (!p.gone && p.dy === st.dy) return this.at(i - 1, s + p.len);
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
      return {
        x: a.x + (b.x - a.x) * u,
        y: a.y + (b.y - a.y) * u + st.dy,
        h: a.h + (b.h - a.h) * c,
        k: u === c ? a.k + (b.k - a.k) * u : 0,
        loop: !!st.loop && lo >= st.loop[0] && hi <= st.loop[1],
      };
    }

    // Lage des Motorrads aus der Position auf der Fahrbahn.
    place() {
      const b = this.b;
      const r = this.at(b.strip, b.s - WB / 2);
      const f = this.at(b.strip, b.s + WB / 2);
      const h = Math.atan2(f.y - r.y, f.x - r.x);
      const lift = (WB / 2) * Math.abs(Math.sin(b.tilt));
      const x = (r.x + f.x) / 2 - Math.sin(h) * lift;
      const y = (r.y + f.y) / 2 + Math.cos(h) * lift;
      b.x = x;
      b.y = y;
      b.a = b.a + wrap(h + b.tilt - b.a);
      b.cx = x - Math.sin(b.a) * CG;
      b.cy = y + Math.cos(b.a) * CG;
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

    takeoff(edge) {
      const b = this.b;
      const m = this.at(b.strip, b.s);
      b.ground = false;
      b.vx = Math.cos(m.h) * b.v;
      b.vy = Math.sin(m.h) * b.v;
      b.w = clamp(m.k * b.v * 0.5 + b.tiltV, -2, 1.2);
      b.rot = 0;
      b.air = 0;
      b.grace = edge ? 0.3 : 0.1;
      b.graceStrip = b.strip;
      b.fromLoop = m.loop;
      b.tilt = b.tiltV = 0;
    }

    step(hold) {
      if (this.dead) return;
      this.t += DT;
      const b = this.b;
      for (const st of this.strips) {
        if (st.touched < 0) continue;
        st.touched += DT;
        if (st.touched > PLATE_DELAY) {
          if (!st.gone) this.emit('break', { x: (st.x0 + st.x1) / 2, y: st.pts[0].y });
          st.gone = true;
          st.fall = (st.fall || 0) + 22 * DT;
          st.dy -= st.fall * DT;
        }
      }
      if (b.ground) this.stepGround(hold);
      else this.stepAir(hold);
      if (this.dead) return;
      while (this.pieces[this.nextPiece] && b.x > this.pieces[this.nextPiece].x1) {
        this.nextPiece++;
        this.score += 1;
        this.emit('piece', {});
      }
      this.extend();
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

      b.s += b.v * DT;
      const st = this.strips[b.strip];
      if (st.plate && st.touched < 0) {
        st.touched = 0;
        this.emit('crack', {});
      }
      if (st.gone) {
        this.takeoff(true);
        return;
      }
      const next = this.strips[b.strip + 1];
      if (b.s > st.len) {
        if (next && next.joined && !next.gone) {
          b.s -= st.len;
          b.strip++;
        } else {
          b.s = st.len;
          this.takeoff(true);
          b.cx += b.vx * DT;
          b.cy += b.vy * DT;
          this.follow();
          return;
        }
      } else if (b.s < 0) {
        const prev = this.strips[b.strip - 1];
        if (b.strip > 0 && st.joined && !prev.gone) {
          b.strip--;
          b.s += prev.len;
        } else {
          b.s = 0;
          b.v = 0;
        }
      }
      // Fahrwerk: Schräglage nach der Landung federt aus.
      b.tiltV += (-160 * b.tilt - 20 * b.tiltV) * DT;
      b.tilt += b.tiltV * DT;
      this.place();

      const q = this.at(b.strip, b.s);
      const press = b.v * b.v * q.k + g * Math.cos(q.h) + (q.loop && hold ? 6 : 0);
      b.load = press;
      if (press < -0.5) {
        this.takeoff(false);
        if (q.loop) this.emit('looseLoop', {});
      }
    }

    // Höhe und Neigung der Fahrbahn unter x (ohne Looping).
    below(x, y) {
      let best = null;
      for (const st of this.strips) {
        if (st.gone || x < st.x0 || x > st.x1) continue;
        const p = st.pts;
        for (let i = 1; i < p.length; i++) {
          if (st.loop && i > st.loop[0] && i <= st.loop[1]) continue;
          if (x < p[i - 1].x || x > p[i].x) continue;
          const u = (x - p[i - 1].x) / (p[i].x - p[i - 1].x);
          const yy = p[i - 1].y + (p[i].y - p[i - 1].y) * u + st.dy;
          if (yy <= y + 0.5 && (!best || yy > best.y)) best = { y: yy, h: p[i].h };
        }
      }
      return best;
    }

    // Berührt ein Punkt eine Fahrbahn von ihrer befahrbaren Seite aus?
    touch(x, y) {
      const b = this.b;
      // Tempo dieses Punkts, einschließlich der Drehung um den Mittelpunkt
      const pvx = b.vx - b.w * (y - b.cy);
      const pvy = b.vy + b.w * (x - b.cx);
      for (let k = 0; k < this.strips.length; k++) {
        const st = this.strips[k];
        if (st.gone || x < st.x0 - 0.1 || x > st.x1 + 0.1) continue;
        if (k === b.graceStrip && b.grace > 0) continue;
        const p = st.pts;
        for (let i = 1; i < p.length; i++) {
          const a = p[i - 1];
          const c = p[i];
          const ex = c.x - a.x;
          const ey = c.y - a.y;
          const l2 = ex * ex + ey * ey;
          const px = x - a.x;
          const py = y - a.y - st.dy;
          const u = (px * ex + py * ey) / l2;
          if (u < 0 || u > 1) continue;
          const l = Math.sqrt(l2);
          const nx = -ey / l;
          const ny = ex / l;
          const d = px * nx + py * ny;
          const vn = pvx * nx + pvy * ny;
          if (d < 0 && vn < 0 && d - vn * DT > -0.4) {
            return { strip: k, s: a.s + u * l, h: a.h + (c.h - a.h) * u };
          }
        }
      }
      return null;
    }

    stepAir(hold) {
      const b = this.b;
      const { gravity: g, spin, delay } = this.tune;
      b.air += DT;
      b.grace -= DT;
      b.vy -= g * DT;
      b.cx += b.vx * DT;
      b.cy += b.vy * DT;
      const floor = this.below(b.cx, b.cy);
      if (hold && b.air < delay) {
        // Erst abheben lassen, dann drehen.
        b.w -= b.w * 12 * DT;
      } else if (hold) {
        b.w = Math.min(spin, b.w + spin * 2.4 * DT);
      } else {
        b.w -= b.w * 5 * DT;
        // Sanfter Ausgleich zur Fahrbahn, nur bei leichter Schräglage.
        const off = wrap((floor ? floor.h : 0) - b.a);
        if (Math.abs(off) < 75 * DEG) b.w += off * 2 * DT;
      }
      b.a += b.w * DT;
      b.rot += b.w * DT;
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
      // Vor einer Wand prallt das Motorrad ab und fällt in die Lücke.
      for (let i = 1; i < this.strips.length; i++) {
        const st = this.strips[i];
        if (st.gone || Math.abs(st.x0 - b.x) > 3) continue;
        if (st.joined && !this.strips[i - 1].gone) continue;
        const e = st.pts[0];
        for (const [x, y] of [front, rear]) {
          const under = e.y + st.dy - y;
          if (b.vx > 0 && x > e.x && x - b.vx * DT <= e.x && under > 0.35) {
            b.vx *= -0.25;
            b.cx -= x - e.x;
            this.follow();
          }
        }
      }
      if (!floor) {
        let low = Infinity;
        for (const st of this.strips) {
          if (st.x1 > b.x - 14 && st.x0 < b.x + 14) low = Math.min(low, st.pts[0].y);
        }
        if (b.y < low - 6) this.crash('gap');
      }
    }

    land(hit) {
      const b = this.b;
      const diff = wrap(b.a - hit.h);
      // Berührt ein Rad zuerst, richtet sich das Motorrad auf. Stürzen kann es
      // nur auf dem Dach, siehe stepAir.
      const flips = Math.max(0, Math.round(b.rot / TAU));
      const counts = b.air > 0.4 || flips > 0;
      const perfect = counts && Math.abs(diff) <= PERFECT;
      const impact = Math.abs(-b.vx * Math.sin(hit.h) + b.vy * Math.cos(hit.h));
      const along = b.vx * Math.cos(hit.h) + b.vy * Math.sin(hit.h);
      b.ground = true;
      b.strip = hit.strip;
      const st = this.strips[hit.strip];
      const proj = (b.x - this.at(hit.strip, hit.s).x) * Math.cos(hit.h) +
        (b.y - this.at(hit.strip, hit.s).y) * Math.sin(hit.h);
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
        this.bestFlips = Math.max(this.bestFlips, flips);
        this.mult = perfect ? Math.min(5, mult + 1) : 1;
        if (perfect) b.v += BOOST;
        this.emit('land', { flips, perfect, pts, mult, impact, lost: !perfect && mult > 1 });
      } else {
        this.emit('touch', { impact });
      }
      this.place();
    }
  }

  globalThis.RiderSim = { Sim, DEFAULTS, DT, WB, CG, HEAD, UNLOCK, TAU, wrap, clamp };
}
