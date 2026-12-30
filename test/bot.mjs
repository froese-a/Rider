// Testfahrer: prüft, ob Level und zufällige Strecken schaffbar sind.
// Aufruf: node test/bot.mjs level [von] [bis]          jeder Abschnitt jedes Levels einzeln, dazu eine ganze Fahrt
//         node test/bot.mjs risiko [Zeichen] [genau]   Sturzquote je Abschnitt und Schwierigkeit
//         node test/bot.mjs mensch [von] [bis]         Versuche je Level mit ungenauem Fahrer
//         node test/bot.mjs endlos [Fahrweise] [Runden] [Sekunden]
// Es gibt keine Kontrollpunkte. Schaffbar heißt deshalb: Jeder Abschnitt ist für sich schaffbar,
// auch wenn man langsam oder mit Höchsttempo ankommt.
import '../src/abschnitte.js';
import '../src/drehteile.js';
import '../src/sim.js';
import '../src/levels.js';
const { Sim, DT } = globalThis.RiderSim;
const LEVELS = globalThis.RiderLevels;

// Balkenwaage: ohne Gas warten, bis sie zur Rampe geworden ist, dann losfahren.
function onScale(sim, slack = 0.03) {
  const b = sim.b;
  const st = sim.strips[b.strip];
  if (!b.ground || !st.mv || st.mv.type !== 'scale') return null;
  return b.v > 6 && st.ang > st.mv.top * 0.5 && b.s > st.len * 0.12 || st.ang > st.mv.top - slack;
}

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
    c.step(onScale(c) ?? (i < n ? hold : b.ground ? b.v < pace : kicked && b.rot < 4.4));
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
function ride(sim, style, secs = 150, human = false, steady = 0, stop = Infinity) {
  let left = 0;
  let coast = 0;
  let pace = 99;
  let was = true;
  let k = 0;
  let slack = 0.03;
  while (!sim.dead && !sim.won && sim.t < secs && !(sim.b.x > stop && sim.b.ground)) {
    const b = sim.b;
    let hold;
    if (style === 'vollgas') hold = b.ground;
    else if (onScale(sim) !== null) {
      hold = onScale(sim, slack);
      coast = 0;
    } else if (b.ground && sim.strips[b.strip].tempo) {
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
        slack = human ? 0.03 + Math.random() * 0.1 : 0.03;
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
  for (let i = +(a || 1); i <= +(b || LEVELS.length); i++) {
    const L = LEVELS[i - 1];
    const bad = [];
    let most = 1;
    for (const key of L.keys) {
      // Mit welchem Tempo kommt man an? Langsam aus dem Stand oder mit Höchsttempo.
      for (const v of [8, 22]) {
        const level = { ...L, track: key };
        let n = 0;
        for (; n < 40; n++) {
          const sim = new Sim(1, { level });
          sim.b.v = v;
          if (ride(sim, 'perfekt', 60, n % 2 === 1, n % 3 === 2 ? 11 + (n % 12) : 0).sim.won) break;
        }
        most = Math.max(most, n + 1);
        if (n === 40) bad.push(key + '@' + v);
      }
    }
    const full = ride(new Sim(1, { level: LEVELS.draw(i - 1, 1) }), 'vollgas', 600).sim;
    if (bad.length || (i >= 45 && full.won)) process.exitCode = 1;
    console.log(bad.length || (i >= 45 && full.won) ? 'FEHLER' : 'ok    ', String(i).padStart(3), L.keys, bad.length ? 'unschaffbar: ' + bad.join(' ') : 'höchstens ' + most + ' Versuche', '| Vollgas:', full.won ? 'Ziel' : Math.round((100 * full.b.x) / full.goal) + ' %');
  }
} else if (what === 'pruefer') {
  // Arbeitet für auswahl.mjs: sucht unter den Vorschlägen den ersten gut fahrbaren.
  // Fehler je Vorschlag: genaue Fahrten müssen gelingen, ungenaue meistens.
  process.on('message', ({ i, key, d, seed, lines }) => {
    const allow = 1 + Math.round(d * 2.4); // erlaubte Stürze bei 10 ungenauen Fahrten
    let best = null;
    for (let pick = 0; pick < lines.length; pick++) {
      RiderSim.setRide(key, RiderRides.read(lines[pick]));
      let bad = 0;
      for (const v of [8, 15, 22]) {
        const sim = new Sim(1, { level: { track: key, d, seed } });
        sim.b.v = v;
        if (!ride(sim, 'perfekt', 60, false).sim.won) bad += 100;
      }
      for (let k = 0; k < 10 && bad <= allow; k++) {
        const sim = new Sim(1, { level: { track: key, d, seed } });
        sim.b.v = 8 + (k % 3) * 7;
        if (!ride(sim, 'perfekt', 60, true).sim.won) bad++;
      }
      if (!best || bad < best.bad) best = { i, pick, bad };
      if (bad <= allow) {
        best = { i, pick, bad, good: true };
        break;
      }
    }
    process.send(best);
  });
  process.send({});
} else if (what === 'risiko') {
  const exact = b === 'genau';
  const N = +(c || 16);
  for (const key of a || LEVELS.map((l) => l.keys).join('')) {
    const out = [0, 0.4, 0.8, 1].map((d) => {
      let dead = 0;
      for (let i = 0; i < N; i++) {
        const sim = new Sim(1, { level: { track: key, d, seed: 100 + i } });
        sim.b.v = 8 + (i % 3) * 7;
        if (!ride(sim, 'perfekt', 60, !exact).sim.won) dead++;
      }
      return Math.round((100 * dead) / N);
    });
    console.log(`${key} ${out.join(' ')}`);
  }
} else if (what === 'mensch') {
  for (let i = +(a || 1); i <= +(b || LEVELS.length); i++) {
    let falls = 0;
    let time = 0;
    let far = 0;
    let wins = 0;
    const rounds = +(c || 12);
    for (let n = 0; n < rounds; n++) {
      const sim = ride(new Sim(1, { level: LEVELS.draw(i - 1, n + 1) }), 'perfekt', 1e4, true).sim;
      if (sim.won) {
        wins++;
        time += sim.t;
      } else falls++;
      far += Math.min(1, sim.b.x / sim.goal);
    }
    console.log(String(i).padStart(3), 'geschafft', wins + '/' + rounds, '| im Schnitt bis', Math.round((100 * far) / rounds) + ' %', '| Fahrzeit', wins ? (time / wins).toFixed(0) + ' s' : '-');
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
