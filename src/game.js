// Darstellung, Eingabe, Menüs. Die Regeln stehen in sim.js, die Welten in art.js.
(() => {
  const { Sim, DT, WB, CG, TAU, clamp } = globalThis.RiderSim;
  const { WORLDS, backdrop, scenery, alpha, canvas: makeCanvas } = globalThis.RiderArt;
  const { BIKES, TRAILS, BLASTS, BLAST_TIME, paint, trail: paintTrail, blast: paintBlast } = globalThis.RiderBikes;
  const LEVELS = globalThis.RiderLevels;
  const audio = globalThis.RiderAudio;
  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const M = canvas.getContext('2d', { alpha: false });

  // Leichte Version für alte Geräte (?leicht in der Adresse): dieselben Regeln und derselbe
  // Spielstand, aber ohne Lichtschein-Ebenen, mit weniger Bildpunkten und weniger Funken.
  const lite = new URLSearchParams(location.search).has('leicht');
  document.documentElement.classList.toggle('leicht', lite);

  const FLIP_NAMES = ['', 'Flip', 'Doppelflip', 'Dreifachflip'];
  const HINTS = ['Halten gibt Gas', 'In der Luft halten: Salto rückwärts', 'Loslassen und auf den Rädern landen'];
  const COLOR_EVERY = 100; // Punkte bis zum Wechsel der Farbwelt im Endlosmodus

  // ---- Speicher (nur Komfort, darf fehlen) ----
  // Neuer Name = neuer Spielstand. Am 29.12.2026 auf Wunsch einmal zurückgesetzt.
  const STORE = 'rider2.';
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('rider.')) localStorage.removeItem(k);
  } catch { /* egal */ }
  // Der Fortschritt liegt in einem einzigen Eintrag, weil das Games-Konto genau einen abgleicht.
  // Nur die Einstellungen (opts) bleiben auf dem Gerät.
  const STAND = STORE + 'stand';
  const konto = globalThis.GamesKonto; // kommt von der Games-Seite, fehlt zum Beispiel ohne Internet
  const read = (k) => {
    try { return JSON.parse(localStorage.getItem(k)); } catch { return null; }
  };
  const write = (k, v) => {
    if (konto?.ruht) return false;
    try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; }
  };
  let stand = read(STAND);
  if (!stand) {
    // Bis zum 29.12.2026 hatte jeder Wert einen eigenen Eintrag
    const old = ['levels', 'best', 'hints', 'garage', 'sel'].filter((k) => read(STORE + k) !== null);
    stand = Object.fromEntries(old.map((k) => [k, read(STORE + k)]));
    if (old.length && write(STAND, stand)) for (const k of old) localStorage.removeItem(STORE + k);
  }
  const load = (k, d) => (k === 'opts' ? read(STORE + k) : stand[k]) ?? d;
  const save = (k, v) => {
    if (k === 'opts') return write(STORE + k, v);
    stand[k] = v;
    // Das gewählte Level und die Tipps gehen mit, zählen aber nicht als neuer Fortschritt
    if (write(STAND, stand) && k !== 'sel' && k !== 'hints') konto?.gespeichert();
  };
  const opts = { sound: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, ...load('opts', {}) };
  let prog = load('levels', {}); // { Levelnummer ab 0: bester Fortschritt in Prozent, 100 = geschafft }
  let best = load('best', 0);
  let hintStep = load('hints', 0);
  const NEW_GARAGE = { gems: 0, points: 0, bikes: [0], trails: [0], blasts: [0], bike: 0, trail: 0, blast: 0 };
  let garage = { ...NEW_GARAGE, ...load('garage', {}) };
  const RATE = 25; // so viele Punkte kostet ein Diamant
  const LEVEL_GEMS = 10; // Diamanten für jedes erstmals geschaffte Level
  const open = (i) => i === 0 || prog[i - 1] === 100;
  const firstOpen = () => {
    const i = LEVELS.findIndex((_, n) => prog[n] !== 100);
    return i < 0 ? LEVELS.length - 1 : i;
  };
  let sel = load('sel', { mode: 'level', i: firstOpen() });
  if (!LEVELS[sel.i] || !open(sel.i)) sel = { ...sel, i: firstOpen() };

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
  let glint = 9; // Sekunden seit der letzten perfekten Landung, Licht an den Reifen
  let bang = null; // gekaufte Explosion nach dem Sturz
  let floats = [];
  let trail = [];
  let rings = [];
  let streaks = [];
  let scroll = 0; // Weg des Hintergrunds und sein Tempo
  let scrollV = 0;
  let lastX = 0;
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
  let ahead = 0.28; // Anteil der Breite, um den die Kamera vorausschaut
  let banked = 0; // schon gutgeschriebene Diamanten dieser Fahrt
  let bankedScore = 0; // ebenso Punkte
  let tries = 1;
  let time = 0;

  function setMode(m) {
    if (m !== 'ride') floats = [];
    mode = m;
    audio.set({ scene: m });
    document.body.className = m + ' ' + sel.mode + (paused ? ' paused' : '');
  }
  function setPaused(on) {
    paused = on;
    document.body.classList.toggle('paused', on);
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
  // Jeder Versuch mischt die Reihenfolge der Abschnitte neu; welche Abschnitte ein
  // Level hat, steht fest. again: Versuch nach einem Sturz, zählt weiter.
  let level = null;
  function fresh(again) {
    const old = level && level.track;
    do level = sel.mode === 'level' ? LEVELS.draw(sel.i, (Math.random() * 2 ** 31) >>> 0) : null;
    while (level && level.track === old);
    sim = new Sim((Math.random() * 2 ** 32) >>> 0, { level });
    setWorld(level ? level.world : 0);
    time = 0;
    tries = again ? tries + 1 : 1;
    banked = sim.gemsGot;
    bankedScore = sim.score;
    round = { gems: 0, points: 0 };
    parts = [];
    bang = null;
    glint = 9;
    floats = [];
    trail = [];
    rings = [];
    wave = null;
    acc = flash = shake = boosting = 0;
    keep();
    lastX = sim.b.cx;
    cam.x = sim.b.x + 3;
    cam.y = sim.b.y + 1.5;
    cam.w = 12;
    $('score').textContent = sim.score;
    $('mult').textContent = '';
    $('bar').innerHTML = '<i></i>';
    audio.set({ level: 1, muffled: false });
  }
  function home() {
    fresh();
    setMode('home');
    $('hint').textContent = '';
    $('mLevel').querySelector('b').textContent = 'Level ' + (sel.i + 1);
    $('mLevel').querySelector('span').textContent = LEVELS[sel.i].name;
    $('mEndless').querySelector('span').textContent = best ? 'Rekord ' + best : 'So weit du kommst';
    showGems();
    $('mLevel').setAttribute('aria-pressed', sel.mode === 'level');
    $('mEndless').setAttribute('aria-pressed', sel.mode === 'endless');
    save('sel', sel);
  }
  const num = (n) => n.toLocaleString('de-DE');
  const showGems = () => {
    for (const e of document.querySelectorAll('.gems b')) e.textContent = num(garage.gems);
    for (const e of document.querySelectorAll('.points b')) e.textContent = num(garage.points);
  };
  // Schreibt gut, was seit dem letzten Mal dazugekommen ist. round: für die Anzeige am Ende
  let round = { gems: 0, points: 0 };
  function earn(extra) {
    const gems = sim.gemsGot - banked + extra;
    const points = sim.score - bankedScore;
    banked = sim.gemsGot;
    bankedScore = sim.score;
    garage.gems += gems;
    garage.points += points;
    round.gems += gems;
    round.points += points;
    save('garage', garage);
    showGems();
    $('got').innerHTML = (round.points ? `<b>+${num(round.points)}</b> Punkte` : '') + (round.gems ? ` ${GEM}<b>+${round.gems}</b>` : '');
  }
  function start(again) {
    if (mode !== 'home') fresh(again);
    sim.b.v = 8;
    paused = false;
    setMode('ride');
    showHint();
  }
  function choose(i) {
    sel = { mode: 'level', i };
    home();
  }
  // Erklärung einer Maschine, solange man sie noch nicht zweimal geschafft hat
  let known = load('machines', {});
  function hintMachine(kind, done) {
    if ((known[kind] || 0) >= 2) return done && showHint();
    if (done) {
      known = { ...known, [kind]: (known[kind] || 0) + 1 };
      save('machines', known);
      showHint();
    } else $('hint').textContent = globalThis.RiderMachines.KINDS[kind].hint;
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
    if (paused) resume();
    else if (mode === 'home') start();
    else if (mode === 'over' || mode === 'won') {
      // Kurze Sperre, damit der Finger von eben nicht sofort weiterschaltet.
      if (performance.now() - endAt < (mode === 'won' ? 900 : 350)) return;
      if (mode === 'won' && sel.i < LEVELS.length - 1) {
        sel = { mode: 'level', i: sel.i + 1 };
        save('sel', sel);
        start();
      } else start(mode === 'over');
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
  // In der Pause nicht, sonst weckt schon der Tipp auf den Pauseknopf den Ton wieder auf.
  for (const t of ['pointerup', 'touchend', 'click']) addEventListener(t, () => { if (!paused) audio.unlock(); });
  addEventListener('click', (e) => { if (e.target.closest?.('button, label')) audio.click(); });
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]') || !['Space', 'ArrowUp'].includes(e.code)) return;
    if (e.target.tagName === 'BUTTON' && e.code === 'Space' && mode !== 'ride') return;
    e.preventDefault();
    if (!e.repeat) press();
  });
  addEventListener('keyup', release);
  function resume() {
    setPaused(false);
    audio.sleep(false);
    showHint();
  }
  // Aus der Pause heraus aufhören: Eingesammeltes bleibt erhalten.
  function leave(next) {
    earn(0);
    setPaused(false);
    audio.sleep(false);
    next();
  }
  $('pause').addEventListener('click', () => { audio.unlock(); pause(); });
  $('resume').addEventListener('click', () => { audio.unlock(); resume(); });
  $('redo').addEventListener('click', () => leave(() => start(true)));
  $('quit').addEventListener('click', () => leave(home));
  addEventListener('keydown', (e) => {
    if (mode !== 'ride' || e.repeat || !['Escape', 'KeyP'].includes(e.code)) return;
    if (paused) resume();
    else pause();
  });
  function pause() {
    release();
    audio.sleep(true);
    if (mode === 'ride' && !paused) {
      setPaused(true);
      $('hint').textContent = '';
    }
  }
  addEventListener('blur', pause);
  addEventListener('focus', () => { if (!paused) audio.sleep(false); });
  document.addEventListener('visibilitychange', () => (document.hidden ? pause() : !paused && audio.sleep(false)));

  // ---- Ereignisse aus der Simulation ----
  function burst(x, y, n, speed, color, o = {}) {
    if (opts.calm) n = Math.ceil(n / 4);
    else if (lite) n = Math.ceil(n / 2.5);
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
    const most = lite ? 90 : 260;
    if (parts.length > most) parts.splice(0, parts.length - most);
  }
  function float(text, size, color) {
    floats = floats.slice(-1);
    floats.push({ text, size, color, x: sim.b.cx, y: sim.b.cy + 2 + floats.filter((f) => f.t < 0.6).length * 2, t: 0 });
  }
  function handle(e) {
    const b = sim.b;
    if (e.type === 'catch') {
      audio.catch();
      rings.push({ x: e.x, y: e.y, t: 0, r: 3.4, color: '#12f04c' });
      hintMachine(e.kind);
    } else if (e.type === 'tap') audio.tap();
    else if (e.type === 'launch') {
      audio.launch();
      shake = Math.max(shake, opts.calm ? 0 : 0.18);
      burst(e.x, e.y, 16, 11, '#12f04c', { life: 0.5 });
      hintMachine(e.kind, true);
    } else if (e.type === 'flip') {
      audio.flip(e.n);
      rings.push({ x: b.cx, y: b.cy, t: 0, r: 2.4, color: pal.b });
    } else if (e.type === 'land') {
      const name = e.flips > 3 ? e.flips + 'fach-Flip' : FLIP_NAMES[e.flips];
      const label = [name, e.perfect ? 'Perfekt!' : ''].filter(Boolean).join('  ');
      if (e.pts) float(label + '  +' + e.pts, 24 + Math.min(4, e.flips) * 5, e.perfect ? '#ffffff' : pal.a);
      if (e.perfect) {
        wave = { x: b.x, t: 0 };
        rings.push({ x: b.x, y: b.y, t: 0, r: 5, color: pal.a });
        glint = 0;
        for (const side of [-0.7, 0.7]) {
          burst(b.x + Math.cos(b.a) * side, b.y + Math.sin(b.a) * side, 20, 11, side < 0 ? pal.a : pal.b, { dir: b.a + Math.PI / 2, arc: 2.6, vx: b.vx * 0.4 });
        }
        shake = Math.max(shake, opts.calm ? 0 : 0.22);
      } else burst(b.x, b.y, 10, 7, pal.b, { dir: Math.PI / 2, arc: 2.6, vx: b.vx * 0.3 });
      audio.land(e);
      audio.set({ level: sim.mult });
      squashV -= Math.min(5, e.impact * 0.4);
      if (e.flips) hintDone(2);
      $('mult').textContent = sim.mult > 1 ? '×' + sim.mult : '';
      $('mult').classList.remove('bump');
      void $('mult').offsetWidth;
      $('mult').classList.add('bump');
    } else if (e.type === 'touch') {
      audio.touch(e.impact);
      squashV -= Math.min(4, e.impact * 0.3);
    } else if (e.type === 'boost') {
      boosting = 1;
      audio.boost();
      burst(b.x, b.y + 0.4, 30, 16, pal.b, { dir: Math.PI, arc: 0.8 });
    } else if (e.type === 'flap') audio.flap();
    else if (e.type === 'clack') {
      audio.clack();
      burst(e.x, e.y, 6, 5, pal.b, { life: 0.4 });
    } else if (e.type === 'snap') {
      // Die Stachelkämme treffen sich über dem Motorrad
      audio.snap();
      burst(e.x, e.y, 12, 8, '#ff5a3c', { life: 0.45 });
    } else if (e.type === 'crack') audio.crack();
    else if (e.type === 'bump') audio.bump();
    else if (e.type === 'break') {
      audio.rubble();
      burst(e.x, e.y, 14, 6, pal.a, { shard: true, life: 0.9 });
    } else if (e.type === 'crash') {
      endAt = performance.now();
      if (!opts.calm) {
        shake = 0.75;
        flash = 1;
      }
      if (garage.blast) bang = { x: b.cx, y: b.cy, t: 0, seed: Math.floor(Math.random() * 90) + 1, wind: clamp(b.vx, -10, 20) };
      else burst(b.cx, b.cy, 70, 19, pal.b, { vx: b.vx * 0.3, life: 0.9, len: 0.06 });
      burst(b.cx, b.cy, 26, 10, pal.a, { shard: true, vx: b.vx * 0.4, life: 1.6 });
      rings.push({ x: b.cx, y: b.cy, t: 0, r: 8, color: '#ffffff' });
      audio.crash(BLASTS[garage.blast]?.sound);
      audio.set({ muffled: true });
      let note = '';
      if (sel.mode === 'endless') {
        const record = sim.score > best;
        if (record) save('best', (best = sim.score));
        note = record ? 'Neuer Rekord!' : best ? 'Rekord ' + best : '';
        if (record) audio.set({ muffled: false });
      } else {
        const p = Math.min(99, Math.floor(clamp(b.x / sim.goal, 0, 1) * 100));
        if (p > (prog[sel.i] || 0)) save('levels', { ...prog, [sel.i]: (prog[sel.i] = p) });
        note = `Level ${sel.i + 1}, ${p} % geschafft`;
      }
      $('why').textContent = ''; // nach einem Sturz steht nur da, wie weit man kam
      $('best').textContent = note;
      $('tap').textContent = 'Tippen für den nächsten Versuch';
      $('hint').textContent = '';
      earn(0);
      $('again').hidden = true; // ein Tipp startet schon neu gemischt
      setMode('over');
    } else if (e.type === 'gem') {
      audio.gem(sim.gemsGot);
      burst(e.x, e.y, 9, 8, '#bff6ff', { life: 0.4 });
      rings.push({ x: e.x, y: e.y, t: 0.15, r: 1.8, color: '#bff6ff' });
    } else if (e.type === 'kick') {
      audio.kick();
      shake = Math.max(shake, opts.calm ? 0 : 0.4);
      burst(b.x, b.y, 36, 17, pal.b, { dir: Math.PI / 2, arc: 1.6 });
      rings.push({ x: b.x, y: b.y, t: 0, r: 5, color: pal.b });
    } else if (e.type === 'won') win();
    if (sel.mode === 'endless') {
      const w = Math.floor(sim.score / COLOR_EVERY) % WORLDS.length;
      if (w !== world) setWorld(w, true);
    }
    $('score').textContent = sim.score;
  }
  const GEM = '<svg class="gem" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10l5 6-10 12L2 9z"/><path d="M2 9h20M8 9l4 12 4-12-4-6z"/></svg>';
  const clockText = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const after = () => ({ mode: 'level', i: Math.min(sel.i + 1, LEVELS.length - 1) });
  function win() {
    save('sel', after()); // auch wer die Seite jetzt schließt, macht beim nächsten Level weiter
    const first = prog[sel.i] !== 100;
    prog[sel.i] = 100;
    save('levels', prog);
    earn(first ? LEVEL_GEMS : 0);
    endAt = performance.now();
    audio.win();
    $('why').textContent = `Level ${sel.i + 1} geschafft!`;
    $('best').textContent = `${clockText(time)} Minuten, ${tries === 1 ? 'im ersten Versuch' : tries + ' Versuche'}`;
    $('tap').textContent = sel.i < LEVELS.length - 1 ? 'Tippen für Level ' + (sel.i + 2) : 'Tippen, um nochmal zu fahren';
    $('hint').textContent = '';
    const b = sim.b;
    for (let n = 0; n < 4; n++) {
      burst(b.x + 4 + n * 4, b.y + 5 + (n % 2) * 3, 26, 12, n % 2 ? pal.a : pal.b, { life: 1.3 });
      rings.push({ x: b.x + 4 + n * 4, y: b.y + 5 + (n % 2) * 3, t: -n * 0.12, r: 6, color: n % 2 ? pal.a : pal.b });
    }
    $('again').hidden = false;
    setMode('won');
  }

  // ---- Takt ----
  let slow = 0;
  let frames = 0;
  let quality = Math.min(lite ? 1.5 : 2, devicePixelRatio || 1);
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
          quality = Math.max(1, quality - (lite ? 0.25 : 0.5));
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
        if (mode === 'ride') time += DT;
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
    audio.motor({ run: mode === 'ride' && !paused, v: b.ground ? b.v : Math.hypot(b.vx, b.vy), ground: b.ground, hold: hold && sim.mode < 0 }); // in Maschinen läuft der Motor nur im Leerlauf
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
    glint += dt;
    if (bang && (bang.t += dt) > BLAST_TIME) bang = null;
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
    if (!opts.calm && !lite && mode === 'ride' && speed > 21 && streaks.length < 16 && Math.random() < dt * (speed - 18) * 3) {
      streaks.push({ x: 1.1, y: Math.random(), v: 1.6 + Math.random() * 1.6, l: 0.08 + Math.random() * 0.16 });
    }
    for (const s of streaks) s.x -= s.v * dt;
    streaks = streaks.filter((s) => s.x + s.l > 0);
    // Hintergrund: zieht nur mit der Fahrt nach rechts weiter, nie durch Kamera, Zoom oder
    // im Looping. Zurück geht es nur, wenn das Motorrad wirklich rückwärts rollt.
    const go = !sim.dead && real > 0 ? (b.cx - lastX) / real : 0;
    lastX = b.cx;
    const back = b.ground && b.v < 0;
    scrollV += (clamp(go, back ? -12 : 0, back ? 0 : 30) - scrollV) * (1 - Math.exp(-4 * real));
    if (!back && scrollV < 0) scrollV = 0;
    scroll += scrollV * real;
    // Kamera: weiter weg bei Tempo und Höhe, Blick nach vorn.
    const f = sim.below(b.cx, b.cy);
    const high = f && !b.ground ? clamp(b.cy - CG - f.y, 0, 12) : 0;
    const e = (k) => 1 - Math.exp(-k * dt);
    if (mode === 'home') {
      cam.w += (Math.max(9, 9 + (W / H) * 6) - cam.w) * e(3);
      cam.x += (b.cx + 0.4 - cam.x) * e(3);
      cam.y += (b.cy + 0.6 - cam.y) * e(3);
    } else if (!sim.dead && (sim.mode >= 0 || sim.after >= 0)) {
      // An Maschinen zeigt die Kamera auch das nächste Ziel.
      const D = sim.gear[sim.mode >= 0 ? sim.mode : sim.after];
      const N = D.next;
      const near = Math.abs(N.x - b.cx) < 26 && Math.abs(N.y - b.cy) < 26;
      const tx = near ? clamp((b.cx * 1.3 + N.x) / 2.3, b.cx - 5, b.cx + 8) : b.cx + (['blase', 'sturz', 'lift', 'wand'].includes(D.type) ? 2 : 6);
      const ty = near ? clamp((b.cy * 1.3 + N.y) / 2.3, b.cy - 6, b.cy + 6) : b.cy + (D.type === 'sturz' ? -6 : ['blase', 'lift', 'wand'].includes(D.type) ? 5 : 0);
      cam.w += (D.view - cam.w) * e(2.5);
      cam.x += (tx - cam.x) * e(5);
      cam.y += (ty - 1 - cam.y) * e(5);
    } else if (!sim.dead) {
      // Vor Stellen, an denen das Tempo zählt, geht der Blick früh weit voraus.
      const far = sim.views.some((q) => b.cx > q[0] && b.cx < q[1]);
      const chased = sim.huntAt >= 0;
      ahead += ((far ? 0.4 : chased ? 0.02 : 0.28) - ahead) * e(2.5);
      cam.w += ((far ? 42 : 14 + speed * 0.38 + high * 0.55 + (chased ? 5 : 0)) - cam.w) * e(far ? 3 : 1.8);
      cam.x += (b.cx + cam.w * ahead - cam.x) * e(10);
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
  // Die leichte Version zeichnet stattdessen alles direkt ins Bild (e2 ist dann M).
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
    if (lite) {
      e2 = M;
      return;
    }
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
  let viewL = -1e9; // sichtbarer Bereich, nur in der leichten Version gesetzt
  let viewR = 1e9;
  // Leichte Version: lässt weg, was außerhalb des Bildes liegt, und fasst gerade Stücke zusammen.
  // Die Abweichung bleibt unter einem Bildpunkt.
  function traceLite(g, pts, from, to) {
    while (from < to && pts[from + 1].x < viewL) from++;
    while (to > from && pts[to - 1].x > viewR) to--;
    let at = from;
    let dx = 0;
    let dy = 0;
    for (let i = from; i <= to; i++) {
      const p = pts[i];
      if (i === from) g.moveTo(X(p.x), Y(p.y));
      if (i === to) {
        if (i > from) g.lineTo(X(p.x), Y(p.y));
        return;
      }
      const ex = pts[i + 1].x - p.x;
      const ey = pts[i + 1].y - p.y;
      const l = Math.hypot(ex, ey) || 1;
      const turned = Math.abs(dx * ey - dy * ex) > 0.03 * l || dx * ex + dy * ey <= 0;
      if (i > from && !turned && i - at < 8) continue;
      if (i > from) g.lineTo(X(p.x), Y(p.y));
      at = i;
      dx = ex / l;
      dy = ey / l;
    }
  }
  function trace(g, pts, from, to) {
    if (lite) return traceLite(g, pts, from, to);
    for (let i = from; i <= to; i++) {
      if (i === from) g.moveTo(X(pts[i].x), Y(pts[i].y));
      else g.lineTo(X(pts[i].x), Y(pts[i].y));
    }
  }
  function neon(pts, from, to, color, w) {
    e2.lineJoin = e2.lineCap = 'round';
    e2.beginPath();
    trace(e2, pts, from, to);
    if (lite) {
      // Breiter, blasser Strich als Ersatz für den Lichtschein
      e2.strokeStyle = alpha(color, 0.14);
      e2.lineWidth = w * 5;
      e2.stroke();
    }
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
  // Alles, was sich dreht, leuchtet grün, damit man es sofort erkennt.
  const TURN = '#12f04c';
  const turns = (st) => !!st.ghost || (!!st.mv && ['see', 'scale', 'gear', 'turn', 'gate'].includes(st.mv.type));
  // Verzierungen der Drehteile und Bögen, alle auf der Außenseite, wo niemand fährt.
  // each(Abstand, f) ruft f mit einer Funktion at(längs, nach außen) entlang der Bahn auf.
  const LOOKS = {
    zahn({ each, line }) { // Zahnkranz
      each(1.5, (at) => line([at(-0.45, 0.35), at(-0.28, 1.05), at(0.28, 1.05), at(0.45, 0.35)]));
    },
    speichen({ each, line, hub, off }) { // Speichen zur Nabe
      if (hub) each(4.2, (at) => line([at(0, 0.3), [hub[0] + (at(0, 0)[0] - hub[0]) * 0.14, hub[1] + (at(0, 0)[1] - hub[1]) * 0.14]]), 0.4);
      else each(1.4, (at) => line([at(0, 0.3), at(0, 1)]));
      off(1);
    },
    doppel({ off, each, line }) { // zweite Schiene mit Stegen
      off(1.1);
      each(3, (at) => line([at(0, 0.3), at(0, 1.1)]));
    },
    perlen({ each, dot }) { // Lichterkette
      each(1.5, (at) => dot(at(0, 0.85), 0.2));
    },
    flossen({ each, line }) { // schräge Lamellen
      each(1.7, (at) => line([at(0.4, 0.35), at(-0.7, 1.5), at(-0.35, 0.35)]));
    },
    gewicht({ each, line, dot, hub, mid }) { // Gegengewicht am Arm
      each(5, (at) => line([at(-0.7, 0.4), at(0, 1), at(0.7, 0.4)]));
      const at = mid();
      line([at(0, 0.3), at(0, 3)]);
      dot(at(0, 3.3), 0.75);
      if (hub) dot(hub, 0.3);
    },
    kranz({ hub, ring, off }) { // Kreisbahn um die Nabe
      off(0.85);
      if (hub) ring(hub);
    },
    leiter({ off, each, line }) { // Fachwerk
      off(1.3);
      each(2, (at) => line([at(-1, 0.3), at(0, 1.3), at(1, 0.3)]));
    },
    feder({ each, line }) { // Trampolin auf Sprungfedern
      each(2.2, (at) => line([at(-0.5, 0.3), at(0.5, 0.65), at(-0.5, 1), at(0.5, 1.35), at(-0.5, 1.7), at(0.5, 2.05)]));
    },
    seil({ hub, ends, line, dot }) { // Pendelarm: Seile zum Aufhängepunkt
      if (!hub) return;
      for (const q of ends()) line([q, hub]);
      dot(hub, 0.5);
    },
    rohr({ tail, line, each }) { // Kanonenrohr am Ende der Bahn
      each(2.4, (at) => line([at(0, 0.3), at(0, 1)]));
      const at = tail();
      line([at(-4.6, 0.5), at(0.6, 0.5), at(0.6, -2.3), at(-4.6, -2.3), at(-4.6, 0.5)]);
      for (const u of [-3.2, -1.8, -0.4]) line([at(u, -2.3), at(u, -2.8)]);
      line([at(0.6, 0.9), at(0.6, -2.7)]);
    },
    wippe({ hub, fill, line, dot }) { // Wippe: schlichtes Brett auf einem dreieckigen Bock
      const [x, y] = hub;
      const foot = [[x + 2.3 * S, y + 4.6 * S], [x, y + 0.5 * S], [x - 2.3 * S, y + 4.6 * S]];
      fill(foot);
      line([foot[2], foot[0]]);
      dot([x, y + 0.5 * S], 0.4);
    },
    dreieck({ body, fill }) { // großes Dreieck unter der Bahn
      const [a, b, c] = body(0.38);
      fill([a, c, b]);
    },
    raute({ body, fill, line }) { // zwei ineinander gesetzte Dreiecke
      const [a, b, c] = body(0.5);
      const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      fill([a, c, b]);
      line([m(a, c), m(b, c)]);
    },
    zacken({ each, fill }) { // Reihe spitzer Dreiecke
      each(2.6, (at) => fill([at(-1.1, 0.35), at(0, 2.5), at(1.1, 0.35)]));
    },
    gitter({ off, each, line }) { // hohes Dreiecksfachwerk
      off(2.4);
      each(3, (at) => line([at(-1.5, 0.3), at(0, 2.4), at(1.5, 0.3)]));
    },
    kette({ each, line, dot }) { // hängende Ketten mit Kugeln
      each(3, (at) => {
        const [x, y] = at(0, 0.35);
        line([[x, y], [x, y + 1.9 * S]]);
        dot([x, y + 2.1 * S], 0.28);
      });
    },
    strahlen({ each, line }) { // Stacheln wie ein Stern, abwechselnd lang und kurz
      let k = 0;
      each(1.1, (at) => line([at(0, 0.35), at(0, k++ % 2 ? 1.1 : 2.2)]));
    },
    turm({ ends, line }) { // Ständer an beiden Enden
      for (const [x, y] of ends()) {
        line([[x - 0.9 * S, y + 6 * S], [x, y + 0.2 * S], [x + 0.9 * S, y + 6 * S]]);
        line([[x - 0.45 * S, y + 3 * S], [x + 0.45 * S, y + 3 * S]]);
      }
    },
    bogen({ body, line }) { // gespannte Sehne mit Dreiecksspitze, wie eine Armbrust
      const [a, b, c] = body(0.3);
      line([a, b]);
      line([[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c]);
    },
    pfeile({ each, line }) { // Pfeile in Fahrtrichtung
      each(1.8, (at) => line([at(-0.3, 0.45), at(0.3, 0.85), at(-0.3, 1.25)]));
    },
  };
  function drawLook(st, p, lw, color) {
    const n = p.length - 1;
    const step = st.len / n;
    const frame = (i) => {
      const a = p[Math.max(0, i - 1)];
      const b = p[Math.min(n, i + 1)];
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const c = (b.x - a.x) / l;
      const d = (b.y - a.y) / l;
      return (u, o) => [X(p[i].x + c * u + d * o), Y(p[i].y + d * u - c * o)];
    };
    const line = (q) => {
      e2.beginPath();
      q.forEach((z, i) => (i ? e2.lineTo(...z) : e2.moveTo(...z)));
      e2.stroke();
    };
    const m = st.mv;
    const c = m && (m.type === 'turn' || m.type === 'gate' || m.type === 'scale') ? sim.world(st, st.px, st.py) : null;
    e2.save();
    e2.strokeStyle = e2.fillStyle = alpha(color, 0.85);
    e2.lineWidth = lw * 0.55;
    LOOKS[st.look]({
      line,
      hub: c && [X(c.x), Y(c.y)],
      each(gap, f, fade = 1) {
        e2.globalAlpha = fade;
        const k = Math.max(1, Math.round(st.len / gap));
        for (let i = 0; i < k; i++) f(frame(Math.round(((i + 0.5) * gap * (st.len / (k * gap))) / step)));
        e2.globalAlpha = 1;
      },
      mid: () => frame(Math.round(n / 2)),
      fill(q) {
        e2.beginPath();
        q.forEach((z, i) => (i ? e2.lineTo(...z) : e2.moveTo(...z)));
        e2.globalAlpha = 0.2;
        e2.fill();
        e2.globalAlpha = 1;
        e2.stroke(); // die Seite an der Bahn bleibt offen
      },
      // Enden der Bahn und eine Spitze darunter, k = Tiefe im Verhältnis zur Breite
      body(k) {
        const a = p[0];
        const b = p[n];
        const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const nx = (b.y - a.y) / l;
        const ny = -(b.x - a.x) / l;
        const deep = Math.max(...p.map((q) => (q.x - a.x) * nx + (q.y - a.y) * ny)) + k * l;
        const at = (x, y) => [X(x), Y(y)];
        return [at(a.x, a.y), at(b.x, b.y), at((a.x + b.x) / 2 + nx * deep, (a.y + b.y) / 2 + ny * deep)];
      },
      tail: () => frame(n),
      ends: () => [frame(3)(0, 0.3), frame(n - 3)(0, 0.3)],
      dot(q, r) {
        e2.beginPath();
        e2.arc(q[0], q[1], r * S, 0, TAU);
        e2.fill();
      },
      off(o) {
        const q = [];
        for (let i = 0; i <= n; i += 2) q.push(frame(i)(0, o));
        line(q);
      },
      ring(q) {
        const r = Math.hypot(p[n >> 1].x - c.x, p[n >> 1].y - c.y);
        if (r < 2) return;
        e2.globalAlpha = 0.3;
        e2.setLineDash([0.7 * S, 0.7 * S]);
        e2.beginPath();
        e2.arc(q[0], q[1], (r + 0.85) * S, -st.ang, TAU - st.ang);
        e2.stroke();
        e2.setLineDash([]);
        e2.globalAlpha = 1;
      },
    });
    if (c && m.turn) {
      // Nabe: um diesen Punkt dreht sich das Teil
      e2.beginPath();
      e2.arc(X(c.x), Y(c.y), 0.32 * S, 0, TAU);
      e2.fillStyle = pal.block;
      e2.fill();
      e2.strokeStyle = '#ffffff';
      e2.lineWidth = lw * 0.6;
      e2.stroke();
    }
    e2.restore();
  }
  function drawArc(st, lw) {
    const p = st.pts.map((q) => sim.world(st, q.x, q.y));
    const n = p.length - 1;
    const color = turns(st) ? TURN : pal.a;
    if (st.look) drawLook(st, p, lw, turns(st) ? TURN : pal.b);
    e2.beginPath();
    trace(e2, p, 0, n);
    e2.strokeStyle = alpha(turns(st) ? TURN : pal.b, 0.7);
    e2.lineWidth = lw * 4;
    e2.stroke();
    e2.strokeStyle = pal.block;
    e2.lineWidth = lw * 3.2;
    e2.stroke();
    neon(p, 0, n, color, lw);
  }
  // Laufende Pfeile auf der Fahrbahn: hier wird das Motorrad schneller.
  function drawBoost(st, lw) {
    const p = st.pts;
    const n = p.length - 1;
    neon(p, 0, n, pal.a, lw);
    const count = Math.max(4, Math.round(st.len / 2));
    for (let k = 0; k < count; k++) {
      const u = (k / count + (clock * 5) / st.len) % 1;
      const q = p[Math.min(n, Math.floor(u * n))];
      const c = Math.cos(q.h);
      const s = Math.sin(q.h);
      const at = (f, h) => [X(q.x + c * f - s * h), Y(q.y + s * f + c * h)];
      e2.beginPath();
      for (const [f, h] of [[-0.7, 0.25], [-0.1, 0.25], [0.5, 0.8], [-0.1, 1.35], [-0.7, 1.35], [-0.1, 0.8]]) e2.lineTo(...at(f, h));
      e2.closePath();
      e2.fillStyle = alpha(TURN, Math.min(1, Math.sin(u * Math.PI) * 2));
      e2.fill();
    }
  }
  function drawSpikes(left, right) {
    for (const s of sim.spikes) {
      const o = sim.jawAt(s);
      if (s.a.x + o.x < left || s.a.x + o.x > right) continue;
      const at = (u, h) => [X(s.a.x + o.x + (s.b.x - s.a.x) * u + s.nx * h), Y(s.a.y + o.y + (s.b.y - s.a.y) * u + s.ny * h)];
      e2.beginPath();
      const back = s.jaw && s.jaw.ox ? -1.1 : -0.35; // fahrende Kämme haben einen dicken Rücken
      e2.moveTo(...at(0, back));
      for (const u of [0, 0.25, 0.5, 0.75]) {
        e2.lineTo(...at(u, 0));
        e2.lineTo(...at(u + 0.125, 0.75));
      }
      e2.lineTo(...at(1, 0));
      e2.lineTo(...at(1, back));
      e2.closePath();
      e2.fillStyle = '#a30508';
      e2.fill();
      e2.strokeStyle = '#ff2014';
      e2.lineWidth = Math.max(1.5, 0.08 * S);
      e2.lineJoin = 'miter';
      e2.stroke();
    }
  }
  function drawSaws(left, right) {
    const list = sim.saws;
    const h = sim.huntAt >= 0 && sim.huntPos();
    for (const w of h ? [...list, { x: h.x, y: h.y, r: sim.hunts[sim.huntNo].r, fixed: true }] : list) {
      if (w.x + w.r < left || w.x - w.r > right) continue;
      const q = w.fixed ? w : sim.sawAt(w);
      drawSaw(w, q.x, q.y);
    }
  }
  function drawSaw(w, px, py) {
      const x = X(px);
      const y = Y(py);
      if (w.orb) {
        e2.beginPath();
        e2.moveTo(X(w.x), Y(w.y));
        e2.lineTo(x, y);
        e2.strokeStyle = '#a30508';
        e2.lineWidth = 0.28 * S;
        e2.stroke();
      }
      const n = Math.round(w.r * 6);
      const turn = clock * 5;
      e2.beginPath();
      for (let i = 0; i < n; i++) {
        const a = turn + (i / n) * TAU;
        const o = w.r * S;
        e2.lineTo(x + Math.cos(a) * o, y + Math.sin(a) * o);
        e2.lineTo(x + Math.cos(a - 0.05) * o * 0.84, y + Math.sin(a - 0.05) * o * 0.84);
      }
      e2.closePath();
      e2.fillStyle = '#a30508';
      e2.fill();
      e2.strokeStyle = '#ff2014';
      e2.lineWidth = Math.max(2, 0.1 * S);
      e2.stroke();
      for (const [k, c] of [[0.52, '#2c0204'], [0.16, '#ff2014']]) {
        e2.beginPath();
        e2.arc(x, y, w.r * k * S, 0, TAU);
        e2.fillStyle = c;
        e2.fill();
      }
      e2.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = turn + (i / 3) * TAU;
        e2.moveTo(x, y);
        e2.lineTo(x + Math.cos(a) * w.r * 0.5 * S, y + Math.sin(a) * w.r * 0.5 * S);
      }
      e2.strokeStyle = '#a30508';
      e2.lineWidth = 0.35 * S;
      e2.stroke();
  }
  function drawSlab(st, lw) {
    if (st.boost) return drawBoost(st, lw);
    if (st.arc) return drawArc(st, lw);
    const p = st.pts.map((q) => sim.world(st, q.x, q.y));
    const n = p.length - 1;
    const t = 0.75;
    const nx = Math.sin(st.ang) * t;
    const ny = -Math.cos(st.ang) * t;
    let a = 1;
    if (st.off && st.mt < 0) a = 0.8;
    if (st.gone) a = clamp(1 + st.dy / 22, 0, 1);
    if (!a) return;
    const soon = st.touched >= 0 && st.touched - sim.t < 0.3;
    const jit = soon && !st.gone && !opts.calm ? (Math.random() - 0.5) * 0.12 : 0;
    if (jit) for (const q of p) q.y += jit;
    const color = soon ? pal.b : turns(st) ? TURN : pal.a;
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
    neon(p, 0, n, color, lw);
    const m = st.mv;
    if (m) {
      // Antrieb sichtbar machen: Gelenk oder Schubdüsen
      if (m.type === 'kick') {
        const q = p[Math.round(n * 0.55)];
        for (let k = 0; k < 3; k++) {
          const y = Y(q.y + 1 + k * 0.75 + ((clock * 2) % 1) * 0.5);
          e2.beginPath();
          e2.moveTo(X(q.x) - 0.6 * S, y + 0.45 * S);
          e2.lineTo(X(q.x), y);
          e2.lineTo(X(q.x) + 0.6 * S, y + 0.45 * S);
          e2.strokeStyle = alpha(pal.b, 0.9 - k * 0.25);
          e2.lineWidth = lw;
          e2.stroke();
        }
      } else if (m.type === 'flap' || m.type === 'see') {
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
  // Zackige Unterseite der schwebenden Inseln, an freien Enden dünner
  const jag = (x) => Math.abs(Math.sin(x * 12.99) * 437.5) % 1;
  function drawBlock(st) {
    const p = st.pts;
    const n = p.length - 1;
    const k = sim.strips.indexOf(st);
    const joinL = k > 0 && !sim.strips[k - 1].slab && sim.linked(k - 1);
    const joinR = !!sim.strips[k + 1] && !sim.strips[k + 1].slab && sim.linked(k);
    // Umriss ohne Loopings
    const top = [];
    for (let i = 0; i <= n; i++) if (!st.loops.some((l) => i > l[0] && i < l[1])) top.push(p[i]);
    let hi = -1e9;
    for (const q of top) hi = Math.max(hi, q.y);
    M.beginPath();
    trace(M, top, 0, top.length - 1);
    M.lineTo(X(p[n].x) + 0.8, Y(p[n].y));
    for (let i = top.length - 1; i >= 0; i -= i > 6 ? 6 : Math.max(1, i)) {
      const q = top[i];
      const l = joinL ? 1e3 : q.x - st.x0;
      const r = joinR ? 1e3 : st.x1 - q.x;
      const edge = i === 0 || i === top.length - 1;
      const deep = Math.min(6.5, 1.6 + Math.min(l, r) * 0.6) + (edge ? 0 : jag(i) * 1.8);
      M.lineTo(X(q.x) + (i === top.length - 1 ? 0.8 : 0), Y(q.y - deep));
    }
    M.closePath();
    if (lite) {
      const q = M.createLinearGradient(0, Y(hi), 0, Y(hi - 13));
      q.addColorStop(0, mixHex(pal.block, pal.a, 0.34));
      q.addColorStop(0.35, mixHex(pal.block, pal.b, 0.13));
      q.addColorStop(1, pal.block);
      M.fillStyle = q;
      M.fill();
      return;
    }
    M.fillStyle = alpha(pal.block, 0.93);
    M.fill();
    const f = M.createLinearGradient(0, Y(hi), 0, Y(hi - 13));
    f.addColorStop(0, alpha(pal.a, 0.34));
    f.addColorStop(0.35, alpha(pal.b, 0.13));
    f.addColorStop(1, alpha(pal.b, 0));
    M.fillStyle = f;
    M.fill();
    M.save();
    M.clip();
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
    M.restore();
  }
  // Schwebefeld: Lichtsäule, in der man langsamer fällt
  function drawZones(left, right) {
    for (const z of sim.zones) {
      if (z.x1 < left || z.x0 > right) continue;
      const x0 = X(z.x0);
      const x1 = X(z.x1);
      const y0 = Y(z.y + 17);
      const y1 = Y(z.y - 17);
      const f = e2.createLinearGradient(0, y0, 0, y1);
      f.addColorStop(0, 'rgba(120,200,255,0)');
      f.addColorStop(0.5, 'rgba(120,200,255,.09)');
      f.addColorStop(1, 'rgba(120,200,255,0)');
      e2.fillStyle = f;
      e2.fillRect(x0, y0, x1 - x0, y1 - y0);
      e2.lineWidth = Math.max(1.5, 0.09 * S);
      const n = Math.round((z.x1 - z.x0) / 1.6);
      for (let i = 0; i < n; i++) {
        const k = jag(i + 3);
        const u = (k + clock * (0.12 + 0.12 * jag(i * 7 + 1))) % 1;
        const x = X(z.x0 + ((i + 0.5) * (z.x1 - z.x0)) / n);
        const y = Y(z.y - 15 + u * 30);
        e2.strokeStyle = `rgba(170,225,255,${0.75 * Math.sin(u * Math.PI)})`;
        e2.beginPath();
        e2.moveTo(x, y);
        e2.lineTo(x, y + 1.3 * S);
        e2.stroke();
      }
    }
  }
  function drawTrack(st, lw) {
    const p = st.pts;
    const n = p.length - 1;
    if (st.gap) {
      e2.beginPath();
      e2.moveTo(X(p[0].x), Y(p[0].y));
      e2.lineTo(X(p[0].x), Y(p[0].y - 1.6));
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

  // Lichtfleck hinter dem Motorrad, einmal je Farbe gezeichnet
  const halos = {};
  function halo(g) {
    const color = WORLDS[world].a;
    let c = halos[color];
    if (!c) {
      c = halos[color] = makeCanvas(96, 96);
      const q = c.getContext('2d');
      const f = q.createRadialGradient(48, 48, 0, 48, 48, 48);
      f.addColorStop(0, alpha(color, 0.45));
      f.addColorStop(1, alpha(color, 0));
      q.fillStyle = f;
      q.fillRect(0, 0, 96, 96);
    }
    g.drawImage(c, -2.4, -1.7, 4.8, 4.8);
  }
  function drawBike(g, x, y, a) {
    g.save();
    g.translate(X(x), Y(y));
    g.scale(S, -S);
    g.rotate(a);
    if (g === e2) {
      if (lite) halo(g);
      // Scheinwerfer
      const f = g.createLinearGradient(1.1, 0, 7, 0);
      f.addColorStop(0, 'rgba(255,255,255,.28)');
      f.addColorStop(1, 'rgba(255,255,255,0)');
      g.beginPath();
      g.moveTo(1.1, 0.72);
      g.lineTo(7, 1.6);
      g.lineTo(7, 0.05);
      g.lineTo(1.1, 0.62);
      g.fillStyle = f;
      g.fill();
    }
    paint(g, garage.bike, wheel, squash);
    g.restore();
  }
  // Perfekt gelandet: An jedem Reifen blitzt ein Stern auf, mit Lichtsäule und Ring.
  function drawGlint(x, y, a) {
    const k = glint / 0.75;
    if (k >= 1) return;
    const grow = 1 - (1 - k) ** 3;
    e2.save();
    e2.translate(X(x), Y(y));
    e2.scale(S, -S);
    e2.rotate(a);
    if (opts.calm) e2.globalAlpha = 0.45;
    for (const [side, color] of [[-0.7, pal.a], [0.7, pal.b]]) {
      e2.save();
      e2.translate(side, 0.37);
      const f = e2.createLinearGradient(0, 0, 0, 5 * grow + 0.1);
      f.addColorStop(0, alpha(color, 0.8 * (1 - k)));
      f.addColorStop(1, alpha(color, 0));
      e2.fillStyle = f;
      const w = 0.36 * (1 - k);
      e2.fillRect(-w, 0, w * 2, 5 * grow);
      e2.beginPath();
      for (let i = 0; i < 16; i++) {
        const d = i % 2 ? 0.28 : i % 4 ? 1.2 : 2;
        const q = (i / 16) * TAU + k * 1.2;
        e2[i ? 'lineTo' : 'moveTo'](Math.cos(q) * d * (1 - k * k), Math.sin(q) * d * (1 - k * k));
      }
      e2.closePath();
      e2.fillStyle = alpha(color, 0.9 * (1 - k));
      e2.fill();
      e2.beginPath();
      e2.arc(0, 0, 0.4 + grow * 1.5, 0, TAU);
      e2.strokeStyle = alpha('#ffffff', 1 - k);
      e2.lineWidth = 0.14 * (1 - k);
      e2.stroke();
      e2.restore();
    }
    e2.restore();
  }
  // Maschinen (geraete.js) bekommen Zeichenhilfen in Metern.
  const tools = {
    L(pts, color, w = 0.14, shut = false) {
      e2.beginPath();
      pts.forEach((q, i) => (i ? e2.lineTo(X(q[0]), Y(q[1])) : e2.moveTo(X(q[0]), Y(q[1]))));
      if (shut) e2.closePath();
      e2.strokeStyle = color;
      e2.lineWidth = Math.max(1, w * S);
      e2.stroke();
    },
    F(pts, color, o = 1) {
      e2.beginPath();
      pts.forEach((q, i) => (i ? e2.lineTo(X(q[0]), Y(q[1])) : e2.moveTo(X(q[0]), Y(q[1]))));
      e2.closePath();
      e2.globalAlpha = o;
      e2.fillStyle = color;
      e2.fill();
      e2.globalAlpha = 1;
    },
    C(x, y, r, color, w = 0.14, from = 0, to = TAU) {
      e2.beginPath();
      e2.arc(X(x), Y(y), Math.max(0, r) * S, -to, -from);
      e2.strokeStyle = color;
      e2.lineWidth = Math.max(1, w * S);
      e2.stroke();
    },
    O(x, y, r, color) {
      e2.beginPath();
      e2.arc(X(x), Y(y), Math.max(0, r) * S, 0, TAU);
      e2.fillStyle = color;
      e2.fill();
    },
    saw: (x, y, r) => drawSaw({ r }, x, y),
  };
  function drawGear(left, right, pose) {
    if (!sim.gear.length) return;
    e2.lineCap = e2.lineJoin = 'round';
    Object.assign(tools, { a: pal.a, b: pal.b, block: pal.block, clock, hold: sim.was });
    const x = pose[0] - Math.sin(pose[2]) * CG;
    const y = pose[1] + Math.cos(pose[2]) * CG;
    for (const D of sim.gear) {
      if (D.x1 < left || D.x0 > right) continue;
      const on = D.id === sim.mode;
      globalThis.RiderGear.draw(D, tools, on ? { x, y, a: pose[2], on: !sim.dead, hold: sim.was } : { x: D.x, y: D.y, a: 0, on: false, hold: false });
    }
    e2.lineCap = 'butt';
  }
  // Nacht: Nur der Lichtkreis um das Motorrad bleibt sichtbar.
  let night = 0;
  function drawNight(pose) {
    const D = sim.gear[sim.mode >= 0 ? sim.mode : sim.after];
    night += ((D && D.dark && !sim.dead ? 1 : 0) - night) * 0.08;
    if (night < 0.02) return;
    const f = M.createRadialGradient(X(pose[0] + 2), Y(pose[1]), 5 * S, X(pose[0] + 2), Y(pose[1]), 11.5 * S);
    f.addColorStop(0, 'rgba(2,2,8,0)');
    f.addColorStop(1, `rgba(2,2,8,${0.93 * night})`);
    M.fillStyle = f;
    M.fillRect(0, 0, W, H);
  }
  function drawGems(left, right) {
    for (let i = Math.max(0, sim.gemLow - 6); i < sim.gems.length; i++) {
      const q = sim.gems[i];
      if (q.x > right) break;
      if (q.got || q.x < left) continue;
      const x = X(q.x);
      const y = Y(q.y + Math.sin(clock * 3 + q.x) * 0.12);
      const w = 0.42 * S * (0.55 + 0.45 * Math.abs(Math.cos(clock * 2.4 + q.x)));
      const h = 0.5 * S;
      e2.beginPath();
      e2.moveTo(x - w * 0.55, y - h);
      e2.lineTo(x + w * 0.55, y - h);
      e2.lineTo(x + w, y - h * 0.35);
      e2.lineTo(x, y + h);
      e2.lineTo(x - w, y - h * 0.35);
      e2.closePath();
      e2.fillStyle = 'rgba(150,240,255,.55)';
      e2.fill();
      e2.strokeStyle = '#ffffff';
      e2.lineWidth = Math.max(1.4, 0.07 * S);
      e2.lineJoin = 'round';
      e2.stroke();
    }
  }
  // Schilder vor Stellen, die eine andere Fahrweise verlangen
  const SIGNS = { katapult: 'Salto drehen' };
  function drawSigns(left, right) {
    M.textAlign = 'center';
    M.font = `italic 800 ${Math.max(15, 0.95 * S)}px Saira, "Avenir Next", sans-serif`;
    for (const p of sim.pieces) {
      if (!SIGNS[p.type] || p.x0 + 14 < left || p.x0 + 8 > right) continue;
      const st = sim.strips.find((q) => q.x0 >= p.x0 - 0.01);
      const x = X(p.x0 + 11);
      const y = Y(st.pts[0].y + 4.2);
      M.fillStyle = 'rgba(4,4,15,.75)';
      const w = M.measureText(SIGNS[p.type]).width / 2 + 12;
      M.fillRect(x - w, y - S, w * 2, 1.45 * S);
      M.strokeStyle = pal.b;
      M.lineWidth = 2;
      M.strokeRect(x - w, y - S, w * 2, 1.45 * S);
      M.fillStyle = '#ffffff';
      M.fillText(SIGNS[p.type], x, y + 0.05 * S);
    }
  }

  function draw(u) {
    const b = sim.b;
    M.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    e2.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    if (!lite) e2.clearRect(0, 0, W, H);
    const wide = Math.max(1, W / H / 0.75);
    S = W / (cam.w * wide);
    const still = W / (22 * wide); // fester Maßstab für den Hintergrund
    const j = shake * shake * 1.8;
    ox = cam.x + (Math.random() - 0.5) * j;
    oy = cam.y + (Math.random() - 0.5) * j;
    if (lite) backdrop(M, world, W, H, scroll * still, cam.y * still, 1);
    else if (fade) {
      backdrop(M, fade.from, W, H, scroll * still, cam.y * still, 1);
      backdrop(M, world, W, H, scroll * still, cam.y * still, fade.t);
    } else backdrop(M, world, W, H, scroll * still, cam.y * still, 1);

    const left = ox - W / S / 2 - 6;
    const right = ox + W / S / 2 + 6;
    if (lite) {
      viewL = left;
      viewR = right;
    }
    const lw = Math.max(3, 0.2 * S) * (1 + (opts.calm ? 0 : audio.beat() * 0.12));
    const seen = [];
    for (let i = Math.max(0, sim.low - 6); i < sim.strips.length; i++) {
      const st = sim.strips[i];
      if (st.x0 > right + 10) break;
      if (st.off && (st.ghost || (st.mv && st.mv.type === 'gate'))) continue; // andere Stellung der Weiche
      if (st.x1 > left && !(st.gone && st.dy < -30)) seen.push(st);
    }
    // Bewegliche Teile zwischen zwei Rechenschritten zeichnen, sonst ruckeln sie
    const lag = (clamp(u, 0, 1) - 1) * DT;
    const held = seen.filter((st) => st.posed).map((st) => [st, st.ang, st.dx, st.dy]);
    for (const [st] of held) {
      st.ang += st.va * lag;
      st.dx += st.vx * lag;
      st.dy += st.vy * lag;
    }
    sim.mx += sim.mv * lag;
    for (const st of seen) if (!st.slab) drawBlock(st);
    drawGate();
    drawSaws(left, right);
    drawZones(left, right);
    drawSpikes(left, right);
    for (const st of seen) if (st.slab || st.boost) drawSlab(st, lw);
    for (const st of seen) if (!st.slab && !st.boost) drawTrack(st, lw);

    for (const [st, ang, dx, dy] of held) Object.assign(st, { ang, dx, dy });
    sim.mx -= sim.mv * lag;
    drawGems(left, right);
    const hot = sim.mult > 2 || boosting ? pal.b : pal.a;
    const line = [];
    for (let i = 0; i < trail.length; i += 3) line.push([X(trail[i].x), Y(trail[i].y)]);
    paintTrail(e2, garage.trail, line, (0.24 + sim.mult * 0.05) * S, hot, hot === pal.a ? pal.b : pal.a, clock);
    const t = clamp(u, 0, 1);
    const m = (k) => prev[k] + (b[k] - prev[k]) * t;
    const pose = [m('x'), m('y'), Math.abs(b.a - prev.a) > 1 ? b.a : m('a')];
    drawGear(left, right, pose);
    if (!sim.dead) {
      drawGlint(...pose);
      drawBike(e2, ...pose);
    }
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
    if (bang) {
      e2.save();
      e2.translate(X(bang.x), Y(bang.y));
      e2.scale(S, -S);
      paintBlast(e2, garage.blast, bang.t, pal.a, pal.b, bang.seed, lite || opts.calm, bang.wind);
      e2.restore();
    }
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
    if (!lite) {
      M.drawImage(E, 0, 0, W, H);
      bloom();
      // Noch einmal scharf über den Lichtschein, sonst überstrahlt es.
      if (!sim.dead) drawBike(M, ...pose);
    }

    drawNight(pose);
    drawSigns(left, right);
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
    const now = firstOpen();
    $('list').innerHTML = WORLDS.map((w, n) => {
      const own = LEVELS.map((l, i) => i).filter((i) => LEVELS[i].world === n);
      return `<h3 style="--c:${w.a}">${w.name} <small>Level ${own[0] + 1} bis ${own[own.length - 1] + 1}</small></h3><div class="grid" style="--c:${w.a};--l:${w.low};--t:${w.top}">` +
        own.map((i) => {
          const state = !open(i) ? 'gesperrt' : prog[i] === 100 ? 'geschafft' : `${prog[i] || 0} %`;
          return `<button type="button" data-i="${i}" ${open(i) ? '' : 'disabled'} class="${prog[i] === 100 ? 'done' : i === now ? 'now' : ''}" aria-label="Level ${i + 1}, ${state}" style="--p:${prog[i] || 0}%"><span>${i + 1}</span><small></small></button>`;
        }).join('') + '</div>';
    }).join('');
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
      $('list').querySelector('.now')?.scrollIntoView({ block: 'center' });
    });
  }
  document.querySelector('.settings').addEventListener('click', () => $('dSettings').showModal());
  for (const b of document.querySelectorAll('.close')) b.addEventListener('click', () => b.closest('dialog').close());
  for (const [id, k] of [['oSound', 'sound'], ['oCalm', 'calm']]) {
    $(id).checked = opts[k];
    $(id).addEventListener('change', () => {
      opts[k] = $(id).checked;
      save('opts', opts);
      audio.set({ on: opts.sound });
      audio.unlock();
    });
  }
  // Zurücksetzen braucht einen zweiten Tipp, damit es nicht aus Versehen passiert.
  $('wipe').addEventListener('click', () => {
    if (!$('wipe').dataset.sure) {
      $('wipe').dataset.sure = 1;
      $('wipe').textContent = 'Wirklich alles löschen?';
      return;
    }
    prog = {};
    best = hintStep = 0;
    garage = { ...NEW_GARAGE, bikes: [0], trails: [0], blasts: [0] };
    for (const [k, v] of [['levels', prog], ['best', 0], ['hints', 0], ['garage', garage], ['opts', opts]]) save(k, v);
    sel = { mode: 'level', i: 0 };
    $('dSettings').close();
    home();
  });
  $('dSettings').addEventListener('close', () => {
    delete $('wipe').dataset.sure;
    $('wipe').textContent = 'Spielstand zurücksetzen';
  });
  $('mLevel').addEventListener('click', () => { sel = { mode: 'level', i: sel.i }; home(); });
  $('mEndless').addEventListener('click', () => { sel = { mode: 'endless', i: sel.i }; home(); });
  $('play').addEventListener('click', () => { audio.unlock(); start(); });
  $('again').addEventListener('click', () => { audio.unlock(); start(); });
  $('menu').addEventListener('click', () => {
    if (mode === 'won') sel = after(); // geschafft: auf der Startseite steht schon das nächste Level
    home();
  });

  // ---- Garage ----
  let tab = 'bikes';
  let pick = 0;
  let shownAt = 0; // Beginn der Vorschau einer Explosion
  const goods = () => ({ bikes: BIKES, trails: TRAILS, blasts: BLASTS })[tab];
  const active = () => tab.slice(0, -1);
  function stage(c, bike, tr, big) {
    const r = Math.min(2, devicePixelRatio || 1);
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (!w) return;
    c.width = w * r;
    c.height = h * r;
    const g = c.getContext('2d');
    g.scale(r, r);
    if (tab === 'blasts') {
      stageBlast(g, w, h, bike, tr, big);
      return;
    }
    const s = big ? Math.min(w / 5.4, h / 2.1) : tab === 'bikes' ? w / 3.3 : w / 4.6;
    const x = big ? w * 0.56 : tab === 'bikes' ? w / 2 : w * 0.68;
    const y = big ? h * 0.8 : h * (tab === 'bikes' ? 0.8 : 0.72);
    if (tab === 'trails' || big) {
      const line = [];
      for (let i = 0; i <= 30; i++) line.push([(i / 30) * (x - 0.9 * s), y - 0.55 * s + (big ? Math.sin(i / 5 + clock * 3) * 2 : 0)]);
      paintTrail(g, tr, line, 0.3 * s, WORLDS[0].a, WORLDS[0].b, clock);
    }
    if (big) {
      g.fillStyle = WORLDS[0].a;
      g.fillRect(0, y, w, 4);
      g.fillStyle = '#ffffff';
      g.fillRect(0, y + 1, w, 1.5);
    }
    g.translate(x, y);
    g.scale(s, -s);
    if (big) g.shadowColor = BIKES[bike].color;
    if (big && !lite) g.shadowBlur = 18 * r;
    paint(g, bike, big ? -clock * 9 : 0.3, 0);
  }
  // Vorschau: Das Motorrad rollt an, dann knallt es, immer wieder von vorn.
  function stageBlast(g, w, h, bike, i, big) {
    const s = big ? h / 8.5 : h / 9;
    const t = big ? ((clock - shownAt) % (BLAST_TIME + 0.9)) - 0.5 : [0.35, 0.5, 0.45, 0.5, 0.5, 0.2, 0.3, 0.8, 0.4][i];
    if (big) {
      g.fillStyle = WORLDS[0].a;
      g.fillRect(0, h * 0.8, w, 3);
    }
    g.translate(w / 2, h * (big ? 0.62 : 0.55));
    g.scale(s, -s);
    if (big && t < 0) {
      g.translate(t * 14, -h * 0.18 / s);
      paint(g, bike, -clock * 9, 0);
    } else paintBlast(g, i, t, WORLDS[0].a, WORLDS[0].b, 7, lite || opts.calm, 0);
  }
  function showGarage() {
    const own = garage[tab];
    const item = goods()[pick];
    for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', b.dataset.tab === tab);
    $('shop').innerHTML = goods().map((q, i) => `<button type="button" data-i="${i}" aria-pressed="${i === pick}"><canvas></canvas><span>${q.name}</span><small>` +
      (garage[active()] === i ? 'Aktiv' : own.includes(i) ? 'Gekauft' : GEM + num(q.price)) + '</small></button>').join('');
    document.querySelectorAll('#shop canvas').forEach((c, i) => stage(c, tab === 'bikes' ? i : garage.bike, tab === 'bikes' ? 0 : i, false));
    const buy = $('buy');
    const have = own.includes(pick);
    buy.disabled = have ? garage[active()] === pick : garage.gems < item.price;
    buy.innerHTML = have ? (garage[active()] === pick ? 'Ausgewählt' : 'Auswählen')
      : garage.gems < item.price ? `Es fehlen noch ${num(item.price - garage.gems)} ${GEM}` : `Kaufen für ${num(item.price)} ${GEM}`;
    showGems();
  }
  function spin() {
    if (!$('dGarage').open) return;
    stage($('show'), tab === 'bikes' ? pick : garage.bike, tab === 'bikes' ? garage.trail : pick, true);
    requestAnimationFrame(spin);
  }
  for (const b of [...document.querySelectorAll('.garage'), $('toGarage')]) {
    b.addEventListener('click', () => {
      $('dShop').close();
      pick = garage[active()];
      $('dGarage').showModal();
      showGarage();
      spin();
    });
  }
  for (const b of document.querySelectorAll('[data-tab]')) {
    b.addEventListener('click', () => {
      tab = b.dataset.tab;
      shownAt = clock;
      pick = garage[active()];
      showGarage();
    });
  }
  $('shop').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    pick = +b.dataset.i;
    shownAt = clock;
    showGarage();
    $('dGarage').scrollTo({ top: 0, behavior: 'smooth' }); // Vorschau und Kaufknopf zeigen
  });
  $('buy').addEventListener('click', () => {
    audio.unlock();
    if (!garage[tab].includes(pick)) {
      if (garage.gems < goods()[pick].price) return;
      garage.gems -= goods()[pick].price;
      garage[tab].push(pick);
      audio.star(2);
    }
    garage[active()] = pick;
    save('garage', garage);
    showGarage();
  });

  // ---- Shop: Punkte gegen Diamanten ----
  function showShop() {
    const all = Math.floor(garage.points / RATE);
    for (const e of document.querySelectorAll('.rate')) if (!e.textContent) e.textContent = `${RATE} Punkte = 1 Diamant`;
    $('deals').innerHTML = [1, 10, 50, 0].map((n) => {
      const k = n || all;
      const off = !k || k * RATE > garage.points;
      return `<button type="button" data-n="${k}" ${off ? 'disabled' : ''}><b>${GEM}${n ? n : 'Alles tauschen'}</b><span>${n || all ? num(k * RATE) + ' Punkte' + (n ? '' : ` für ${num(all)}`) : 'Noch zu wenig Punkte'}</span></button>`;
    }).join('');
    showGems();
  }
  for (const b of [...document.querySelectorAll('.shop'), $('toShop')]) {
    b.addEventListener('click', () => {
      $('dGarage').close();
      showShop();
      $('dShop').showModal();
    });
  }
  $('deals').addEventListener('click', (e) => {
    const n = +(e.target.closest('button')?.dataset.n || 0);
    if (!n || n * RATE > garage.points) return;
    audio.unlock();
    garage.points -= n * RATE;
    garage.gems += n;
    save('garage', garage);
    audio.star(1);
    showShop();
  });

  audio.set({ on: opts.sound });
  resize();
  home();
  requestAnimationFrame(frame);
  // Alle Welten vorab zeichnen, sonst stockt der Farbwechsel im Endlosmodus.
  if (lite) WORLDS.forEach((_, i) => setTimeout(() => scenery(i, W, H), 400 + i * 250));

  // ---- Games-Konto: eine Anmeldung für alle Spiele, siehe README im Repository Games ----
  if (konto) {
    $('konto').hidden = false;
    // Wechsel zwischen beiden Versionen, nur auf der Website
    $('version').hidden = false;
    $('version').textContent = lite ? 'Zur normalen Version' : 'Zur Version für alte Geräte';
    $('version').addEventListener('click', () => { location.href = location.pathname + (lite ? '' : '?leicht'); });
    $('konto').addEventListener('click', () => konto.oeffne());
    konto.spiel({
      id: 'neon-stunt',
      schluessel: STAND,
      beschreibe: (s) => {
        const n = Object.values(s.levels || {}).filter((p) => p === 100).length;
        const g = s.garage?.gems || 0;
        return `${n} Level geschafft, ${g.toLocaleString('de-DE')} ${g === 1 ? 'Diamant' : 'Diamanten'}`;
      },
      lohnt: (s) => Object.keys(s.levels || {}).length > 0 || s.best > 0 || s.garage?.gems > 0 || s.garage?.points > 0,
      beiAenderung: () => {
        const name = konto.angemeldet();
        $('konto').textContent = name || 'Anmelden';
        $('konto').setAttribute('aria-label', name ? 'Games-Konto: ' + name : 'Bei Games anmelden');
        // Läuft das Spiel jetzt woanders, kommt ein Fenster. Offene Dialoge lägen darüber.
        if (konto.ruht) {
          pause();
          for (const d of document.querySelectorAll('dialog[open]')) d.close();
        }
      },
    });
  }
  // Zugriff für den Browser-Test
  globalThis.__rider = { get sim() { return sim; }, get mode() { return mode; }, get quality() { return quality; }, get garage() { return garage; }, choose, start, showGems };
})();
