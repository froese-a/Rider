// Testfahrer für die Scratch-Fassung: plant voraus und muss jedes Level in einem Stück schaffen.
// Läuft auf der nach JavaScript übersetzten Fassung derselben Blöcke.
// Aufruf: node testfahrer.mjs [von] [bis] [Mischung] [Datei für die Fahrten]
import fs from 'node:fs';
import { parse, toJS } from './uebersetzer.mjs';
import { bake } from './strecke.mjs';
export function load() {
  const prog = parse(fs.readFileSync(new URL('./quelle/spiel.js', import.meta.url), 'utf8'));
  for (const [k, v] of Object.entries(bake())) prog.lists.set(k, v);
  return toJS(prog);
}
const DYN = ['St_bew', 'St_ang', 'St_cos', 'St_sin', 'St_dx', 'St_dy', 'St_va', 'St_vx', 'St_vy', 'St_zeit', 'St_aus', 'St_weg', 'St_bruch', 'St_u', 'St_u0', 'St_du', 'St_von', 'Dm_da'];
const copy = (S) => {
  const c = { ...S };
  for (const k of DYN) c[k] = S[k].slice();
  return c;
};
// Balkenwaage: warten, bis sie eine Rampe ist. null = steht auf keiner Waage
function onScale(S, slack = 1.7) {
  if (!S.boden) return null;
  const n = S.St_bib[S.stueck];
  if (S.Stk_art[n] !== 13) return null;
  const a = S.St_ang[S.stueck];
  return (S.v > 6 && a > S.Stk_b[n] * 0.5 && S.s > S.Stk_len[n] * 0.12) || a > S.Stk_b[n] - slack;
}
// Tempo-Abschnitt: in der Mitte des erlaubten Bereichs bleiben
function onTempo(S) {
  if (!S.boden) return null;
  const n = S.St_bib[S.stueck];
  if (!S.Stk_vhi[n]) return null;
  const rise = Math.max(0, S.St_y[S.stueck] + S.Stk_kante[n] - S.y);
  return Math.sqrt(Math.max(0, S.v * S.v - 30 * rise)) < (S.Stk_vlo[n] + S.Stk_vhi[n]) / 2;
}
const auto = (S) => onScale(S) ?? onTempo(S);
// n Bilder halten/loslassen, danach am Boden Gas bis Tempo pace, in der Luft nur nach dem Katapult drehen
function look(G, base, n, hold, frames, air, pace = 99) {
  G.S = copy(base);
  const S = G.S;
  let kicked = !air && S.frei === 1;
  let first = null;
  let i = 0;
  for (; i < frames && S.zustand === 1; i++) {
    const was = S.boden;
    if (S.boden) kicked = false;
    else if (S.frei && (!air || first !== null)) kicked = true;
    S.gedrueckt = +(auto(S) ?? (i < n ? hold : S.boden ? S.v < pace : kicked && S.gedreht < 252));
    G.fahre_ein_bild();
    if (!was && S.boden && first === null) first = S.popup === 1 ? 1 : 0;
  }
  G.S = base;
  return { ok: S.zustand !== 2, time: i, first: first || 0 };
}
function gas(G, S, alt) {
  let best = { time: -1, n: 0 };
  for (const far of [110, 62]) {
    if (!alt && look(G, S, 0, true, far, false).ok) return 0;
    for (const n of alt % 2 ? [45, 35, 27, 21, 16, 12, 9, 6, 4, 2] : [2, 4, 6, 9, 12, 16, 21, 27, 35, 45]) {
      const r = look(G, S, n, false, far, false);
      if (r.ok) return n;
      if (r.time > best.time) best = { time: r.time, n };
    }
    for (let v = 10; v <= 21; v += 0.5) if (look(G, S, 0, true, far, false, v).ok) return -v;
  }
  return best.n;
}
function air(G, S, alt) {
  let best;
  for (const far of [125, 68]) {
    best = { val: -1e9, n: 0, ok: false };
    for (let n = alt & 1; n <= 80; n += alt ? 2 : 1) {
      const r = look(G, S, n, true, far, true);
      const val = (r.ok ? 0 : -5000 + r.time) + r.first * (alt > 1 ? -20 : 20);
      if (val > best.val) best = { val, n, ok: r.ok };
      if (r.ok && (r.first || alt > 1)) return n;
    }
    if (best.ok) break;
  }
  return best.n;
}
// Fährt von G.S bis hinter x = until. alt = andere Entscheidungen beim nächsten Versuch
export function ride(G, style, alt = 0, until = Infinity, frames = 30 * 300) {
  const S = G.S;
  const log = [];
  let coast = 0, left = 0, was = 1, k = 0, pace = 99;
  while (S.zustand === 1 && log.length < frames && !(S.boden && S.x > until)) {
    let hold;
    if (style === 'vollgas') hold = S.boden;
    else if (auto(S) !== null) { hold = auto(S); coast = 0; }
    else if (S.boden) {
      if (coast <= 0 && k++ % 6 === 0) {
        coast = gas(G, S, alt);
        pace = coast < 0 ? -coast : 99;
      }
      hold = coast-- <= 0 && S.v < pace;
    } else {
      if (was) { coast = k = 0; pace = 99; left = air(G, S, alt); }
      hold = left-- > 0;
    }
    was = S.boden;
    S.gedrueckt = hold ? 1 : 0;
    log.push(S.gedrueckt);
    G.fahre_ein_bild();
    if (![S.x, S.y, S.winkel, S.v].every(Number.isFinite)) throw new Error('NaN');
  }
  return log;
}
if (process.argv[1].endsWith('testfahrer.mjs')) {
  const G = load();
  const [a = 1, b = 100, mix = 1, out] = process.argv.slice(2);
  const keys = globalThis.RiderLevels.map((l) => [...l.keys]);
  for (let i = +a; i <= +b; i++) {
    const S = G.S;
    S.level = i;
    S.mischung = +mix * 1000 + i;
    G.lade_level(i);
    const edges = [];
    let px = -22 + S.Bst_ex[1];
    for (const n of S.Reihe.slice(1)) edges.push([(px += S.Bst_ex[n]), n]);
    const nameOf = (n) => keys[i - 1][n - S.Lvl_b0[i]];
    S.zustand = 1;
    const saves = [{ S: copy(S), log: [] }];
    const fails = {};
    let no = 0;
    let bad = '';
    let total = 0;
    while (no < edges.length) {
      const base = saves[no];
      G.S = copy(base.S);
      const tries = fails[no] || 0;
      const log = ride(G, 'gut', tries, edges[no][0] + 8);
      if (G.S.zustand === 1 && G.S.x > edges[no][0]) {
        saves[++no] = { S: copy(G.S), log: base.log.concat(log) };
        continue;
      }
      fails[no] = tries + 1;
      total++;
      if (fails[no] > 5) { bad = `${nameOf(edges[no][1])} Abschnitt ${edges[no][1]} g${G.S.grund} u${G.S.tempo_urteil} x${(G.S.x - (no ? edges[no - 1][0] : 8)).toFixed(0)}`; break; }
      // ab dem zweiten Fehlschlag schon den Abschnitt davor anders fahren
      if (tries && no) { no--; fails[no] = (fails[no] || 0) + 1; }
    }
    let log = saves[no].log;
    if (!bad) {
      G.S = copy(saves[no].S);
      log = log.concat(ride(G, 'gut'));
      if (G.S.zustand !== 3) bad = 'Ziel';
    }
    const dia = G.S.dia_fahrt;
    const all = G.S.Dm_da.length - 1;
    G.an_den_start();
    G.S.zustand = 1;
    ride(G, 'vollgas');
    console.log(bad ? 'FEHLER' : 'ok    ', String(i).padStart(3), (log.length / 30).toFixed(0) + ' s', 'Abschnitte', edges.length, 'neu versucht', total, 'Diamanten', dia + '/' + all, bad, '| vollgas', G.S.zustand === 3 ? 'ZIEL' : Math.round((100 * G.S.x) / G.S.ziel_x) + ' %');
    if (out) fs.writeFileSync(out, JSON.stringify({ level: i, mischung: +mix * 1000 + i, log }));
    if (bad) process.exitCode = 1;
  }
}
