// Testfahrer: prüft, ob Level und zufällige Strecken schaffbar sind.
// Aufruf: node test/bot.mjs level [von] [bis]
//         node test/bot.mjs endlos [Fahrweise] [Runden] [Sekunden]
// "gut" plant voraus und muss durchkommen. "vollgas" hält am Boden immer und
// tut in der Luft nichts; schafft er ein Level, ist es zu leicht.
import '../src/sim.js';
import '../src/levels.js';
const { Sim, DT } = globalThis.RiderSim;
const LEVELS = globalThis.RiderLevels;

// Rechnet voraus: n Schritte halten (hold) oder nicht, danach Standardverhalten:
// am Boden Gas, in der Luft nur nach dem Katapult drehen.
function look(sim, n, hold, steps, auto = true) {
  const c = sim.clone();
  let first = null;
  let kicked = auto && sim.b.free;
  let i = 0;
  for (; i < steps && !c.dead && !c.won; i++) {
    const b = c.b;
    if (b.ground) auto = !(kicked = false);
    if (b.free && auto) kicked = true;
    c.step(i < n ? hold : b.ground ? true : kicked && b.rot < 4.4);
    if (!first) first = c.events.find((e) => e.type === 'land');
    c.events.length = 0;
  }
  return { ok: !c.dead, time: i, first, v: c.b.v };
}

function gas(sim) {
  if (look(sim, 0, true, 420).ok) return 0;
  let best = { time: -1, n: 0 };
  for (const n of [12, 24, 36, 48, 66, 84, 108, 140, 180]) {
    const r = look(sim, n, false, 420);
    if (r.ok) return n;
    if (r.time > best.time) best = { time: r.time, n };
  }
  return best.n;
}

function air(sim, style) {
  let best = { val: -1e9, n: 0 };
  for (let n = 0; n <= 320; n += 8) {
    const r = look(sim, n, true, 480, false);
    let val = r.ok ? 0 : -5000 + r.time;
    if (r.first) val += style === 'flips' ? r.first.flips * 20 + r.first.perfect * 9 : r.first.perfect * 20 - r.first.flips;
    if (val > best.val) best = { val, n };
  }
  return best.n;
}

function ride(sim, style, secs = 150, saves = null, until = Infinity) {
  let seen = sim.checkNo;
  let left = 0;
  let coast = 0;
  let was = true;
  let k = 0;
  while (!sim.dead && !sim.won && sim.t < secs && sim.checkNo < until) {
    if (saves && sim.checkNo > seen) {
      seen = sim.checkNo;
      saves.push({ retry: sim.retry.bind({ saved: sim.saved }), checkNo: seen });
    }
    const b = sim.b;
    let hold;
    if (style === 'vollgas') hold = b.ground;
    else if (b.ground) {
      if (coast <= 0 && k++ % 24 === 0) coast = gas(sim);
      hold = coast-- <= 0;
    } else {
      if (was) {
        left = air(sim, style);
        coast = k = 0;
      }
      hold = left-- > 0;
    }
    was = b.ground;
    sim.step(hold);
    sim.events.length = 0;
    if (![b.x, b.y, b.a, b.v].every(Number.isFinite)) throw new Error('NaN');
  }
  const p = sim.pieces.find((q) => q.x1 > sim.b.x) || {};
  return { sim, where: p.type };
}

const [what = 'level', a, b, c] = process.argv.slice(2);
if (what === 'level') {
  for (let i = +(a || 1); i <= +(b || LEVELS.length); i++) {
    const level = LEVELS[i - 1];
    const saves = [];
    const p = ride(new Sim(1, { level }), 'perfekt', 400, saves);
    const v = ride(new Sim(1, { level }), 'vollgas', 400);
    // Von jedem Kontrollpunkt aus dem Stand muss der nächste erreichbar sein.
    const bad = saves.filter((s) => {
      const c = s.retry();
      const goal = c.checkNo + 1;
      const r = ride(c, 'perfekt', 400, null, goal);
      return r.sim.dead;
    }).map((s) => s.checkNo);
    const ok = p.sim.won && saves.length === p.sim.checks.length && !bad.length && (i < 3 || !v.sim.won);
    if (!ok) process.exitCode = 1;
    const how = (r) => (r.sim.won ? 'Ziel' : (r.sim.dead || 'Zeit') + '@' + r.where + ' ' + Math.round((100 * r.sim.b.x) / r.sim.goal) + ' %');
    console.log(ok ? 'ok    ' : 'FEHLER', String(i).padStart(2), level.name.padEnd(22), p.sim.t.toFixed(0) + ' s',
      '| Kontrollpunkte', saves.length + '/' + p.sim.checks.length, bad.length ? 'Neustart scheitert ab ' + bad : 'Neustart ok',
      '| Steine', p.sim.gemsGot + '/' + p.sim.gems.length, '| plant voraus:', how(p), '| vollgas:', how(v));
  }
} else {
  const style = a || 'flips';
  const runs = +(b || 10);
  const why = {};
  const list = Array.from({ length: runs }, (_, i) => ride(new Sim(i + 1, { all: i % 2 === 1 }), style, +(c || 60)));
  for (const r of list) if (r.sim.dead) why[r.sim.dead + '@' + r.where] = (why[r.sim.dead + '@' + r.where] || 0) + 1;
  const med = (l) => l.sort((x, y) => x - y)[l.length >> 1];
  if (style !== 'vollgas' && list.some((r) => r.sim.dead)) process.exitCode = 1;
  console.log(style, 'überlebt', list.filter((r) => !r.sim.dead).length + '/' + runs,
    '| Zeit', med(list.map((r) => r.sim.t)).toFixed(0), '| Punkte', med(list.map((r) => r.sim.score)),
    '| Steine', med(list.map((r) => r.sim.gemsGot)), '| max. Flips', Math.max(...list.map((r) => r.sim.bestFlips)), why);
}
