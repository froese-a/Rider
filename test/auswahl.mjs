// Stellt die Level zusammen: Jeder Abschnitt kommt in genau einem Level vor.
// Jedes Level hat seine eigene Idee: eine Maschine aus maschinen.js führt es an, zwei weitere begleiten sie,
// und diese drei kommen so zusammen nur einmal vor. Dazu eine Wippe und wenige Abschnitte aus drehteile.js.
// Aufruf: node test/auswahl.mjs          erzeugt alle Ketten neu (danach ändern sich alle Level)
//         node test/auswahl.mjs pruefe   zählt nur nach, ob alles einmalig ist
import { readFileSync, writeFileSync } from 'node:fs';
import { fork } from 'node:child_process';
import { cpus } from 'node:os';
import '../src/maschinen.js';
import '../src/abschnitte.js';
import '../src/drehteile.js';
import '../src/levels.js';

const COUNT = 100;
const FIRST = 0xac00; // Zeichen der Ketten
const isChain = (k) => k.codePointAt(0) >= FIRST;

if (process.argv[2] === 'pruefe') {
  const seen = {};
  for (const [i, l] of RiderLevels.entries()) for (const k of l.keys) (seen[k] ??= []).push(i + 1);
  const twice = Object.entries(seen).filter(([, l]) => l.length > 1);
  const same = (list, f) => list.length - new Set(list.map(f)).size;
  const trio = RiderLevels.map((l) => [...new Set([...l.keys].filter(isChain).flatMap((k) => RiderChains.find((q) => q.key === k).chain))].sort().join(' '));
  console.log(Object.keys(seen).length, 'Abschnitte, davon', RiderChains.length, 'Ketten | in mehreren Leveln:', twice.length,
    '| gleiche Ketten:', same(RiderChains, (q) => q.chain.join(' ')), '| Level mit gleichen Maschinen:', same(trio, (q) => q));
  process.exit(twice.length ? 1 : 0);
}

// Reihenfolge, in der die Maschinen vorgestellt werden: leicht zu verstehen zuerst
const ORDER = ['springer', 'seil', 'gleise', 'fass', 'jet', 'riesenrad', 'umkehr', 'lift', 'magnet', 'welle', 'planeten', 'schuessel', 'rad',
  'schleuder', 'blase', 'winde', 'portal', 'tauchen', 'wand', 'kugel', 'flipper', 'sturz', 'schalter', 'stange', 'rakete'];
// Kurze Maschinen, bei denen man nur im richtigen Moment loslässt
const SHORT = new Set(['seil', 'fass', 'riesenrad', 'flipper', 'schleuder', 'magnet', 'schuessel']);
const LONG = { rakete: 1, sturz: 1, blase: 1 };

let a = 20270101;
const rand = () => (a = (a * 48271) % 2147483647) / 2147483647;
const pick = (l) => l[Math.floor(rand() * l.length)];
const shuffle = (l) => l.map((v) => [rand(), v]).sort((x, y) => x[0] - y[0]).map((v) => v[1]);

const used = new Set();
const trios = new Set();
const plans = [];
for (let n = 0; n < COUNT; n++) {
  const round = Math.floor(n / 25);
  const lead = ORDER[(n * [1, 7, 11, 3][round] + round * 6) % 25];
  const open = n < 25 ? ORDER.slice(0, n + 3) : ORDER;
  // Nichts, was in den beiden Leveln davor vorkam
  const near = new Set(plans.slice(-2).flatMap((q) => q.trio));
  let trio;
  for (let i = 0; ; i++) {
    const rest = shuffle(open.filter((k) => k !== lead && (i > 200 || !near.has(k)))).slice(0, 2);
    while (rest.length < 2) rest.push(pick(open.filter((k) => k !== lead && !rest.includes(k))));
    trio = [lead, ...rest];
    const id = [...trio].sort().join(' ');
    if (trios.has(id) || (trio.every((k) => SHORT.has(k)) && i < 150)) continue;
    trios.add(id);
    break;
  }
  const t = n / (COUNT - 1);
  const size = 3 + Math.round(t * 3);
  const chains = [];
  const make = (len) => {
    for (let i = 0; i < 500; i++) {
      const c = [];
      while (c.length < len) {
        const k = pick(c.length ? trio : [lead, lead, ...trio]);
        if (k !== c[c.length - 1]) c.push(k);
      }
      if (len > 1 && !c.includes(lead)) continue;
      if (i < 300 && new Set(c).size < Math.min(3, len)) continue; // möglichst nichts doppelt
      if (c.filter((k) => LONG[k]).length > 2 || used.has(c.join(' '))) continue;
      used.add(c.join(' '));
      return c;
    }
    return null;
  };
  // Erst die Idee allein, dann verbunden. Später nur noch Ketten.
  if (round === 0 && !used.has(lead)) {
    used.add(lead);
    chains.push([lead]);
  }
  while (chains.length < size) {
    const base = t < 0.12 ? 2 : t < 0.5 ? 2 + (rand() < t) : t < 0.8 ? 3 : 3 + (rand() < 0.5);
    const c = make(base) || make(base + 1) || make(base + 2);
    if (c) chains.push(c);
  }
  // Runde 2: Zünder und Verfolger, Runde 3: dazu Nacht, Runde 4: schneller
  const extra = ['', 'z', 'n', 's'][round];
  const list = chains.map((chain, i) => ({ chain, twist: round && i % 2 === 0 ? extra + (round > 1 && i % 4 === 0 ? 'z' : '') : '' }));
  plans.push({ n, trio, list });
}

// Aus drehteile.js bleiben je Level: das Bauteil von Hand, die Wippe und ein bis zwei möglichst lange Fahrten
const ride = Object.fromEntries(RiderRides.map((r) => [r.key, r]));
const keep = RiderLevels.map((l, n) => {
  const keys = [...l.keys].filter((k) => !isChain(k));
  const hand = keys.filter((k) => !ride[k]);
  const scale = keys.filter((k) => ride[k]?.from === 'waage').slice(0, 1);
  const rest = keys.filter((k) => ride[k] && ride[k].from !== 'waage').sort((x, y) => ride[y].parts.length - ride[x].parts.length);
  return [...hand, ...scale, ...rest.slice(0, hand.length ? 1 : 2)];
});

const slots = [];
let code = FIRST;
for (const p of plans) {
  for (const q of p.list) {
    // Dieselbe Kette in zwölf Gestalten; die erste gut fahrbare gewinnt
    const lines = Array.from({ length: 12 }, () => ({ ...q, key: String.fromCodePoint(code++) }));
    slots.push({ n: p.n, key: lines[0].key, d: RiderLevels[p.n].d, seed: RiderLevels[p.n].seed, lines });
  }
}
console.log(slots.length, 'Ketten zu prüfen');
const done = [];
let next = 0;
await Promise.all(Array.from({ length: cpus().length }, () => new Promise((ok) => {
  const w = fork(new URL('./bot.mjs', import.meta.url).pathname, ['pruefer']);
  w.on('message', (m) => {
    if (m.i !== undefined) {
      done[m.i] = m;
      if (done.filter(Boolean).length % 50 === 0) console.log(done.filter(Boolean).length, 'geprüft');
    }
    if (next < slots.length) w.send({ i: next, ...slots[next++] });
    else {
      w.kill();
      ok();
    }
  });
})));
const bad = done.flatMap((m, i) => (m.good ? [] : [`${slots[i].n + 1}: ${slots[i].lines[0].chain.join(' ')} (${m.bad})`]));
console.log('andere Gestalt genommen:', done.filter((m) => m.pick > 0).length, '| schwerer als gewollt:', bad.length, bad);

const chosen = slots.map((s, i) => ({ n: s.n, ...s.lines[done[i].pick] }));
const keysOf = keep.map((k, n) => k.join('') + chosen.filter((c) => c.n === n).map((c) => c.key).join(''));
const all = new Set(keysOf.join(''));
const mix = RiderMix.filter((l) => all.has(l[0]));
writeFileSync(new URL('../src/abschnitte.js', import.meta.url), `// Geschrieben von test/auswahl.mjs. Jede Zeile beginnt mit dem Zeichen des Abschnitts.
// RiderMix: Fahrten in der Schreibweise von MIX in drehteile.js.
globalThis.RiderMix = \`
${mix.join('\n')}\`.trim().split('\\n');
// RiderChains: Ketten aus Maschinen (maschinen.js). Nach dem Strich: z Zünder und Verfolger, n Nacht, s schneller
globalThis.RiderChains = \`
${chosen.map((c) => `${c.key} ${c.chain.join(' ')}${c.twist ? ' | ' + c.twist : ''}`).join('\n')}\`.trim().split('\\n').map((l) => {
  const [chain, twist = ''] = l.slice(2).split(' | ');
  return { key: l[0], chain: chain.split(' '), twist };
});
`);
const file = new URL('../src/levels.js', import.meta.url);
const text = readFileSync(file, 'utf8');
const at = text.indexOf('const KEYS = [') + 'const KEYS = ['.length;
writeFileSync(file, text.slice(0, at) + '\n' + keysOf.map((l) => `    '${l}',`).join('\n') + '\n  ' + text.slice(text.indexOf('];', at)));
console.log('100 Level geschrieben');
