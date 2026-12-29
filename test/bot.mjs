// Testfahrer: prüft, ob Level und zufällige Strecken schaffbar sind.
// Aufruf: node test/bot.mjs level [von] [bis]
//         node test/bot.mjs endlos [Fahrweise] [Runden] [Sekunden]
// Endet mit Fehler, wenn eine Strecke nicht schaffbar ist.
import '../src/sim.js';
import '../src/levels.js';
const { Sim, DT } = globalThis.RiderSim;
const LEVELS = globalThis.RiderLevels;

// Probiert Haltezeiten in der Luft durch und nimmt die beste.
function planAir(sim, style) {
  let best = { val: -1e9, n: 0 };
  for (let n = 0; n <= 330; n += 6) {
    const c = sim.clone();
    let i = 0;
    while (!c.dead && !c.b.ground && i < 700) c.step(i++ < n);
    const e = c.events.find((q) => q.type === 'land');
    let val = c.dead ? -1000 : 0;
    if (e) val = style === 'flips' ? e.flips * 20 + (e.perfect ? 9 : 0) : e.perfect * 20 - e.flips;
    if (c.b.ground && c.b.v < 6) val -= 200;
    val -= Math.abs(c.b.tilt || 0) * 4;
    if (val > best.val) best = { val, n };
    if (n > i) break;
  }
  return best.n;
}

export function ride(sim, style, secs = 120) {
  let left = 0;
  let was = true;
  let flight = 0;
  let longest = 0;
  let piece = 0;
  while (!sim.dead && !sim.won && sim.t < secs) {
    const b = sim.b;
    if (!b.ground && was) {
      left = style === 'passiv' || style === 'langsam' ? 0 : style === 'dauergas' ? 1e9 : planAir(sim, style);
      flight = 0;
    }
    // Schwächster Fall: jeder Baustein beginnt fast aus dem Stand.
    if (style === 'langsam' && b.ground && sim.nextPiece !== piece && sim.pieces[sim.nextPiece] &&
        b.x < sim.pieces[sim.nextPiece].x0 + 3) {
      piece = sim.nextPiece;
      b.v = 1;
    }
    was = b.ground;
    if (!b.ground) longest = Math.max(longest, (flight += DT));
    sim.step(b.ground ? true : left-- > 0);
    sim.events.length = 0;
    if (![b.x, b.y, b.a, b.v].every(Number.isFinite)) throw new Error('NaN');
  }
  const p = sim.pieces.find((q) => q.x1 > sim.b.x) || {};
  return { sim, longest, where: p.type };
}

const [what = 'level', a, b, c] = process.argv.slice(2);
if (what === 'level') {
  for (let i = +(a || 1); i <= +(b || LEVELS.length); i++) {
    const level = LEVELS[i - 1];
    const res = ['flips', 'perfekt', 'passiv', 'langsam'].map((s) => [s, ride(new Sim(1, { level }), s)]);
    const f = res[0][1].sim;
    const p = res[1][1].sim;
    const ok = f.won && p.won && f.flipsTotal >= level.flips * 1.2 && Math.max(f.perfects, p.perfects) >= level.perfect;
    if (!ok) process.exitCode = 1;
    console.log(ok ? 'ok    ' : 'FEHLER', String(i).padStart(2), level.name.padEnd(22),
      f.t.toFixed(0) + ' s | Flips', f.flipsTotal + '/' + level.flips, '| perfekt', p.perfects + '/' + level.perfect,
      '|', res.map(([s, r]) => s + ' ' + (r.sim.won ? 'Ziel' : r.sim.dead + '@' + r.where)).join(', '));
  }
} else {
  const style = a || 'flips';
  const runs = +(b || 20);
  const why = {};
  const list = Array.from({ length: runs }, (_, i) => ride(new Sim(i + 1, { all: i % 2 === 1 }), style, +(c || 60)));
  for (const r of list) if (r.sim.dead) why[r.sim.dead + '@' + r.where] = (why[r.sim.dead + '@' + r.where] || 0) + 1;
  const med = (l) => l.sort((x, y) => x - y)[l.length >> 1];
  if (style === 'flips' && list.some((r) => r.sim.dead)) process.exitCode = 1;
  console.log(style.padEnd(9), 'überlebt', list.filter((r) => !r.sim.dead).length + '/' + runs,
    '| Punkte', med(list.map((r) => r.sim.score)), '| max. Flips', Math.max(...list.map((r) => r.sim.bestFlips)),
    '| längster Flug', Math.max(...list.map((r) => r.longest)).toFixed(2), why);
}
