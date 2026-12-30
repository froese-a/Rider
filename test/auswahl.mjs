// Stellt alle Abschnitte zusammen: Jeder kommt in genau einem Level vor.
// Schreibt src/abschnitte.js (erzeugte Abschnitte) und KEYS in src/levels.js.
// Aufruf: node test/auswahl.mjs          (dauert einige Minuten, danach ändern sich alle Level)
//         node test/auswahl.mjs pruefe   (nur zählen, ob jeder Abschnitt einmalig ist)
import { readFileSync, writeFileSync } from 'node:fs';
import { fork } from 'node:child_process';
import { cpus } from 'node:os';

const COUNT = 100;
const FIRST = 150; // handgemachte Abschnitte in drehteile.js, danach kommen die erzeugten
const levelsFile = new URL('../src/levels.js', import.meta.url);
const dataFile = new URL('../src/abschnitte.js', import.meta.url);
const sizeOf = (n) => 8 + Math.round((n / (COUNT - 1)) * 7);
const hard = (n) => {
  const t = n / (COUNT - 1);
  return Math.min(1, 0.04 + 0.92 * t ** 0.5 + 0.6 * Math.max(0, t - 0.65)); // wie in levels.js
};

if (process.argv[2] === 'pruefe') {
  globalThis.RiderMix = [];
  await import('../src/abschnitte.js');
  await import('../src/drehteile.js');
  await import('../src/levels.js');
  const seen = {};
  for (const [i, l] of RiderLevels.entries()) for (const k of l.keys) (seen[k] ??= []).push(i + 1);
  const twice = Object.entries(seen).filter(([, l]) => l.length > 1);
  const build = {};
  for (const r of RiderRides) (build[JSON.stringify([r.from, r.shape, r.parts.map((p) => p.kind)])] ??= []).push(r.key);
  const same = Object.values(build).filter((l) => l.length > 1);
  console.log(Object.keys(seen).length, 'Abschnitte in', RiderLevels.length, 'Leveln, mehrfach verwendet:', twice.length, '| gleicher Aufbau:', same.length);
  process.exit(twice.length ? 1 : 0);
}

// ---- Baukasten ----
// [Teil, kleinster, größter Ausgang, ab Level, passende Verzierungen]
const OPEN = ['-', 'leiter', 'perlen', 'doppel', 'dreieck', 'raute', 'zacken', 'gitter', 'kette', 'strahlen', 'turm', 'bogen', 'flossen', 'pfeile'];
const SPIN = ['zahn', 'speichen', 'kranz', 'gewicht', 'dreieck', 'zacken', 'strahlen', 'flossen', 'perlen', 'raute', 'kette', 'gitter', 'leiter', 'doppel'];
const ROUND = ['zahn', 'speichen', 'kranz', 'strahlen', 'perlen', 'zacken', 'flossen', 'doppel'];
const KINDS = [
  ['bogen', 44, 50, 0, OPEN], ['mulde', 42, 48, 0, OPEN], ['steilbogen', 58, 66, 4, OPEN], ['knick', 42, 46, 2, OPEN],
  ['schwung', 45, 48, 4, OPEN], ['doppelbogen', 43, 46, 6, OPEN], ['keil', 42, 48, 0, OPEN], ['halbmond', 60, 68, 5, OPEN], ['tal', 40, 46, 0, OPEN],
  ['schale', 46, 52, 0, SPIN], ['wanne', 44, 48, 0, SPIN], ['wiege', 44, 48, 0, SPIN], ['balken', 28, 34, 0, SPIN],
  ['haken', 46, 50, 3, SPIN], ['loeffel', 46, 50, 2, SPIN], ['winkel', 44, 46, 2, SPIN], ['welle', 42, 46, 5, SPIN],
  ['schnecke', 46, 52, 7, SPIN], ['halbrad', 56, 60, 8, SPIN], ['sichel', 56, 62, 9, SPIN], ['senke', 46, 50, 4, SPIN], ['dreieck', 42, 50, 0, SPIN],
  ['kippbrett', 32, 38, 3, SPIN], ['wippbrett', 30, 38, 1, SPIN],
  ['rad', 32, 36, 2, ROUND], ['raddrei', 32, 36, 4, ROUND], ['radvier', 32, 36, 3, ROUND], ['radsechs', 32, 36, 2, ROUND],
  ['tramp', 40, 40, 0, ['-']], ['tramp', 60, 60, 3, ['-']], ['kanone', 34, 42, 1, ['-']], ['drehkanone', 34, 40, 6, ['-']], ['liftkanone', 34, 40, 4, ['-']],
  ['aufzug', 36, 42, 1, ['leiter', 'pfeile', 'gitter', 'dreieck', 'turm']], ['fallbrett', 42, 46, 2, ['gewicht', 'kette', 'pfeile', 'raute']],
  ['gleitbrett', 38, 44, 1, ['doppel', 'pfeile', 'kette', 'zacken']], ['schraeglift', 38, 44, 3, ['leiter', 'gitter', 'dreieck', 'flossen']],
  ['pendel', 42, 46, 2, ['-']], ['armbogen', 42, 46, 4, ['-']], ['bruchbogen', 42, 46, 1, ['-']], ['scherben', 40, 44, 2, ['-']],
];
// [Auffahrt, ab Level]
const WAYS = [
  ['rampe', 0], ['steil', 0], ['flach', 0], ['kante', 0], ['turbo', 0], ['schanze', 0], ['pyramiden', 0], ['klappen', 0], ['huepfer', 0],
  ['saeulen', 0], ['wellen', 0], ['bruch', 1], ['kipp:leiter', 2], ['kipp:gitter', 6], ['dreisprung', 1], ['grube', 3], ['saegengasse', 2], ['jagd', 4], ['hoehle', 8],
  ['looping:oval', 0], ['looping:dreieck', 1], ['looping:tropfen', 2], ['looping:wabe', 3],
  ...['k', 'm', 'g', 'km', 'mk', 'kg', 'gk', 'mg', 'gm', 'kk', 'mm', 'gg'].map((s, i) => ['waage:' + s, i < 3 ? 0 : 6 + i]),
];
const ENDS = ['strasse', 'gipfel', 'fall', 'treppe', 'bruch', 'pyramiden', 'inseln', 'klappen', 'rutsche'];
const AIR = ['~', '^', '*', '@', '='];
// Die alten Einzelbauten und ab welchem Level sie passen
const OLD = { H: 0, G: 0, Z: 1, L: 2, O: 6, K: 0, A: 3, M: 4, E: 5, T: 1, 4: 7, U: 9, 5: 10, W: 11, V: 12, P: 8, 8: 13, J: 14, R: 15, X: 16, 7: 17, 6: 20, D: 22, S: 25, Q: 30, Y: 33, F: 36, C: 40, N: 43, 3: 48, 2: 54, B: 60, 1: 66, I: 75 };

let a = 20261231;
const rand = () => (a = (a * 48271) % 2147483647) / 2147483647;
const pick = (l) => l[Math.floor(rand() * l.length)];
const built = new Set(); // Aufbau aller schon vergebenen Abschnitte
const chains = {}; // wie oft eine Teilefolge vorkommt
const sign = (way, kinds) => way + '|' + kinds.join(' ');

// Schlägt einen Abschnitt für Level n vor. near: was das Level und die beiden davor schon zeigen.
function propose(n, near, ways) {
  for (let turn = 0; turn < 12000; turn++) {
    const loose = turn / 4000; // findet sich nichts, wird die Auswahl nach und nach weiter
    const way = pick(WAYS.filter((w) => w[1] <= n))[0];
    if ((ways[way.split(':')[0]] || 0) > (turn < 8000 ? 0 : 1)) continue;
    const count = way.startsWith('waage:') && way.length > 7 ? (rand() < 0.5 ? 0 : 1) : 1 + Math.floor(rand() * (n < 4 ? 1.7 : n < 25 ? 2.4 : 3.2));
    const parts = Array.from({ length: count }, () => pick(KINDS.filter((k) => k[3] <= n)));
    const kinds = parts.map((k) => k[0]);
    if (new Set(kinds).size < kinds.length && rand() < 0.8) continue;
    if (kinds.filter((k) => k.includes('kanone') || k === 'tramp').length > 1) continue;
    if (built.has(sign(way, kinds)) || (count > 1 && (chains[kinds.join(' ')] || 0) > loose - 1)) continue;
    if (kinds.some((k) => (near[k] || 0) > 1 + loose)) continue;
    const text = parts.map(([kind, lo, hi, , looks], i) => {
      const air = n > 2 && rand() < 0.16 + n / 400 ? pick(AIR) : '';
      const out = Math.round(lo + rand() * (hi - lo));
      return `${air}${kind} ${out} ${pick(looks)}` + (i === 0 && way === 'kante' ? ' 0 50' : '');
    });
    return { way, kinds, line: [`${way} ${way.startsWith('waage') ? 17 : 16.5} ${pick(ENDS)}`, ...text].join(' | ') };
  }
  throw new Error('kein neuer Abschnitt für Level ' + (n + 1));
}
const take = (q) => {
  built.add(sign(q.way, q.kinds));
  chains[q.kinds.join(' ')] = (chains[q.kinds.join(' ')] || 0) + 1;
};

// ---- Verteilen ----
globalThis.RiderMix = [];
await import('../src/drehteile.js');
const hand = RiderRides.map((r) => ({ key: r.key, way: r.from + (r.shape ? ':' + r.shape : ''), kinds: r.parts.map((p) => p.kind) }));
hand.forEach(take);
const levels = Array.from({ length: COUNT }, (_, n) => ({ n, keys: [], items: [] }));
const room = (l) => sizeOf(l.n) - l.keys.length;
for (const [key, n] of Object.entries(OLD)) levels[n].keys.push(key);
// Handgemachte über alle Level streuen: wenige Teile früh, lange Ketten spät
hand.map((q, i) => [q.kinds.length * 22 + ({ hoehle: 8, jagd: 4 }[q.way] || 0) + ((i * 37) % 60) - 24, q]).sort((x, y) => x[0] - y[0]).forEach(([, q], i) => {
  let n = Math.floor((i / hand.length) * COUNT);
  while (levels[n].items.some((o) => o.way.split(':')[0] === q.way.split(':')[0]) || room(levels[n]) < 5) n = (n + 1) % COUNT;
  levels[n].keys.push(q.key);
  levels[n].items.push(q);
});
const slots = []; // [Level, Zeichen, Vorschläge]
for (const l of levels) {
  const near = {};
  for (const o of levels.slice(Math.max(0, l.n - 1), l.n + 1)) for (const q of o.items) for (const k of q.kinds) near[k] = (near[k] || 0) + 1;
  const ways = {};
  for (const q of l.items) ways[q.way.split(':')[0]] = (ways[q.way.split(':')[0]] || 0) + 1;
  while (room(l) > 0) {
    const key = String.fromCodePoint(0x4e00 + FIRST + slots.length);
    const list = [];
    for (let i = 0; i < 7; i++) {
      // Vollgas soll später nie reichen: Jedes Level hat eine Waage.
      let q = propose(l.n, near, ways);
      if (!ways.waage) for (let j = 0; j < 400 && !q.way.startsWith('waage'); j++) q = propose(l.n, near, ways);
      take(q);
      list.push(q);
    }
    const way = list[0].way.split(':')[0];
    ways[way] = (ways[way] || 0) + 1;
    for (const k of list[0].kinds) near[k] = (near[k] || 0) + 1;
    l.keys.push(key);
    l.items.push(list[0]);
    slots.push({ n: l.n, key, d: hard(l.n), seed: 1000 + l.n, lines: list.map((q) => q.line) });
  }
}
console.log(slots.length, 'neue Abschnitte zu prüfen');

// ---- Prüfen: Der Testfahrer nimmt je Platz den ersten Vorschlag, der gut fahrbar ist ----
const done = new Array(slots.length);
let next = 0;
let ready = 0;
await Promise.all(Array.from({ length: cpus().length }, () => new Promise((ok) => {
  const w = fork(new URL('./bot.mjs', import.meta.url).pathname, ['pruefer']);
  const send = () => {
    if (next < slots.length) w.send({ i: next, ...slots[next++] });
    else {
      w.kill();
      ok();
    }
  };
  w.on('message', (m) => {
    if (m.i !== undefined) {
      done[m.i] = m;
      if (++ready % 100 === 0) console.log(ready, 'geprüft');
    }
    send();
  });
})));
const late = done.filter((m) => m.pick > 0).length;
const bad = done.flatMap((m, i) => (m.good ? [] : [`${slots[i].n + 1}: ${slots[i].lines[m.pick]}`]));
console.log('Ersatz genommen:', late, '| nicht gut genug:', bad.length, bad);
writeFileSync(dataFile, `// ${slots.length} erzeugte Abschnitte, geschrieben von test/auswahl.mjs. Schreibweise siehe drehteile.js.\nglobalThis.RiderMix = \`\n${slots.map((s, i) => s.lines[done[i].pick]).join('\n')}\`.trim().split('\\n');\n`);
const text = readFileSync(levelsFile, 'utf8');
const at = text.indexOf('const KEYS = [') + 'const KEYS = ['.length;
writeFileSync(levelsFile, text.slice(0, at) + '\n' + levels.map((l) => `    '${l.keys.join('')}',`).join('\n') + '\n  ' + text.slice(text.indexOf('];', at)));
console.log('100 Level geschrieben');
process.exit(bad.length ? 1 : 0);
