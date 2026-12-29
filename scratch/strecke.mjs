// Holt Bausteine und Level aus dem Web-Spiel (src/sim.js, src/levels.js) und
// macht daraus Listen für Scratch. Kurven werden auf wenige Punkte ausgedünnt.
import '../src/sim.js';
import '../src/levels.js';
const { Sim, TYPES, DEFAULTS, wrap } = globalThis.RiderSim;
const DEG = 180 / Math.PI;
const r3 = (v) => Math.round(v * 1000) / 1000;
export const STEPS = 6; // Schwierigkeitsstufen je Baustein: d = 0, 0.2 … 1
export const VARIANTS = 2;
const TYPE = { flap: 1, lift: 2, slide: 3, tip: 4, gear: 5, swing: 6, see: 7, kick: 8 };

function thin(p) {
  const keep = [0];
  let a = 0;
  const fits = (a, b) => {
    if (p[b].s - p[a].s > 18) return false;
    for (let i = a + 1; i < b; i++) {
      const u = (p[i].s - p[a].s) / (p[b].s - p[a].s);
      const f = (k) => p[a][k] + (p[b][k] - p[a][k]) * u;
      if (Math.hypot(f('x') - p[i].x, f('y') - p[i].y) > 0.025) return false;
      if (Math.abs(f('h') - p[i].h) > 0.03 || Math.abs(f('k') - p[i].k) > 0.02) return false;
    }
    return true;
  };
  for (let b = 2; b < p.length; b++) {
    if (!fits(a, b)) {
      a = b - 1;
      keep.push(a);
    }
  }
  keep.push(p.length - 1);
  return keep.map((i) => p[i]);
}

export function bake() {
  const L = {};
  const list = (names) => names.split(' ').forEach((n) => (L[n] = []));
  list('Pkt_x Pkt_y Pkt_s Pkt_h Pkt_k'); // Punkte der Fahrbahn
  list('Bst_name Bst_s0 Bst_s1 Bst_w0 Bst_w1 Bst_z0 Bst_z1 Bst_f0 Bst_f1 Bst_ex Bst_ey'); // Bausteine
  list('Stk_p0 Stk_p1 Stk_x0 Stk_x1 Stk_y0 Stk_y1 Stk_len Stk_px Stk_py Stk_art Stk_a Stk_b Stk_c Stk_d Stk_max Stk_min Stk_schub Stk_vlo Stk_vhi Stk_kante Stk_welle Stk_dick Stk_offen Stk_loop Stk_bogen');
  list('Sag_x Sag_y Sag_r Sag_amp Sag_w Sag_ph Sag_kreis');
  list('Zck_ax Zck_ay Zck_bx Zck_by Zck_nx Zck_ny');
  list('Flg_x Flg_y');
  const pieces = [['start', '<'], ['kontrolle', '|'], ['ziel', '>'], ...Object.entries(TYPES).map(([k, t]) => [k, t.key])];
  for (const [type, key] of pieces) {
    const plain = '<|>'.includes(key);
    for (let step = 0; step < (plain ? 1 : STEPS); step++) {
      for (let v = 0; v < (plain ? 1 : VARIANTS); v++) {
        // Ein leeres Level liefert den Stift des Web-Spiels; daraus nur den neuen Baustein nehmen.
        const sim = new Sim(1, { level: { track: '', d: 0, seed: 17 + v * 101 + step * 7 } });
        const n0 = [sim.strips.length, sim.saws.length, sim.spikes.length, sim.paths.length];
        const ox = sim.penX;
        const oy = sim.penY;
        sim.add(type, step / (STEPS - 1));
        L.Bst_name.push(plain ? key : `${key}${step}${v}`);
        L.Bst_s0.push(L.Stk_p0.length + 1);
        for (const st of sim.strips.slice(n0[0])) {
          const p = thin(st.pts);
          const m = st.mv || {};
          const big = st.pts.map((q) => q.y);
          L.Stk_p0.push(L.Pkt_x.length + 1);
          for (const q of p) {
            L.Pkt_x.push(r3(q.x - ox));
            L.Pkt_y.push(r3(q.y - oy));
            L.Pkt_s.push(r3(q.s));
            L.Pkt_h.push(r3(q.h * DEG));
            L.Pkt_k.push(Math.round(q.k * 1e4) / 1e4);
          }
          L.Stk_p1.push(L.Pkt_x.length);
          L.Stk_x0.push(r3(st.x0 - ox));
          L.Stk_x1.push(r3(st.x1 - ox));
          L.Stk_y0.push(r3(Math.min(...big) - oy));
          L.Stk_y1.push(r3(Math.max(...big) - oy));
          L.Stk_len.push(r3(st.len));
          L.Stk_px.push(r3(st.px - ox));
          L.Stk_py.push(r3(st.py - oy));
          L.Stk_art.push(st.plate ? 9 : TYPE[m.type] || 0);
          const w = [m.amp || 0, (m.w || 0) * DEG, (m.ph || 0) * DEG, 0];
          const par = {
            flap: [m.from * DEG, m.dur, m.lead || 1.25, m.air ? 1 : 0], lift: w, slide: w,
            swing: [(m.amp || 0) * DEG, w[1], w[2], 0], tip: [m.turn * DEG, m.dur, m.lead, 0],
            gear: [m.turn * DEG, 0, 0, 0], see: [m.rest * DEG, 0, 0, 0], kick: [m.vy, m.spin * DEG, 0, 0],
          }[m.type] || [0, 0, 0, 0];
          'abcd'.split('').forEach((k, i) => L['Stk_' + k].push(r3(par[i])));
          L.Stk_max.push(r3(st.cap || 0));
          L.Stk_min.push(r3(st.min || 0));
          L.Stk_schub.push(st.boost === true ? 29 : r3(st.boost || 0));
          const t = st.tempo || [0, 0];
          L.Stk_vlo.push(r3(t[0]));
          L.Stk_vhi.push(r3(t[1]));
          L.Stk_kante.push(r3((t[2] ?? st.pts.at(-1).y) - oy));
          L.Stk_welle.push(st.plate ? r3(3.25 / (st.pace || DEFAULTS.vmax * 0.97)) : 0);
          L.Stk_dick.push(st.slab ? 0 : 1);
          L.Stk_offen.push(st.open ? 1 : 0);
          L.Stk_loop.push(st.loops.length ? 1 : 0);
          L.Stk_bogen.push(st.arc ? 1 : 0);
        }
        L.Bst_s1.push(L.Stk_p0.length);
        L.Bst_w0.push(L.Sag_x.length + 1);
        for (const w of sim.saws.slice(n0[1])) {
          L.Sag_x.push(r3(w.x - ox));
          L.Sag_y.push(r3(w.y - oy));
          L.Sag_r.push(r3(w.r));
          L.Sag_amp.push(r3(w.amp));
          L.Sag_w.push(r3(w.w * DEG));
          L.Sag_ph.push(r3(w.ph * DEG));
          L.Sag_kreis.push(w.orb || 0);
        }
        L.Bst_w1.push(L.Sag_x.length);
        L.Bst_z0.push(L.Zck_ax.length + 1);
        for (const s of sim.spikes.slice(n0[2])) {
          L.Zck_ax.push(r3(s.a.x - ox));
          L.Zck_ay.push(r3(s.a.y - oy));
          L.Zck_bx.push(r3(s.b.x - ox));
          L.Zck_by.push(r3(s.b.y - oy));
          L.Zck_nx.push(r3(s.nx));
          L.Zck_ny.push(r3(s.ny));
        }
        L.Bst_z1.push(L.Zck_ax.length);
        L.Bst_f0.push(L.Flg_x.length + 1);
        for (const q of sim.paths.slice(n0[3]).flat()) {
          L.Flg_x.push(r3(q.x - ox));
          L.Flg_y.push(r3(q.y - oy));
        }
        L.Bst_f1.push(L.Flg_x.length);
        L.Bst_ex.push(r3(sim.penX - ox));
        L.Bst_ey.push(r3(sim.penY - oy));
      }
    }
  }
  const LV = globalThis.RiderLevels;
  L.Level_Strecke = LV.map((_, i) => LV.draw(i, 4242 + i * 7919).track);
  L.Level_Schwere = LV.map((l) => r3(l.d));
  return L;
}
