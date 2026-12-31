// Musik und Klänge, komplett selbst berechnet, ohne Audiodateien.
// Jeder Klang wird einmal in kleinen Portionen vorberechnet (SOUNDS) und danach nur noch abgespielt. Das klingt
// voller als einzelne Oszillatoren und kostet beim Fahren fast nichts, auch auf alten Geräten.
// Je höher der Multiplikator, desto mehr Spuren hat die Musik.
(() => {
  const RATE = 32000;
  const TAU = Math.PI * 2;
  const lite = new URLSearchParams(globalThis.location?.search || '').has('leicht');
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  const ratio = (n) => 2 ** (n / 12);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---- Bausteine der Klangberechnung ----
  let seed = 1;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return seed / 2147483648;
  };
  // Sägezahn mit geglättetem Sprung, sonst klirrt er
  const saw = (f, p = 0) => (k = 1) => {
    const d = (f * k) / RATE;
    p += d;
    if (p >= 1) p -= 1;
    let v = 2 * p - 1;
    if (p < d) v -= -((1 - p / d) ** 2);
    else if (p > 1 - d) v -= (1 - (1 - p) / d) ** 2;
    return v;
  };
  const sine = (p = 0) => (f) => Math.sin(TAU * (p += f / RATE));
  // Filter mit drei Ausgängen; Rückgabe [tief, band, hoch] über die Felder
  const svf = (q) => {
    const s = { lo: 0, band: 0, hi: 0 };
    let a = 0;
    let b = 0;
    s.run = (x, f) => {
      const g = Math.tan((Math.PI * Math.min(f, RATE * 0.45)) / RATE);
      const v = (x - a * (g + 1 / q) - b) / (1 + g * (g + 1 / q));
      s.hi = v;
      s.band = a + g * v;
      a = s.band + g * v;
      s.lo = b + g * s.band;
      b = s.lo + g * s.band;
      return s;
    };
    return s;
  };
  const fall = (t, len) => Math.exp((-5 * t) / len);
  const drive = (x, k) => Math.tanh(x * k) / Math.tanh(k);

  // Glocke mit leicht schiefen Obertönen
  const bell = (f, len, bright = 1) => () => {
    const a = sine();
    const b = sine();
    const c = sine();
    return (t) => a(f + 0) * fall(t, len) + 0.45 * bright * b(f * 2.756) * fall(t, len * 0.45) + 0.25 * bright * c(f * 5.404) * fall(t, len * 0.2);
  };
  // Rauschen, dessen Filter von f1 nach f2 wandert; shape ist die Lautstärke über die Zeit
  const sweep = (f1, f2, len, shape, out = 'band', q = 1.2) => () => {
    const f = svf(q);
    return (t) => f.run(rnd(), f1 * (f2 / f1) ** Math.min(1, t / len))[out] * shape(t);
  };
  const thump = (f1, f2, len, bend = 0.04) => () => {
    const o = sine();
    return (t) => o(f2 + (f1 - f2) * Math.exp(-t / bend)) * fall(t, len);
  };
  const mix = (...list) => () => {
    const f = list.map(([make, vol, at = 0]) => [make(), vol, at]);
    return (t) => {
      let v = 0;
      for (const [g, vol, at] of f) if (t >= at) v += g(t - at) * vol;
      return v;
    };
  };
  const puff = (len, vol = 1) => (t) => vol * Math.min(1, t * 300) * fall(t, len);
  const swell = (len) => (t) => (t < len ? Math.sin((Math.PI * t) / len) ** 2 : 0);

  // Sägezahnbündel, auf ganze Schwingungen je Schleife gerundet, damit die Schleife nahtlos ist
  const bundle = (f, spread, len, cut) => () => {
    const list = [-1, -0.45, 0, 0.4, 1].map((d, i) => saw(Math.round(f * (1 + d * spread) * len) / len, (i * 0.37) % 1));
    const lp = svf(0.8);
    return () => lp.run(list.reduce((s, o) => s + o(), 0), cut).lo;
  };
  const pluck = (f, len, cut, amount, q = 1.5, detune = 0.004) => () => {
    const a = saw(f);
    const b = saw(f * (1 + detune), 0.4);
    const lp = svf(q);
    return (t) => lp.run(a() + b(), cut + amount * Math.exp(-t * 14)).lo * Math.min(1, t * 400) * fall(t, len);
  };
  // Gezupfte Saite
  const string = (f, len) => () => {
    const n = Math.round(RATE / f);
    const line = Float32Array.from({ length: n }, (_, i) => (rnd() + (i < n / 3 ? 1 : -0.5)) * 0.6);
    let i = 0;
    return (t) => {
      const j = (i + 1) % n;
      const v = line[i];
      line[i] = (v * 0.52 + line[j] * 0.48) * 0.9985;
      i = j;
      return drive(v, 1.6) * fall(t, len);
    };
  };
  // Motor: ungleichmäßige Zündungen, load gibt mehr Biss. Eine Sekunde, nahtlos.
  const FIRE = 50;
  const motorLoop = (load) => () => {
    const n = RATE / FIRE;
    const force = Array.from({ length: FIRE }, (_, i) => (i % 2 ? 0.78 : 1) * (1 + rnd() * 0.12));
    const lp = svf(0.7);
    return (t, i) => {
      let v = 0;
      const k = Math.floor(i / n);
      for (let j = 0; j < 4; j++) {
        const m = (k - j + FIRE) % FIRE;
        const u = (i - (k - j) * n - (m % 2 ? n * 0.07 : 0)) / RATE;
        if (u < 0) continue;
        v += force[m] * Math.exp(-u * 75) * (Math.sin(TAU * 96 * u) + 0.7 * Math.sin(TAU * 205 * u) + (0.3 + load * 0.5) * Math.sin(TAU * 430 * u) + load * 0.35 * Math.sin(TAU * 910 * u));
        v += force[m] * rnd() * Math.exp(-u * 260) * (0.15 + load * 0.35);
      }
      return lp.run(drive(v, 0.8 + load * 1.8), 1400 + load * 3200).lo;
    };
  };

  // ---- Alle Klänge: Name, [Dauer in Sekunden, Bauplan, Spitzenpegel] ----
  const crashBody = [[sweep(5200, 140, 0.8, (t) => fall(t, 0.75), 'lo', 0.8), 1], [thump(170, 34, 0.7, 0.07), 0.9],
    [bell(311, 0.5, 1.6), 0.22], [bell(467, 0.4, 1.6), 0.16, 0.05], [bell(233, 0.5, 1.8), 0.14, 0.16]];
  const SOUNDS = {
    kick: [0.34, mix([thump(210, 47, 0.32, 0.022), 1], [sweep(3500, 900, 0.02, puff(0.018)), 0.5]), 1],
    snare: [0.3, mix([thump(260, 175, 0.13, 0.02), 0.6], [sweep(2300, 1700, 0.2, puff(0.2), 'hi', 0.8), 0.8]), 0.9],
    clap: [0.32, mix(...[0, 0.011, 0.023].map((at) => [sweep(1500, 1300, 0.05, puff(0.03)), 1, at]), [sweep(1500, 1100, 0.2, puff(0.22)), 0.9, 0.03]), 0.9],
    hat: [0.06, sweep(8500, 9500, 0.05, puff(0.045), 'hi'), 0.6],
    open: [0.28, sweep(7500, 8500, 0.2, puff(0.26), 'hi'), 0.6],
    tom: [0.35, thump(190, 95, 0.32, 0.05), 0.9],
    splash: [1.8, sweep(6500, 3800, 1.5, puff(1.7), 'hi', 0.7), 0.6],
    motor0: [1, motorLoop(0), 0.9],
    motor1: [1, motorLoop(1), 0.9],
    wind: [2, () => {
      const f = svf(0.7);
      const buf = Float32Array.from({ length: RATE * 2 }, () => rnd());
      // Zwei versetzte Kopien blenden ineinander, damit die Schleife nicht knackt
      const at = (t, i) => {
        const w = Math.sin((Math.PI * i) / buf.length);
        return f.run(buf[i] * w + buf[(i + RATE) % buf.length] * Math.sqrt(1 - w * w), 900).band;
      };
      for (let i = buf.length - 2000; i < buf.length; i++) at(0, i); // Filter einschwingen
      return at;
    }, 0.8],
    // Fahren
    land: [0.3, mix([thump(150, 58, 0.22, 0.03), 1], [sweep(1400, 350, 0.12, puff(0.12), 'lo'), 0.7], [bell(190, 0.12), 0.25]), 1],
    perfect: [0.9, mix([thump(170, 44, 0.6, 0.05), 1], [sweep(900, 6500, 0.45, (t) => Math.min(1, t * 40) * fall(t, 0.6)), 0.35]), 1],
    whoosh: [0.42, sweep(500, 2600, 0.36, swell(0.4), 'band', 2.2), 0.8],
    boost: [1, mix([sweep(350, 5200, 0.7, (t) => Math.min(1, t * 25) * fall(t, 1), 'band', 1.8), 1], [() => {
      const a = saw(70);
      const b = saw(70.7, 0.5);
      const lp = svf(2);
      return (t) => lp.run(a(1 + t * 4) + b(1 + t * 4), 300 + 3800 * Math.min(1, t * 1.6)).lo * Math.min(1, t * 50) * fall(t, 1);
    }, 0.45], [thump(120, 40, 0.35), 0.8]), 1],
    kickoff: [0.7, mix([thump(320, 46, 0.45, 0.05), 1], [() => {
      const o = sine();
      return (t) => o(180 + 620 * Math.min(1, t * 3.2) + 40 * Math.sin(t * 95)) * fall(t, 0.5);
    }, 0.4], [sweep(2500, 500, 0.3, puff(0.25)), 0.7]), 1],
    bell: [1.1, bell(880, 1), 0.8],
    gem: [0.8, mix([bell(1318.5, 0.5, 0.6), 1], [bell(1975.5, 0.7, 0.6), 0.9, 0.07]), 0.7],
    flap: [0.4, mix([sweep(380, 1500, 0.3, swell(0.36), 'band', 2.5), 1], [thump(95, 130, 0.2), 0.3]), 0.7],
    clack: [0.2, mix([bell(620, 0.12, 1.4), 0.6], [thump(240, 120, 0.09, 0.01), 1], [sweep(3000, 1800, 0.03, puff(0.03)), 0.7]), 0.8],
    // Maschinen: einrasten, antippen, abschießen
    catch: [0.5, mix([thump(420, 150, 0.12, 0.02), 1], [bell(740, 0.4, 1.2), 0.5, 0.03], [sweep(700, 2400, 0.25, swell(0.3), 'band', 3), 0.5]), 0.8],
    tap: [0.2, mix([thump(300, 520, 0.13, 0.03), 1], [sweep(1800, 900, 0.08, puff(0.08)), 0.4]), 0.7],
    launch: [0.8, mix([thump(260, 60, 0.35, 0.05), 1], [sweep(600, 3800, 0.4, puff(0.6), 'band', 2.4), 0.9], [bell(392, 0.4, 1.3), 0.3]), 0.9],
    snap: [0.5, mix([bell(1480, 0.4, 1.6), 0.7], [bell(1130, 0.35, 1.6), 0.6, 0.02], [sweep(5200, 2600, 0.06, puff(0.06), 'hi'), 1]), 0.8],
    crack: [0.3, mix(...[0, 0.028, 0.05, 0.095, 0.14].map((at, i) => [sweep(3200 - i * 350, 1500, 0.03, puff(0.03), 'band', 2), 1 - i * 0.13, at])), 0.8],
    rubble: [0.55, mix([thump(110, 50, 0.3), 0.7], ...[0, 0.05, 0.12, 0.17, 0.26].map((at, i) => [sweep(1500 - i * 200, 400, 0.08, puff(0.09)), 1 - i * 0.15, at])), 0.8],
    bump: [0.25, mix([thump(130, 70, 0.16, 0.02), 1], [bell(270, 0.15, 1.3), 0.4]), 0.9],
    lost: [0.45, () => {
      const o = saw(330);
      const lp = svf(1.5);
      return (t) => lp.run(o(t < 0.12 ? 1 : 0.707), 1400 * fall(t, 1.2) + 150).lo * Math.min(1, t * 200) * fall(t, 0.5);
    }, 0.6],
    click: [0.06, mix([thump(1500, 900, 0.045, 0.008), 1], [sweep(5000, 4000, 0.01, puff(0.01)), 0.3]), 0.7],
    // Sturz und die gekauften Explosionen aus bikes.js
    crash: [1.1, mix(...crashBody), 1],
    pop: [0.8, mix(...[0, 4, 7, 12, 16].map((k, i) => [bell(hz(76 + k), 0.25, 0.5), 0.6, i * 0.055]), ...[0, 0.07, 0.16, 0.22].map((at) => [sweep(2600, 1400, 0.03, puff(0.05)), 1, at])), 0.9],
    boom: [1.9, () => {
      const m = mix([thump(110, 27, 1.6, 0.12), 1.1], [sweep(2600, 70, 1.2, puff(1.7), 'lo', 0.8), 1.4])();
      return (t) => drive(m(t), 1.8);
    }, 1],
    chip: [0.75, () => {
      const o = sine();
      return (t) => {
        const k = Math.floor(t / 0.07);
        return Math.sign(o(Math.max(90, 980 - k * 105) * (1 - (t % 0.07) * 6))) * (1 - (t % 0.07) * 9) * fall(t, 1.6);
      };
    }, 0.5],
    glass: [1.1, mix([sweep(6000, 4500, 0.1, puff(0.12), 'hi'), 0.9], ...Array.from({ length: 11 }, (_, k) => [bell(1700 + ((k * 677) % 2300), 0.28, 0.5), 0.35, k * k * 0.0065])), 0.8],
    rocket: [1.9, mix(...[0, 0.42, 0.74, 1.1].flatMap((at, i) => [
      [() => { const o = sine(); return (t) => (t < 0.24 ? o(600 + 5200 * t) * swell(0.24)(t) : 0); }, 0.16, at],
      [sweep(3200, 500, 0.25, puff(0.4)), 1 - i * 0.1, at + 0.22], [thump(150, 50, 0.25), 0.8, at + 0.22],
    ])), 1],
    zap: [0.95, mix(...[0, 0.13, 0.22, 0.4, 0.52].flatMap((at, i) => [[sweep(4200, 1500, 0.08, puff(0.11), 'hi'), 0.8, at],
      [() => { const o = saw(1500 - i * 160); return (t) => o(Math.max(0.06, 1 - t * 11)) * fall(t, 0.14); }, 0.5, at]])), 0.9],
    hole: [2.2, mix([() => { const o = sine(); return (t) => (t < 1.25 ? o(340 * 0.09 ** (t / 1.25)) * Math.min(1, t * 8) : 0); }, 0.5],
      [sweep(300, 4200, 1.2, (t) => (t < 1.2 ? (t / 1.2) ** 3 : 0)), 0.8], [thump(130, 28, 0.85, 0.08), 1.2, 1.25], [sweep(3000, 90, 0.7, puff(0.8), 'lo'), 1.2, 1.25]), 1],
    nova: [2.4, mix([thump(95, 30, 2, 0.2), 1], [sweep(200, 7000, 0.9, (t) => Math.min(1, t * 6) * fall(t, 2)), 0.5],
      ...[0, 7, 12, 16, 19, 24, 28].map((k, i) => [bell(hz(57 + k), 1.5, 0.6), 0.32, 0.15 + i * 0.07])), 1],
    // Instrumente je Welt; gespielt wird mit passender Geschwindigkeit
    bass0: [0.45, pluck(hz(38), 0.5, 160, 1700, 1.6), 0.9],
    arp0: [0.5, pluck(hz(69), 0.38, 500, 3600, 2.2), 0.7],
    lead0: [2, bundle(hz(69), 0.006, 2, 2900), 0.6],
    pad0: [2, bundle(hz(57), 0.007, 2, 1100), 0.6],
    bass1: [0.45, () => { const p = pluck(hz(38), 0.42, 220, 1500, 2.4, 0.007)(); return (t) => drive(p(t), 1.6); }, 0.9],
    arp1: [0.9, string(hz(64), 0.9), 0.7],
    lead1: [1.4, string(hz(64), 1.6), 0.8],
    pad1: [2, bundle(hz(57), 0.011, 2, 700), 0.6],
    bass2: [0.7, () => { const a = sine(); const b = sine(); return (t) => drive(a(hz(38)) + 0.5 * b(hz(50)) * fall(t, 0.4), 1.5) * Math.min(1, t * 200) * fall(t, 0.8); }, 0.9],
    arp2: [1, bell(hz(81), 0.8, 0.4), 0.6],
    lead2: [1.8, bell(hz(69), 2, 0.7), 0.7],
    pad2: [2, bundle(hz(57), 0.004, 2, 900), 0.6],
    bass3: [0.35, pluck(hz(38), 0.32, 260, 2600, 1.2, 0.009), 0.9],
    arp3: [0.4, pluck(hz(69), 0.26, 900, 5200, 1.2, 0.011), 0.7],
    lead3: [2, bundle(hz(69), 0.011, 2, 4600), 0.6],
    pad3: [2, bundle(hz(57), 0.01, 2, 1500), 0.6],
  };
  // Erst was beim Losfahren gebraucht wird, dann der Rest
  const early = ['click', 'motor0', 'motor1', 'kick', 'hat', 'pad0', 'arp0', 'bass0', 'snare', 'lead0', 'land', 'perfect', 'crash', 'whoosh', 'bell', 'gem', 'wind'];
  const queue = [...early, ...Object.keys(SOUNDS).filter((k) => !early.includes(k))];
  const raw = {}; // fertig berechnet
  const bufs = {}; // als AudioBuffer
  let job = null;
  // Rechnet höchstens ms Millisekunden, damit das Bild nicht stockt.
  function cook(ms) {
    const end = performance.now() + ms;
    do {
      if (!job) {
        const name = queue.shift();
        if (!name) return false;
        const [len, make, peak] = SOUNDS[name];
        job = { name, peak, f: make(), data: new Float32Array(Math.round(len * RATE)), i: 0, max: 0, loop: LOOPS.test(name) };
      }
      const { data, f } = job;
      const to = Math.min(data.length, job.i + 256);
      for (let i = job.i; i < to; i++) {
        const v = f(i / RATE, i);
        data[i] = v;
        if (Math.abs(v) > job.max) job.max = Math.abs(v);
      }
      job.i = to;
      if (to === data.length) {
        const k = job.peak / (job.max || 1);
        const n = job.loop ? 0 : Math.min(320, data.length); // weiches Ende
        for (let i = 0; i < data.length; i++) data[i] *= k * Math.min(1, n ? (data.length - i) / n : 1);
        raw[job.name] = data;
        job = null;
      }
    } while (performance.now() < end);
    return true;
  }
  const LOOPS = /^(motor|wind|pad|lead[03])/;
  const cooking = () => { if (cook(4)) setTimeout(cooking, 12); };
  setTimeout(cooking, 300);
  function sound(name) {
    if (!bufs[name] && raw[name]) {
      bufs[name] = ac.createBuffer(1, raw[name].length, RATE);
      bufs[name].getChannelData(0).set(raw[name]);
      delete raw[name];
    }
    return bufs[name];
  }

  // ---- Lieder ----
  // chords: [Grundton über root, Dreiklang], je zwei Takte. Form: A mit Melodie, B mit denselben Akkorden,
  // C mit eigenen (turn). tune: je Takt [Schritt, Ton, Länge]. drums: k Kick, s Snare, h Becken in 16 Schritten.
  const MINOR = [0, 3, 7, 12];
  const MAJOR = [0, 4, 7, 12];
  const SONGS = [
    { // Neonstadt: Synthwave
      bpm: 118, root: 45, back: 'snare', echo: 3,
      chords: [[0, MINOR], [-4, MAJOR], [3, MAJOR], [-2, MAJOR]],
      turn: [[-4, MAJOR], [-2, MAJOR], [0, MINOR], [-5, MINOR]],
      k: 'x...x...x...x...', s: '....x.......x...', bass: 'x.xxx.xxx.xxx.xO', arp: [0, 1, 2, 3, 2, 1, 2, 3],
      tune: [[[0, 7, 6], [6, 12, 6], [12, 10, 4]], [[0, 7, 10], [12, 5, 2], [14, 7, 2]], [[0, 8, 6], [6, 12, 6], [12, 8, 4]], [[0, 7, 8], [8, 5, 4], [12, 3, 4]],
        [[0, 3, 6], [6, 7, 6], [12, 10, 4]], [[0, 12, 10], [12, 10, 2], [14, 12, 2]], [[0, 14, 6], [6, 12, 6], [12, 10, 4]], [[0, 10, 8], [8, 5, 4], [12, 2, 4]]],
    },
    { // Glutschlucht: Wüste, Galopp und gezupfte Saiten
      bpm: 126, root: 40, back: 'clap', echo: 2,
      chords: [[0, MAJOR], [1, MAJOR], [0, MAJOR], [-2, MINOR]],
      turn: [[5, MINOR], [0, MAJOR], [1, MAJOR], [0, MAJOR]],
      k: 'x...x...x...x.x.', s: '....x.......x..x', bass: 'x.xxx.xxx.xxx.xx', arp: [0, 2, 1, 2, 3, 2, 1, 2],
      tune: [[[0, 0, 3], [3, 1, 3], [6, 4, 6], [12, 5, 4]], [[0, 4, 6], [6, 1, 4], [10, 0, 6]], [[0, 5, 3], [3, 8, 3], [6, 7, 2], [8, 5, 8]], [[0, 8, 6], [6, 5, 4], [10, 1, 6]],
        [[0, 7, 3], [3, 8, 3], [6, 7, 6], [12, 4, 4]], [[0, 5, 6], [6, 4, 4], [10, 1, 4], [14, 0, 2]], [[0, 5, 3], [3, 3, 3], [6, 1, 6], [12, -2, 4]], [[0, 1, 8], [8, -2, 4], [12, 1, 4]]],
    },
    { // Kristallhöhle: ruhiger, gebrochener Takt und Glocken
      bpm: 106, root: 43, back: 'snare', echo: 3,
      chords: [[0, MINOR], [-4, MAJOR], [3, MAJOR], [-2, MAJOR]],
      turn: [[5, MINOR], [-4, MAJOR], [3, MAJOR], [-2, MAJOR]],
      k: 'x.....x...x.....', s: '....x.......x...', bass: 'x.....x...x...O.', arp: [0, 2, 3, 1, 2, 3, 0, 3],
      tune: [[[0, 7, 8], [8, 10, 4], [12, 14, 4]], [[0, 15, 4], [4, 14, 12]], [[0, 12, 8], [8, 10, 8]], [[0, 7, 12], [12, 8, 4]],
        [[0, 10, 8], [8, 14, 8]], [[0, 17, 4], [4, 15, 4], [8, 14, 8]], [[0, 12, 8], [8, 10, 8]], [[0, 9, 8], [8, 5, 8]]],
    },
    { // Orbit: Trance
      bpm: 132, root: 42, back: 'clap', echo: 3,
      chords: [[0, MINOR], [-4, MAJOR], [5, MINOR], [-2, MAJOR]],
      turn: [[-4, MAJOR], [-2, MAJOR], [-5, MINOR], [0, MINOR]],
      k: 'x...x...x...x...', s: '....x.......x...', bass: '..xO..xO..xO..xO', arp: [0, 3, 1, 2, 3, 1, 2, 3],
      tune: [[[0, 12, 3], [3, 12, 3], [6, 10, 4], [10, 7, 6]], [[0, 10, 3], [3, 10, 3], [6, 7, 10]], [[0, 8, 3], [3, 8, 3], [6, 7, 4], [10, 3, 6]], [[0, 12, 3], [3, 12, 3], [6, 15, 10]],
        [[0, 17, 3], [3, 17, 3], [6, 15, 4], [10, 12, 6]], [[0, 8, 3], [3, 8, 3], [6, 12, 10]], [[0, 14, 3], [3, 14, 3], [6, 17, 4], [10, 14, 6]], [[0, 10, 6], [6, 5, 10]]],
    },
  ];

  // ---- Mischpult ----
  let ac = null;
  let master; // blendet bei Pause weich aus
  let music;
  let muffle;
  let pump; // geht bei jedem Kick kurz zurück
  let sfx;
  let room; // Hall oder Echo
  let echo;
  let left;
  let right;
  let engine = null;
  let wantWorld = 0;
  let world = 0;
  let level = 1;
  let scene = 'home';
  let on = true;
  let asleep = false;
  let muffled = false;
  let step = 0;
  let next = 0;
  let chord = [0, MINOR];
  let beats = [];
  let sleepTimer = 0;

  const gain = (v, to) => {
    const g = ac.createGain();
    g.gain.value = v;
    if (to) g.connect(to);
    return g;
  };
  function build() {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = gain(1, ac.destination);
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 10;
    comp.ratio.value = 6;
    comp.attack.value = 0.004;
    comp.release.value = 0.16;
    comp.connect(gain(0.8, master));
    muffle = ac.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = muffled ? 380 : 15000;
    muffle.connect(comp);
    music = gain(0.55, muffle);
    pump = gain(1, music);
    sfx = gain(0.75, comp);
    const side = (p) => {
      if (!ac.createStereoPanner) return pump;
      const n = ac.createStereoPanner();
      n.pan.value = p;
      n.connect(pump);
      return n;
    };
    left = side(-0.45);
    right = side(0.45);
    // Echo im Takt
    echo = ac.createDelay(1);
    const back = gain(0.36, echo);
    const soft = ac.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 3200;
    echo.connect(soft).connect(back);
    soft.connect(gain(0.6, pump));
    // Hall, in der leichten Version nur das Echo
    room = echo;
    if (!lite) {
      const len = Math.round(ac.sampleRate * 1.5);
      const ir = ac.createBuffer(2, len, ac.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        let v = 0;
        for (let i = 0; i < len; i++) d[i] = v += (rnd() * Math.exp((-5.5 * i) / len) - v) * (0.75 - (0.6 * i) / len);
      }
      room = ac.createConvolver();
      room.buffer = ir;
      room.connect(gain(0.5, comp));
    }
    next = ac.currentTime + 0.08;
    setInterval(tick, 30);
  }
  // Muss aus einer Berührung heraus laufen, sonst bleibt iOS stumm.
  function unlock() {
    if (!on) return;
    if (!ac) build();
    wake();
  }
  function wake() {
    clearTimeout(sleepTimer);
    if (!ac || !on) return;
    if (asleep) {
      asleep = false;
      master.gain.cancelScheduledValues(0);
      master.gain.setTargetAtTime(1, ac.currentTime, 0.03);
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  }
  function rest() {
    if (!ac || asleep) return;
    asleep = true;
    master.gain.cancelScheduledValues(0);
    master.gain.setTargetAtTime(0, ac.currentTime, 0.02);
    clearTimeout(sleepTimer);
    sleepTimer = setTimeout(() => ac.suspend().catch(() => {}), 130);
  }

  // Spielt einen Klang. o: vol, pitch in Halbtönen, len mit weichem Ende, send zum Hall
  function hit(name, t, dest, o = {}) {
    const buffer = sound(name);
    if (!buffer) return;
    const { vol = 1, pitch = 0, len, attack = 0, release = 0.05, send } = o;
    const s = ac.createBufferSource();
    const g = ac.createGain();
    s.buffer = buffer;
    s.playbackRate.value = ratio(pitch);
    s.start(t);
    if (attack) {
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + attack);
    } else g.gain.setValueAtTime(vol, t);
    if (len) {
      s.loop = LOOPS.test(name);
      g.gain.setValueAtTime(vol, t + Math.max(attack, len));
      g.gain.linearRampToValueAtTime(0, t + Math.max(attack, len) + release);
      s.stop(t + Math.max(attack, len) + release + 0.02);
    }
    s.connect(g).connect(dest);
    if (send) g.connect(gain(send, room));
  }

  // ---- Musik ----
  // home: nur Fläche und Glitzern. Sonst: 1 Takt, Bass und jede zweite Runde Melodie, 2 mehr Becken,
  // 3 Melodie öfter, 4 schnelles Arpeggio, 5 Melodie zweistimmig.
  function playStep(t, len) {
    const s = step % 16;
    const bar = Math.floor(step / 16) % 24;
    const part = Math.floor(bar / 8);
    const song = SONGS[world];
    const w = world;
    const quiet = scene === 'home';
    chord = (part === 2 ? song.turn : song.chords)[Math.floor((bar % 8) / 2)];
    const base = song.root + chord[0];
    if (step % 32 === 0) {
      for (const k of [0, 1, 2]) hit('pad' + w, t, k === 1 ? left : k ? right : pump, { vol: quiet ? 0.2 : 0.17, pitch: base + 12 + chord[1][k] - 57, len: len * 31, attack: 0.12, release: 0.35 });
    }
    // Arpeggio über drei Oktavlagen
    const fast = level > 3 && !quiet;
    if (s % 2 === 0 || fast) {
      const n = song.arp[(fast ? step : step / 2) % 8];
      hit('arp' + w, t, s % 4 < 2 ? left : right, {
        vol: (quiet ? 0.17 : 0.17 + level * 0.014) * (s % 4 ? 0.75 : 1), pitch: base + 24 + chord[1][n] - [69, 64, 81, 69][w] + (w === 2 ? 12 : 0), send: 0.4,
      });
    }
    if (s % 4 === 0) {
      beats.push(t);
      if (beats.length > 4) beats.shift();
    }
    if (quiet) {
      if (s === 0) hit('bass' + w, t, pump, { vol: 0.3, pitch: base - 38 });
      return;
    }
    const fill = bar % 8 === 7 && s >= 12;
    if (song.k[s] === 'x' && !(fill && part === 2)) {
      hit('kick', t, music, { vol: 0.72 });
      pump.gain.setValueAtTime(0.45, t);
      pump.gain.linearRampToValueAtTime(1, t + Math.min(0.24, len * 3.5));
    }
    if (song.s[s] === 'x') hit(song.back, t, music, { vol: s % 4 ? 0.24 : 0.6, send: 0.12 });
    if (fill) hit(part === 2 ? 'snare' : 'tom', t, music, { vol: 0.25 + (s - 12) * 0.08, pitch: part === 2 ? 0 : (14 - s) * 3 });
    if (step % 128 === 0) hit('splash', t, music, { vol: 0.28 });
    if (s % 4 === 2) hit(level > 1 ? 'open' : 'hat', t, music, { vol: level > 1 ? 0.3 : 0.42 });
    else if (level > 1 || s % 2 === 0) hit('hat', t, music, { vol: s % 2 ? 0.15 : 0.25 });
    const note = song.bass[s];
    if (note !== '.') hit('bass' + w, t, pump, { vol: w === 1 ? 0.28 : 0.36, pitch: base - 38 + (note === 'O' ? 12 : 0), len: len * (w === 2 ? 5 : 0.95), release: 0.03 });
    if (part === 0 || (part === 1 && level > 2)) {
      for (const [at, n, l] of song.tune[bar % 8]) {
        if (at !== s) continue;
        const o = { vol: 0.34, pitch: song.root + 24 + n - [69, 64, 69, 69][w], len: l * len * 0.92, attack: w === 0 || w === 3 ? 0.015 : 0, release: 0.09, send: 0.45 };
        if (w === 1 || w === 2) o.vol = 0.46;
        hit('lead' + w, t, pump, o);
        if (level > 4) hit('lead' + w, t, right, { ...o, vol: o.vol * 0.45, pitch: o.pitch + 12 });
      }
    }
  }
  function tick() {
    if (!ac || ac.state !== 'running' || !on || asleep) return;
    if (!engine) startEngine();
    if (next < ac.currentTime - 0.05) next = ac.currentTime + 0.05;
    while (next < ac.currentTime + 0.16) {
      // Weltwechsel erst zum neuen Takt, im Menü sofort
      if (wantWorld !== world && (step % 16 === 0 || scene === 'home')) {
        world = wantWorld;
        step = 0;
      }
      const len = 60 / SONGS[world].bpm / 4;
      if (step % 16 === 0) echo.delayTime.setValueAtTime(len * SONGS[world].echo, next);
      playStep(next, len);
      step++;
      next += len;
    }
  }

  // ---- Motor und Fahrtwind ----
  const GEARS = [0, 6, 11.5, 17, 99]; // Schaltpunkte in Metern je Sekunde
  function startEngine() {
    if (!sound('motor0') || !sound('motor1') || !sound('wind')) return;
    const loop = (name) => {
      const s = ac.createBufferSource();
      const g = gain(0, sfx);
      const high = ac.createBiquadFilter(); // nimmt das Wummern, das kleine Lautsprecher nur verzerrt
      high.type = 'highpass';
      high.frequency.value = 55;
      s.buffer = sound(name);
      s.loop = true;
      s.connect(high).connect(g);
      s.start();
      return { rate: s.playbackRate, vol: g.gain };
    };
    engine = { idle: loop('motor0'), load: loop('motor1'), wind: loop('wind'), gear: 1, rpm: 0.3, shift: 0, last: 0 };
  }
  // v Tempo, ground am Boden, hold Gas; ohne run ist der Motor aus
  function motor({ run, v = 0, ground = true, hold = false }) {
    if (!ac || !engine || ac.state !== 'running') return;
    const t = ac.currentTime;
    const dt = t - engine.last;
    if (dt < 0.03) return;
    engine.last = t;
    const e = engine;
    const fast = Math.abs(v);
    if (ground) {
      if (fast > GEARS[e.gear] && e.gear < 4) {
        e.gear++;
        e.shift = t + 0.09; // kurze Zugkraftpause beim Hochschalten
      } else if (e.gear > 1 && fast < GEARS[e.gear - 1] - 2) e.gear--;
    }
    const low = GEARS[e.gear - 1];
    const top = e.gear === 4 ? 30 : GEARS[e.gear];
    let want = ground ? (e.gear === 1 ? 0.22 : 0.48) + (e.gear === 1 ? 0.7 : 0.42) * clamp((fast - low) / (top - low), 0, 1.2) : hold ? 1.12 : 0.4;
    if (ground && hold) want += 0.06;
    e.rpm += (want - e.rpm) * (1 - Math.exp(-Math.min(dt, 0.1) * (ground ? 14 : hold ? 9 : 4)));
    const pull = hold && t > e.shift ? 1 : 0;
    const rate = 0.45 + e.rpm * 1.45;
    for (const k of [e.idle, e.load]) k.rate.setTargetAtTime(rate, t, 0.03);
    e.idle.vol.setTargetAtTime(run ? (pull ? 0.07 : 0.15) : 0, t, 0.05);
    e.load.vol.setTargetAtTime(run && pull ? 0.1 + 0.04 * e.rpm : 0, t, pull ? 0.03 : 0.07);
    e.wind.rate.setTargetAtTime(0.7 + fast * 0.022, t, 0.1);
    e.wind.vol.setTargetAtTime(run ? clamp((fast - 8) / 32, 0, 1) ** 1.5 * (ground ? 0.14 : 0.32) : 0, t, 0.12);
  }

  const play = (f) => {
    if (ac && on && !asleep && ac.state === 'running') f(ac.currentTime);
  };
  const fx = (name, o) => play((t) => hit(name, t, sfx, o));
  // Glockentöne aus dem Akkord, der gerade läuft, damit Effekte zur Musik passen
  const tones = (t, list, vol, gap = 0.06) => list.forEach((n, i) => {
    const k = chord[1][n % 3] + 12 * Math.floor(n / 3);
    hit('bell', t + i * gap, sfx, { vol, pitch: SONGS[world].root + 24 + chord[0] + k - 81, send: 0.3 });
  });
  const BLAST_NAMES = ['pop', 'boom', 'chip', 'glass', 'rocket', 'zap', 'hole', 'nova'];

  globalThis.RiderAudio = {
    unlock,
    // Schlag der Musik, 1 direkt auf dem Schlag, dann abklingend
    beat() {
      if (!ac || !on || ac.state !== 'running') return 0.5 + 0.5 * Math.sin(performance.now() / 260);
      let at = -9;
      for (const b of beats) if (b <= ac.currentTime) at = b;
      return Math.max(0, 1 - (ac.currentTime - at) * 2.6);
    },
    set(o) {
      if (o.world !== undefined) wantWorld = o.world;
      if (o.level !== undefined) level = o.level;
      if (o.scene !== undefined && o.scene !== scene) {
        // Beim Losfahren beginnt das Lied von vorn
        if ((o.scene === 'home') !== (scene === 'home')) step = 0;
        scene = o.scene;
      }
      if (o.on !== undefined) {
        on = o.on;
        on ? wake() : rest();
      }
      if (o.muffled !== undefined && o.muffled !== muffled) {
        muffled = o.muffled;
        if (ac) muffle.frequency.setTargetAtTime(muffled ? 380 : 15000, ac.currentTime, muffled ? 0.05 : 0.15);
      }
    },
    sleep: (yes) => (yes ? rest() : wake()),
    motor,
    click: () => fx('click', { vol: 0.35 }),
    flip: (n) => play((t) => {
      hit('whoosh', t, sfx, { vol: 0.5, pitch: Math.min(7, n * 2 - 2) });
      tones(t, [n, n + 2].map((k) => Math.min(9, k)), 0.22);
    }),
    // power: Wucht der Landung, mult: Multiplikator dieser Landung, lost: Multiplikator verloren
    land: ({ perfect, impact = 6, mult = 1, lost }) => play((t) => {
      const force = clamp(impact / 14, 0.25, 1);
      hit('land', t, sfx, { vol: 0.35 + force * 0.5, pitch: 2 - force * 4 });
      if (perfect) {
        hit('perfect', t, sfx, { vol: 0.6 });
        tones(t, [0, 1, 2, 3, 4, 5].slice(mult > 4 ? 1 : 0, 2 + Math.min(4, mult)), 0.2, 0.05);
      } else if (lost) hit('lost', t + 0.05, sfx, { vol: 0.4 });
    }),
    touch: (impact) => fx('land', { vol: clamp(impact / 16, 0.08, 0.5), pitch: 3 }),
    bump: () => fx('bump', { vol: 0.6 }),
    // Jede Explosion aus bikes.js legt ihren eigenen Klang über den Aufprall.
    crash: (kind) => play((t) => {
      const own = BLAST_NAMES.includes(kind);
      hit('crash', t, sfx, { vol: own ? 0.6 : 1, send: 0.25 });
      if (own) hit(kind, t, sfx, { vol: 0.9, send: 0.25 });
    }),
    boost: () => fx('boost', { vol: 0.7 }),
    kick: () => fx('kickoff', { vol: 0.8 }),
    gem: (n) => fx('gem', { vol: 0.45, pitch: [0, 2, 4, 7, 9][n % 5], send: 0.2 }),
    flap: () => fx('flap', { vol: 0.4 }),
    clack: () => fx('clack', { vol: 0.45 }),
    catch: () => fx('catch', { vol: 0.5 }),
    tap: () => fx('tap', { vol: 0.35 }),
    launch: () => fx('launch', { vol: 0.65 }),
    snap: () => fx('snap', { vol: 0.55 }),
    crack: () => fx('crack', { vol: 0.5 }),
    rubble: () => fx('rubble', { vol: 0.35, pitch: Math.random() * 4 - 2 }),
    // Kauf und Tausch
    star: (n) => play((t) => tones(t, [n, n + 1, n + 2, n + 3], 0.25, 0.07)),
    win: () => play((t) => {
      hit('splash', t, sfx, { vol: 0.4 });
      hit('perfect', t, sfx, { vol: 0.5 });
      tones(t, [0, 1, 2, 3, 4, 5, 6], 0.28, 0.085);
      for (const n of [0, 3, 4, 5]) tones(t + 0.72, [n], 0.22);
    }),
  };
})();
