// Darstellung, Eingabe und Testwerte. Die Regeln stehen in sim.js.
{
  const { Sim, DEFAULTS, DT, WB, CG, TAU, clamp } = globalThis.RiderSim;
  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const REASONS = {
    head: 'Kopfüber gelandet',
    tail: 'Zu weit nach hinten gekippt',
    nose: 'Zu weit nach vorn gekippt',
    gap: 'In die Lücke gefallen',
    edge: 'Zu kurz gesprungen',
    loop: 'Im Looping abgerissen, Gas halten',
  };
  const FLIP_NAMES = ['', 'Flip', 'Doppelter Flip', 'Dreifacher Flip'];
  const HINTS = [
    'Halten gibt Gas',
    'In der Luft halten: Salto rückwärts',
    'Loslassen und auf beiden Rädern landen',
  ];

  // ---- Speicher (nur Komfort, darf fehlen) ----
  const load = (k, d) => {
    try { return JSON.parse(localStorage.getItem('rider.' + k)) ?? d; } catch { return d; }
  };
  const save = (k, v) => {
    try { localStorage.setItem('rider.' + k, JSON.stringify(v)); } catch { /* egal */ }
  };
  // tune2: Startwerte vom 29.12. (Schwerkraft 6), ältere Reglerwerte gelten nicht mehr.
  const tune = { ...DEFAULTS, allPieces: !!load('tune', {}).allPieces, ...load('tune2', {}) };
  let best = load('best', 0);
  let hintStep = load('hints', 0);
  const stats = { runs: 0, ends: 0, time: 0, waits: [] };

  // ---- Zustand ----
  let sim;
  let mode = 'start'; // start | ride | over
  let hold = false;
  let paused = false;
  let deadAt = 0;
  let last = 0;
  let acc = 0;
  let prev = {};
  let parts = [];
  let floats = [];
  let trail = [];
  let wave = null;
  let shake = 0;
  let squash = 0;
  let squashV = 0;
  let wheel = 0;
  let lean = 0;
  let newBest = false;
  const cam = { x: 0, y: 0, w: 17 };

  const setMode = (m) => {
    mode = m;
    document.body.className = m;
  };
  const keep = () => {
    const b = sim.b;
    prev = { x: b.x, y: b.y, a: b.a };
  };
  function fresh() {
    sim = new Sim((Math.random() * 2 ** 32) >>> 0, tune);
    parts = [];
    floats = [];
    trail = [];
    wave = null;
    acc = 0;
    newBest = false;
    keep();
    cam.x = sim.b.x + 4;
    cam.y = sim.b.y + 2;
    cam.w = 17;
    $('score').textContent = '0';
    $('mult').textContent = '';
  }
  function start() {
    if (mode === 'over') {
      stats.waits.push((performance.now() - deadAt) / 1000);
      fresh();
    }
    stats.runs++;
    sim.b.v = 5;
    setMode('ride');
    showHint();
  }
  function showHint() {
    $('hint').textContent = mode === 'ride' && hintStep < 3 ? HINTS[hintStep] : '';
  }
  function hintDone(i) {
    if (hintStep !== i) return;
    hintStep++;
    save('hints', hintStep);
    showHint();
  }

  // ---- Eingabe: ein Finger, Maus oder Leertaste ----
  function press() {
    if (paused) {
      paused = false;
      $('hint').textContent = '';
      showHint();
    } else if (mode === 'start') start();
    else if (mode === 'over') {
      // Kurze Sperre, damit der Finger vom Sturz nicht sofort neu startet.
      if (performance.now() - deadAt < 350) return;
      start();
    }
    hold = true;
  }
  const release = () => { hold = false; };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* egal */ }
    press();
  });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, release);
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => {
    if ($('panel').open || !['Space', 'ArrowUp', 'Enter'].includes(e.code)) return;
    if (e.target.tagName === 'BUTTON' && e.code !== 'ArrowUp') return;
    e.preventDefault();
    if (!e.repeat) press();
  });
  addEventListener('keyup', release);
  const pause = () => {
    release();
    if (mode === 'ride' && !paused) {
      paused = true;
      $('hint').textContent = 'Pause. Tippen, um weiterzufahren';
    }
  };
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  // ---- Ereignisse aus der Simulation ----
  function burst(x, y, n, speed, big) {
    if (calm) n = Math.ceil(n / 4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const v = speed * (0.3 + Math.random());
      parts.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + speed * 0.4,
        a, w: (Math.random() - 0.5) * 16, r: big ? 0.12 + Math.random() * 0.3 : 0.07,
        life: big ? 1.6 : 0.5, sides: 3 + (i % 3),
      });
    }
  }
  function float(text, size) {
    floats = floats.slice(-2);
    floats.push({ text, size, x: sim.b.cx, y: sim.b.cy + 1.4, t: 0 });
  }
  function handle(e) {
    const b = sim.b;
    if (e.type === 'land') {
      const name = e.flips > 3 ? e.flips + 'facher Flip' : FLIP_NAMES[e.flips];
      const label = [name, e.perfect ? 'Perfekt' : ''].filter(Boolean).join(', ');
      if (e.pts) float(label + '  +' + e.pts, e.flips > 1 ? 26 : 21);
      if (e.perfect) wave = { x: b.x, t: 0 };
      squashV -= Math.min(5, e.impact * 0.5);
      burst(b.x, b.y, e.perfect ? 14 : 6, 3);
      if (e.flips) hintDone(2);
      $('mult').textContent = sim.mult > 1 ? '×' + sim.mult : '';
      $('mult').classList.remove('bump');
      void $('mult').offsetWidth;
      $('mult').classList.add('bump');
    } else if (e.type === 'touch') {
      squashV -= Math.min(4, e.impact * 0.4);
    } else if (e.type === 'break') {
      burst(e.x, e.y, 10, 3, true);
    } else if (e.type === 'crash') {
      deadAt = performance.now();
      stats.ends++;
      stats.time += sim.t;
      shake = calm ? 0 : 0.5;
      burst(b.cx, b.cy, 34, 8, true);
      newBest = sim.score > best;
      if (newBest) save('best', (best = sim.score));
      $('why').textContent = REASONS[e.reason];
      $('best').textContent = newBest ? 'Neuer Rekord' : 'Rekord ' + best;
      setMode('over');
      $('hint').textContent = 'Tippen für die nächste Runde';
    }
    $('score').textContent = sim.score;
  }

  // ---- Takt ----
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (mode === 'ride' && !paused && !$('panel').open) {
      acc += dt;
      while (acc >= DT && !sim.dead) {
        acc -= DT;
        keep();
        sim.step(hold);
        trail.push({ x: sim.b.x - Math.cos(sim.b.a) * 0.7, y: sim.b.y - Math.sin(sim.b.a) * 0.7 + 0.15 });
      }
      if (trail.length > 90) trail.splice(0, trail.length - 90);
      const ev = sim.events;
      sim.events = [];
      ev.forEach(handle);
      if (!sim.dead) {
        if (sim.b.ground && hold && sim.t > 1) hintDone(0);
        if (!sim.b.ground && sim.b.rot > 3) hintDone(1);
      }
    }
    if (!paused) effects(dt);
    draw(acc / DT);
  }
  function effects(dt) {
    const b = sim.b;
    for (const p of parts) {
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.a += p.w * dt;
      p.life -= dt;
    }
    parts = parts.filter((p) => p.life > 0);
    for (const f of floats) f.t += dt;
    floats = floats.filter((f) => f.t < 1.3);
    if (wave && (wave.t += dt) > 0.7) wave = null;
    shake = Math.max(0, shake - dt * 1.4);
    // In kleinen Schritten, sonst schwingt die Feder bei Rucklern auf.
    for (let i = 0; i < 6; i++) {
      squashV += (-260 * squash - 18 * squashV) * (dt / 6);
      squash += squashV * (dt / 6);
    }
    squash = clamp(squash, -0.28, 0.2);
    if (mode === 'ride') {
      const v = b.ground ? b.v : hold ? 22 : 8;
      wheel -= (v * dt) / 0.34;
      const want = hold ? (b.ground ? -0.16 : -0.3) : b.ground ? 0.06 : 0.16;
      lean += (want - lean) * Math.min(1, dt * 10);
    }
    // Kamera: weiter weg bei Tempo und Höhe, Blick nach vorn.
    const speed = b.ground ? Math.abs(b.v) : Math.hypot(b.vx, b.vy);
    const f = sim.below(b.cx, b.cy);
    const high = f && !b.ground ? clamp(b.cy - CG - f.y, 0, 9) : 0;
    const e = (k) => 1 - Math.exp(-k * dt);
    if (!sim.dead) {
      cam.w += (15.5 + speed * 0.32 + high * 0.7 - cam.w) * e(1.8);
      cam.x += (b.cx + cam.w * 0.24 - cam.x) * e(9);
      cam.y += (b.cy - CG + 1.5 - high * 0.35 - cam.y) * e(b.ground ? 5 : 7);
    }
  }

  // ---- Zeichnen ----
  let W = 0;
  let H = 0;
  let S = 1;
  function resize() {
    const r = Math.min(2, devicePixelRatio || 1);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = W * r;
    canvas.height = H * r;
    ctx.setTransform(r, 0, 0, r, 0, 0);
  }
  addEventListener('resize', resize);

  let ox = 0;
  let oy = 0;
  const X = (x) => (x - ox) * S + W / 2;
  const Y = (y) => (oy - y) * S + H * 0.56;

  function pillars(depth, color, gap, wide, seed) {
    ctx.fillStyle = color;
    const px = ox * depth;
    const from = Math.floor((px - W / S / 2) / gap) - 1;
    const to = Math.ceil((px + W / S / 2) / gap) + 1;
    for (let i = from; i <= to; i++) {
      const n = Math.abs(Math.sin(i * 12.9898 + seed) * 43758.5453) % 1;
      const x = (i * gap + n * gap * 0.5 - px) * S + W / 2;
      const top = H * (0.34 + n * 0.4);
      ctx.fillRect(x, top, wide * (0.6 + n) * S, H - top);
    }
  }
  function line(pts, dy, from, to) {
    for (let i = from; i <= to; i++) {
      const x = X(pts[i].x);
      const y = Y(pts[i].y + dy);
      if (i === from) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }
  function drawStrip(st, left, right) {
    if (st.x1 < left || st.x0 > right || st.dy < -40) return;
    const p = st.pts;
    const n = p.length - 1;
    const lw = Math.max(2.5, 0.13 * S);
    if (st.plate) {
      const jit = st.touched >= 0 && !st.gone && !calm ? (Math.random() - 0.5) * 0.06 : 0;
      const x = X(p[0].x);
      const y = Y(p[0].y + st.dy + jit);
      const w = (p[n].x - p[0].x) * S;
      const h = 0.55 * S;
      ctx.fillStyle = '#77777a';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#e4e4e0';
      ctx.fillRect(x, y, w, lw);
      ctx.strokeStyle = '#29292b';
      ctx.lineWidth = st.touched >= 0 ? 2.5 : 1.2;
      ctx.beginPath();
      for (const u of [0.22, 0.5, 0.76]) {
        ctx.moveTo(x + w * u, y);
        ctx.lineTo(x + w * (u + 0.03), y + h * 0.45);
        ctx.lineTo(x + w * (u - 0.02), y + h);
      }
      ctx.stroke();
      return;
    }
    // Block unter der Fahrbahn
    const [la, lb] = st.loop || [n, n];
    ctx.fillStyle = '#48484b';
    ctx.beginPath();
    line(p, st.dy, 0, la);
    if (st.loop) for (let i = lb; i <= n; i++) ctx.lineTo(X(p[i].x), Y(p[i].y));
    ctx.lineTo(X(p[n].x) + 0.8, Y(p[n].y));
    ctx.lineTo(X(p[n].x) + 0.8, H + 50);
    ctx.lineTo(X(p[0].x), H + 50);
    ctx.fill();
    ctx.lineJoin = 'round';
    if (st.loop) {
      ctx.strokeStyle = '#6a6a6e';
      ctx.lineWidth = lw * 3.2;
      ctx.beginPath();
      line(p, 0, la, lb);
      ctx.stroke();
      ctx.strokeStyle = '#e4e4e0';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(X(p[la].x), Y(p[la].y));
      ctx.lineTo(X(p[lb].x), Y(p[lb].y));
      ctx.stroke();
    }
    ctx.strokeStyle = '#e4e4e0';
    ctx.lineWidth = lw;
    ctx.beginPath();
    line(p, st.dy, 0, n);
    ctx.stroke();
    // Vordere Kante hinter einer Lücke deutlich machen
    if (st.gap) {
      ctx.beginPath();
      ctx.moveTo(X(p[0].x) + lw / 2, Y(p[0].y));
      ctx.lineTo(X(p[0].x) + lw / 2, Y(p[0].y - 1.2));
      ctx.stroke();
    }
    if (wave) {
      const r = wave.t * 26;
      const alpha = 1 - wave.t / 0.7;
      ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
      ctx.lineWidth = lw * 2.6;
      ctx.beginPath();
      let on = false;
      for (let i = 0; i <= n; i++) {
        const d = Math.abs(p[i].x - wave.x);
        if (d < r && d > r - 2.5) {
          if (on) ctx.lineTo(X(p[i].x), Y(p[i].y));
          else ctx.moveTo(X(p[i].x), Y(p[i].y));
          on = true;
        } else on = false;
      }
      ctx.stroke();
    }
  }
  function poly(color, ...pts) {
    ctx.fillStyle = color;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  }
  function limb(color, w, ...pts) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  function drawBike(x, y, a) {
    ctx.save();
    ctx.translate(X(x), Y(y));
    ctx.scale(S, -S);
    ctx.rotate(a);
    const q = squash;
    for (const wx of [-WB / 2, WB / 2]) {
      ctx.save();
      ctx.translate(wx, 0.36);
      ctx.fillStyle = '#19191a';
      ctx.beginPath();
      ctx.arc(0, 0, 0.36, 0, TAU);
      ctx.fill();
      ctx.lineWidth = 0.05;
      ctx.strokeStyle = '#d2d2ce';
      ctx.beginPath();
      ctx.arc(0, 0, 0.24, 0, TAU);
      ctx.stroke();
      ctx.rotate(wheel);
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const t = (i * TAU) / 6;
        ctx.moveTo(-Math.cos(t) * 0.24, -Math.sin(t) * 0.24);
        ctx.lineTo(Math.cos(t) * 0.24, Math.sin(t) * 0.24);
      }
      ctx.stroke();
      ctx.restore();
    }
    // Schwinge und Gabel
    limb('#8d8d90', 0.1, [-0.7, 0.36], [-0.12, 0.5 + q]);
    limb('#c9c9c6', 0.09, [0.7, 0.36], [0.42, 0.98 + q]);
    // Rahmen, Tank, Heck
    poly('#8d8d90', [-0.25, 0.36 + q], [0.28, 0.36 + q], [0.36, 0.66 + q], [-0.3, 0.68 + q]);
    poly('#f4f4f0', [-0.95, 0.98 + q], [-0.3, 0.7 + q], [0.3, 0.62 + q], [0.62, 0.86 + q], [0.5, 1.04 + q], [0.02, 0.98 + q], [-0.32, 0.84 + q]);
    // Fahrer, in der Luft nach hinten gelehnt
    const lx = lean;
    limb('#6f6f72', 0.17, [-0.3, 0.92 + q], [0.12, 0.76 + q], [-0.06, 0.42 + q]);
    limb('#bdbdb9', 0.24, [-0.3, 0.98 + q], [0.02 + lx * 0.6, 1.32 + q]);
    limb('#6f6f72', 0.11, [0.02 + lx * 0.6, 1.34 + q], [0.26 + lx * 0.3, 1.1 + q], [0.46, 1.1 + q]);
    ctx.fillStyle = '#f4f4f0';
    ctx.beginPath();
    ctx.arc(0.12 + lx * 0.7, 1.58 + q, 0.19, 0, TAU);
    ctx.fill();
    poly('#29292b', [0.16 + lx * 0.7, 1.64 + q], [0.31 + lx * 0.7, 1.62 + q], [0.3 + lx * 0.7, 1.52 + q], [0.18 + lx * 0.7, 1.53 + q]);
    ctx.restore();
  }
  function draw(u) {
    const b = sim.b;
    const wide = Math.max(1, W / H / 0.75);
    S = W / (cam.w * wide);
    const j = shake * shake * 1.6;
    ox = cam.x + (Math.random() - 0.5) * j;
    oy = cam.y + (Math.random() - 0.5) * j;
    ctx.fillStyle = '#29292b';
    ctx.fillRect(0, 0, W, H);
    pillars(0.12, '#2f2f31', 5, 2.4, 1);
    pillars(0.3, '#363639', 7, 2.2, 7);
    const left = ox - W / S / 2 - 1;
    const right = ox + W / S / 2 + 1;
    for (const st of sim.strips) drawStrip(st, left, right);

    ctx.lineCap = 'round';
    for (let i = 3; i < trail.length; i += 3) {
      ctx.strokeStyle = `rgba(228,228,224,${(i / trail.length) * 0.45})`;
      ctx.lineWidth = (i / trail.length) * 0.14 * S;
      ctx.beginPath();
      ctx.moveTo(X(trail[i - 3].x), Y(trail[i - 3].y));
      ctx.lineTo(X(trail[i].x), Y(trail[i].y));
      ctx.stroke();
    }
    if (!sim.dead) {
      const t = clamp(u, 0, 1);
      const mix = (k) => prev[k] + (b[k] - prev[k]) * t;
      const spun = Math.abs(b.a - prev.a) > 1;
      drawBike(mix('x'), mix('y'), spun ? b.a : mix('a'));
    }
    for (const p of parts) {
      ctx.save();
      ctx.translate(X(p.x), Y(p.y));
      ctx.rotate(p.a);
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.fillStyle = '#f4f4f0';
      ctx.beginPath();
      for (let i = 0; i < p.sides; i++) {
        const t = (i / p.sides) * TAU;
        ctx.lineTo(Math.cos(t) * p.r * S, Math.sin(t) * p.r * S);
      }
      ctx.fill();
      ctx.restore();
    }
    ctx.textAlign = 'center';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, (1.3 - f.t) * 2.5);
      ctx.font = `700 ${f.size}px "Saira Semi Condensed", "Roboto Condensed", sans-serif`;
      const half = ctx.measureText(f.text).width / 2 + 12;
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#29292b';
      ctx.lineWidth = 5;
      const x = clamp(X(f.x + f.t * 6), half, W - half);
      const y = Y(f.y + f.t * 1.5);
      ctx.strokeText(f.text, x, y);
      ctx.fillText(f.text, x, y);
    }
    ctx.globalAlpha = 1;
  }

  // ---- Regler und Testwerte ----
  const SLIDERS = [
    ['engine', 'Motorkraft', 9, 20, 0.5],
    ['vmax', 'Höchsttempo', 11, 20, 0.5],
    ['gravity', 'Schwerkraft', 4, 17, 0.5],
    ['spin', 'Drehtempo', 5, 13, 0.5],
    ['tolerance', 'Nachsicht bei Landung (Grad)', 20, 80, 5],
  ];
  const num = (v) => String(v).replace('.', ',');
  $('sliders').innerHTML = SLIDERS.map(([k, name, a, b, st]) =>
    `<label for="${k}">${name}<output id="o-${k}"></output><input id="${k}" type="range" min="${a}" max="${b}" step="${st}"></label>`).join('');
  function showTune() {
    for (const [k] of SLIDERS) {
      $(k).value = tune[k];
      $('o-' + k).textContent = num(tune[k]);
    }
    $('allPieces').checked = tune.allPieces;
  }
  const saveTune = () => {
    save('tune2', tune);
    showTune();
  };
  for (const [k] of SLIDERS) $(k).addEventListener('input', () => { tune[k] = +$(k).value; saveTune(); });
  $('allPieces').addEventListener('change', () => { tune.allPieces = $('allPieces').checked; saveTune(); });
  $('reset').addEventListener('click', () => { Object.assign(tune, DEFAULTS); saveTune(); });
  function summary() {
    const w = stats.waits.slice().sort((a, b) => a - b);
    return [
      ['Runden in dieser Sitzung', stats.runs],
      ['Mittlere Rundenlänge', stats.ends ? num((stats.time / stats.ends).toFixed(0)) + ' s' : 'noch keine'],
      ['Neustart nach Sturz (Median)', w.length ? num(w[w.length >> 1].toFixed(1)) + ' s' : 'noch keiner'],
      ['Rekord', best],
    ];
  }
  $('open').addEventListener('click', () => {
    showTune();
    $('stats').innerHTML = summary().map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
    $('copy').textContent = 'Werte kopieren';
    $('panel').showModal();
  });
  $('copy').addEventListener('click', async () => {
    const text = [...SLIDERS.map(([k, n]) => n + ': ' + num(tune[k])), ...summary().map((r) => r.join(': '))].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      $('copy').textContent = 'Kopiert';
    } catch {
      $('copy').textContent = 'Kopieren nicht erlaubt';
    }
  });
  $('done').addEventListener('click', () => $('panel').close());
  // Neue Werte gelten ab der nächsten Runde; vor dem Start sofort.
  $('panel').addEventListener('close', () => { if (mode === 'start') fresh(); });

  resize();
  fresh();
  requestAnimationFrame(frame);
  // Zugriff für den Browser-Test
  globalThis.__rider = { get sim() { return sim; }, get mode() { return mode; }, get cam() { return cam; } };
}
