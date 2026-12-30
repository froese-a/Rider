// Holt alle 100 Level aus dem Web-Spiel (src/) und macht daraus Listen für Scratch.
// Jeder Abschnitt behält die Gestalt, die er im Web-Spiel in diesem Level hat.
// Kurven werden auf wenige Punkte ausgedünnt.
import '../src/drehteile.js';
import '../src/sim.js';
import '../src/levels.js';
const { Sim, DEFAULTS } = globalThis.RiderSim;
const DEG = 180 / Math.PI;
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
const TYPE = { flap: 1, lift: 2, slide: 3, gear: 5, see: 7, kick: 8, gate: 10, turn: 11, scale: 13 };
const LOOK = ['', 'zahn', 'speichen', 'doppel', 'perlen', 'flossen', 'gewicht', 'kranz', 'leiter', 'feder', 'seil', 'rohr', 'waage', 'pfeile'];

function thin(p) {
  const keep = [0];
  let a = 0;
  const fits = (a, b) => {
    if (p[b].s - p[a].s > 18) return false;
    for (let i = a + 1; i < b; i++) {
      const u = (p[i].s - p[a].s) / (p[b].s - p[a].s);
      const f = (k) => p[a][k] + (p[b][k] - p[a][k]) * u;
      if (Math.hypot(f('x') - p[i].x, f('y') - p[i].y) > 0.03) return false;
      if (Math.abs(f('h') - p[i].h) > 0.05 || Math.abs(f('k') - p[i].k) > 0.03) return false;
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
  list('Bst_s0 Bst_s1 Bst_w0 Bst_w1 Bst_z0 Bst_z1 Bst_d0 Bst_d1 Bst_f Bst_j Bst_sicht Bst_ex Bst_ey'); // Abschnitte
  list('Stk_p0 Stk_p1 Stk_x0 Stk_x1 Stk_y0 Stk_y1 Stk_len Stk_px Stk_py Stk_art Stk_a Stk_b Stk_c Stk_d Stk_max Stk_min Stk_schub Stk_vlo Stk_vhi Stk_kante Stk_welle Stk_lauf Stk_dick Stk_offen Stk_l0 Stk_l1 Stk_bogen Stk_haft Stk_brems Stk_schuss Stk_sprx Stk_spry Stk_blick');
  list('Sag_x Sag_y Sag_r Sag_amp Sag_w Sag_ph Sag_kreis');
  list('Zck_ax Zck_ay Zck_bx Zck_by Zck_nx Zck_ny Zck_j0 Zck_j1 Zck_ox Zck_oy Zck_tx Zck_ty');
  list('Dia_x Dia_y'); // Diamanten
  list('Feld_x0 Feld_x1 Feld_y Feld_g'); // Schwebefelder
  list('Jagd_ab Jagd_r Jagd_v Jagd_p0 Jagd_p1 Weg_x Weg_y'); // Verfolgersägen, Wegpunkte im Abstand 1
  list('Lvl_b0 Lvl_b1');
  let run = 0;

  // Übernimmt die Abschnitte i0 bis i1 eines fertig gebauten Levels
  const take = (sim, no) => {
    const pc = sim.pieces[no];
    const next = sim.marks[no + 1];
    const m0 = sim.marks[no];
    const ox = pc.x0;
    const oy = m0.y;
    L.Bst_s0.push(L.Stk_p0.length + 1);
    const strips = sim.strips.slice(m0.strips, next.strips);
    let lastRun = null;
    for (const st of strips) {
      const p = thin(st.pts);
      const m = st.mv || {};
      const ys = st.pts.map((q) => q.y);
      const e = st.pts.at(-1);
      if (st.loops.length > 1) throw new Error('mehrere Loopings');
      if (st.plate && (lastRun === null || lastRun !== st.run)) run++;
      lastRun = st.plate ? st.run : null;
      L.Stk_p0.push(L.Pkt_x.length + 1);
      for (const q of p) {
        L.Pkt_x.push(r2(q.x - ox));
        L.Pkt_y.push(r2(q.y - oy));
        L.Pkt_s.push(r2(q.s));
        L.Pkt_h.push(Math.round(q.h * DEG * 10) / 10);
        L.Pkt_k.push(r3(q.k));
      }
      L.Pkt_s[L.Pkt_s.length - 1] = r3(st.len);
      L.Stk_p1.push(L.Pkt_x.length);
      L.Stk_x0.push(r2(st.x0 - ox));
      L.Stk_x1.push(r2(st.x1 - ox));
      L.Stk_y0.push(r2(Math.min(...ys) - oy));
      L.Stk_y1.push(r2(Math.max(...ys) - oy));
      L.Stk_len.push(r3(st.len));
      L.Stk_px.push(r3((st.plate ? st.x1 : m.type ? st.px : ox) - ox));
      L.Stk_py.push(r3((st.plate ? st.pts[0].y : m.type ? st.py : oy) - oy));
      if (m.type && !TYPE[m.type]) throw new Error('unbekannte Bewegung ' + m.type);
      L.Stk_art.push(st.plate ? 9 : st.ghost ? 12 : TYPE[m.type] || 0);
      const w = [m.amp || 0, (m.w || 0) * DEG, (m.ph || 0) * DEG, 0];
      const par = {
        flap: [m.from * DEG, m.dur, m.lead || 1.25, m.air ? 1 : 0], lift: w, slide: w,
        gear: [m.turn * DEG, 0, 0, 0], see: [m.rest * DEG, 0, 0, 0], kick: [m.vy, m.spin * DEG, 0, 0],
        gate: [m.turn * DEG, 0, 0, 0], turn: [m.turn * DEG, m.tx || 0, m.ty || 0, 0],
        scale: [m.rest * DEG, m.top * DEG, m.w * DEG, 0],
      }[m.type] || [0, 0, 0, 0];
      'abcd'.split('').forEach((k, i) => L['Stk_' + k].push(r3(par[i])));
      L.Stk_max.push(r3(st.cap || 0));
      L.Stk_min.push(r3(st.min || 0));
      L.Stk_schub.push(st.boost === true ? 29 : r3(st.boost || 0));
      const t = st.tempo || [0, 0];
      L.Stk_vlo.push(r3(t[0]));
      L.Stk_vhi.push(r3(t[1]));
      L.Stk_kante.push(st.tempo ? r3((t[2] ?? e.y) - oy) : 0);
      L.Stk_welle.push(st.plate ? r3(st.len / (st.pace || DEFAULTS.vmax * 0.97)) : 0);
      L.Stk_lauf.push(st.plate ? run : 0);
      L.Stk_dick.push(st.slab ? 0 : 1);
      L.Stk_offen.push(st.open ? 1 : 0);
      const lp = st.loops[0];
      L.Stk_l0.push(lp ? r3(st.pts[lp[0]].s) : 1);
      L.Stk_l1.push(lp ? r3(st.pts[lp[1]].s) : 0);
      L.Stk_bogen.push(st.arc ? 1 : 0);
      L.Stk_haft.push(st.mag || 0);
      L.Stk_brems.push(st.brake || 0);
      L.Stk_schuss.push(st.shot || 0);
      L.Stk_sprx.push(st.bounce ? st.bounce[0] : 0);
      L.Stk_spry.push(st.bounce ? st.bounce[1] : 0);
      L.Stk_blick.push(Math.max(0, LOOK.indexOf(st.look || '')));
    }
    L.Bst_s1.push(L.Stk_p0.length);
    L.Bst_w0.push(L.Sag_x.length + 1);
    for (const w of sim.saws.slice(m0.saws, next.saws)) {
      L.Sag_x.push(r2(w.x - ox));
      L.Sag_y.push(r2(w.y - oy));
      L.Sag_r.push(r2(w.r));
      L.Sag_amp.push(r2(w.amp));
      L.Sag_w.push(r2(w.w * DEG));
      L.Sag_ph.push(r2(w.ph * DEG));
      L.Sag_kreis.push(w.orb || 0);
    }
    L.Bst_w1.push(L.Sag_x.length);
    L.Bst_z0.push(L.Zck_ax.length + 1);
    for (const s of sim.spikes.slice(m0.spikes, next.spikes)) {
      const j = s.jaw;
      const v = [s.a.x - ox, s.a.y - oy, s.b.x - ox, s.b.y - oy, s.nx, s.ny, j ? j.x0 - ox : 0, j ? j.x1 - ox : 0, j ? j.ox : 0, j ? j.oy : 0, (j && j.tx) || 0, (j && j.ty) || 0];
      'ax ay bx by nx ny j0 j1 ox oy tx ty'.split(' ').forEach((k, i) => L['Zck_' + k].push(r2(v[i])));
    }
    L.Bst_z1.push(L.Zck_ax.length);
    // Diamanten: In Loopings bleiben alle, sonst jeder dritte.
    const loops = strips.filter((s) => s.loops.length || (s.mv && s.mv.type === 'gear')).flatMap((s) => s.pts.filter((_, i) => i % 2 === 0));
    L.Bst_d0.push(L.Dia_x.length + 1);
    let n = no;
    for (const q of m0.gems.sort((a, b) => a.x - b.x)) {
      const inLoop = loops.some((o) => Math.hypot(o.x - q.x, o.y - q.y) < 1.3);
      if (!inLoop && !q.keep && n++ % 3) continue;
      L.Dia_x.push(r2(q.x - ox));
      L.Dia_y.push(r2(q.y - oy));
    }
    L.Bst_d1.push(L.Dia_x.length);
    const z = sim.zones.slice(m0.zones, next.zones);
    if (z.length > 2) throw new Error('mehr als zwei Schwebefelder');
    L.Bst_f.push(z.length ? L.Feld_x0.length + 1 : 0);
    for (const q of [...z, ...(z.length === 1 ? [{ x0: ox, x1: ox, y: oy, g: 1 }] : [])]) {
      L.Feld_x0.push(r2(q.x0 - ox));
      L.Feld_x1.push(r2(q.x1 - ox));
      L.Feld_y.push(r2(q.y - oy));
      L.Feld_g.push(q.g);
    }
    const h = sim.hunts.slice(m0.hunts, next.hunts);
    if (h.length > 1) throw new Error('zwei Jagden');
    L.Bst_j.push(h.length ? L.Jagd_ab.length + 1 : 0);
    for (const q of h) {
      L.Jagd_ab.push(r2(q.from - ox));
      L.Jagd_r.push(q.r);
      L.Jagd_v.push(r3(q.v));
      L.Jagd_p0.push(L.Weg_x.length + 1);
      for (let i = 0; i < q.pts.length; i += 4) {
        L.Weg_x.push(r2(q.pts[i].x - ox));
        L.Weg_y.push(r2(q.pts[i].y - oy));
      }
      L.Jagd_p1.push(L.Weg_x.length);
    }
    L.Bst_sicht.push(r2(m0.view || 0));
    L.Bst_ex.push(r3(pc.x1 - ox));
    L.Bst_ey.push(r3(next.y - oy));
  };
  // Baut ein Level und merkt sich, was zu welchem Abschnitt gehört
  const build = (level) => {
    const add = Sim.prototype.add;
    const marks = [];
    Sim.prototype.add = function (type, d) {
      const push = this.gems.push;
      const mark = { strips: this.strips.length, saws: this.saws.length, spikes: this.spikes.length, zones: this.zones.length, hunts: this.hunts.length, y: this.penY };
      const views = this.views.length;
      // alle Diamanten abfangen, bevor das Web-Spiel zwei Drittel weglässt
      const sort = Array.prototype.sort;
      Array.prototype.sort = function (f) {
        if (this.length && this[0] && this[0].x !== undefined && !mark.gems) mark.gems = this.slice();
        return sort.call(this, f);
      };
      try {
        add.call(this, type, d);
      } finally {
        Array.prototype.sort = sort;
        this.gems.push = push;
      }
      mark.gems ||= [];
      if (this.views.length > views) mark.view = this.views.at(-1)[1] - this.pieces.at(-1).x0;
      marks.push(mark);
    };
    let sim;
    try {
      sim = new Sim(1, { level });
    } finally {
      Sim.prototype.add = add;
    }
    marks.push({ strips: sim.strips.length, saws: sim.saws.length, spikes: sim.spikes.length, zones: sim.zones.length, hunts: sim.hunts.length, y: sim.penY });
    sim.marks = marks;
    return sim;
  };
  const LV = globalThis.RiderLevels;
  LV.forEach((l, i) => {
    const sim = build({ ...l, track: [...l.keys].join('') });
    if (i === 0) {
      take(sim, 0); // Abschnitt 1 = Start
      take(sim, sim.pieces.length - 1); // Abschnitt 2 = Ziel
    }
    L.Lvl_b0.push(L.Bst_s0.length + 1);
    for (let k = 1; k < sim.pieces.length - 1; k++) take(sim, k);
    L.Lvl_b1.push(L.Bst_s0.length);
  });
  return L;
}
if (process.argv[1].endsWith('strecke.mjs')) {
  const L = bake();
  for (const [k, v] of Object.entries(L)) if (v.some((q) => typeof q !== 'number' || !Number.isFinite(q))) console.log('kaputt', k);
  console.log('Größe', (JSON.stringify(L).length / 1e6).toFixed(2), 'MB, Punkte', L.Pkt_x.length, 'Stücke', L.Stk_p0.length, 'Diamanten', L.Dia_x.length);
  console.log('je Level', L.Lvl_b0.map((b, i) => L.Bst_d1[L.Lvl_b1[i] - 1] - L.Bst_d0[b - 1] + 1).join(' '));
}
