// Testfahrer für die Scratch-Fassung: plant voraus und muss jedes Level schaffen.
// Läuft auf der nach JavaScript übersetzten Fassung derselben Blöcke.
import fs from 'node:fs';
import { parse, toJS } from './uebersetzer.mjs';
import { bake } from './strecke.mjs';
export function load() {
  const prog = parse(fs.readFileSync(new URL('./quelle/spiel.js', import.meta.url), 'utf8'));
  for (const [k, v] of Object.entries(bake())) prog.lists.set(k, v);
  return toJS(prog);
}
const DYN = ['St_bew', 'St_ang', 'St_cos', 'St_sin', 'St_dx', 'St_dy', 'St_va', 'St_vx', 'St_vy', 'St_zeit', 'St_aus', 'St_weg', 'St_bruch'];
const copy = (S) => {
  const c = { ...S };
  for (const k of DYN) c[k] = S[k].slice();
  return c;
};
// n Bilder halten/loslassen, danach am Boden Gas, in der Luft nur nach dem Katapult drehen
function look(G, base, n, hold, frames, air) {
  G.S = copy(base);
  const S = G.S;
  let kicked = !air && S.frei === 1;
  let first = null;
  let i = 0;
  for (; i < frames && S.zustand === 1; i++) {
    const was = S.boden;
    if (S.boden) kicked = false;
    else if (S.frei && (!air || first !== null)) kicked = true;
    S.gedrueckt = i < n ? +hold : S.boden || (kicked && S.gedreht < 252) ? 1 : 0;
    G.fahre_ein_bild();
    if (!was && S.boden && first === null) first = S.perfekt > 0 ? 1 : 0;
  }
  G.S = base;
  return { ok: S.zustand !== 2, time: i, first: first || 0 };
}
export function ride(G, style, until = Infinity, frames = 30 * 400) {
  const S = G.S;
  const log = [];
  let coast = 0, left = 0, was = 1, k = 0;
  S.zustand = 1;
  while (S.zustand === 1 && S.checkpunkt < until && log.length < frames) {
    let hold;
    if (style === 'vollgas') hold = S.boden;
    else if (S.boden) {
      if (coast <= 0 && k++ % 6 === 0) {
        coast = 0;
        if (!look(G, S, 0, true, 110, false).ok) {
          let best = -1;
          for (const n of [2, 4, 6, 9, 12, 16, 21, 27, 35, 45]) {
            const r = look(G, S, n, false, 110, false);
            if (r.ok) { coast = n; break; }
            if (r.time > best) { best = r.time; coast = n; }
          }
        }
      }
      hold = coast-- <= 0;
    } else {
      if (was) {
        coast = k = left = 0;
        let best = -1e9;
        for (let n = 0; n <= 80; n += style === 'grob' ? 4 : 1) {
          const r = look(G, S, n, true, 120, true);
          const val = (r.ok ? 0 : -5000 + r.time) + r.first * 20;
          if (val > best) { best = val; left = n; }
          if (r.ok && r.first) break;
        }
      }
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
const where = (S) => {
  const T = S.Level_Strecke[S.level];
  return Math.round((100 * S.x) / S.ziel_x) + '% g' + S.grund + ' u' + S.tempo_urteil + ' x' + S.x.toFixed(0) + ' ' + (S._map || []).filter((m) => m[0] <= S.x).at(-1)?.[1];
};
if (process.argv[1].endsWith('testfahrer.mjs')) {
  const G = load();
  const [a = 1, b = 100, out] = process.argv.slice(2);
  const inputs = {};
  for (let i = +a; i <= +b; i++) {
    const S = G.S;
    S.level = i;
    G.lade_level(i);
    // Karte: welcher Baustein wo steht (nur für die Ausgabe)
    S._map = [];
    let px = -22 + 30;
    [...S.Level_Strecke[i]].forEach((c, j) => {
      S._map.push([px, c]);
      const d = Math.min(5, Math.floor(S.Level_Schwere[i] * 5 + (((j + 1) * 7 + i * 3) % 10) / 10));
      const name = c === '|' ? '|' : `${c}${d}${(j + 1 + i) % 2}`;
      px += S.Bst_ex[S.Bst_name.indexOf(name)];
    });
    const legs = [];
    let fail = '';
    let secs = 0;
    for (;;) {
      const from = S.checkpunkt;
      let log;
      let won = false;
      for (const style of ['gut', 'grob']) {
        S.checkpunkt = from;
        G.start_am_checkpunkt();
        log = ride(G, style, from + 1);
        if (S.zustand !== 2 && log.length < 12000) { won = true; break; }
        fail = where(S);
      }
      legs.push(log);
      secs += log.length / 30;
      if (!won) break;
      fail = '';
      if (S.zustand === 3) break;
    }
    S.checkpunkt = 0;
    G.start_am_checkpunkt();
    ride(G, 'vollgas');
    const voll = S.zustand === 3 ? 'ZIEL' : where(S);
    inputs[i] = legs;
    if (fail) process.exitCode = 1;
    console.log(fail ? 'FEHLER' : 'ok    ', String(i).padStart(3), S.Level_Strecke[i].padEnd(30), secs.toFixed(0) + ' s', fail, '| vollgas', voll);
  }
  if (out) fs.writeFileSync(out, JSON.stringify(inputs));
}
