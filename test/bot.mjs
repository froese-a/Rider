// Testfahrer: prüft, ob zufällige Strecken schaffbar sind.
// Aufruf: node test/bot.mjs [Runden] [Sekunden] [Fahrweise]
// Endet mit Fehler, wenn eine Fahrweise stürzt, die durchkommen muss.
import '../src/sim.js';
const { Sim, DT } = globalThis.RiderSim;
const runs = +(process.argv[2] || 60);
const secs = +(process.argv[3] || 90);

// Probiert Haltezeiten durch und nimmt die beste, die sauber landet.
function plan(sim, greedy) {
  let best = { val: -1e9, n: 0 };
  for (let n = 0; n <= 300; n += 6) {
    const c = sim.clone();
    let i = 0;
    while (!c.dead && !c.b.ground && i < 600) c.step(i++ < n);
    const e = c.events.find((q) => q.type === 'land');
    let val = c.dead ? -1000 : 0;
    if (e) val = greedy ? e.pts * 10 : e.perfect * 5 - e.flips * 2;
    val -= Math.abs(c.b.tilt || 0) * 4;
    if (val > best.val) best = { val, n };
    if (n > i) break;
  }
  return best.n;
}

function ride(seed, mode) {
  const sim = new Sim(seed, { allPieces: mode !== 'normal' });
  let holdAir = 0;
  let wasGround = true;
  let flight = 0;
  let longest = 0;
  let piece = 0;
  while (!sim.dead && sim.t < secs) {
    const b = sim.b;
    if (!b.ground && wasGround) {
      holdAir = mode === 'passiv' || mode === 'langsam' ? 0 : mode === 'dauergas' ? 1e9 : Math.max(0, plan(sim, mode !== 'sicher'));
      flight = 0;
    }
    // Schwächster Fall: jeder Baustein beginnt fast aus dem Stand.
    if (mode === 'langsam' && b.ground && sim.nextPiece !== piece && b.x < sim.pieces[sim.nextPiece].x0 + 3) {
      piece = sim.nextPiece;
      b.v = 1;
    }
    wasGround = b.ground;
    if (!b.ground) longest = Math.max(longest, (flight += DT));
    sim.step(b.ground ? true : holdAir-- > 0);
    sim.events.length = 0;
    if (![b.x, b.y, b.a, b.v].every(Number.isFinite)) throw new Error('NaN in Runde ' + seed);
  }
  return { ...sim, longest, piece: sim.pieces[Math.min(sim.nextPiece, sim.pieces.length - 1)].type };
}

const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
const modes = process.argv[4] ? [process.argv[4]] : ['normal', 'alle', 'sicher', 'passiv', 'langsam', 'dauergas'];
for (const mode of modes) {
  const r = Array.from({ length: runs }, (_, i) => ride(i + 1, mode));
  if (mode !== 'dauergas' && r.some((q) => q.dead)) process.exitCode = 1;
  const why = {};
  for (const q of r) if (q.dead) why[q.dead + '@' + q.piece] = (why[q.dead + '@' + q.piece] || 0) + 1;
  console.log(mode.padEnd(15), 'überlebt', r.filter((q) => !q.dead).length + '/' + runs,
    '| Median Zeit', med(r.map((q) => q.t)).toFixed(1), '| Punkte', med(r.map((q) => q.score)),
    '| max. Flips', Math.max(...r.map((q) => q.bestFlips)),
    '| längster Flug', Math.max(...r.map((q) => q.longest)).toFixed(2), why);
}
