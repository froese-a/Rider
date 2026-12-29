// 100 Level aus Abschnitten. Ein Buchstabe = ein Baustein aus sim.js:
// H Hügel  G Lücke  Z Stufen  L offener Looping  O Bögen in der Luft
// U Kette aus drei Halbkreisen  E drehende Schalen  Y große Schüssel
// J Kletterkurven  M Kippbalken  F Sägen-Kreisel  X Drehring  Q Sägen  V steile Kurve mit Drehbalken  N Stachelschacht
// Tempo treffen (zu langsam und zu schnell stürzt): B Stacheltor  1 Trittsteine  2 Bremsplatten  3 Stacheldecke
// K Klappstraße  T Turbosprung  C Katapult (Salto nötig)  P Bruchplatten
// R Klapprampe  A Aufzug  W Wippe  S Gleiter  D Wender  I Insel (bremsen)
// Weichen: 4 gerade  5 gebogen  6 doppelt   7 lange Kippbahn unter Sägen   8 zwei steile Bögen
// a-z und α-ω: 50 Abschnitte aus Drehteilen und Bögen, siehe drehteile.js
// | Kontrollpunkt
//
// Jeder Abschnitt beginnt und endet auf gerader Bahn, deshalb passt jeder
// hinter jeden. Bei jedem neuen Start werden Auswahl und Reihenfolge gelost.
{
  const SECTIONS = [
    'HZL', 'GEZ', 'ZHX', 'LGZ', 'XEG', 'EHL', 'UGZ', 'LUH', 'EXU', 'ZUE',
    'OHZ', 'LOE', 'XOU', 'UOG', 'QEL', 'ZQU', 'OQE', 'LYQ', 'YHO', 'XYE',
    'UYG', 'VLE', 'HVO', 'QVU', 'XVY', 'FZE', 'UFL', 'OFG', 'YFX', 'JGE',
    'UJO', 'XJY', 'LJF', 'NEH', 'ZNU', 'ONX', 'VNQ', 'FNJ', 'JNL', 'MUZ',
    'EMO', 'YML', 'FMX', 'NMJ', 'TLO', 'UTE', 'ZTQ', 'NTM', 'JTF', 'CLE',
    'OCX', 'QCU', 'YCM', 'FCJ', 'PUG', 'ZPE', 'NPT', 'JPL', 'RLO', 'QRU',
    'VRN', 'MRY', 'ALE', 'OAQ', 'NAC', 'FAU', 'WUO', 'ZWY', 'JWL', 'SLE',
    'QSO', 'USF', 'YSN', 'DLO', 'UDQ', 'NDA', 'MDJ', 'ILU', 'ZIY', 'FIE',
    'OZN', 'QOZ', 'JOF', 'YEU', 'MEQ', 'SZO', 'UZJ', 'NYF', 'EFO', 'IMJ',
    'DYE', 'RFU', 'TYA', 'WFN',
    'FZN', 'NIZ', 'ZFO', 'NFI', 'IZF', 'ONZ', 'YNF', 'OFN', 'ZIO', 'FIU',
    'KUZ', 'OKE', 'YKJ', 'NKX',
    // Mit Tempo-Abschnitten
    'E3Z', 'U3G', 'O3X', 'Z3L', 'Y3E', 'F3U', 'Z2O', 'E2J', 'U2Y', 'J2F', 'BZU', 'EBO',
    'JBE', 'UBM', 'FB3', '1UZ', 'O1E', 'Y1J', '1MB', 'T13', '2N1', 'AB2', 'S3D', 'I2B',
    // Weichen und Kippbahn
    'G8Z', '4HZ', '7HO', '8Z4', 'E5G', '687', 'U7L', '5X8', 'Y64', 'J7M', '8F6', 'O47', 'N58', '6T7',
  ];
  // Ab welchem Level (von 0 gezählt) ein Baustein vorkommt
  const FROM = { 8: 2, 4: 3, 7: 4, 5: 6, 6: 8, 3: 7, 2: 10, B: 12, 1: 15, H: 0, G: 0, Z: 0, L: 0, X: 0, E: 0, U: 0, O: 1, Q: 5, Y: 2, V: 8, K: 9, F: 10, J: 12, N: 14, M: 16, T: 18, C: 20, P: 22, R: 24, A: 26, W: 28, S: 30, D: 32, I: 34 };
  // Gemessene Sturzquote je Baustein bei Schwierigkeit 0, 0.2 … 1.2
  // (node test/bot.mjs risiko). Danach wird die Auswahl abgestimmt.
  const RISK = {
    7: [0, 0, 0, 0.03, 0.06, 0.06, 0.06],
    V: [0, 0, 0, 0, 0, 0, 0],
    B: [0.02, 0.05, 0.15, 0.18, 0.25, 0.35, 0.4],
    1: [0.05, 0.06, 0.08, 0.1, 0.12, 0.14, 0.15],
    2: [0.05, 0.06, 0.08, 0.1, 0.12, 0.14, 0.15],
    3: [0.03, 0.05, 0.06, 0.08, 0.1, 0.12, 0.17],
    G: [0, 0, 0.03, 0.03, 0.03, 0.04, 0.05],
    Z: [0, 0, 0, 0, 0.03, 0.03, 0.05],
    O: [0, 0, 0, 0.02, 0.03, 0.05, 0.1],
    E: [0.1, 0.1, 0.1, 0.1, 0.1, 0.15, 0.2],
    U: [0, 0, 0.05, 0.12, 0.13, 0.18, 0.18],
    Y: [0, 0, 0.13, 0.17, 0.27, 0.4, 0.45],
    J: [0, 0, 0, 0, 0, 0, 0],
    M: [0.03, 0.03, 0.03, 0.03, 0.03, 0.08, 0.1],
    F: [0, 0, 0, 0, 0.03, 0.05, 0.05],
    Q: [0, 0, 0.1, 0.07, 0.07, 0.13, 0.17],
    N: [0, 0, 0, 0, 0.05, 0.2, 0.25],
    T: [0, 0, 0, 0, 0, 0, 0],
    A: [0, 0, 0, 0.03, 0.04, 0.07, 0.14],
    S: [0, 0, 0.03, 0.04, 0.09, 0.1, 0.1],
    D: [0, 0.01, 0.03, 0.12, 0.2, 0.2, 0.2],
    I: [0.2, 0.22, 0.25, 0.28, 0.33, 0.4, 0.4],
    // Drehteil-Abschnitte
    a: [0, 0, 0, 0.03, 0.1, 0.12, 0.15],
    b: [0, 0, 0, 0.01, 0.03, 0.15, 0.25],
    c: [0, 0, 0, 0, 0, 0, 0],
    d: [0, 0, 0, 0, 0, 0.07, 0.15],
    e: [0, 0, 0, 0.03, 0.1, 0.1, 0.1],
    f: [0, 0, 0, 0, 0, 0, 0],
    g: [0, 0, 0, 0, 0, 0, 0],
    h: [0, 0, 0, 0, 0, 0, 0],
    i: [0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03],
    j: [0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03],
    k: [0, 0.01, 0.03, 0.03, 0.03, 0.17, 0.3],
    l: [0.03, 0.03, 0.03, 0.03, 0.03, 0.08, 0.1],
    m: [0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03],
    n: [0, 0.01, 0.03, 0.03, 0.03, 0.03, 0.03],
    o: [0, 0, 0, 0, 0, 0, 0],
    p: [0, 0.01, 0.03, 0.08, 0.1, 0.1, 0.1],
    q: [0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03],
    r: [0, 0, 0, 0, 0, 0.03, 0.1],
    s: [0, 0, 0, 0, 0, 0, 0],
    t: [0, 0, 0, 0.03, 0.1, 0.17, 0.25],
    u: [0.03, 0.03, 0.03, 0.07, 0.15, 0.17, 0.2],
    v: [0.03, 0.03, 0.03, 0.03, 0.03, 0.12, 0.25],
    w: [0, 0.01, 0.03, 0.03, 0.03, 0.03, 0.03],
    x: [0, 0.01, 0.03, 0.03, 0.03, 0.03, 0.03],
    y: [0, 0, 0, 0, 0, 0, 0],
    z: [0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03],
    α: [0.03, 0.03, 0.03, 0.1, 0.15, 0.15, 0.15],
    β: [0, 0, 0, 0.01, 0.03, 0.03, 0.03],
    γ: [0.03, 0.03, 0.03, 0.1, 0.15, 0.3, 0.45],
    δ: [0, 0, 0, 0.01, 0.03, 0.23, 0.4],
    ε: [0, 0, 0, 0, 0, 0, 0],
    ζ: [0, 0, 0, 0.07, 0.15, 0.2, 0.25],
    η: [0, 0, 0, 0.03, 0.1, 0.15, 0.2],
    θ: [0.03, 0.03, 0.03, 0.03, 0.03, 0.1, 0.15],
    ι: [0.03, 0.03, 0.03, 0.15, 0.25, 0.33, 0.4],
    κ: [0, 0.01, 0.03, 0.12, 0.2, 0.28, 0.35],
    λ: [0.03, 0.03, 0.03, 0.03, 0.03, 0.08, 0.1],
    μ: [0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03],
    ν: [0, 0.01, 0.03, 0.03, 0.03, 0.03, 0.03],
    ξ: [0.03, 0.03, 0.03, 0.1, 0.2, 0.33, 0.45],
    ο: [0.1, 0.1, 0.1, 0.2, 0.35, 0.42, 0.5],
    π: [0, 0, 0, 0, 0, 0, 0],
    ρ: [0.03, 0.03, 0.03, 0.03, 0.1, 0.25, 0.4],
    σ: [0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03],
    τ: [0.03, 0.03, 0.03, 0.03, 0.03, 0.1, 0.2],
    υ: [0, 0, 0, 0.07, 0.15, 0.15, 0.15],
    φ: [0, 0.01, 0.03, 0.03, 0.03, 0.08, 0.1],
    χ: [0, 0.07, 0.15, 0.15, 0.15, 0.22, 0.35],
    ψ: [0, 0, 0, 0, 0, 0, 0],
    ω: [0.03, 0.1, 0.15, 0.2, 0.25, 0.33, 0.4],
    C: [0.01, 0.02, 0.03, 0.03, 0.03, 0.03, 0.03],
  };
  // Von Natur aus kniffliger als die reine Quote zeigt: neue Handgriffe
  const BASE = { 4: 0.03, 5: 0.04, 6: 0.05, 7: 0.03, 8: 0.03, B: 0.03, 1: 0.03, 2: 0.03, 3: 0.03, E: 0.02, U: 0.03, Y: 0.03, J: 0.03, M: 0.03, F: 0.04, H: 0, G: 0.01, Z: 0.02, L: 0.02, X: 0.01, O: 0.03, Q: 0.03, V: 0.02, N: 0.03, K: 0.01, T: 0.02, C: 0.06, P: 0.03, R: 0.02, A: 0.03, W: 0.03, S: 0.03, D: 0.03, I: 0.05 };

  function risk(key, d) {
    const q = RISK[key];
    if (!q) return BASE[key];
    const u = Math.min(5.999, d * 5);
    const i = Math.floor(u);
    return BASE[key] + q[i] + (q[i + 1] - q[i]) * (u - i);
  }
  const danger = (track, d) => [...track].reduce((s, k) => s + (k === '|' ? 0 : risk(k, d)), 0);

  // Die 50 Drehteil-Abschnitte kommen ab Level 3 nach und nach dazu, jeder in zwei
  // Mischungen: einmal mit einem alten Baustein, einmal mit einem anderen Drehteil.
  const RIDES = globalThis.RiderRides;
  const OLD = 'HGZLXOGLQZYVXFJN';
  RIDES.forEach((q, i) => {
    FROM[q.key] = 2 + i;
    BASE[q.key] = 0.02 + 0.01 * q.parts.length;
    SECTIONS.push(q.key + OLD[i % 16] + OLD[(i * 5 + 3) % 16], OLD[(i * 7 + 6) % 16] + q.key + RIDES[(i * 3 + 25) % 50 === i ? i - 1 : Math.floor(i * 0.6)].key);
  });

  const COUNT = 100;
  const LEVELS = Array.from({ length: COUNT }, (_, n) => {
    const t = n / (COUNT - 1);
    return {
      name: ['Neonstadt', 'Glutschlucht', 'Kristallhöhle', 'Orbit'][Math.floor(n / 25)],
      world: Math.floor(n / 25),
      d: 0.04 + 0.92 * t ** 0.5 + 0.6 * Math.max(0, t - 0.65), // steigt früh und wird dann flacher
      parts: 3 + Math.round(t * 4),
      sections: SECTIONS.filter((s) => [...s].every((k) => FROM[k] <= n)),
      // Weniger Kontrollpunkte gegen Ende
      keep: 1 - 0.65 * Math.max(0, 2 * t - 1),
      target: 0.1 + 3 * t + 3.4 * t ** 2.5,
    };
  });

  // Zählt gleiche Bausteine, die weniger als sechs Plätze auseinanderliegen
  function repeats(all) {
    let n = 0;
    for (let i = 1; i < all.length; i++) {
      for (let k = Math.max(0, i - 5); k < i; k++) if (all[k] === all[i]) n += i - k < 3 ? 2 : 1;
    }
    return n;
  }

  // Lost eine Strecke für Level i aus: 80 Vorschläge, der passendste gewinnt.
  function draw(i, seed) {
    const l = LEVELS[i];
    let a = (seed >>> 0) % 2147483646 + 1;
    const rand = () => (a = (a * 48271) % 2147483647) / 2147483647;
    rand();
    let best = null;
    for (let k = 0; k < 80; k++) {
      const list = [];
      while (list.length < l.parts) {
        const s = l.sections[Math.floor(rand() * l.sections.length)];
        if (l.sections.length <= l.parts || !list.includes(s)) list.push(s);
      }
      // Passt die Schwierigkeit, und wiederholt sich möglichst wenig?
      const all = list.join('');
      const off = Math.abs(danger(all, l.d) - l.target) / l.target + 0.08 * repeats(all) + 0.6 * (list.length - new Set(list).size)
        // In der zweiten Hälfte soll Dauergas nie reichen
        + (i >= 45 && !/[B123I]/.test(all) ? 0.6 : 0);
      if (!best || off < best.off) best = { off, list };
    }
    const checks = Math.max(2, Math.round((l.parts - 1) * l.keep));
    let track = best.list[0];
    for (let k = 1; k < l.parts; k++) {
      const at = Math.floor((k * checks) / (l.parts - 1)) > Math.floor(((k - 1) * checks) / (l.parts - 1));
      track += (at ? '|' : '') + best.list[k];
    }
    return { ...l, track, seed, danger: danger(track, l.d) };
  }

  globalThis.RiderLevels = LEVELS;
  LEVELS.draw = draw;
}
