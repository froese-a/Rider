// 100 Level aus Abschnitten. Ein Buchstabe = ein Baustein aus sim.js:
// H Hügel  G Lücke  Z Stufen  L offener Looping  O Bögen in der Luft
// X Drehring  Q Sägen  V steile Kurve mit Drehbalken  N Stachelschacht
// K Klappstraße  T Turbosprung  C Katapult (Salto nötig)  P Bruchplatten
// R Klapprampe  A Aufzug  W Wippe  S Gleiter  D Wender  I Insel (bremsen)
// | Kontrollpunkt
//
// Jeder Abschnitt beginnt und endet auf gerader Bahn, deshalb passt jeder
// hinter jeden. Bei jedem neuen Start werden Auswahl und Reihenfolge gelost.
{
  const SECTIONS = [
    'HZL', 'GLG', 'ZHX', 'LGZ', 'XGL', 'HGZG', 'LHL', 'ZGH',
    'OHZ', 'LOG', 'XOH', 'OGO', 'QHL', 'ZQG', 'OQH', 'LQX',
    'VLG', 'HVO', 'QVZ', 'XVL', 'NLH', 'ZNG', 'ONX', 'VNQ',
    'KZL', 'OKQ', 'TLO', 'ZTQ', 'NTG', 'CLZ', 'OCX', 'QCV',
    'PLG', 'ZPO', 'NPT', 'RLO', 'QRZ', 'VRN', 'ALZ', 'OAQ',
    'NAC', 'WLO', 'ZWQ', 'SLG', 'QSO', 'NSZ', 'DLO', 'ZDQ',
    'NDA', 'ILO', 'ZIQ', 'NIS', 'OZN', 'QOZ', 'INO', 'SZO', 'NZQ',
  ];
  // Ab welchem Level (von 0 gezählt) ein Baustein vorkommt
  const FROM = { H: 0, G: 0, Z: 0, L: 0, X: 0, O: 2, Q: 4, V: 6, N: 8, K: 10, T: 12, C: 15, P: 18, R: 21, A: 24, W: 27, S: 30, D: 34, I: 40 };
  // Gemessene Sturzquote je Baustein bei Schwierigkeit 0, 0.2 … 1.2
  // (node test/bot.mjs risiko). Danach wird die Auswahl abgestimmt.
  const RISK = {
    G: [0, 0, 0, 0.1, 0.1, 0.1, 0.12],
    Z: [0, 0, 0, 0, 0.13, 0.38, 0.38],
    O: [0, 0, 0, 0, 0.05, 0.28, 0.34],
    Q: [0, 0, 0, 0.05, 0.12, 0.13, 0.15],
    N: [0, 0, 0, 0, 0.05, 0.23, 0.3],
    T: [0, 0, 0, 0.1, 0.1, 0.13, 0.2],
    A: [0, 0, 0, 0, 0.06, 0.07, 0.12],
    S: [0, 0, 0.02, 0.04, 0.06, 0.06, 0.07],
    D: [0, 0, 0, 0, 0.03, 0.03, 0.05],
    I: [0.16, 0.16, 0.17, 0.2, 0.32, 0.38, 0.38],
    C: [0.02, 0.02, 0.03, 0.03, 0.03, 0.03, 0.03],
  };
  // Von Natur aus kniffliger als die reine Quote zeigt: neue Handgriffe
  const BASE = { H: 0, G: 0.01, Z: 0.02, L: 0.02, X: 0.01, O: 0.03, Q: 0.03, V: 0.02, N: 0.03, K: 0.01, T: 0.02, C: 0.06, P: 0.03, R: 0.02, A: 0.03, W: 0.03, S: 0.03, D: 0.03, I: 0.05 };

  function risk(key, d) {
    const q = RISK[key];
    if (!q) return BASE[key];
    const u = Math.min(5.999, d * 5);
    const i = Math.floor(u);
    return BASE[key] + q[i] + (q[i + 1] - q[i]) * (u - i);
  }
  const danger = (track, d) => [...track].reduce((s, k) => s + (k === '|' ? 0 : risk(k, d)), 0);

  const COUNT = 100;
  const LEVELS = Array.from({ length: COUNT }, (_, n) => {
    const t = n / (COUNT - 1);
    return {
      name: ['Neonstadt', 'Glutschlucht', 'Kristallhöhle', 'Orbit'][Math.floor(n / 25)],
      world: Math.floor(n / 25),
      d: 0.02 + 0.97 * t ** 0.85,
      parts: 3 + Math.round(t * 4),
      sections: SECTIONS.filter((s) => [...s].every((k) => FROM[k] <= n)),
      // Weniger Kontrollpunkte gegen Ende
      keep: 1 - 0.65 * Math.max(0, 2 * t - 1),
      target: 0.1 + 0.7 * t + 4.6 * t ** 2.4,
    };
  });

  // Lost eine Strecke für Level i aus: 30 Vorschläge, der passendste gewinnt.
  function draw(i, seed) {
    const l = LEVELS[i];
    let a = (seed >>> 0) % 2147483646 + 1;
    const rand = () => (a = (a * 48271) % 2147483647) / 2147483647;
    rand();
    let best = null;
    for (let k = 0; k < 30; k++) {
      const list = [];
      while (list.length < l.parts) {
        const s = l.sections[Math.floor(rand() * l.sections.length)];
        if (l.sections.length <= l.parts || !list.includes(s)) list.push(s);
      }
      const off = Math.abs(danger(list.join(''), l.d) - l.target);
      if (!best || off < best.off) best = { off, list };
      if (off < l.target * 0.06) break;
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
