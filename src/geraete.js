// Aussehen der Maschinen aus maschinen.js. Grün ist, was einen trägt, Rot ist gefährlich.
// g bringt Zeichenhilfen in Metern mit (siehe game.js, drawGear):
//   L(punkte, farbe, breite, zu)  F(punkte, farbe, deckkraft)  C(x, y, r, farbe, breite, von, bis)  O(x, y, r, farbe)
//   saw(x, y, r)  a, b = Farben der Welt  clock = Zeit  bike = { x, y, a, on, hold }
(() => {
  const TAU = Math.PI * 2;
  const GREEN = '#12f04c';
  const RED = '#ff2014';
  const WHITE = '#ffffff';
  const CG = 0.62;
  const { at } = globalThis.RiderMachines;
  const polar = (x, y, r, a) => [x + r * Math.cos(a), y + r * Math.sin(a)];
  const turn = (x, y, a, pts) => pts.map(([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]);
  const post = (g, x, y, h) => {
    g.F([[x - 1.6, y - h], [x, y], [x + 1.6, y - h]], g.a, 0.14);
    g.L([[x - 1.6, y - h], [x, y], [x + 1.6, y - h]], g.a, 0.12);
  };

  const DRAW = {
    seil(D, g, p) {
      g.L([[D.hx - 2, D.hy + 0.9], [D.hx, D.hy], [D.hx + 2, D.hy + 0.9], [D.hx - 2, D.hy + 0.9]], g.a, 0.14);
      const e = p.on || !D.used ? [p.x, p.y] : [D.hx + D.L * Math.sin(0.4 * Math.sin(g.clock * 3)), D.hy - D.L * Math.cos(0.4 * Math.sin(g.clock * 3))];
      g.L([[D.hx, D.hy], e], GREEN, 0.14);
      g.O(D.hx, D.hy, 0.32, WHITE);
      g.C(...e, 0.9, GREEN, 0.14);
    },
    fass(D, g) {
      g.C(D.x, D.y, 2, GREEN, 0.18);
      g.L(turn(D.x, D.y, D.q, [[-1.5, -1.15], [2.7, -1.15], [2.7, 1.15], [-1.5, 1.15]]), GREEN, 0.2, true);
      g.F(turn(D.x, D.y, D.q, [[-1.5, -1.15], [2.7, -1.15], [2.7, 1.15], [-1.5, 1.15]]), GREEN, 0.16);
      for (const u of [-0.4, 0.9, 2]) g.L(turn(D.x, D.y, D.q, [[u, -1.15], [u, 1.15]]), GREEN, 0.09);
      g.L(turn(D.x, D.y, D.q, [[3.6, -0.6], [4.4, 0], [3.6, 0.6]]), WHITE, 0.14);
    },
    riesenrad(D, g) {
      post(g, D.hx, D.hy, D.R + 2.5);
      g.C(D.hx, D.hy, D.R, GREEN, 0.18);
      g.C(D.hx, D.hy, D.R * 0.82, GREEN, 0.07);
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 - D.q + (i / 8) * TAU;
        const [x, y] = polar(D.hx, D.hy, D.R, a);
        g.L([[D.hx, D.hy], [x, y]], GREEN, 0.07);
        g.C(x, y - 0.15, 1, i ? GREEN : WHITE, 0.13, Math.PI, TAU);
      }
      g.O(D.hx, D.hy, 0.45, WHITE);
    },
    flipper(D, g, p) {
      const a = D.used && !p.on ? 0.55 : -0.4;
      const q = turn(D.x - 1, D.y - CG + 0.25, a, [[0, 0.1], [8.2, -0.15], [8.2, -0.45], [0, -1.1]]);
      g.F(q, GREEN, 0.25);
      g.L(q, GREEN, 0.18, true);
      g.O(q[0][0], q[0][1] - 0.5, 0.5, WHITE);
    },
    schleuder(D, g, p) {
      const y = D.y - CG;
      g.L([[D.x + 1.6, y - 2.6], [D.x + 1.6, y - 0.2], [D.x + 0.8, y + 2]], GREEN, 0.26);
      g.L([[D.x + 1.6, y - 0.2], [D.x + 2.6, y + 1.8]], GREEN, 0.26);
      const e = p.on ? [p.x - 0.9, p.y] : [D.x, D.y];
      const c = p.on && D.q > 0.75 ? RED : WHITE;
      g.L([[D.x + 0.8, y + 2], e, [D.x + 2.6, y + 1.8]], c, 0.12);
      if (p.on && D.on) g.L([[p.x - 1.2, p.y + 1.7], [p.x - 1.2 + 2.6 * D.q, p.y + 1.7]], GREEN, 0.3);
    },
    magnet(D, g, p) {
      const y = D.y + 8;
      g.L([[D.x - 1, y], [D.x + D.len + 1, y]], g.a, 0.2);
      for (let x = D.x; x < D.x + D.len; x += 2) g.L([[x, y], [x + 1, y + 0.8], [x + 2, y]], g.a, 0.07);
      const x = p.on ? p.x : D.used ? D.x + D.len : D.x;
      const h = p.on ? p.y + 1.2 : D.y + 3.5;
      g.L([[x - 0.8, y], [x + 0.8, y]], WHITE, 0.4);
      g.L([[x, y], [x, h + 1]], WHITE, 0.1);
      g.C(x, h + 0.2, 0.85, p.on && p.hold ? GREEN : WHITE, 0.34, 0, Math.PI);
      if (p.on && p.hold) for (const u of [-0.8, 0, 0.8]) g.L([[x + u, h], [x + u * 0.8, h - 0.8]], GREEN, 0.07);
    },
    planeten(D, g) {
      D.ps.forEach((q, i) => {
        const c = i === D.i ? GREEN : i === D.i + 1 ? WHITE : g.a;
        g.O(q.x, q.y, q.r, g.block);
        g.C(q.x, q.y, q.r, c, 0.2);
        g.C(q.x - q.r * 0.3, q.y + q.r * 0.25, q.r * 0.25, c, 0.09);
        g.C(q.x + q.r * 0.35, q.y - q.r * 0.3, q.r * 0.16, c, 0.09);
        if (i % 2) g.L(turn(q.x, q.y, 0.4, Array.from({ length: 21 }, (_, k) => [Math.cos((k / 20) * TAU) * q.r * 1.7, Math.sin((k / 20) * TAU) * q.r * 0.3])), g.b, 0.08);
      });
    },
    stange(D, g, p) {
      D.ps.forEach((q, i) => {
        const c = i === D.i + 1 ? GREEN : i <= D.i ? WHITE : g.a;
        g.C(q.x, q.y, i === D.i + 1 ? 0.95 : 0.6, c, 0.16);
        g.O(q.x, q.y, 0.22, c);
      });
      if (D.used && !p.on) return;
      const q = D.ps[D.i];
      const e = polar(q.x, q.y, D.L, D.q);
      g.L([[q.x, q.y], e], GREEN, 0.34);
      g.C(...e, 0.5, WHITE, 0.16);
    },
    portal(D, g) {
      for (let i = 0; i < D.n; i++) {
        const x = D.x + i * 7;
        for (const [y, c] of [[D.y - 5.6, g.b], [D.y - 5 + D.H + 0.6, GREEN]]) {
          for (const k of [1, 0.7, 0.4]) {
            g.L(Array.from({ length: 25 }, (_, n) => {
              const a = (n / 24) * TAU + g.clock * 2;
              return [x + Math.cos(a) * 2 * k, y + Math.sin(a) * 0.5 * k];
            }), c, k === 1 ? 0.2 : 0.08);
          }
        }
        for (const u of [-1.9, 1.9]) g.L([[x + u, D.y - 5.4], [x + u, D.y + 5.4]], g.a, 0.04);
      }
    },
    springer(D, g) {
      const y = D.y - CG;
      g.L([[D.x - 1, y], [D.x + D.len + 0.5, y]], GREEN, 0.22);
      for (let x = D.x; x < D.x + D.len; x += 2) g.L([[x, y - 0.2], [x + 0.7, y - 0.8], [x, y - 1.4]], GREEN, 0.08);
    },
    umkehr(D, g) {
      for (const [y, s] of [[D.y - CG, -1], [D.y + D.H + CG, 1]]) {
        const on = D.up === (s > 0 ? 1 : 0);
        g.L([[D.x - 1, y], [D.x + D.len + 0.5, y]], on ? GREEN : g.a, 0.22);
        for (let x = D.x + 1; x < D.x + D.len; x += 3) g.L([[x - 0.5, y + s * 0.5], [x, y + s * 1.1], [x + 0.5, y + s * 0.5]], on ? GREEN : g.a, 0.08);
      }
    },
    gleise(D, g) {
      for (let l = 0; l < D.n; l++) {
        const y = D.y + l * 3.1 - CG;
        const c = l === D.i ? GREEN : g.a;
        g.L([[D.x - 1, y], [D.x + D.len + 0.5, y]], c, 0.18);
        for (let x = D.x; x < D.x + D.len; x += 1.6) g.L([[x, y - 0.12], [x, y - 0.45]], c, 0.16);
      }
    },
    wand(D, g) {
      const top = D.top;
      for (const [x, s] of [[D.x - CG, -1], [D.x + D.W + CG, 1]]) {
        const y0 = s < 0 ? D.y - 1 : D.y - 6;
        g.L([[x, y0], [x, top + (s < 0 ? 4 : -1.5)]], GREEN, 0.24);
        for (let y = y0; y < top - 1; y += 1.6) g.L([[x, y], [x + s * 0.7, y - 0.7]], GREEN, 0.08);
      }
    },
    jet(D, g, p) {
      if (!p.on) return;
      const f = p.hold ? -0.5 : 0.35;
      for (const s of [1, 0.7]) g.L(turn(p.x, p.y, p.a, [[0.5, 0.1], [-0.5, 1.5 * s + f], [-1.7, 1.9 * s + f * 2], [-0.8, 0.2]]), s === 1 ? GREEN : WHITE, 0.12, true);
      if (p.hold) g.F(turn(p.x, p.y, p.a - 0.9, [[-0.7, 0.35], [-2.6 - Math.random(), 0], [-0.7, -0.35]]), '#ffb32e', 0.9);
    },
    welle(D, g, p) {
      if (!p.on) return;
      const q = turn(p.x, p.y, p.a, [[1.9, 0], [-1.3, 1.1], [-0.7, 0], [-1.3, -1.1]]);
      g.F(q, GREEN, 0.25);
      g.L(q, GREEN, 0.14, true);
    },
    tauchen(D, g, p) {
      const y = D.y - 0.2;
      const top = [];
      for (let x = D.x - 1; x <= D.x + D.len + 1; x += 1.5) top.push([x, y + Math.sin(x * 0.8 + g.clock * 2) * 0.18]);
      g.F([...top, [D.x + D.len + 1, D.deep - 0.4], [D.x - 1, D.deep - 0.4]], '#2f8bff', 0.1);
      g.L(top, '#7fd4ff', 0.18);
      for (let i = 0; i < 14; i++) {
        const u = (i * 0.618 + g.clock * 0.12) % 1;
        g.C(D.x + ((i * 7.3) % D.len), D.deep + u * (y - D.deep - 0.5), 0.12 + (i % 3) * 0.08, '#7fd4ff', 0.05);
      }
      if (p.on) g.C(p.x, p.y, 1.35, GREEN, 0.12);
    },
    rakete(D, g, p) {
      g.C(D.fx, D.fy, 2.3 - D.d * 0.5, GREEN, 0.2);
      g.C(D.fx, D.fy, 1.2 + 0.3 * Math.sin(g.clock * 5), GREEN, 0.09);
      if (D.used && !p.on) return;
      const a = p.on ? p.a : 0;
      const q = turn(p.x, p.y - 0.55, a, [[2.5, 0], [1.5, 0.55], [-1.6, 0.55], [-2.3, 1.1], [-1.9, 0], [-2.3, -1.1], [-1.6, -0.55], [1.5, -0.55]]);
      g.F(q, g.block, 0.8);
      g.L(q, GREEN, 0.15, true);
      if (p.on) g.F(turn(p.x, p.y - 0.55, a, [[-1.9, 0.45], [-3.6 - Math.random() * 1.2, 0], [-1.9, -0.45]]), '#ffb32e', 0.9);
    },
    blase(D, g, p) {
      if (D.used && !p.on) return;
      const s = 0.06 * Math.sin(g.clock * 5);
      g.L(Array.from({ length: 33 }, (_, i) => [p.x + Math.cos((i / 32) * TAU) * 1.35 * (1 + s), p.y + 0.1 + Math.sin((i / 32) * TAU) * 1.35 * (1 - s)]), GREEN, 0.14);
      g.C(p.x, p.y + 0.1, 1.05, WHITE, 0.1, 1.9, 2.7);
    },
    sturz(D, g, p) {
      if (!p.on) return;
      for (let i = 0; i < 7; i++) {
        const u = (i * 0.37 + g.clock * 2.2) % 1;
        const x = p.x + ((i * 1.7) % 5) - 2.5;
        g.L([[x, p.y - 7 + u * 16], [x, p.y - 5 + u * 16]], WHITE, 0.05);
      }
      const q = turn(p.x, p.y, 0, [[-1.6, 1.9], [-0.9, 2.7], [0, 3], [0.9, 2.7], [1.6, 1.9]]);
      g.L(q, GREEN, 0.18, true);
      g.L([q[0], [p.x, p.y + 0.3], q[4]], GREEN, 0.07);
    },
    winde(D, g, p) {
      const y = (x) => D.y + 1.4 + (x - D.x) * D.slope;
      g.L([[D.x - 1, y(D.x - 1)], [D.x + D.len + 1, y(D.x + D.len + 1)]], g.a, 0.18);
      if (D.used && !p.on) return;
      g.L([[p.x - 0.7, y(p.x) + 0.25], [p.x + 0.7, y(p.x) + 0.25]], WHITE, 0.35);
      g.L([[p.x, y(p.x)], [p.x, p.y + 0.4]], GREEN, 0.12);
    },
    schalter(D, g) {
      const y = D.y - CG;
      for (const s of D.segs) {
        const solid = s.on === null || s.on === g.hold;
        const c = s.on === null ? g.a : s.on ? GREEN : WHITE;
        if (solid) g.L([[s.x0, y], [s.x1, y]], c, 0.26);
        else for (let x = s.x0; x < s.x1; x += 1.4) g.L([[x, y], [Math.min(s.x1, x + 0.5), y]], c, 0.08);
        if (s.on !== null) for (let x = s.x0 + 0.6; x < s.x1; x += 1.8) g.L([[x, y - 0.4], [x + 0.6, y - (s.on ? 1.1 : 0.4)], [x + 1.2, y - 0.4]], c, 0.07);
      }
    },
    lift(D, g, p) {
      const x = D.x + 3;
      for (const u of [-2.2, 2.2]) g.L([[x + u, D.y - 3], [x + u, D.y + D.high]], g.a, 0.08);
      const y = (p.on ? p.y : D.used ? D.y + D.high : D.y) - CG;
      const v = p.on ? D.vy : 0;
      g.L([[x - (D.used ? 2.1 : 3.6), y], [x + 2.1, y]], GREEN, 0.26);
      for (const u of [-1.2, 1.2]) {
        g.C(x + u, y - 0.75, 0.6, GREEN, 0.13);
        g.L([polar(x + u, y - 0.75, 0.6, D.t * v), polar(x + u, y - 0.75, 0.6, D.t * v + Math.PI)], GREEN, 0.09);
      }
    },
    rad(D, g, p) {
      const pts = [];
      for (let u = -1; u <= D.len + 1; u += 1) pts.push([D.x + u, D.y - 2.2 + 0.8 * Math.sin(Math.min(1, Math.max(0, u) / 6)) + 0.5 * Math.sin(u * 0.3)]);
      g.L(pts, g.a, 0.2);
      for (let i = 4; i < pts.length - 3; i += 1) g.F([[pts[i][0] - 0.4, pts[i][1]], [pts[i][0], pts[i][1] + 0.55], [pts[i][0] + 0.4, pts[i][1]]], RED, 0.9);
      if (D.used && !p.on) return;
      g.C(p.x, p.y, 2.05, GREEN, 0.22);
      for (let i = 0; i < 12; i++) g.L([polar(p.x, p.y, 1.65, D.q + (i / 12) * TAU), polar(p.x, p.y, 2.05, D.q + (i / 12) * TAU)], GREEN, 0.1);
    },
    kugel(D, g, p) {
      const x = p.on ? D.px : D.used ? D.x + D.v * D.T : D.x;
      const y = D.y - D.R - 0.6;
      g.L([[D.x - 3, y - D.R], [D.x + D.v * D.T + 4, y - D.R]], g.a, 0.18);
      const a = -(x - D.x) / D.R;
      g.O(x, y, D.R, g.block);
      g.C(x, y, D.R, GREEN, 0.22);
      for (let i = 0; i < 3; i++) g.L([polar(x, y, D.R, a + (i / 3) * Math.PI), polar(x, y, D.R, a + (i / 3 + 1) * Math.PI)], GREEN, 0.09);
      for (const k of D.kicks) {
        const kx = D.x + D.v * k[0];
        if (k[0] < D.T) g.L([[kx - 0.4, y - D.R], [kx, y - D.R + 0.35], [kx + 0.4, y - D.R]], g.b, 0.12);
      }
    },
    schuessel(D, g) {
      const R = D.R + CG;
      g.L(Array.from({ length: 41 }, (_, i) => polar(D.hx, D.hy, R, -Math.PI / 2 - 1.12 + (i / 40) * (1.12 + D.top))), GREEN, 0.24);
      for (let i = 1; i < 14; i++) {
        const a = -Math.PI / 2 - 1.1 + (i / 14) * (1.1 + D.top);
        g.L([polar(D.hx, D.hy, R + 0.2, a), polar(D.hx, D.hy, R + 0.9, a)], GREEN, 0.08);
      }
    },
  };

  function comb(g, h, o) {
    // Stachelleiste, side = 1 oder -1: nur eine Seite, sonst beide
    const x = h.x + o.x;
    const y = h.y + o.y;
    const ex = h.x1 - h.x;
    const ey = h.y1 - h.y;
    const l = Math.hypot(ex, ey) || 1;
    // Seite 1 heißt oben, bei senkrechten Wänden rechts
    let nx = -ey / l;
    let ny = ex / l;
    if (ny < -0.01 || (Math.abs(ny) <= 0.01 && nx < 0)) {
      nx *= -1;
      ny *= -1;
    }
    const n = Math.max(1, Math.round(l / 0.8));
    const edge = (s, from) => {
      const pts = [];
      for (let i = 0; i < n; i++) {
        const k = from ? n - i : i;
        const m = from ? k - 0.5 : k + 0.5;
        pts.push([x + (ex * k) / n, y + (ey * k) / n], [x + (ex * m) / n + nx * s, y + (ey * m) / n + ny * s]);
      }
      return pts;
    };
    const a = h.side ? h.side * 0.5 : 0.45;
    const b = h.side ? -h.side * 0.2 : -0.45;
    const back = h.side ? [[x + ex + nx * b, y + ey + ny * b], [x + nx * b, y + ny * b]] : edge(b, true);
    const pts = [...edge(a), [x + ex, y + ey], ...back];
    g.F(pts, '#a30508', 1);
    g.L(pts, RED, 0.08, true);
  }

  function draw(D, g, p) {
    if (D.no > 0 && !D.used) {
      const s = 1 + 0.06 * Math.sin(g.clock * 6);
      for (let i = 0; i < 6; i++) g.C(D.x, D.y, D.catch * s, GREEN, 0.12, (i / 6) * TAU + g.clock, (i / 6) * TAU + g.clock + 0.6);
    }
    DRAW[D.type](D, g, p.on || !D.used ? p : { ...p, on: false });
    for (const h of D.haz) {
      const o = at(h, D.t);
      if (h.k === 'l') comb(g, h, o);
      else if (h.mine) {
        for (let i = 0; i < 8; i++) g.L([polar(h.x, h.y, h.r * 0.7, (i / 8) * TAU), polar(h.x, h.y, h.r * 1.15, (i / 8) * TAU)], RED, 0.16);
        g.O(h.x, h.y, h.r * 0.8, '#a30508');
        g.C(h.x, h.y, h.r * 0.8, RED, 0.12);
      } else {
        if (h.ax) g.L([[h.x - h.ax, h.y], [h.x + h.ax, h.y]], '#a30508', 0.09);
        g.saw(h.x + o.x, h.y + o.y, h.r);
      }
    }
    const c = D.chase;
    if (c && p.on) {
      // Lava: steigt von unten oder rollt von links nach
      const at0 = (c.axis === 'cx' ? D.x : D.y) + c.dir * (c.v * D.t - c.gap);
      const pts = [];
      for (let u = -16; u <= 16; u += 1) {
        const w = at0 + Math.sin(u * 0.9 + g.clock * 5) * 0.35;
        pts.push(c.axis === 'cx' ? [w, p.y + u] : [p.x + u, w]);
      }
      const far = at0 - c.dir * 30;
      g.F([...pts, ...(c.axis === 'cx' ? [[far, p.y + 16], [far, p.y - 16]] : [[p.x + 16, far], [p.x - 16, far]])], '#ff4a12', 0.5);
      g.L(pts, '#ffb32e', 0.25);
    }
    if (D.fuse && p.on) {
      const u = Math.max(0, 1 - D.t / D.fuse);
      g.C(p.x, p.y, 2.3, u < 0.35 ? RED : '#ffd23f', 0.16, Math.PI / 2, Math.PI / 2 + u * TAU);
    }
  }
  globalThis.RiderGear = { draw };
})();
