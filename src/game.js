// Darstellung, Eingabe, Menüs. Die Regeln stehen in sim.js, die Welten in art.js.
{
  const { Sim, DT, WB, CG, TAU, clamp } = globalThis.RiderSim;
  const { WORLDS, backdrop, alpha, canvas: makeCanvas } = globalThis.RiderArt;
  const LEVELS = globalThis.RiderLevels;
  const audio = globalThis.RiderAudio;
  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const M = canvas.getContext('2d', { alpha: false });

  const REASONS = {
    head: 'Auf dem Dach gelandet',
    gap: 'In die Tiefe gefallen',
    loop: 'Im Looping abgerissen',
  };
  const FLIP_NAMES = ['', 'Flip', 'Doppelflip', 'Dreifachflip'];
  const HINTS = ['Halten gibt Gas', 'In der Luft halten: Salto rückwärts', 'Loslassen und auf den Rädern landen'];
  const COLOR_EVERY = 100; // Punkte bis zum Wechsel der Farbwelt im Endlosmodus

  // ---- Speicher (nur Komfort, darf fehlen) ----
  const load = (k, d) => {
    try { return JSON.parse(localStorage.getItem('rider.' + k)) ?? d; } catch { return d; }
  };
  const save = (k, v) => {
    try { localStorage.setItem('rider.' + k, JSON.stringify(v)); } catch { /* egal */ }
  };
  const opts = { sound: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, all: false, ...load('opts', {}) };
  const prog = load('levels', {}); // { Levelnummer ab 0: [Ziel, Flips, perfekt] }
  let best = load('best', 0);
  let hintStep = load('hints', 0);
  const open = (i) => i === 0 || opts.all || !!prog[i - 1]?.[0];
  const firstOpen = () => {
    const i = LEVELS.findIndex((_, n) => !prog[n]?.[0]);
    return i < 0 ? LEVELS.length - 1 : i;
  };
  let sel = load('sel', { mode: 'level', i: firstOpen() });
  if (!LEVELS[sel.i]) sel = { mode: 'level', i: 0 };

  // ---- Zustand ----
  let sim;
  let mode = 'home'; // home | ride | over | won
  let hold = false;
  let paused = false;
  let endAt = 0;
  let last = 0;
  let acc = 0;
  let prev = {};
  let parts = [];
  let floats = [];
  let trail = [];
  let rings = [];
  let streaks = [];
  let wave = null;
  let shake = 0;
  let flash = 0;
  let squash = 0;
  let squashV = 0;
  let wheel = 0;
  let boosting = 0;
  let clock = 0;
  let world = 0;
  let fade = null; // { from, t } beim Wechsel der Farbwelt
  let pal = WORLDS[0];
  const cam = { x: 0, y: 0, w: 20 };

  function setMode(m) {
    mode = m;
    document.body.className = m + ' ' + sel.mode;
  }
  function setWorld(i, soft) {
    if (soft && i !== world) fade = { from: world, t: 0 };
    else if (!soft) fade = null;
    world = i;
    audio.set({ world: i });
    document.documentElement.style.setProperty('--a', WORLDS[i].a);
    document.documentElement.style.setProperty('--b', WORLDS[i].b);
    if (!soft) pal = WORLDS[i];
  }
  const keep = () => {
    const b = sim.b;
    prev = { x: b.x, y: b.y, a: b.a };
  };
  function fresh() {
    const level = sel.mode === 'level' ? LEVELS[sel.i] : null;
    sim = new Sim((Math.random() * 2 ** 32) >>> 0, { level });
    setWorld(level ? level.world : 0);
    parts = [];
    floats = [];
    trail = [];
    rings = [];
    wave = null;
    acc = flash = shake = boosting = 0;
    keep();
    cam.x = sim.b.x + 3;
    cam.y = sim.b.y + 1.5;
    cam.w = 12;
    $('score').textContent = '0';
    $('mult').textContent = '';
    $('bar').firstElementChild.style.transform = 'scaleX(0)';
    audio.set({ level: 1, muffled: false });
  }
  function home() {
    fresh();
    setMode('home');
    $('hint').textContent = '';
    $('mLevel').querySelector('b').textContent = 'Level ' + (sel.i + 1);
    $('mLevel').querySelector('span').textContent = LEVELS[sel.i].name;
    $('mEndless').querySelector('span').textContent = best ? 'Rekord ' + best : 'So weit du kommst';
    $('mLevel').setAttribute('aria-pressed', sel.mode === 'level');
    $('mEndless').setAttribute('aria-pressed', sel.mode === 'endless');
    save('sel', sel);
  }
  function start() {
    if (mode !== 'home') fresh();
    sim.b.v = 8;
    paused = false;
    setMode('ride');
    const l = sim.level;
    if (hintStep < 3) showHint();
    else if (l) {
      $('hint').textContent = `Ziele: ${l.flips} Flips, ${l.perfect} ${l.perfect > 1 ? 'perfekte Landungen' : 'perfekte Landung'}`;
      setTimeout(() => { if (mode === 'ride' && !paused) $('hint').textContent = ''; }, 2600);
    } else $('hint').textContent = '';
  }
  function choose(i) {
    sel = { mode: 'level', i };
    home();
  }
  const showHint = () => { $('hint').textContent = mode === 'ride' && hintStep < 3 ? HINTS[hintStep] : ''; };
  function hintDone(i) {
    if (hintStep !== i) return;
    hintStep++;
    save('hints', hintStep);
    showHint();
  }

  // ---- Eingabe: ein Finger, Maus oder Leertaste ----
  function press() {
    audio.unlock();
    if (paused) {
      paused = false;
      audio.sleep(false);
      showHint();
    } else if (mode === 'home') start();
    else if (mode === 'over' || mode === 'won') {
      // Kurze Sperre, damit der Finger von eben nicht sofort weiterschaltet.
      if (performance.now() - endAt < (mode === 'won' ? 900 : 350)) return;
      if (mode === 'won' && sel.i < LEVELS.length - 1) {
        sel = { mode: 'level', i: sel.i + 1 };
        save('sel', sel);
      }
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
  for (const t of ['pointerup', 'touchend', 'click']) addEventListener(t, audio.unlock);
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]') || !['Space', 'ArrowUp'].includes(e.code)) return;
    if (e.target.tagName === 'BUTTON' && e.code === 'Space' && mode !== 'ride') return;
    e.preventDefault();
    if (!e.repeat) press();
  });
  addEventListener('keyup', release);
  function pause() {
    release();
    audio.sleep(true);
    if (mode === 'ride' && !paused) {
      paused = true;
      $('hint').textContent = 'Pause. Tippen, um weiterzufahren';
    }
  }
  addEventListener('blur', pause);
  addEventListener('focus', () => { if (!paused) audio.sleep(false); });
  document.addEventListener('visibilitychange', () => (document.hidden ? pause() : !paused && audio.sleep(false)));

  // ---- Ereignisse aus der Simulation ----
  function burst(x, y, n, speed, color, o = {}) {
    if (opts.calm) n = Math.ceil(n / 4);
    for (let i = 0; i < n; i++) {
      const a = (o.dir ?? 0) + (Math.random() - 0.5) * (o.arc ?? TAU);
      const v = speed * (0.25 + Math.random());
      const life = (o.life ?? 0.6) * (0.5 + Math.random());
      parts.push({
        x, y, vx: Math.cos(a) * v + (o.vx ?? 0), vy: Math.sin(a) * v + (o.vy ?? 0),
        life, max: life, color: Math.random() < 0.3 ? '#ffffff' : color,
        len: o.len ?? 0.045, size: o.size ?? 0.09, spin: o.shard ? (Math.random() - 0.5) * 20 : 0, a: Math.random() * TAU,
        shard: o.shard ? 0.25 + Math.random() * 0.6 : 0,
      });
    }
    if (parts.length > 260) parts.splice(0, parts.length - 260);
  }
  function float(text, size, color) {
    floats = floats.slice(-1);
    floats.push({ text, size, color, x: sim.b.cx, y: sim.b.cy + 2, t: 0 });
  }
  function handle(e) {
    const b = sim.b;
    if (e.type === 'flip') {
      audio.flip(e.n);
      rings.push({ x: b.cx, y: b.cy, t: 0, r: 2.4, color: pal.b });
    } else if (e.type === 'land') {
      const name = e.flips > 3 ? e.flips + 'fach-Flip' : FLIP_NAMES[e.flips];
      const label = [name, e.perfect ? 'Perfekt!' : ''].filter(Boolean).join('  ');
      if (e.pts) float(label + '  +' + e.pts, 24 + Math.min(4, e.flips) * 5, e.perfect ? '#ffffff' : pal.a);
      if (e.perfect) {
        wave = { x: b.x, t: 0 };
        rings.push({ x: b.x, y: b.y, t: 0, r: 5, color: pal.a });
        burst(b.x, b.y, 34, 13, pal.a, { dir: Math.PI / 2, arc: 2.8, vx: b.vx * 0.4 });
        shake = Math.max(shake, opts.calm ? 0 : 0.22);
      } else burst(b.x, b.y, 10, 7, pal.b, { dir: Math.PI / 2, arc: 2.6, vx: b.vx * 0.3 });
      audio.land(e.perfect);
      audio.set({ level: sim.mult });
      squashV -= Math.min(5, e.impact * 0.4);
      if (e.flips) hintDone(2);
      $('mult').textContent = sim.mult > 1 ? '×' + sim.mult : '';
      $('mult').classList.remove('bump');
      void $('mult').offsetWidth;
      $('mult').classList.add('bump');
    } else if (e.type === 'touch') {
      squashV -= Math.min(4, e.impact * 0.3);
    } else if (e.type === 'boost') {
      boosting = 1;
      audio.boost();
      burst(b.x, b.y + 0.4, 30, 16, pal.b, { dir: Math.PI, arc: 0.8 });
    } else if (e.type === 'flap') audio.flap();
    else if (e.type === 'clack') {
      audio.clack();
      burst(e.x, e.y, 6, 5, pal.b, { life: 0.4 });
    } else if (e.type === 'crack') audio.crack();
    else if (e.type === 'break') burst(e.x, e.y, 14, 6, pal.a, { shard: true, life: 0.9 });
    else if (e.type === 'crash') {
      endAt = performance.now();
      if (!opts.calm) {
        shake = 0.75;
        flash = 1;
      }
      burst(b.cx, b.cy, 70, 19, pal.b, { vx: b.vx * 0.3, life: 0.9, len: 0.06 });
      burst(b.cx, b.cy, 26, 10, pal.a, { shard: true, vx: b.vx * 0.4, life: 1.6 });
      rings.push({ x: b.cx, y: b.cy, t: 0, r: 8, color: '#ffffff' });
      audio.crash();
      audio.set({ muffled: true });
      let note = '';
      if (sel.mode === 'endless') {
        const record = sim.score > best;
        if (record) save('best', (best = sim.score));
        note = record ? 'Neuer Rekord!' : best ? 'Rekord ' + best : '';
        if (record) audio.set({ muffled: false });
      } else note = `Level ${sel.i + 1}, ${Math.floor(clamp(b.x / sim.goal, 0, 1) * 100)} % geschafft`;
      $('why').textContent = REASONS[e.reason];
      $('best').textContent = note;
      $('tap').textContent = 'Tippen für den nächsten Versuch';
      $('hint').textContent = '';
      setMode('over');
    } else if (e.type === 'won') win();
    if (sel.mode === 'endless') {
      const w = Math.floor(sim.score / COLOR_EVERY) % WORLDS.length;
      if (w !== world) setWorld(w, true);
    }
    $('score').textContent = sim.score;
  }
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.6 7 .8-5.200 4.900 1.400 7.100L12 17.900 5.800 21.400l1.400-7.100L2 9.400l7-.8z"/></svg>';
  function win() {
    const l = sim.level;
    const got = [true, sim.flipsTotal >= l.flips, sim.perfects >= l.perfect];
    const old = prog[sel.i] || [];
    prog[sel.i] = got.map((g, n) => g || !!old[n]);
    save('levels', prog);
    endAt = performance.now();
    const text = ['Ziel erreicht', `${sim.flipsTotal} von ${l.flips} Flips`, `${sim.perfects} von ${l.perfect} perfekt`];
    $('stars').innerHTML = got.map((g, n) => `<li class="${g ? 'on' : ''}">${STAR}${text[n]}</li>`).join('');
    got.filter(Boolean).forEach((_, n) => setTimeout(() => audio.star(n), n * 180));
    $('why').textContent = got.every(Boolean) ? 'Alles geholt!' : 'Geschafft!';
    $('best').textContent = '';
    $('tap').textContent = sel.i < LEVELS.length - 1 ? 'Tippen für Level ' + (sel.i + 2) : 'Tippen, um nochmal zu fahren';
    $('hint').textContent = '';
    const b = sim.b;
    for (let n = 0; n < 4; n++) {
      burst(b.x + 4 + n * 4, b.y + 5 + (n % 2) * 3, 26, 12, n % 2 ? pal.a : pal.b, { life: 1.3 });
      rings.push({ x: b.x + 4 + n * 4, y: b.y + 5 + (n % 2) * 3, t: -n * 0.12, r: 6, color: n % 2 ? pal.a : pal.b });
    }
    setMode('won');
  }

  // ---- Takt ----
  let slow = 0;
  let frames = 0;
  let quality = Math.min(2, devicePixelRatio || 1);
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000 || 0;
    const dt = Math.min(0.05, raw);
    last = now;
    clock += dt;
    // Auf schwächeren Geräten die Auflösung senken statt zu ruckeln.
    if (mode === 'ride' && raw < 0.2) {
      frames++;
      slow += raw;
      if (frames === 90) {
        if (slow / 90 > 0.0205 && quality > 1) {
          quality = Math.max(1, quality - 0.5);
          resize();
        }
        frames = slow = 0;
      }
    }
    const busy = document.querySelector('dialog[open]');
    if ((mode === 'ride' || mode === 'won') && !paused && !busy) {
      acc += dt;
      while (acc >= DT && !sim.dead) {
        acc -= DT;
        keep();
        // Nach dem Ziel rollt das Motorrad von selbst aus.
        sim.step(mode === 'ride' ? hold : false);
        const b = sim.b;
        trail.push({ x: b.x - Math.cos(b.a) * 0.75 - Math.sin(b.a) * 0.35, y: b.y - Math.sin(b.a) * 0.75 + Math.cos(b.a) * 0.35 });
      }
      if (trail.length > 100) trail.splice(0, trail.length - 100);
      const ev = sim.events;
      sim.events = [];
      if (mode === 'ride') ev.forEach(handle);
      if (mode === 'ride') {
        if (sim.b.ground && hold && sim.t > 1) hintDone(0);
        if (!sim.b.ground && sim.b.rot > 3) hintDone(1);
        if (sim.level) $('bar').firstElementChild.style.transform = `scaleX(${clamp(sim.b.x / sim.goal, 0, 1)})`;
      }
    } else if (mode === 'over' && trail.length) trail.splice(0, 3);
    if (!paused) effects(dt);
    const b = sim.b;
    audio.motor(mode === 'ride' && !paused ? (b.ground ? Math.abs(b.v) : hold ? 26 : 9) : 0, hold);
    draw(acc / DT);
  }
  function effects(real) {
    // Kurze Zeitlupe direkt nach dem Sturz
    const dt = mode === 'over' && performance.now() - endAt < 380 ? real * 0.3 : real;
    const b = sim.b;
    for (const p of parts) {
      p.vy -= 13 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.a += p.spin * dt;
      p.life -= dt;
    }
    parts = parts.filter((p) => p.life > 0);
    for (const f of floats) f.t += dt;
    floats = floats.filter((f) => f.t < 1.4);
    for (const r of rings) r.t += dt;
    rings = rings.filter((r) => r.t < 0.6);
    if (wave && (wave.t += dt) > 0.9) wave = null;
    if (fade && (fade.t += dt / 1.6) >= 1) fade = null;
    pal = fade ? mixPal(WORLDS[fade.from], WORLDS[world], fade.t) : WORLDS[world];
    shake = Math.max(0, shake - real * 1.5);
    flash = Math.max(0, flash - real * 3.5);
    boosting = Math.max(0, boosting - dt * 0.7);
    for (let i = 0; i < 6; i++) {
      squashV += (-260 * squash - 18 * squashV) * (dt / 6);
      squash += squashV * (dt / 6);
    }
    squash = clamp(squash, -0.22, 0.16);
    const speed = b.ground ? Math.abs(b.v) : Math.hypot(b.vx, b.vy);
    if (mode === 'ride' || mode === 'won') {
      wheel -= ((b.ground ? b.v : hold ? 34 : 12) * dt) / 0.36;
      if (hold && Math.random() < dt * 40) {
        burst(b.x - Math.cos(b.a) * 1.1 - Math.sin(b.a) * 0.6, b.y - Math.sin(b.a) * 1.1 + Math.cos(b.a) * 0.6, 1, 5,
          boosting ? pal.b : pal.a, { dir: b.a + Math.PI, arc: 0.7, life: 0.35 });
      }
    }
    // Fahrtwind
    if (!opts.calm && mode === 'ride' && speed > 21 && streaks.length < 16 && Math.random() < dt * (speed - 18) * 3) {
      streaks.push({ x: 1.1, y: Math.random(), v: 1.6 + Math.random() * 1.6, l: 0.08 + Math.random() * 0.16 });
    }
    for (const s of streaks) s.x -= s.v * dt;
    streaks = streaks.filter((s) => s.x + s.l > 0);
    // Kamera: weiter weg bei Tempo und Höhe, Blick nach vorn.
    const f = sim.below(b.cx, b.cy);
    const high = f && !b.ground ? clamp(b.cy - CG - f.y, 0, 12) : 0;
    const e = (k) => 1 - Math.exp(-k * dt);
    if (mode === 'home') {
      cam.w += (Math.max(9, 9 + (W / H) * 6) - cam.w) * e(3);
      cam.x += (b.cx + 0.4 - cam.x) * e(3);
      cam.y += (b.cy + 0.6 - cam.y) * e(3);
    } else if (!sim.dead) {
      cam.w += (14 + speed * 0.38 + high * 0.55 - cam.w) * e(1.8);
      cam.x += (b.cx + cam.w * 0.28 - cam.x) * e(10);
      cam.y += (b.cy - CG + 1.5 - high * 0.4 - cam.y) * e(b.ground ? 6 : 8);
    } else cam.w += (15 - cam.w) * e(2.5);
  }
  const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const mixHex = (a, b, t) => {
    const p = hex(a);
    const q = hex(b);
    return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('');
  };
  const mixPal = (p, q, t) => ({ a: mixHex(p.a, q.a, t), b: mixHex(p.b, q.b, t), block: mixHex(p.block, q.block, t) });

  // ---- Zeichenflächen ----
  // E trägt alles Leuchtende. Verkleinert und addiert ergibt es den Lichtschein.
  let W = 0;
  let H = 0;
  let S = 1;
  let E;
  let e2;
  let blur = [];
  function resize() {
    W = canvas.clientWidth || innerWidth;
    H = canvas.clientHeight || innerHeight;
    canvas.width = Math.round(W * quality);
    canvas.height = Math.round(H * quality);
    E = makeCanvas(canvas.width, canvas.height);
    e2 = E.getContext('2d');
    blur = [4, 8, 16, 32].map((d) => {
      const c = makeCanvas(canvas.width / d, canvas.height / d);
      return { c, g: c.getContext('2d') };
    });
  }
  addEventListener('resize', resize);
  let ox = 0;
  let oy = 0;
  const X = (x) => (x - ox) * S + W / 2;
  const Y = (y) => (oy - y) * S + H * (mode === 'home' ? 0.46 : 0.6);

  function bloom() {
    let from = E;
    for (const { c, g } of blur) {
      g.globalCompositeOperation = 'copy';
      g.drawImage(from, 0, 0, c.width, c.height);
      from = c;
    }
    // Von grob nach fein zurückaddieren, das macht den Schein weich.
    for (let i = blur.length - 1; i > 0; i--) {
      const { c, g } = blur[i - 1];
      g.globalCompositeOperation = 'lighter';
      g.drawImage(blur[i].c, 0, 0, c.width, c.height);
    }
    M.globalCompositeOperation = 'lighter';
    M.globalAlpha = (opts.calm ? 0.35 : 0.62 + audio.beat() * 0.22);
    M.drawImage(blur[0].c, 0, 0, W, H);
    M.globalAlpha = 1;
    M.globalCompositeOperation = 'source-over';
  }

  // ---- Strecke ----
  function trace(g, pts, from, to) {
    for (let i = from; i <= to; i++) {
      if (i === from) g.moveTo(X(pts[i].x), Y(pts[i].y));
      else g.lineTo(X(pts[i].x), Y(pts[i].y));
    }
  }
  function neon(pts, from, to, color, w) {
    e2.lineJoin = e2.lineCap = 'round';
    e2.beginPath();
    trace(e2, pts, from, to);
    e2.strokeStyle = alpha(color, 0.28);
    e2.lineWidth = w * 2.4;
    e2.stroke();
    e2.strokeStyle = color;
    e2.lineWidth = w * 1.25;
    e2.stroke();
    e2.strokeStyle = '#ffffff';
    e2.lineWidth = w * 0.55;
    e2.stroke();
  }
  function drawSlab(st, lw) {
    const p = st.pts.map((q) => sim.world(st, q.x, q.y));
    const n = p.length - 1;
    const t = 0.75;
    const nx = Math.sin(st.ang) * t;
    const ny = -Math.cos(st.ang) * t;
    let a = 1;
    if (st.off) a = st.mt < 0 ? 0.55 : 0.85;
    if (st.gone) a = clamp(1 + st.dy / 22, 0, 1);
    if (!a) return;
    const jit = st.touched >= 0 && !st.gone && !opts.calm ? (Math.random() - 0.5) * 0.12 : 0;
    if (jit) for (const q of p) q.y += jit;
    const color = st.plate && st.touched >= 0 ? pal.b : pal.a;
    e2.globalAlpha = a;
    e2.beginPath();
    trace(e2, p, 0, n);
    e2.lineTo(X(p[n].x + nx * 1.2 - 0.3), Y(p[n].y + ny));
    e2.lineTo(X(p[0].x + nx * 1.2 + 0.3), Y(p[0].y + ny));
    e2.closePath();
    e2.fillStyle = pal.block;
    e2.fill();
    e2.strokeStyle = alpha(pal.b, 0.9);
    e2.lineWidth = Math.max(1, lw * 0.4);
    e2.stroke();
    // Streben
    e2.beginPath();
    for (let i = 6; i < n; i += 6) {
      e2.moveTo(X(p[i].x), Y(p[i].y));
      e2.lineTo(X(p[i - 3].x + nx), Y(p[i - 3].y + ny));
    }
    e2.strokeStyle = alpha(pal.b, 0.45);
    e2.stroke();
    if (st.boost) {
      for (let k = 0; k < 6; k++) {
        const u = (k / 6 + clock * 1.8) % 1;
        const i = Math.floor(u * (n - 5)) + 1;
        const x = X(p[i].x);
        const y = Y(p[i].y) - 0.5 * S;
        e2.beginPath();
        e2.moveTo(x - 0.35 * S, y - 0.4 * S);
        e2.lineTo(x + 0.15 * S, y);
        e2.lineTo(x - 0.35 * S, y + 0.4 * S);
        e2.strokeStyle = alpha(pal.b, Math.sin(u * Math.PI));
        e2.lineWidth = lw * 1.1;
        e2.stroke();
      }
    }
    neon(p, 0, n, st.boost ? pal.b : color, lw);
    const m = st.mv;
    if (m) {
      // Antrieb sichtbar machen: Gelenk oder Schubdüsen
      if (m.type === 'flap' || m.type === 'see') {
        const q = sim.world(st, st.px, st.py);
        const y = m.type === 'see' ? q.y - 0.9 : q.y;
        if (m.type === 'see') {
          e2.beginPath();
          e2.moveTo(X(q.x), Y(q.y - 0.5));
          e2.lineTo(X(q.x - 1.3), Y(q.y - 3.4));
          e2.lineTo(X(q.x + 1.3), Y(q.y - 3.4));
          e2.closePath();
          e2.fillStyle = pal.block;
          e2.fill();
          e2.strokeStyle = pal.b;
          e2.lineWidth = lw * 0.6;
          e2.stroke();
        }
        e2.beginPath();
        e2.arc(X(q.x), Y(y), 0.34 * S, 0, TAU);
        e2.fillStyle = pal.block;
        e2.fill();
        e2.strokeStyle = '#ffffff';
        e2.lineWidth = lw * 0.6;
        e2.stroke();
      } else {
        for (const u of [0.15, 0.85]) {
          const q = p[Math.round(n * u)];
          const l = (1.6 + Math.random() * 0.7) * S;
          const f = e2.createLinearGradient(0, Y(q.y - t), 0, Y(q.y - t) + l);
          f.addColorStop(0, alpha(pal.b, 0.9));
          f.addColorStop(1, alpha(pal.b, 0));
          e2.fillStyle = f;
          e2.beginPath();
          e2.moveTo(X(q.x - 0.5), Y(q.y - t));
          e2.lineTo(X(q.x + 0.5), Y(q.y - t));
          e2.lineTo(X(q.x), Y(q.y - t) + l);
          e2.fill();
        }
      }
    }
    e2.globalAlpha = 1;
  }
  function drawBlock(st) {
    const p = st.pts;
    const n = p.length - 1;
    // Umriss ohne Loopings
    const top = [];
    for (let i = 0; i <= n; i++) if (!st.loops.some((l) => i > l[0] && i < l[1])) top.push(p[i]);
    let hi = -1e9;
    for (const q of top) hi = Math.max(hi, q.y);
    M.beginPath();
    trace(M, top, 0, top.length - 1);
    M.lineTo(X(p[n].x) + 0.8, Y(p[n].y));
    M.lineTo(X(p[n].x) + 0.8, H + 40);
    M.lineTo(X(p[0].x), H + 40);
    M.fillStyle = alpha(pal.block, 0.93);
    M.fill();
    const f = M.createLinearGradient(0, Y(hi), 0, Y(hi - 13));
    f.addColorStop(0, alpha(pal.a, 0.34));
    f.addColorStop(0.35, alpha(pal.b, 0.13));
    f.addColorStop(1, alpha(pal.b, 0));
    M.fillStyle = f;
    M.fill();
    M.beginPath();
    for (let i = 0; i < top.length; i++) {
      if (Math.floor(top[i].x / 3) === Math.floor((top[i + 1] || top[i]).x / 3)) continue;
      const x = X(top[i].x);
      if (x < -5 || x > W + 5) continue;
      M.moveTo(x, Y(top[i].y));
      M.lineTo(x - 2.4 * S, Y(top[i].y - 9));
    }
    M.strokeStyle = alpha(pal.a, 0.13);
    M.lineWidth = 1.5;
    M.stroke();
  }
  function drawTrack(st, lw) {
    const p = st.pts;
    const n = p.length - 1;
    if (st.gap) {
      e2.beginPath();
      e2.moveTo(X(p[0].x), Y(p[0].y));
      e2.lineTo(X(p[0].x), Y(p[0].y - 5));
      e2.strokeStyle = alpha(pal.b, 0.8);
      e2.lineWidth = lw * 0.7;
      e2.stroke();
    }
    for (const l of st.loops) {
      e2.beginPath();
      trace(e2, p, l[0], l[1]);
      e2.strokeStyle = alpha(pal.b, 0.75);
      e2.lineWidth = lw * 4.2;
      e2.stroke();
      e2.strokeStyle = pal.block;
      e2.lineWidth = lw * 3.4;
      e2.stroke();
      e2.beginPath();
      e2.moveTo(X(p[l[0]].x), Y(p[l[0]].y));
      e2.lineTo(X(p[l[1]].x), Y(p[l[1]].y));
      e2.strokeStyle = pal.a;
      e2.lineWidth = lw;
      e2.stroke();
    }
    neon(p, 0, n, pal.a, lw);
    if (wave) {
      const r = wave.t * 46;
      e2.beginPath();
      let on = false;
      for (let i = 0; i <= n; i++) {
        const d = Math.abs(p[i].x - wave.x);
        if (d < r && d > r - 5) {
          if (on) e2.lineTo(X(p[i].x), Y(p[i].y));
          else e2.moveTo(X(p[i].x), Y(p[i].y));
          on = true;
        } else on = false;
      }
      e2.strokeStyle = alpha('#ffffff', 1 - wave.t / 0.9);
      e2.lineWidth = lw * 3;
      e2.stroke();
    }
  }
  function drawGate() {
    if (!sim.level) return;
    const x = sim.goal;
    if (Math.abs(x - ox) * S > W) return;
    const y = sim.pieces[sim.pieces.length - 1] && (sim.below(x, 1e6)?.y ?? 0);
    e2.lineCap = 'round';
    for (const d of [0, 1.8]) {
      e2.beginPath();
      e2.moveTo(X(x + d), Y(y));
      e2.lineTo(X(x + d + 0.8), Y(y + 7.5));
      e2.strokeStyle = d ? pal.a : pal.b;
      e2.lineWidth = 0.28 * S;
      e2.stroke();
    }
    for (let i = 0; i < 8; i++) {
      for (let k = 0; k < 2; k++) {
        e2.fillStyle = (i + k) % 2 ? '#ffffff' : alpha(pal.b, 0.5);
        const wob = Math.sin(clock * 5 - i * 0.6) * 0.14;
        e2.fillRect(X(x + 0.9 + i * 0.6), Y(y + 7.6 - k * 0.6 + wob), 0.6 * S + 0.5, 0.6 * S + 0.5);
      }
    }
  }

  // ---- Motorrad, eigener Entwurf: flacher Keil mit geducktem Fahrer ----
  function shape(g, fill, pts) {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  }
  function drawBike(g, x, y, a) {
    g.save();
    g.translate(X(x), Y(y));
    g.scale(S, -S);
    g.rotate(a);
    const q = squash;
    g.lineCap = g.lineJoin = 'round';
    // Scheinwerfer
    const f = g.createLinearGradient(0.9, 0, 7, 0);
    f.addColorStop(0, 'rgba(255,255,255,.3)');
    f.addColorStop(1, 'rgba(255,255,255,0)');
    if (g === e2) shape(g, f, [[0.98, 0.86 + q], [7, 1.7], [7, 0.1], [0.98, 0.76 + q]]);
    // Räder
    for (const wx of [-WB / 2, WB / 2]) {
      g.save();
      g.translate(wx, 0.37);
      g.beginPath();
      g.arc(0, 0, 0.34, 0, TAU);
      g.fillStyle = '#05050c';
      g.fill();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 0.1;
      g.stroke();
      g.rotate(wheel);
      g.beginPath();
      for (let i = 0; i < 3; i++) {
        g.moveTo(0, 0);
        g.lineTo(Math.cos((i * TAU) / 3) * 0.27, Math.sin((i * TAU) / 3) * 0.27);
      }
      g.strokeStyle = pal.a;
      g.lineWidth = 0.06;
      g.stroke();
      g.restore();
    }
    g.strokeStyle = '#8f93b5';
    g.lineWidth = 0.09;
    g.beginPath();
    g.moveTo(-0.7, 0.37);
    g.lineTo(-0.1, 0.56 + q);
    g.moveTo(0.7, 0.37);
    g.lineTo(0.5, 0.92 + q);
    g.stroke();
    // Motorblock und Verkleidung
    shape(g, '#0a0b18', [[-0.36, 0.34 + q], [0.3, 0.34 + q], [0.42, 0.72 + q], [-0.42, 0.74 + q]]);
    shape(g, pal.b, [[-1.12, 1.1 + q], [-0.46, 0.76 + q], [-0.1, 0.62 + q], [0.42, 0.52 + q], [1, 0.8 + q], [0.78, 1.02 + q], [0.42, 1.12 + q], [0.05, 0.96 + q], [-0.4, 0.94 + q]]);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 0.055;
    g.beginPath();
    g.moveTo(-1.12, 1.1 + q);
    g.lineTo(-0.42, 0.86 + q);
    g.lineTo(0.02, 0.78 + q);
    g.lineTo(0.5, 0.72 + q);
    g.lineTo(0.98, 0.8 + q);
    g.stroke();
    // Fahrer
    const l = sim.b.ground ? 0 : hold && mode === 'ride' ? -0.12 : 0.05;
    g.strokeStyle = '#141733';
    g.lineWidth = 0.2;
    g.beginPath();
    g.moveTo(-0.34, 1 + q);
    g.lineTo(0.06, 0.86 + q);
    g.lineTo(-0.14, 0.52 + q);
    g.stroke();
    g.lineWidth = 0.27;
    g.beginPath();
    g.moveTo(-0.36, 1.08 + q);
    g.lineTo(0.1 + l, 1.36 + q);
    g.stroke();
    g.lineWidth = 0.13;
    g.beginPath();
    g.moveTo(0.1 + l, 1.34 + q);
    g.lineTo(0.3 + l * 0.5, 1.08 + q);
    g.lineTo(0.56, 1.1 + q);
    g.stroke();
    g.strokeStyle = pal.a;
    g.lineWidth = 0.05;
    g.beginPath();
    g.moveTo(-0.46, 1.16 + q);
    g.lineTo(0.02 + l, 1.48 + q);
    g.stroke();
    g.beginPath();
    g.arc(0.24 + l, 1.56 + q, 0.19, 0, TAU);
    g.fillStyle = '#f5f6ff';
    g.fill();
    shape(g, pal.a, [[0.27 + l, 1.64 + q], [0.43 + l, 1.6 + q], [0.42 + l, 1.48 + q], [0.29 + l, 1.5 + q]]);
    g.restore();
  }

  function draw(u) {
    const b = sim.b;
    M.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    e2.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    e2.clearRect(0, 0, W, H);
    const wide = Math.max(1, W / H / 0.75);
    S = W / (cam.w * wide);
    const j = shake * shake * 1.8;
    ox = cam.x + (Math.random() - 0.5) * j;
    oy = cam.y + (Math.random() - 0.5) * j;
    if (fade) {
      backdrop(M, fade.from, W, H, ox * S, oy * S, 1);
      backdrop(M, world, W, H, ox * S, oy * S, fade.t);
    } else backdrop(M, world, W, H, ox * S, oy * S, 1);

    const left = ox - W / S / 2 - 6;
    const right = ox + W / S / 2 + 6;
    const lw = Math.max(3, 0.2 * S) * (1 + (opts.calm ? 0 : audio.beat() * 0.12));
    const seen = [];
    for (let i = Math.max(0, sim.low - 6); i < sim.strips.length; i++) {
      const st = sim.strips[i];
      if (st.x0 > right + 10) break;
      if (st.x1 > left && !(st.gone && st.dy < -30)) seen.push(st);
    }
    for (const st of seen) if (!st.slab) drawBlock(st);
    drawGate();
    for (const st of seen) if (st.slab || st.boost) drawSlab(st, lw);
    for (const st of seen) if (!st.slab && !st.boost) drawTrack(st, lw);

    // Leuchtspur
    e2.lineCap = 'round';
    const hot = sim.mult > 2 || boosting ? pal.b : pal.a;
    for (let i = 3; i < trail.length; i += 3) {
      const k = i / trail.length;
      e2.beginPath();
      e2.moveTo(X(trail[i - 3].x), Y(trail[i - 3].y));
      e2.lineTo(X(trail[i].x), Y(trail[i].y));
      e2.strokeStyle = alpha(hot, k * 0.75);
      e2.lineWidth = k * (0.22 + sim.mult * 0.05) * S;
      e2.stroke();
    }
    const t = clamp(u, 0, 1);
    const m = (k) => prev[k] + (b[k] - prev[k]) * t;
    const pose = [m('x'), m('y'), Math.abs(b.a - prev.a) > 1 ? b.a : m('a')];
    if (!sim.dead) drawBike(e2, ...pose);
    for (const p of parts) {
      e2.strokeStyle = p.color;
      e2.globalAlpha = clamp((p.life / p.max) * 1.6, 0, 1);
      e2.lineWidth = p.size * S;
      e2.beginPath();
      const dx = p.shard ? (Math.cos(p.a) * p.shard) / 2 : p.vx * p.len;
      const dy = p.shard ? (Math.sin(p.a) * p.shard) / 2 : p.vy * p.len;
      e2.moveTo(X(p.x - dx), Y(p.y - dy));
      e2.lineTo(X(p.x + (p.shard ? dx : 0)), Y(p.y + (p.shard ? dy : 0)));
      e2.stroke();
    }
    e2.globalAlpha = 1;
    for (const r of rings) {
      if (r.t < 0) continue;
      const k = r.t / 0.6;
      e2.beginPath();
      e2.arc(X(r.x), Y(r.y), r.r * S * (1 - (1 - k) ** 3) + 1, 0, TAU);
      e2.strokeStyle = alpha(r.color, (1 - k) * 0.9);
      e2.lineWidth = (1 - k) * 0.2 * S;
      e2.stroke();
    }
    e2.lineWidth = 1.5;
    for (const s of streaks) {
      e2.beginPath();
      e2.moveTo(s.x * W, s.y * H);
      e2.lineTo((s.x + s.l) * W, s.y * H);
      e2.strokeStyle = 'rgba(255,255,255,.22)';
      e2.stroke();
    }
    M.drawImage(E, 0, 0, W, H);
    bloom();
    // Noch einmal scharf über den Lichtschein, sonst überstrahlt es.
    if (!sim.dead) drawBike(M, ...pose);

    M.textAlign = 'center';
    M.lineJoin = 'round';
    for (const f of floats) {
      const pop = f.t < 0.12 ? 0.5 + (f.t / 0.12) * 0.7 : f.t < 0.22 ? 1.2 - ((f.t - 0.12) / 0.1) * 0.2 : 1;
      M.globalAlpha = Math.min(1, (1.4 - f.t) * 2.5);
      M.font = `italic 800 ${f.size * pop}px Saira, "Avenir Next", sans-serif`;
      const half = Math.min(W / 2, M.measureText(f.text).width / 2 + 14);
      const x = clamp(X(f.x + f.t * 9), half, W - half);
      const y = Math.max(H * 0.3, Y(f.y + f.t * 2));
      M.strokeStyle = 'rgba(3,3,12,.85)';
      M.lineWidth = 7;
      M.strokeText(f.text, x, y, W - 20);
      M.fillStyle = f.color;
      M.fillText(f.text, x, y, W - 20);
    }
    M.globalAlpha = 1;
    if (flash > 0) {
      M.fillStyle = `rgba(255,255,255,${flash * 0.55})`;
      M.fillRect(0, 0, W, H);
    }
  }

  // ---- Menüs ----
  function levelList() {
    $('list').innerHTML = WORLDS.map((w, n) => `<h3 style="--c:${w.a}">${w.name}</h3><div class="grid" style="--c:${w.a};--l:${w.low};--t:${w.top}">` +
      LEVELS.map((l, i) => (l.world !== n ? '' :
        `<button type="button" data-i="${i}" ${open(i) ? '' : 'disabled'}><span>${i + 1}. ${l.name}</span><small>` +
        (open(i) ? [0, 1, 2].map((k) => STAR.replace('<svg', `<svg class="${prog[i]?.[k] ? 'on' : ''}"`)).join('') : 'Noch gesperrt') +
        '</small></button>')).join('') + '</div>').join('');
  }
  $('list').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    $('dLevels').close();
    choose(+b.dataset.i);
  });
  for (const b of document.querySelectorAll('.levels')) {
    b.addEventListener('click', () => {
      levelList();
      $('dLevels').showModal();
    });
  }
  document.querySelector('.settings').addEventListener('click', () => $('dSettings').showModal());
  for (const b of document.querySelectorAll('.close')) b.addEventListener('click', () => b.closest('dialog').close());
  for (const [id, k] of [['oSound', 'sound'], ['oCalm', 'calm'], ['oAll', 'all']]) {
    $(id).checked = opts[k];
    $(id).addEventListener('change', () => {
      opts[k] = $(id).checked;
      save('opts', opts);
      audio.set({ on: opts.sound });
      audio.unlock();
    });
  }
  $('mLevel').addEventListener('click', () => { sel = { mode: 'level', i: sel.i }; home(); });
  $('mEndless').addEventListener('click', () => { sel = { mode: 'endless', i: sel.i }; home(); });
  $('play').addEventListener('click', () => { audio.unlock(); start(); });
  $('again').addEventListener('click', () => { audio.unlock(); start(); });
  $('menu').addEventListener('click', home);

  audio.set({ on: opts.sound });
  resize();
  home();
  requestAnimationFrame(frame);
  // Zugriff für den Browser-Test
  globalThis.__rider = { get sim() { return sim; }, get mode() { return mode; }, get quality() { return quality; }, choose, start };
}
