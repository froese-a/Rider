// Testfahrer: prüft, ob Level und zufällige Strecken schaffbar sind.
// Aufruf: node test/bot.mjs level [von] [bis] [Auslosungen]
//         node test/bot.mjs risiko [Kürzel] [genau]   Sturzquote je Baustein und Schwierigkeit
//         node test/bot.mjs mensch [von] [bis] Stürze je Level mit ungenauem Fahrer
//         node test/bot.mjs endlos [Fahrweise] [Runden] [Sekunden]
// "gut" plant voraus und muss durchkommen. "vollgas" hält am Boden immer und
// tut in der Luft nichts; ab Level 50 darf er
// nicht mehr durchkommen.
import '../src/drehteile.js';
import '../src/sim.js';
import '../src/levels.js';
const { Sim, DT } = globalThis.RiderSim;
const LEVELS = globalThis.RiderLevels;

// Rechnet voraus: n Schritte halten (hold) oder nicht, danach Standardverhalten:
// am Boden Gas, in der Luft nur nach dem Katapult drehen.
function look(sim, n, hold, steps, auto = true, pace = 99) {
  const c = sim.clone();
  let first = null;
  let kicked = auto && sim.b.free;
  let i = 0;
  for (; i < steps && !c.dead && !c.won; i++) {
    const b = c.b;
    if (b.ground) auto = !(kicked = false);
    if (b.free && auto) kicked = true;
    c.step(i < n ? hold : b.ground ? b.v < pace : kicked && b.rot < 4.4);
    if (!first) first = c.events.find((e) => e.type === 'land');
    c.events.length = 0;
  }
  return { ok: !c.dead, time: i, first, v: c.b.v };
}

// Findet sich auf lange Sicht kein Weg, zählt erst einmal die nächste Stelle.
function gas(sim) {
  let best = { time: -1, n: 0 };
  for (const far of [420, 230]) {
    if (look(sim, 0, true, far).ok) return 0;
    for (const n of [12, 24, 36, 48, 66, 84, 108, 140, 180]) {
      const r = look(sim, n, false, far);
      if (r.ok) return n;
      if (r.time > best.time) best = { time: r.time, n };
    }
    // Sonst ein gleichmäßiges Tempo versuchen; negativ heißt: dieses Tempo halten
    for (let v = 10; v <= 21; v += 0.5) if (look(sim, 0, true, far, true, v).ok) return -v;
  }
  return best.n;
}

function air(sim, style, quick) {
  let best;
  for (const far of [480, 260]) {
    if (quick && look(sim, 0, true, far, false).ok) return 0;
    best = { val: -1e9, n: 0, ok: false };
    for (let n = 0; n <= 320; n += 8) {
      const r = look(sim, n, true, far, false);
      let val = r.ok ? 0 : -5000 + r.time;
      if (r.first) val += style === 'flips' ? r.first.flips * 20 + r.first.perfect * 9 : r.first.perfect * 20 - r.first.flips;
      if (val > best.val) best = { val, n, ok: r.ok };
    }
    if (best.ok) break;
  }
  return best.n;
}

// Ungenauer Fahrer: schätzt Tempo und Bewegungen falsch und drückt nicht genau.
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.283 * Math.random());
function guess(sim) {
  const c = sim.clone();
  c.extend = sim.extend;
  const k = 1 + gauss() * 0.07;
  c.b.v *= k;
  c.b.vx *= k;
  return c;
}

// steady: hält außerhalb der Tempo-Abschnitte ein gleichmäßiges Tempo
function ride(sim, style, secs = 150, saves = null, until = Infinity, human = false, steady = 0) {
  let seen = sim.checkNo;
  let left = 0;
  let coast = 0;
  let pace = 99;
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
    else if (b.ground && sim.strips[b.strip].tempo) {
      // Tempo-Abschnitt: der Anzeige an der Bahn folgen, der ungenaue Fahrer mit Verzug
      const st = sim.strips[b.strip];
      if (k++ % (human ? 14 : 3) === 0) {
        const rise = Math.max(0, (st.tempo[2] ?? st.pts.at(-1).y) - b.y);
        const v = Math.sqrt(Math.max(0, b.v * b.v - 2 * sim.tune.gravity * rise));
        coast = v < (st.tempo[0] + st.tempo[1]) / 2 + (human ? gauss() * 0.5 : 0) ? 0 : 1;
      }
      hold = coast <= 0;
    }
    else if (b.ground) {
      if (!steady && coast <= 0 && k++ % (human ? 48 : 24) === 0) {
        coast = gas(human ? guess(sim) : sim);
        pace = coast < 0 ? -coast + (human ? gauss() * 0.7 : 0) : 99;
        if (human && coast > 0) coast *= 1 + gauss() * 0.3;
      }
      hold = steady ? b.v < steady : coast-- <= 0 && b.v < pace;
    } else {
      if (was) {
        left = human ? air(guess(sim), style, true) : air(sim, style, style !== 'flips');
        if (human && left) left += gauss() * 12;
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
  const draws = +(c || 1); // so viele Auslosungen je Level
  for (let k = 0; k < (+(b || LEVELS.length) - +(a || 1) + 1) * draws; k++) {
    const i = +(a || 1) + Math.floor(k / draws);
    const level = LEVELS.draw(i - 1, 1000 + k * 7919 + i);
    const saves = [];
    // Schafft ein Fahrer den Weg vom Stand c bis zum nächsten Kontrollpunkt?
    // Erst der genaue, dann abwechselnd ungenau und genau, bis zu 25 Mal.
    const reach = (make) => {
      for (let n = 0; n < 26; n++) {
        const s = make(n);
        const r = ride(s, 'perfekt', 400 + s.t, null, s.checkNo + 1, n % 2 === 1, n % 3 === 2 ? 14 + (n % 7) : 0);
        if (!r.sim.dead && (r.sim.won || r.sim.checkNo > saves.length)) return { ...r, tries: n + 1 };
      }
      return null;
    };
    let p = reach(() => new Sim(1, { level }));
    let most = p ? p.tries : 99;
    let bad = 0;
    while (p && !p.sim.won) {
      saves.push(p.sim.saved);
      const from = p.sim;
      p = reach(() => from.retry());
      if (!p) bad = saves.length;
      most = Math.max(most, p ? p.tries : 99);
    }
    p ||= { sim: saves.at(-1) || new Sim(1, { level }), where: '' };
    const v = ride(new Sim(1, { level }), 'vollgas', 400);
    const ok = p.sim.won && saves.length === p.sim.checks.length && (i < 50 || !v.sim.won);
    if (!ok) process.exitCode = 1;
    const how = (r) => (r.sim.won ? 'Ziel' : (r.sim.dead || 'Zeit') + '@' + r.where + ' ' + Math.round((100 * r.sim.b.x) / r.sim.goal) + ' %');
    console.log(ok ? 'ok    ' : 'FEHLER', String(i).padStart(2), level.track.padEnd(34), p.sim.t.toFixed(0) + ' s',
      '| Kontrollpunkte', saves.length + '/' + p.sim.checks.length, bad ? 'unschaffbar ab ' + bad + ' (' + p.sim.dead + ')' : 'höchstens ' + most + ' Versuche',
      '| Steine', p.sim.gemsGot + '/' + p.sim.gems.length, '| vollgas:', how(v));
  }
} else if (what === 'risiko') {
  const exact = b === 'genau'; // genauer Fahrer: Was er nicht schafft, ist unfair
  const keys = a || 'HGZOQVNXLKPRAWTCSDI';
  const N = +(c || 60);
  for (const key of keys) {
    const out = [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2].map((d) => {
      let dead = 0;
      for (let i = 0; i < N; i++) {
        const sim = new Sim(1, { level: { track: 'H' + key + 'H', d, seed: 100 + i } });
        if (!ride(sim, 'perfekt', 45, null, Infinity, !exact).sim.won) dead++;
      }
      return dead / N;
    });
    console.log(`    ${key}: [${out.map((v) => +v.toFixed(2)).join(', ')}],`);
  }
} else if (what === 'mensch') {
  for (let i = +(a || 1); i <= +(b || LEVELS.length); i++) {
    const rounds = 3;
    let falls = 0;
    let time = 0;
    for (let n = 0; n < rounds; n++) {
      const level = LEVELS.draw(i - 1, 77 + n * 1009 + i);
      let sim = new Sim(1, { level });
      for (let tries = 0; tries < 60; tries++) {
        const from = sim.t;
        sim = ride(sim, 'perfekt', 1e4, null, Infinity, true).sim;
        time += sim.t - from;
        if (sim.won) break;
        falls++;
        sim = sim.retry() || new Sim(1, { level });
      }
    }
    console.log(String(i).padStart(3), 'Stürze', (falls / rounds).toFixed(1), 'Fahrzeit', (time / rounds).toFixed(0) + ' s');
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
