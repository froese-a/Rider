// Stellt die feste Auswahl der Abschnitte je Level zusammen und schreibt sie in src/levels.js.
// Aufruf: node test/auswahl.mjs
// Achtung: Die Balkenwaagen wurden nachträglich je Level gegen einen Abschnitt getauscht.
// Nur nötig, wenn Abschnitte dazukommen. Danach ändern sich die Level.
import { readFileSync, writeFileSync } from 'node:fs';
import '../src/drehteile.js';
const OLD = [...'HGZLXEUOQYVKFJNMTCPRAWSDIB12345678'];
const RIDES = globalThis.RiderRides;
const ALL = [...OLD, ...RIDES.map((r) => r.key)];
// Ab welchem Level (von 0 gezählt) ein Abschnitt vorkommt, sonst von Anfang an
const FROM = { Q: 4, F: 8, N: 12, C: 16, P: 5, S: 6, I: 14, B: 10, 1: 12, 2: 9, 3: 7, Y: 3 };
RIDES.forEach((r) => {
  FROM[r.key] = 3 * (r.parts.length - 1) + ({ hoehle: 8, jagd: 4, bruch: 2 }[r.from] || 0);
});
// Gemessene Sturzquote in Prozent bei Schwierigkeit 0, 0.4, 0.8 und 1
// (node test/bot.mjs risiko). Danach wird die Auswahl abgestimmt.
const RISK = {
  '亊': [0, 0, 0, 0], '事': [0, 0, 0, 0], '二': [6, 0, 0, 0], '亍': [0, 0, 0, 0], '于': [0, 6, 0, 0], '亏': [0, 0, 6, 0], '亐': [0, 0, 0, 0], '云': [0, 0, 0, 0], '互': [0, 0, 0, 0], '亓': [0, 0, 0, 0], '五': [13, 0, 0, 0], '井': [0, 0, 0, 0],
  'a': [6, 6, 6, 6], 'e': [6, 6, 6, 6], 'i': [0, 0, 0, 0], 'm': [0, 0, 13, 25], 'q': [0, 6, 6, 6],
  'u': [0, 6, 6, 6], 'y': [0, 0, 0, 0], 'γ': [0, 6, 6, 25], 'η': [0, 0, 0, 0], 'λ': [0, 0, 6, 13],
  'ο': [0, 6, 25, 56], 'τ': [0, 0, 0, 6], 'ψ': [0, 0, 0, 0], '临': [0, 0, 0, 0], '丸': [0, 0, 0, 0],
  '丼': [0, 0, 0, 0], '乀': [0, 0, 0, 0], '乄': [0, 0, 0, 0], '么': [0, 0, 6, 6], '乌': [0, 19, 25, 25],
  '乐': [0, 0, 6, 6], '乔': [6, 6, 6, 6], '乘': [0, 0, 0, 0], '乜': [6, 6, 6, 6], '习': [0, 0, 0, 0],
  '乤': [0, 0, 6, 6], '乨': [0, 0, 6, 6], '乬': [0, 0, 0, 0], '买': [0, 0, 0, 0], '乴': [13, 13, 13, 13],
  '乸': [0, 0, 0, 0], '乼': [0, 0, 0, 0], '亀': [0, 0, 0, 0], '亄': [0, 6, 6, 6], '予': [0, 0, 0, 0],
  'H': [0, 0, 0, 0], 'U': [0, 0, 25, 25], 'M': [6, 6, 6, 6], 'V': [0, 0, 0, 0], 'C': [0, 0, 6, 6],
  'W': [0, 0, 0, 0], '1': [0, 0, 0, 0], '5': [0, 0, 0, 0], 'b': [0, 0, 0, 0], 'f': [0, 0, 0, 0],
  'j': [0, 0, 0, 0], 'n': [6, 6, 6, 6], 'r': [0, 0, 6, 19], 'v': [6, 6, 6, 6], 'z': [0, 0, 0, 0],
  'δ': [0, 0, 0, 6], 'θ': [0, 0, 6, 6], 'μ': [0, 0, 0, 0], 'π': [0, 0, 0, 0], 'υ': [0, 0, 6, 13],
  'ω': [0, 0, 13, 31], '丵': [0, 0, 0, 6], '丹': [6, 6, 6, 6], '丽': [6, 13, 13, 13], '乁': [0, 0, 0, 0],
  '久': [0, 0, 0, 0], '义': [0, 0, 0, 0], '乍': [6, 6, 6, 6], '乑': [0, 0, 6, 6], '乕': [0, 0, 0, 0],
  '乙': [6, 6, 6, 6], '九': [0, 0, 0, 0], '乡': [0, 0, 6, 13], '乥': [6, 6, 25, 38], '乩': [0, 0, 0, 0],
  '乭': [0, 0, 0, 0], '乱': [0, 0, 6, 6], '乵': [0, 0, 6, 6], '乹': [6, 6, 6, 6], '乽': [0, 0, 0, 0],
  '亁': [0, 0, 0, 0], '亅': [0, 0, 0, 0], '争': [0, 13, 13, 25], 'Z': [0, 0, 13, 13], 'E': [0, 0, 6, 31],
  'F': [0, 0, 0, 0], 'N': [0, 0, 0, 19], 'P': [0, 0, 0, 0], 'S': [0, 0, 6, 6], '2': [0, 0, 0, 0],
  '6': [0, 0, 0, 0], 'c': [0, 0, 0, 0], 'g': [0, 0, 0, 0], 'k': [0, 0, 19, 19], 'o': [0, 0, 0, 0],
  's': [0, 0, 0, 0], 'w': [0, 0, 0, 0], 'α': [6, 6, 13, 13], 'ε': [0, 0, 0, 0], 'ι': [0, 0, 0, 31],
  'ν': [0, 0, 0, 0], 'ρ': [6, 6, 6, 6], 'φ': [0, 0, 13, 13], '串': [0, 0, 0, 0], '丶': [0, 0, 6, 6],
  '为': [0, 0, 0, 0], '举': [0, 0, 6, 6], '乂': [0, 0, 0, 0], '乆': [0, 0, 0, 0], '乊': [0, 6, 6, 25],
  '乎': [0, 0, 0, 0], '乒': [0, 0, 0, 0], '乖': [0, 0, 0, 0], '乚': [0, 0, 0, 0], '乞': [0, 0, 0, 0],
  '乢': [0, 0, 0, 0], '书': [6, 6, 13, 13], '乪': [0, 0, 0, 0], '乮': [0, 0, 0, 0], '乲': [6, 13, 13, 13],
  '乶': [0, 0, 0, 0], '乺': [6, 6, 6, 6], '乾': [0, 0, 0, 0], '亂': [0, 6, 6, 6], '了': [0, 0, 0, 0],
  'B': [0, 0, 13, 25], 'L': [0, 0, 0, 0], 'Y': [0, 6, 44, 44], 'X': [0, 0, 0, 0], 'K': [0, 0, 0, 0],
  'R': [0, 0, 0, 0], 'D': [0, 0, 0, 6], '3': [6, 6, 6, 6], '7': [0, 6, 6, 6], 'd': [0, 0, 0, 6],
  'h': [0, 0, 0, 0], 'l': [0, 6, 6, 6], 'p': [0, 0, 6, 6], 't': [0, 6, 6, 6], 'x': [0, 0, 0, 0],
  'β': [0, 0, 0, 0], 'ζ': [13, 13, 13, 13], 'κ': [6, 6, 6, 13], 'ξ': [0, 13, 31, 31], 'σ': [0, 0, 0, 0],
  'χ': [0, 0, 0, 6], '丳': [0, 0, 6, 6], '丷': [0, 0, 0, 0], '主': [0, 0, 0, 6], '丿': [0, 13, 13, 13],
  '乃': [0, 0, 6, 6], '乇': [0, 6, 6, 6], '之': [0, 0, 0, 0], '乏': [0, 13, 13, 13], '乓': [0, 0, 0, 0],
  '乗': [0, 0, 0, 0], '乛': [0, 0, 6, 6], '也': [0, 6, 6, 6], '乣': [6, 6, 6, 6], '乧': [0, 0, 13, 25],
  '乫': [0, 0, 6, 13], '乯': [0, 0, 0, 0], '乳': [0, 6, 6, 6], '乷': [0, 0, 0, 0], '乻': [0, 0, 0, 0],
  '乿': [0, 0, 0, 0], '亃': [0, 0, 0, 0], '亇': [0, 0, 0, 0], 'G': [0, 0, 6, 6], 'O': [0, 0, 0, 6],
  'J': [0, 0, 0, 0], 'Q': [0, 6, 31, 31], 'T': [0, 0, 0, 0], 'A': [0, 0, 0, 0], 'I': [0, 31, 31, 44],
  '4': [0, 0, 0, 0], '8': [0, 0, 0, 0],
};
const AT = [0, 0.4, 0.8, 1];
function risk(key, d) {
  const q = RISK[key] || [0, 0, 0, 0];
  const i = d < 0.4 ? 0 : d < 0.8 ? 1 : 2;
  const u = Math.min(1, (d - AT[i]) / (AT[i + 1] - AT[i]));
  return 0.02 + (q[i] + (q[i + 1] - q[i]) * u) / 100;
}

// Hier kommt man mit Dauergas nicht durch
const STOP = new Set([...'B123I', ...RIDES.filter((r) => ['hoehle', 'waage'].includes(r.from)).map((r) => r.key)]);
const COUNT = 100;
const LAST = 9; // so viele Level lang kommt ein Abschnitt nicht wieder
let a = 20261230;
const rand = () => (a = (a * 48271) % 2147483647) / 2147483647;
const used = Object.fromEntries(ALL.map((k) => [k, 0]));
const seen = {};
const lines = [];
for (let n = 0; n < COUNT; n++) {
  const t = n / (COUNT - 1);
  const d = Math.min(1, 0.04 + 0.92 * t ** 0.5 + 0.6 * Math.max(0, t - 0.65)); // steigt früh und wird dann flacher
  const size = 8 + Math.round(t * 7);
  const target = 0.2 + 1.1 * t + 1.7 * t ** 2.5; // erwartete Stürze je Fahrt
  const pool = ALL.filter((k) => (FROM[k] || 0) <= n && !(seen[k] > n - 1 - (n >= 95 ? 3 : STOP.has(k) ? 6 : LAST)));
  // 400 Vorschläge, der passendste gewinnt. Selten Gezeigtes wird bevorzugt.
  let best = null;
  for (let i = 0; i < (n >= 95 ? 6000 : 400); i++) {
    const keys = pool.map((k) => [rand() ** (n >= 95 ? 1 / (0.05 + risk(k, d)) : (1 + used[k]) ** 2 / (n >= 45 ? 0.2 + 5 * risk(k, d) : 1)), k]).sort((x, y) => y[0] - x[0]).slice(0, size).map((x) => x[1]);
    const sum = keys.reduce((s, k) => s + risk(k, d), 0);
    const off = Math.abs(sum - target) / target
      + (n >= 45 && !keys.some((k) => STOP.has(k)) ? 3 : 0); // Dauergas soll später nie reichen
    if (!best || off < best.off) best = { off, keys, sum };
  }
  if (n % 10 === 9) console.log(n + 1, best.sum.toFixed(2) + ' von ' + target.toFixed(2));
  for (const k of best.keys) {
    used[k]++;
    seen[k] = n;
  }
  lines.push(best.keys.join(''));
}
const file = new URL('../src/levels.js', import.meta.url);
const text = readFileSync(file, 'utf8');
const at = text.indexOf('const KEYS = [') + 'const KEYS = ['.length;
writeFileSync(file, text.slice(0, at) + '\n' + lines.map((l) => `    '${l}',`).join('\n') + '\n  ' + text.slice(text.indexOf('];', at)));
console.log('100 Level geschrieben');
