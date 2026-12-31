// Maschinen: Geräte, die das Motorrad auffangen und ganz anders gesteuert werden als die Straße.
// Reine Rechnung ohne Darstellung (die steht in geraete.js). Läuft auch in Node.
//
// Ein Abschnitt ist eine Kette: Straße, Maschine, Flug, Maschine, ... Landung.
// Jede Maschine fährt sich beim Bauen einmal selbst mit einem ausgedachten Plan (D.plan).
// Die Hindernisse kommen nur dorthin, wo dieser Weg (D.path) frei bleibt. Deshalb ist jede schaffbar.
//
// Eintrag in KINDS:
//   tap    true = es zählt nur das Antippen, sonst Halten und Loslassen
//   hint   ein Satz zur Steuerung, erscheint beim ersten Mal
//   init   legt Maße fest (D.x, D.y = Eingang)
//   start  setzt das Motorrad ein
//   step   ein Rechenschritt, 'out' = Ausgang erreicht, 'free' = losgelassen, 'dead' = Sturz
//   plan   Liste von [Zeit, halten], bei tap eine Liste von Zeiten
//   build  Hindernisse neben den Weg stellen
(() => {
  const TAU = Math.PI * 2;
  const DT = 1 / 120;
  const G = 15;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const go = (b, vx, vy) => {
    b.vx = vx;
    b.vy = vy;
  };
  const lean = (b, a, dt, k = 12) => { b.a += (a - b.a) * Math.min(1, k * dt); };
  // Abwechselnd halten und loslassen, jeweils lo bis hi Sekunden
  const swing = (r, T, lo, hi, first = true) => {
    const out = [[0, first]];
    let t = 0;
    let on = first;
    while (t < T) {
      t += mix(lo, hi, r());
      on = !on;
      out.push([t, on]);
    }
    return out;
  };
  const saw = (x, y, r, o = {}) => ({ k: 'o', x, y, r, ax: 0, ay: 0, w: 0, ph: 0, ...o });
  const bar = (x0, y0, x1, y1, o = {}) => ({ k: 'l', x: x0, y: y0, x1, y1, ax: 0, ay: 0, w: 0, ph: 0, ...o });
  // Stachelwände entlang eines waagerechten Wegs
  function tunnel(D, gap, from = 5) {
    const p = D.path;
    const end = p[p.length - 1].x;
    const edge = (x, s) => {
      let y = -Infinity;
      for (const q of p) if (Math.abs(q.x - x) < 1.3) y = Math.max(y, q.y * s);
      return y * s + gap * s;
    };
    for (const s of [1, -1]) {
      let last = null;
      for (let x = D.x + from; x < end - 3; x += 2.2) {
        const q = [x, edge(x, s)];
        if (last) D.haz.push(bar(...last, ...q, { side: -s }));
        last = q;
      }
    }
  }
  // Schacht mit Querbalken, die um den Weg herum offen sind
  function shaft(D, gap, from, every) {
    const xs = D.path.map((q) => q.x);
    const lo = Math.min(...xs) - gap - 0.6;
    const hi = Math.max(...xs) + gap + 0.6;
    const up = Math.sign(D.path[D.path.length - 1].y - D.y);
    const long = Math.abs(D.path[D.path.length - 1].y - D.y);
    D.haz.push(bar(lo, D.y + from * up, lo, D.y + (long - 3) * up, { side: 1 }), bar(hi, D.y + from * up, hi, D.y + (long - 3) * up, { side: -1 }));
    for (let h = from + 2; h < long - 4; h += every) {
      const y = D.y + h * up;
      const near = D.path.filter((q) => Math.abs(q.y - y) < 1).map((q) => q.x);
      const a = Math.min(...near) - gap;
      const b = Math.max(...near) + gap;
      if (a - lo > 1) D.haz.push(bar(lo, y, a, y));
      if (hi - b > 1) D.haz.push(bar(b, y, hi, y));
    }
    D.lo = lo;
    D.hi = hi;
  }
  // Sucht für ein bewegtes Hindernis einen Takt, bei dem der geplante Weg frei bleibt.
  function clear(D, r, room, build, w0) {
    for (let i = 0; i < 60; i++) {
      const h = build(w0 + r() * 0.7, r() * TAU);
      const near = D.path.some((q, n) => {
        const o = at(h, n / 20);
        if (h.k === 'o') return Math.hypot(h.x + o.x - q.x, h.y + o.y - q.y) < h.r + 0.45 + room;
        return Math.abs(q.x - h.x) < 0.8 + room && h.y + o.y - q.y < 0.8 + room;
      });
      if (!near) {
        D.haz.push(h);
        return;
      }
    }
  }
  const dash = (p, t) => p[Math.min(p.length - 1, Math.max(0, Math.round(t * 20)))];
  // Zeit bis zum Ziel gleichmäßig nach vorn laufende Maschinen
  const ahead = (D, b, dt) => {
    const u = b.cx - D.x;
    if (u > D.len - 4 && D.ey !== undefined) b.cy += (D.ey - b.cy) * Math.min(1, 7 * dt);
    if (u < D.len) return undefined;
    go(b, 14, 5);
    return 'out';
  };

  const KINDS = {
    // ---- Im richtigen Moment loslassen ----
    seil: {
      tap: true, aim: true, hint: 'Tippen: Seil loslassen',
      init(D, r) {
        D.L = 6.6 + r();
        D.hx = D.x + D.L * Math.sin(0.95);
        D.hy = D.y + D.L * Math.cos(0.95);
        D.q = -0.95;
        D.w = 1.2;
        D.when = 0.45 + r() * 0.25;
      },
      step(D, b, hold, tap, dt) {
        D.w -= (22 / D.L) * Math.sin(D.q) * dt;
        D.q += D.w * dt;
        b.cx = D.hx + D.L * Math.sin(D.q);
        b.cy = D.hy - D.L * Math.cos(D.q);
        go(b, D.L * D.w * Math.cos(D.q) * 1.15, D.L * D.w * Math.sin(D.q) * 1.15 + 2);
        lean(b, D.q, dt);
        return tap ? 'free' : undefined;
      },
      plan: (D) => ({ until: (b) => D.w > 0 && D.q > D.when }),
    },
    fass: {
      tap: true, aim: true, hint: 'Tippen: abschießen',
      init(D, r, d) {
        D.w = 1.7 + d * 0.9 + r() * 0.2;
        D.when = 0.55 + r() * 0.55;
        D.q = 0;
        D.V = 23;
      },
      step(D, b, hold, tap, dt) {
        D.q = 0.72 - 0.78 * Math.cos(D.w * D.t);
        b.cx = D.x;
        b.cy = D.y;
        lean(b, D.q, dt, 30);
        go(b, D.V * Math.cos(D.q), D.V * Math.sin(D.q));
        return tap ? 'free' : undefined;
      },
      plan: (D) => ({ until: () => D.t > 0.7 && D.q > D.when && Math.sin(D.w * D.t) > 0 }),
    },
    riesenrad: {
      tap: true, aim: true, hint: 'Tippen: aus der Gondel springen',
      init(D, r, d) {
        D.R = 5.5 + r() * 1.5;
        D.w = 1.4 + d * 0.5;
        D.hx = D.x;
        D.hy = D.y + D.R;
        D.when = 2.3 + r() * 0.5;
        D.q = 0;
      },
      step(D, b, hold, tap, dt) {
        D.q += D.w * dt; // im Uhrzeigersinn, 0 = unten
        b.cx = D.hx - D.R * Math.sin(D.q);
        b.cy = D.hy - D.R * Math.cos(D.q);
        lean(b, 0, dt);
        go(b, -Math.cos(D.q) * 14.5, Math.sin(D.q) * 14.5);
        return tap ? 'free' : undefined;
      },
      plan: (D) => ({ until: () => D.q > D.when }),
    },
    flipper: {
      tap: true, aim: true, hint: 'Tippen: Flipperarm schlägt hoch',
      init(D, r, d) {
        D.when = 3 + r() * 1.4;
        D.q = 0;
        D.v = 2.4 + d * 1.6;
      },
      step(D, b, hold, tap, dt) {
        D.q += D.v * dt;
        D.v += 2.2 * dt;
        b.cx = D.x + D.q * Math.cos(0.4);
        b.cy = D.y - D.q * Math.sin(0.4);
        lean(b, -0.4, dt);
        go(b, (9 + D.q * 2.1) * 0.6, (9 + D.q * 2.1) * 0.8);
        if (tap) return 'free';
        if (D.q < 6.2) return undefined;
        go(b, 3, -3);
        return 'free';
      },
      plan: (D) => ({ until: () => D.q > D.when }),
    },
    schleuder: {
      aim: true, hint: 'Halten: spannen, loslassen: Schuss',
      init(D, r, d) {
        D.q = 0;
        D.on = 0;
        D.w = 1.05 + d * 0.5;
        D.when = 0.5 + r() * 0.38;
      },
      step(D, b, hold, tap, dt) {
        if (tap) D.on = 1;
        if (D.on && hold) D.on += dt;
        const u = ((D.on - 1) * D.w) % 2;
        D.q = D.on ? (u < 1 ? u : 2 - u) : 0;
        b.cx = D.x - D.q * 3.2 * Math.cos(0.75);
        b.cy = D.y + D.q * 0.5; // über der Straße, nicht darunter
        lean(b, 0.6, dt);
        const V = 11 + D.q * 14;
        go(b, V * Math.cos(0.75), V * Math.sin(0.75));
        return D.on > 1.08 && !hold ? 'free' : undefined;
      },
      plan: (D) => [[0, false], [0.45, true], [0.45 + D.when / D.w, false]],
    },
    magnet: {
      aim: true, hint: 'Halten: festhalten, loslassen: fallen',
      init(D, r, d) {
        D.len = 20 + r() * 5;
        D.v = 7.5 + d * 3;
        D.when = D.len * (0.5 + r() * 0.3);
      },
      step(D, b, hold, tap, dt) {
        D.q = Math.min(1, D.t / 0.6);
        b.cx += D.v * D.q * dt;
        b.cy = D.y + D.q * 3 + Math.sin(b.cx - D.x) * 0.25 * D.q;
        lean(b, Math.cos(b.cx - D.x) * 0.1, dt);
        go(b, D.v, 0);
        if (b.cx - D.x > D.len) return 'dead';
        return D.t > 0.9 && !hold ? 'free' : undefined;
      },
      plan: (D) => ({ hold: true, until: (b) => b.cx - D.x > D.when }),
      build(D) {
        D.haz.push(bar(D.x + D.len + 0.6, D.y + 0.5, D.x + D.len + 0.6, D.y + 5));
      },
    },
    planeten: {
      tap: true, aim: true, hint: 'Tippen: zum nächsten Planeten springen',
      init(D, r, d) {
        D.ps = [{ x: D.x, y: D.y - 2.7, r: 2 }];
        const n = 2 + Math.round(d * 1.6);
        for (let i = 0; i < n; i++) {
          const p = D.ps[i];
          const a = (i % 2 ? -0.35 : 0.65) + r() * 0.35;
          const far = 8.5 + r() * 2;
          D.ps.push({ x: p.x + far * Math.cos(a), y: p.y + far * Math.sin(a), r: 1.6 + r() * 0.7 });
        }
        D.w = 2.4 + d * 0.7;
        D.i = 0;
        D.q = Math.PI / 2;
        D.fly = 0;
        D.exit = 0.75 + r() * 0.3;
      },
      step(D, b, hold, tap, dt) {
        const p = D.ps[D.i];
        if (D.fly) {
          b.cx += b.vx * dt;
          b.cy += b.vy * dt;
          D.fly += dt;
          const n = D.ps[D.i + 1];
          if (Math.hypot(b.cx - n.x, b.cy - n.y) < n.r + 1.1) {
            D.i++;
            D.fly = 0;
            D.q = Math.atan2(b.cy - n.y, b.cx - n.x);
          } else if (D.fly > 1.3) return 'free';
          return undefined;
        }
        D.q -= D.w * dt;
        const c = Math.cos(D.q);
        const s = Math.sin(D.q);
        const R = p.r + 0.7;
        b.cx += (p.x + R * c - b.cx) * Math.min(1, 30 * dt);
        b.cy += (p.y + R * s - b.cy) * Math.min(1, 30 * dt);
        b.a = D.q - Math.PI / 2;
        go(b, 15 * c, 15 * s);
        if (!tap) return undefined;
        if (D.i === D.ps.length - 1) return 'free';
        D.fly = DT;
        return undefined;
      },
      // Tippt, sobald die Richtung nach außen auf den nächsten Planeten zeigt.
      plan: (D) => ({
        until(b) {
          if (D.fly) return false;
          const n = D.ps[D.i + 1];
          const to = n ? Math.atan2(n.y - b.cy, n.x - b.cx) : D.exit;
          const off = Math.atan2(Math.sin(D.q - to), Math.cos(D.q - to));
          return off > -0.06 && off < 0.06;
        },
      }),
    },
    stange: {
      tap: true, hint: 'Tippen: am nächsten Haken umgreifen',
      init(D, r, d) {
        D.L = 5;
        D.ps = [{ x: D.x + 2.5, y: D.y + 0.3 }];
        const n = 3 + Math.round(d * 2);
        for (let i = 0; i < n; i++) {
          const a = (i % 2 ? -0.4 : 0.7) + (r() - 0.5) * 0.6;
          const p = D.ps[i];
          D.ps.push({ x: p.x + D.L * Math.cos(a), y: p.y + D.L * Math.sin(a) });
        }
        D.w = 2.2 + d * 0.8;
        D.i = 0;
        D.q = Math.PI;
      },
      step(D, b, hold, tap, dt) {
        D.q -= D.w * dt * (D.i % 2 ? -1 : 1);
        const p = D.ps[D.i];
        const ex = p.x + D.L * Math.cos(D.q);
        const ey = p.y + D.L * Math.sin(D.q);
        const mx = (p.x + ex) / 2;
        const my = (p.y + ey) / 2;
        go(b, (mx - b.cx) / dt, (my - b.cy) / dt);
        b.cx = mx;
        b.cy = my;
        lean(b, 0, dt);
        if (!tap) return undefined;
        const n = D.ps[D.i + 1];
        if (Math.hypot(ex - n.x, ey - n.y) > 1.8 - D.d * 0.35) {
          b.vx = clamp(b.vx, -8, 8);
          b.vy = clamp(b.vy, -8, 8);
          return 'free';
        }
        D.q = Math.atan2(p.y - n.y, p.x - n.x);
        D.i++;
        if (D.i < D.ps.length - 1) return undefined;
        b.cx = n.x;
        b.cy = n.y;
        go(b, 13, 8);
        return 'out';
      },
      plan: (D) => ({
        until() {
          const p = D.ps[D.i];
          const n = D.ps[D.i + 1];
          return Math.hypot(p.x + D.L * Math.cos(D.q) - n.x, p.y + D.L * Math.sin(D.q) - n.y) < 0.12;
        },
      }),
    },
    portal: {
      tap: true, hint: 'Tippen: seitlich durch die Lücke',
      init(D, r, d) {
        D.H = 10;
        D.n = 2 + Math.round(d * 1.7);
        D.i = 0;
        D.go = 0;
        D.v = 7 + d * 2.2;
        D.gaps = Array.from({ length: D.n }, () => 2.6 + r() * 4.6);
        D.len = D.n * 7;
        D.ey = D.y - 5 + D.gaps[D.n - 1];
      },
      step(D, b, hold, tap, dt) {
        const y0 = D.y - 5;
        if (D.go) {
          b.cx += 17 * dt;
          lean(b, 0, dt, 25);
          if (b.cx < D.x + (D.i + 1) * 7) return undefined;
          D.i++;
          D.go = 0;
          if (D.i === D.n) {
            go(b, 14, 5);
            return 'out';
          }
          return undefined;
        }
        b.cx = D.x + D.i * 7;
        b.cy -= D.v * dt;
        lean(b, -0.5, dt);
        if (b.cy < y0) b.cy += D.H;
        if (tap) D.go = 1;
        return undefined;
      },
      plan: (D) => ({ until: (b) => !D.go && D.t > 0.4 && Math.abs(b.cy - (D.y - 5 + D.gaps[D.i])) < 0.1 }),
      build(D) {
        const h = 1.85 - D.d * 0.45;
        D.gaps.forEach((g, i) => {
          const x = D.x + i * 7 + 3.5;
          const y = D.y - 5;
          D.haz.push(bar(x, y - 0.6, x, y + g - h), bar(x, y + g + h, x, y + D.H + 0.6));
        });
      },
    },
    // ---- Antippen in voller Fahrt ----
    springer: {
      tap: true, hint: 'Tippen: hüpfen',
      init(D, r, d) {
        D.len = 44 + d * 16;
        D.vy = 0;
        D.v = 12 + d * 2.5;
        D.ey = D.y;
      },
      step(D, b, hold, tap, dt) {
        b.cx += D.v * dt;
        if (tap) D.wish = D.t + 0.14; // etwas zu früh getippt zählt trotzdem
        if (D.wish > D.t && b.cy <= D.y + 0.01) {
          D.vy = 13.5;
          D.wish = 0;
        }
        D.vy -= 38 * dt;
        b.cy += D.vy * dt;
        if (b.cy < D.y) {
          b.cy = D.y;
          D.vy = 0;
        }
        lean(b, D.vy * 0.03, dt);
        return ahead(D, b, dt);
      },
      plan(D, r) {
        const out = [];
        for (let t = 0.75; t < D.len / D.v - 0.9; t += 0.98 - D.d * 0.2 + (r() < 0.35 ? 0 : 0.2 + r() * 0.7)) out.push(t);
        return out;
      },
      build(D) {
        const air = 0.71 * D.v;
        const w = air / 2 - 1.5 - (1 - D.d) * 1.3;
        for (const t of D.plan) {
          const x = D.x + t * D.v + air / 2;
          D.haz.push(bar(x - w, D.y - 0.45, x + w, D.y - 0.45, { side: 1 }));
        }
        if (D.d > 0.25) {
          D.plan.forEach((t, i) => {
            const a = D.x + t * D.v + air + 1.2;
            const e = D.x + (D.plan[i + 1] ?? 0) * D.v - 1.2;
            if (e - a > 1.5) D.haz.push(bar(a, D.y + 2.1, e, D.y + 2.1, { side: -1 }));
          });
        }
      },
    },
    umkehr: {
      tap: true, hint: 'Tippen: Schwerkraft umdrehen',
      init(D, r, d) {
        D.len = 46 + d * 18;
        D.v = 12.5 + d * 2.5;
        D.H = 4.6;
        D.up = 0;
        D.vy = 0;
      },
      step(D, b, hold, tap, dt) {
        b.cx += D.v * dt;
        if (tap) D.up = 1 - D.up;
        D.vy += (D.up ? 75 : -75) * dt;
        b.cy += D.vy * dt;
        if (b.cy <= D.y || b.cy >= D.y + D.H) {
          b.cy = clamp(b.cy, D.y, D.y + D.H);
          D.vy = 0;
        }
        lean(b, ((b.cy - D.y) / D.H) * Math.PI, dt, 25);
        const out = ahead(D, b, dt);
        if (out) b.a = 0;
        return out;
      },
      plan(D, r) {
        const out = [];
        for (let t = 0.6; t < D.len / D.v - 0.8; t += 0.62 - D.d * 0.12 + r() * 0.7) out.push(t);
        if (out.length % 2) out.pop();
        return out;
      },
      build(D) {
        const times = [0, ...D.plan, D.len / D.v];
        const slack = 0.34 - D.d * 0.1;
        for (let i = 0; i < times.length - 1; i++) {
          const a = D.x + (times[i] + (i ? slack : 0.5)) * D.v;
          const e = D.x + (times[i + 1] - 0.06 + D.d * 0.04) * D.v;
          const y = i % 2 ? D.y - 0.35 : D.y + D.H + 0.35;
          if (e - a > 1) D.haz.push(bar(a, y, e, y, { side: i % 2 ? 1 : -1 }));
        }
      },
    },
    gleise: {
      tap: true, hint: 'Tippen: Gleis wechseln',
      init(D, r, d) {
        D.n = d > 0.45 ? 3 : 2;
        D.len = 48 + d * 18;
        D.v = 13 + d * 3;
        D.i = 0;
        D.dir = 1;
      },
      step(D, b, hold, tap, dt) {
        b.cx += D.v * dt;
        if (tap) {
          if (D.i + D.dir < 0 || D.i + D.dir >= D.n) D.dir *= -1;
          D.i += D.dir;
        }
        const y = D.y + D.i * 3.1;
        const v = (y - b.cy) * 16;
        b.cy += v * dt;
        lean(b, clamp(v * 0.03, -0.6, 0.6), dt);
        return ahead(D, b, dt);
      },
      plan(D, r) {
        const out = [];
        for (let t = 0.6; t < D.len / D.v - 0.7; t += 0.5 + r() * 0.65) out.push(t);
        return out;
      },
      build(D, r) {
        const times = [0, ...D.plan];
        let at = 0;
        let dir = 1;
        times.forEach((t, i) => {
          if (i) {
            if (at + dir < 0 || at + dir >= D.n) dir *= -1;
            at += dir;
          }
          const e = times[i + 1] ?? D.len / D.v - 0.4;
          const x = D.x + ((t + e) / 2 + 0.06) * D.v;
          for (let l = 0; l < D.n; l++) if (l !== at) D.haz.push(saw(x + (r() - 0.5), D.y + l * 3.1, 0.75 + D.d * 0.25));
        });
      },
    },
    wand: {
      tap: true, hint: 'Tippen: zur anderen Wand springen',
      init(D, r, d) {
        D.W = 6.5;
        D.n = 5 + Math.round(d * 4);
        D.side = 0;
        D.fly = 0;
        D.vy = 0;
        D.k = 0;
        D.slide = 3.5 + d * 2;
      },
      step(D, b, hold, tap, dt) {
        if (D.fly) {
          b.cx += (D.side ? 17 : -17) * dt;
          D.vy -= 30 * dt;
          b.cy += D.vy * dt;
          const x = D.side ? D.x + D.W : D.x;
          if (D.side ? b.cx >= x : b.cx <= x) {
            b.cx = x;
            D.fly = 0;
            if (++D.k >= D.n && D.side) {
              go(b, 12, 9);
              b.a = 0.4;
              return 'out';
            }
          }
          b.a += ((D.side ? 1.2 : -1.2) - b.a) * Math.min(1, 14 * dt);
          return undefined;
        }
        b.cy -= D.slide * dt;
        if (b.cy < D.y - 7) return 'dead';
        if (tap) {
          D.fly = 1;
          D.side = 1 - D.side;
          D.vy = 15;
        }
        return undefined;
      },
      plan(D, r) {
        const out = [0.45];
        const n = D.n + (D.n % 2 ? 0 : 1);
        for (let i = 1; i < n; i++) out.push(out[i - 1] + 0.42 + 0.16 + r() * 0.42);
        return out;
      },
      build(D) {
        const free = [[], []];
        for (const q of D.path) for (const w of [0, 1]) if (Math.abs(q.x - D.x - w * D.W) < 1.7) free[w].push(q.y);
        const top = D.path[D.path.length - 1].y;
        const m = 1.35 - D.d * 0.5;
        [0, 1].forEach((s) => {
          const x = D.x + (s ? D.W + 0.35 : -0.35);
          let from = null;
          for (let y = D.y + 1.5; y < top - 3.5; y += 0.5) {
            const ok = free[s].every((q) => Math.abs(q - y) > m);
            if (ok && from === null) from = y;
            if (from !== null && (!ok || y + 0.5 >= top - 3.5)) {
              if (y - 0.5 - from > 0.9) D.haz.push(bar(x, from, x, y - 0.5, { side: s ? -1 : 1 }));
              from = null;
            }
          }
        });
        D.top = top;
      },
    },
    // ---- Halten und Loslassen ----
    jet: {
      hint: 'Halten: steigen, loslassen: sinken',
      init(D, r, d) {
        D.len = 50 + d * 22;
        D.v = 12 + d * 2.5;
        D.vy = 0;
      },
      step(D, b, hold, tap, dt) {
        b.cx += D.v * dt;
        D.vy = clamp(D.vy + (hold ? 27 : -20) * dt, -8.5, 8.5);
        b.cy += D.vy * dt;
        lean(b, D.vy * 0.05, dt);
        return ahead(D, b, dt);
      },
      plan: (D, r) => swing(r, D.len / D.v, 0.3, 0.85),
      build: (D) => tunnel(D, 3.3 - D.d * 1.05),
    },
    welle: {
      hint: 'Halten: schräg hoch, loslassen: schräg runter',
      init(D, r, d) {
        D.len = 46 + d * 20;
        D.v = 10.5 + d * 2;
      },
      step(D, b, hold, tap, dt) {
        b.cx += D.v * dt;
        b.cy += (hold ? D.v : -D.v) * 0.85 * dt;
        lean(b, hold ? 0.7 : -0.7, dt, 25);
        return ahead(D, b, dt);
      },
      plan: (D, r) => swing(r, D.len / D.v, 0.32, 0.8),
      build: (D) => tunnel(D, 2.9 - D.d * 0.9),
    },
    tauchen: {
      hint: 'Halten: abtauchen, loslassen: auftauchen',
      init(D, r, d) {
        D.len = 48 + d * 20;
        D.v = 10.5 + d * 2;
        D.vy = -3;
      },
      step(D, b, hold, tap, dt) {
        b.cx += D.v * dt;
        D.vy += ((hold ? -24 : 20) - D.vy * 1.8) * dt;
        b.cy += D.vy * dt;
        if (b.cy > D.y) {
          b.cy = D.y;
          D.vy = Math.min(0, D.vy);
        }
        lean(b, D.vy * 0.06, dt);
        return ahead(D, b, dt);
      },
      plan: (D, r) => swing(r, D.len / D.v, 0.35, 0.8),
      build(D, r) {
        // Minen über und unter dem Weg, dazu Stacheln am Grund
        const g = 2 - D.d * 0.55;
        let k = 0;
        for (let i = 14; i < D.path.length - 8; i += 6 - Math.round(D.d * 2)) {
          const q = D.path[i];
          const s = k++ % 2 ? 1 : -1;
          const m = saw(q.x + r(), q.y + s * (g + 1.4 + r() * 0.8), 0.9 + r() * 0.5, { mine: true });
          if (m.y < D.y - 1 && D.path.every((z) => Math.hypot(z.x - m.x, z.y - m.y) > m.r + g)) D.haz.push(m);
        }
        const deep = Math.min(...D.path.map((q) => q.y)) - 2.6;
        D.haz.push(bar(D.x + 4, deep, D.x + D.len - 4, deep, { side: 1 }));
        D.deep = deep;
      },
    },
    rakete: {
      hint: 'Halten: nach links lenken, loslassen: nach rechts',
      init(D, r, d) {
        D.v = 11 + d * 2.5;
        D.w = 2.7;
        D.q = 0.2;
        D.T = 5 + d * 1.5;
      },
      step(D, b, hold, tap, dt) {
        D.q += (hold ? D.w : -D.w) * dt;
        b.cx += D.v * Math.cos(D.q) * dt;
        b.cy += D.v * Math.sin(D.q) * dt;
        b.a = D.q;
        if (D.fx === undefined) {
          if (D.t < D.T) return undefined;
        } else {
          if (b.cx < D.box[0] || b.cx > D.box[1] || b.cy < D.box[2] || b.cy > D.box[3]) return 'dead';
          // Der Zielring zieht das Motorrad in seine Mitte.
          if (!D.in && Math.hypot(b.cx - D.fx, b.cy - D.fy) > 2.3 - D.d * 0.5) return undefined;
          D.in = (D.in || 0) + dt;
          b.cx += (D.fx - b.cx) * Math.min(1, 25 * dt);
          b.cy += (D.fy - b.cy) * Math.min(1, 25 * dt);
          if (D.in < 0.1) return undefined;
        }
        go(b, 14, 5);
        b.a = 0.2;
        return 'out';
      },
      plan(D, r) {
        // Pendelt um eine Richtung, die langsam wechselt, nie lange rückwärts
        const out = [[0, true]];
        let t = 0;
        let q = 0.2;
        let on = true;
        while (t < D.T) {
          const to = on ? 0.45 + r() * 1.1 : -0.45 - r() * 1.1;
          const s = Math.max(0.24, Math.abs(to - q) / D.w);
          q += (on ? 1 : -1) * s * D.w;
          t += s;
          on = !on;
          out.push([t, on]);
        }
        return out;
      },
      build(D, r) {
        const p = D.path;
        const e = p[p.length - 1];
        const xs = p.map((q) => q.x);
        const ys = p.map((q) => q.y);
        D.fx = e.x;
        D.fy = e.y;
        D.box = [Math.min(...xs) - 6, Math.max(...xs) + 5, Math.min(...ys) - 7, Math.max(...ys) + 7];
        const g = 3.1 - D.d * 0.85;
        for (let i = 0; i < 400 && D.haz.length < 8 + D.d * 6; i++) {
          const q = p[12 + Math.floor(r() * (p.length - 22))];
          const m = saw(q.x + (r() - 0.5) * 9, q.y + (r() - 0.5) * 9, 0.8 + r() * 0.7);
          if (p.every((z) => Math.hypot(z.x - m.x, z.y - m.y) > m.r + g) && D.haz.every((z) => Math.hypot(z.x - m.x, z.y - m.y) > 3)) D.haz.push(m);
        }
      },
    },
    blase: {
      hint: 'Halten: nach rechts schweben, loslassen: nach links',
      init(D, r, d) {
        D.high = 28 + d * 12;
        D.v = 5.6 + d * 1.6;
        D.vx = 0;
      },
      step(D, b, hold, tap, dt) {
        D.vx = clamp(D.vx + (hold ? 22 : -22) * dt, -6.5, 6.5);
        b.cx += D.vx * dt;
        b.cy += D.v * dt;
        lean(b, Math.sin(D.t * 2) * 0.2, dt);
        const u = b.cy - D.y;
        if (u > D.high - 4 && D.ex !== undefined) b.cx += (D.ex - b.cx) * Math.min(1, 5 * dt);
        if (u < D.high) return undefined;
        go(b, 12, 8);
        return 'out';
      },
      plan: (D, r) => swing(r, D.high / D.v, 0.4, 0.95),
      build: (D) => shaft(D, 2.8 - D.d * 0.75, 4, 5.4 - D.d),
    },
    sturz: {
      hint: 'Halten: nach rechts fallen, loslassen: nach links',
      init(D, r, d) {
        D.high = 44 + d * 16;
        D.v = 10 + d * 2.2;
        D.vx = 0;
      },
      step(D, b, hold, tap, dt) {
        const sink = Math.min(1, 0.3 + D.t * 1.4);
        D.vx = clamp(D.vx + (hold ? 40 : -40) * dt, -9, 9);
        b.cx += D.vx * dt;
        b.cy -= D.v * sink * dt;
        lean(b, -1.1 + D.vx * 0.04, dt);
        const u = D.y - b.cy;
        if (u > D.high - 5 && D.ex !== undefined) b.cx += (D.ex - b.cx) * Math.min(1, 6 * dt);
        if (u < D.high) return undefined;
        go(b, 13, 6);
        b.a = 0.2;
        return 'out';
      },
      plan: (D, r) => swing(r, D.high / D.v + 0.4, 0.32, 0.8),
      build: (D) => shaft(D, 3.1 - D.d * 0.75, 6, 7.5 - D.d),
    },
    winde: {
      hint: 'Halten: Seil einziehen, loslassen: Seil ausfahren',
      init(D, r, d) {
        D.len = 50 + d * 18;
        D.v = 12 + d * 2.5;
        D.q = 1.4;
        D.slope = (r() - 0.35) * 0.25;
      },
      step(D, b, hold, tap, dt) {
        D.q = clamp(D.q + (hold ? -11 : 11) * dt, 1.4, 6);
        b.cx += D.v * dt;
        const u = b.cx - D.x;
        b.cy = D.y + 1.4 + u * D.slope - D.q;
        lean(b, D.slope + (hold ? 0.12 : -0.12), dt);
        return ahead(D, b, dt);
      },
      plan: (D, r) => swing(r, D.len / D.v, 0.5, 1),
      build(D) {
        const ts = D.plan;
        for (let i = 0; i < ts.length - 1; i++) {
          const x = D.x + ((ts[i][0] + ts[i + 1][0]) / 2 + 0.16) * D.v;
          if (x < D.x + 6 || x > D.x + D.len - 5) continue;
          const top = D.y + 1.4 + (x - D.x) * D.slope;
          const q = D.path.reduce((a, z) => (Math.abs(z.x - x) < Math.abs(a.x - x) ? z : a));
          const g = 1.65 - D.d * 0.35;
          // Kurz am Seil: Stacheln darunter. Lang: Stacheln darüber.
          if (top - q.y < 3) D.haz.push(bar(x, q.y - g, x, top - 7.6));
          else if (top - q.y > 4.3) D.haz.push(bar(x, q.y + g, x, top - 0.6));
        }
      },
    },
    schalter: {
      hint: 'Grün trägt beim Halten, Weiß beim Loslassen',
      init(D, r, d) {
        D.len = 50 + d * 18;
        D.v = 12 + d * 2.5;
      },
      step(D, b, hold, tap, dt) {
        b.cx += D.v * dt;
        b.cy = D.y;
        lean(b, 0, dt);
        if (D.segs) {
          const s = D.segs.find((q) => b.cx >= q.x0 && b.cx < q.x1);
          if (s && s.on !== null && s.on !== hold) D.off = (D.off || 0) + dt;
          else D.off = 0;
          if (D.off > 0.05) {
            go(b, D.v, -2);
            return 'free';
          }
        }
        return ahead(D, b, dt);
      },
      plan: (D, r) => swing(r, D.len / D.v - 0.6, 0.45 - D.d * 0.1, 1.1),
      build(D) {
        // Um jeden Wechsel herum trägt die Bahn immer
        const soft = (0.34 - D.d * 0.14) * D.v;
        D.segs = [];
        let from = D.x - 2;
        D.plan.forEach(([t, on], i) => {
          const a = D.x + t * D.v + (i ? soft : 6);
          const e = Math.min(D.x + (D.plan[i + 1]?.[0] ?? 99) * D.v - soft * 0.6, D.x + D.len - 5);
          if (e - a < 1) return;
          D.segs.push({ x0: from, x1: a, on: null }, { x0: a, x1: e, on });
          from = e;
        });
        D.segs.push({ x0: from, x1: D.x + D.len + 1, on: null });
      },
    },
    lift: {
      hint: 'Halten: Gas hebt die Bühne, loslassen: sie sinkt',
      init(D, r, d) {
        D.high = 26 + d * 14;
        D.vy = 0;
      },
      step(D, b, hold, tap, dt) {
        D.vy = clamp(D.vy + (hold ? 20 : -26) * dt, -5, 9);
        b.cx += (D.x + 3 - b.cx) * Math.min(1, 6 * dt);
        b.cy += D.vy * dt;
        if (b.cy < D.y) {
          b.cy = D.y;
          D.vy = Math.max(0, D.vy);
        }
        lean(b, 0, dt);
        if (b.cy - D.y < D.high) return undefined;
        go(b, 12, 9);
        return 'out';
      },
      plan: (D, r) => {
        const out = [[0, true]];
        for (let t = 0; t < 14;) {
          t += 0.7 + r() * 0.7;
          out.push([t, false]);
          t += 0.3 + r() * 0.3;
          out.push([t, true]);
        }
        return out;
      },
      build(D, r) {
        // Sägen fegen quer durch den Schacht, zur geplanten Zeit sind sie am Rand
        for (let y = D.y + 6; y < D.y + D.high - 3; y += 6.4 - D.d * 1.2) {
          clear(D, r, 0.75, (w, ph) => saw(D.x + 3, y, 0.8 + D.d * 0.25, { ax: 4.6, w, ph }), 2 + D.d * 0.5);
        }
      },
    },
    rad: {
      hint: 'Halten: rollen, loslassen: anhalten',
      init(D, r, d) {
        D.len = 44 + d * 12;
        D.v = 0;
        D.q = 0;
      },
      step(D, b, hold, tap, dt) {
        D.v = clamp(D.v + (hold ? 17 : -34) * dt, 0, 13);
        b.cx += D.v * dt;
        D.q -= (D.v / 2.1) * dt;
        const u = b.cx - D.x;
        b.cy = D.y + 0.8 * Math.sin(Math.min(1, u / 6)) + 0.5 * Math.sin(u * 0.3);
        lean(b, 0.02 * D.v, dt);
        return ahead(D, b, dt);
      },
      plan: (D, r) => {
        const out = [[0, true]];
        for (let t = 0; t < 16;) {
          t += 0.8 + r() * 0.8;
          out.push([t, false]);
          t += 0.5 + r() * 0.6;
          out.push([t, true]);
        }
        return out;
      },
      build(D, r) {
        // Pressen stampfen im festen Takt, zur geplanten Zeit sind sie offen
        for (let x = D.x + 9; x < D.x + D.len - 6; x += 8.6 - D.d * 1.4) {
          const i = D.path.findIndex((q) => q.x >= x);
          const { y } = D.path[i];
          clear(D, r, 0.6, (w, ph) => bar(x, y + 3.6, x, y + 11, { ay: 3.4, w, ph, press: true }), 2.1 + D.d * 0.5);
        }
      },
    },
    kugel: {
      hint: 'Halten und loslassen: auf der Kugel balancieren',
      init(D, r, d) {
        D.R = 2.6;
        D.T = 4.2 + d * 2.2;
        D.v = 9;
        D.q = -0.12;
        D.w = 0;
        D.k = 3.4 + d * 2.4;
        D.kicks = Array.from({ length: 8 }, (_, i) => [1.2 + i * 0.9 + r() * 0.4, (r() < 0.5 ? -1 : 1) * (0.25 + d * 0.45)]);
        D.n = 0;
      },
      step(D, b, hold, tap, dt) {
        D.w += (D.k * Math.sin(D.q) + (hold ? 5.4 : -5.4)) * dt;
        if (D.kicks[D.n] && D.t > D.kicks[D.n][0]) D.w += D.kicks[D.n++][1];
        D.q += D.w * dt;
        D.px = D.x + D.v * D.t;
        b.cx = D.px + (D.R + 0.6) * Math.sin(D.q);
        b.cy = D.y - D.R - 0.6 + (D.R + 0.6) * Math.cos(D.q);
        b.a = -D.q;
        go(b, D.v + D.q * 6, 0);
        if (Math.abs(D.q) > 1.05) return 'free';
        if (D.t < D.T) return undefined;
        go(b, 13, 7);
        return 'out';
      },
      // Hält das Gleichgewicht: Der Plan entsteht beim Fahren.
      plan: (D) => ({ steer: () => D.q + D.w * 0.35 < 0 }),
    },
    schuessel: {
      hint: 'Halten beim Vorrollen, loslassen beim Zurückrollen',
      init(D, r, d) {
        D.R = 8 + r() * 2;
        D.hx = D.x + D.R * Math.sin(1.05);
        D.hy = D.y + D.R * Math.cos(1.05);
        D.q = -1.05;
        D.w = 0;
        D.top = 1.3 + d * 0.22;
        D.f = 1.9;
      },
      step(D, b, hold, tap, dt) {
        D.w += (-(17 / D.R) * Math.sin(D.q) + (hold ? D.f / D.R * 1.6 : -0.12 / D.R) - D.w * 0.03) * dt;
        D.q += D.w * dt;
        b.cx = D.hx + D.R * Math.sin(D.q);
        b.cy = D.hy - D.R * Math.cos(D.q);
        b.a = D.q;
        if (D.q < D.top) return undefined;
        go(b, 10, 12);
        return 'out';
      },
      plan: (D) => ({ steer: () => D.w > 0 || D.t < 0.2 }),
    },
  };

  // ---- Fahren ----
  const VIEW = { seil: 30, fass: 30, riesenrad: 32, flipper: 28, schleuder: 30, magnet: 28, planeten: 30, stange: 26, portal: 26, wand: 20, blase: 22, sturz: 24, lift: 22, kugel: 26, schuessel: 26, rakete: 30 };
  // Nur Zustand kopieren, Hindernisse und Weg bleiben geteilt
  const fork = (D) => ({ ...D });
  function enter(D, b) {
    const { first } = D;
    Object.assign(D, first);
    D.t = 0;
    D.ox = b.cx - D.x;
    D.oy = b.cy - D.y;
    b.cx = D.x;
    b.cy = D.y;
    b.w = b.rot = b.air = b.tilt = b.tiltV = 0;
    b.ground = false;
    b.free = false;
    b.a = Math.atan2(Math.sin(b.a), Math.cos(b.a));
  }
  const at = (h, t) => {
    const s = h.w ? Math.sin(h.w * t + h.ph) : 0;
    return { x: h.ax * s, y: h.ay * s };
  };
  // Trifft das Motorrad (Kreis) ein Hindernis?
  function hits(D, b) {
    for (const h of D.haz) {
      const o = at(h, D.t);
      if (h.k === 'o') {
        if (Math.hypot(h.x + o.x - b.cx, h.y + o.y - b.cy) < h.r + 0.45) return 'saw';
        continue;
      }
      if (b.cx < Math.min(h.x, h.x1) - 2 || b.cx > Math.max(h.x, h.x1) + 2) continue;
      const ex = h.x1 - h.x;
      const ey = h.y1 - h.y;
      const u = clamp(((b.cx - h.x - o.x) * ex + (b.cy - h.y - o.y) * ey) / (ex * ex + ey * ey), 0, 1);
      if (Math.hypot(b.cx - h.x - o.x - ex * u, b.cy - h.y - o.y - ey * u) < 0.8 - (h.side ? 0.08 : 0)) return h.press ? 'press' : 'spike';
    }
    const c = D.chase;
    if (c && (b[c.axis] - D[c.axis === 'cx' ? 'x' : 'y']) * c.dir < -c.gap + c.v * D.t) return 'lava';
    if (D.fuse && D.t > D.fuse) return 'fuse';
    return null;
  }
  function run(D, b, hold, tap, dt = DT) {
    D.t += dt;
    const out = KINDS[D.type].step(D, b, hold, tap, dt);
    return out;
  }
  // Fährt den Plan ab. each(b) nach jedem Schritt; Rückgabe: Zustand am Ausgang
  function follow(D, plan, each) {
    const b = { cx: D.x, cy: D.y, a: 0, vx: 14, vy: 0 };
    enter(D, b);
    const taps = [];
    const times = [];
    let was = false;
    let armed = true;
    for (let i = 0; i < 120 * 30; i++) {
      let hold = false;
      let tap = false;
      if (Array.isArray(plan) && KINDS[D.type].tap) tap = taps.length < plan.length && D.t >= plan[taps.length];
      else if (Array.isArray(plan)) hold = plan.reduce((h, q) => (D.t >= q[0] ? q[1] : h), false);
      else if (plan.steer) hold = plan.steer(b);
      else if (plan.until(b)) {
        if (plan.hold) hold = false;
        else tap = armed;
        armed = false;
      } else {
        armed = true;
        hold = !!plan.hold;
      }
      if (!KINDS[D.type].tap) tap = hold && !was;
      if (tap) taps.push(D.t);
      if (!KINDS[D.type].tap && hold !== was) times.push([D.t, hold]);
      was = hold;
      const res = run(D, b, hold, tap);
      each(b, res, hold);
      if (res) return { res, b, taps: KINDS[D.type].tap ? taps : null, times, t: D.t };
    }
    throw new Error('Maschine ohne Ausgang: ' + D.type);
  }

  // Baut eine Maschine mit Eingang bei (x, y). twist: h Verfolger, z Zünder, s schneller, n Nacht
  function make(type, x, y, r, d, twist) {
    const K = KINDS[type];
    if (!K) throw new Error('unbekannte Maschine ' + type);
    const D = { type, x, y, d, t: 0, haz: [], twist };
    if (twist.includes('s')) d = D.d = Math.min(1.15, d + 0.2);
    K.init(D, r, d);
    D.first = { ...D };
    delete D.first.haz;
    const plan = K.plan(D, r, d);
    const path = [];
    let n = 0;
    const end = follow(D, plan, (b, res, hold) => { if (n++ % 6 === 0 || res) path.push({ x: b.cx, y: b.cy, hold }); });
    D.path = path;
    D.plan = Array.isArray(plan) ? plan : end.taps || end.times;
    D.time = end.t;
    if (D.len && !D.H) D.ey = end.b.cy;
    if (D.high) D.ex = end.b.cx;
    if (K.build) K.build(D, r);
    // Was build dazugelegt hat, gehört nicht zum Anfangszustand, bleibt aber erhalten.
    D.first = { ...D.first, ey: D.ey, ex: D.ex };
    const ys = path.map((q) => q.y);
    const xs = path.map((q) => q.x);
    D.low = Math.min(...ys, y) - 7;
    D.x0 = Math.min(...xs) - 8;
    D.x1 = Math.max(...xs) + 8;
    D.exit = { x: end.b.cx, y: end.b.cy, vx: end.b.vx, vy: end.b.vy };
    D.view = VIEW[type] || 25;
    if (twist.includes('h') && !K.aim) {
      const up = type === 'rad' ? 0 : 1;
      // Nur wo man selbst trödeln kann, ist ein Verfolger mehr als Zierde.
      if (['lift', 'rad', 'wand'].includes(type)) {
        const get = (q) => (up ? (q.y - y) * up : q.x - x);
        const gap = 9 - d * 2.5;
        // So schnell, dass der geplante Weg immer genug Vorsprung behält
        let v = Infinity;
        path.forEach((q, i) => { if (i > 12) v = Math.min(v, (get(q) + gap - 4.2) / (i / 20)); });
        D.chase = { axis: up ? 'cy' : 'cx', dir: up || 1, gap, v: Math.max(1, v * 0.8) };
      }
    }
    if (!D.chase && /[hz]/.test(twist) && (K.aim || type === 'portal' || type === 'stange')) D.fuse = D.time + (K.aim || K.tap ? 4.5 : 2.5) - d * 1.4;
    if (type === 'rakete') D.fuse = D.time + 5; // sonst könnte sie ewig kreisen
    if (twist.includes('n')) D.dark = true;
    D.catch = 2.7 - d * 0.6;
    return D;
  }

  // spec: { chain: ['seil', 'fass*'], twist } legt eine ganze Kette in den Stift p
  function lay(p, r, d, spec, CG) {
    d = Math.max(0, d * 0.8 - 0.07 * (spec.chain.length - 1)); // lange Ketten sind für sich schon schwerer
    p.flat(20).cut();
    let x = p.x - 0.6;
    let y = p.y + CG;
    const list = spec.chain.map((type, i) => {
      const D = make(type, x, y, r, d, spec.twist);
      D.no = i;
      D.last = i === spec.chain.length - 1;
      const e = D.exit;
      const t = D.last ? Math.max(0.75, e.vy / G + 0.45) : 0.6;
      x = e.x + e.vx * t;
      y = e.y + e.vy * t - (G * t * t) / 2;
      D.next = { x, y };
      D.slope = (e.vy - G * t) / e.vx;
      return D;
    });
    const end = list[list.length - 1];
    list.forEach((D, i) => { D.fall = Math.min(D.low, list[i + 1] ? list[i + 1].low : y - 12); });
    list[0].road = true;
    p.gear.push(...list);
    for (let i = 0; i < list.length - 1; i++) {
      const e = list[i].exit;
      const fx = e.x + e.vx * 0.3;
      const fy = e.y + e.vy * 0.3 - (G * 0.09) / 2;
      p.gems.push({ x: fx, y: fy });
      // Zwischen zwei Maschinen fliegt man durch ein Sägentor.
      if (d > 0.3 && list[i].type !== 'magnet') {
        const l = Math.hypot(e.vx, e.vy);
        const w = 3.1 - d * 0.5;
        for (const s of [w, -w]) {
          const q = { x: fx - (e.vy / l) * s, y: fy + (e.vx / l) * s, r: 0.75, amp: 0, w: 0, ph: 0 };
          const free = [list[i], list[i + 1]].every((D) => D.path.every((z) => Math.hypot(z.x - q.x, z.y - q.y) > 2.6));
          if (free) p.saws.push(q);
        }
      }
    }
    // Landung: Die Bahn beginnt unter der Flugbahn und ist flacher als sie, damit jeder Flug sie trifft.
    const s = clamp(end.slope * 0.55, -0.7, -0.1);
    p.to(x - 4, y - CG - 0.4);
    p.curve(8, (t) => [8 * t, 8 * t * s]).curve(12, (t) => [12 * t, 12 * s * (t - (t * t) / 2)]).flat(14).cut();
    p.view = 0;
  }
  globalThis.RiderMachines = { KINDS, make, lay, enter, run, hits, at, fork, dash };
})();
