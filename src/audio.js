// Musik und Klänge, komplett erzeugt. Je höher der Multiplikator, desto mehr Spuren.
(() => {
  const SONGS = [
    { bpm: 122, root: 45, chords: [0, -4, 3, -2], scale: [0, 3, 7, 10, 12, 15], arp: 'square' },
    { bpm: 128, root: 40, chords: [0, 0, 3, 5], scale: [0, 3, 5, 7, 12, 10], arp: 'sawtooth' },
    { bpm: 116, root: 43, chords: [0, 5, -4, 3], scale: [0, 7, 12, 14, 15, 19], arp: 'triangle' },
    { bpm: 132, root: 42, chords: [0, -4, -2, 5], scale: [0, 7, 10, 12, 15, 19], arp: 'square' },
  ];
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  let ac = null;
  let out;
  let music;
  let filter;
  let sfx;
  let echo;
  let noise;
  let engine;
  let step = 0;
  let next = 0;
  let song = SONGS[0];
  let level = 1;
  let on = true;
  let muffled = false;
  let beatAt = 0;

  function build() {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    out = ac.createDynamicsCompressor();
    out.connect(ac.destination);
    filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 16000;
    music = ac.createGain();
    music.gain.value = 0.5;
    music.connect(filter).connect(out);
    sfx = ac.createGain();
    sfx.gain.value = 0.6;
    sfx.connect(out);
    echo = ac.createDelay(1);
    const fb = ac.createGain();
    fb.gain.value = 0.35;
    echo.connect(fb).connect(echo);
    echo.connect(music);
    const len = ac.sampleRate;
    noise = ac.createBuffer(1, len, len);
    const d = noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // Motor
    const o = ac.createOscillator();
    const lp = ac.createBiquadFilter();
    const g = ac.createGain();
    o.type = 'sawtooth';
    lp.type = 'lowpass';
    lp.frequency.value = 300;
    g.gain.value = 0;
    o.connect(lp).connect(g).connect(sfx);
    o.start();
    engine = { o, lp, g };
    next = ac.currentTime + 0.05;
    setInterval(tick, 30);
  }
  // Muss aus einer Berührung heraus laufen, sonst bleibt iOS stumm.
  function unlock() {
    if (!on) return;
    if (!ac) build();
    if (ac && ac.state !== 'running') ac.resume().catch(() => {});
  }

  function tone(dest, t, type, f, len, vol, f2) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + len + 0.02);
    return g;
  }
  function hiss(dest, t, type, f, len, vol, f2) {
    const s = ac.createBufferSource();
    const b = ac.createBiquadFilter();
    const g = ac.createGain();
    s.buffer = noise;
    b.type = type;
    b.frequency.setValueAtTime(f, t);
    if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + len);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(b).connect(g).connect(dest);
    s.start(t, Math.random() * 0.5, len + 0.02);
  }

  function tick() {
    if (!ac || ac.state !== 'running' || !on) return;
    if (next < ac.currentTime - 0.3) next = ac.currentTime + 0.05;
    const len = 60 / song.bpm / 4;
    echo.delayTime.value = len * 3;
    while (next < ac.currentTime + 0.12) {
      const s = step % 16;
      const chord = song.root + song.chords[Math.floor(step / 32) % 4];
      const t = next;
      if (s % 4 === 0) {
        tone(music, t, 'sine', 150, 0.24, 0.9, 42);
        beatAt = t;
      }
      if (s % 4 === 2 || (level > 2 && s % 2)) hiss(music, t, 'highpass', 8000, 0.05, s % 4 === 2 ? 0.2 : 0.09);
      if (level > 1 && s % 8 === 4) hiss(music, t, 'bandpass', 1800, 0.17, 0.5);
      if (s % 4 !== 0) tone(music, t, 'sawtooth', hz(chord - 12), len * 0.9, 0.16, hz(chord - 12) * 0.98);
      const note = song.scale[(step * 5 + (step >> 3)) % 6];
      if (s % 2 === 0 || level > 3) {
        const g = tone(music, t, song.arp, hz(chord + 12 + note), len * 1.4, 0.05 + level * 0.008);
        g.connect(echo);
      }
      if (level > 4 && s % 4 === 0) tone(music, t, 'square', hz(chord + 24 + song.scale[(step >> 2) % 6]), len * 3, 0.05);
      if (step % 32 === 0) for (const n of [0, 7, song.scale[1]]) tone(music, t, 'triangle', hz(chord + n), len * 30, 0.07);
      step++;
      next += len;
    }
  }

  const play = (f) => {
    if (ac && on && ac.state === 'running') f(ac.currentTime);
  };
  globalThis.RiderAudio = {
    unlock,
    // Schlag der Musik, 1 direkt auf dem Schlag, dann abklingend
    beat() {
      if (!ac || !on || ac.state !== 'running') return 0.5 + 0.5 * Math.sin(performance.now() / 260);
      const d = ac.currentTime - beatAt;
      return d < 0 ? 0 : Math.max(0, 1 - d * 2.6);
    },
    set(o) {
      if (o.world !== undefined) song = SONGS[o.world];
      if (o.level !== undefined) level = o.level;
      if (o.on !== undefined) {
        on = o.on;
        if (ac) on ? ac.resume() : ac.suspend();
      }
      if (o.muffled !== undefined && o.muffled !== muffled) {
        muffled = o.muffled;
        if (ac) filter.frequency.setTargetAtTime(muffled ? 320 : 16000, ac.currentTime, muffled ? 0.05 : 0.15);
      }
    },
    sleep(yes) {
      if (ac && on) yes ? ac.suspend() : ac.resume();
    },
    motor(v, hold) {
      if (!ac) return;
      const t = ac.currentTime;
      engine.o.frequency.setTargetAtTime(48 + v * 5 + (hold ? 14 : 0), t, 0.05);
      engine.lp.frequency.setTargetAtTime(180 + v * 28 + (hold ? 350 : 0), t, 0.05);
      engine.g.gain.setTargetAtTime(v < 0.1 ? 0 : hold ? 0.11 : 0.05, t, 0.06);
    },
    flip: (n) => play((t) => {
      const f = hz(song.root + 24 + [0, 3, 7, 12, 15, 19][Math.min(5, n)]);
      tone(sfx, t, 'triangle', f, 0.3, 0.4);
      tone(sfx, t + 0.05, 'square', f * 2, 0.2, 0.08);
    }),
    land: (perfect) => play((t) => {
      if (perfect) {
        tone(sfx, t, 'sine', 110, 0.45, 1, 34);
        tone(sfx, t, 'triangle', hz(song.root + 36), 0.4, 0.2);
      } else hiss(sfx, t, 'lowpass', 500, 0.12, 0.5);
    }),
    crash: () => play((t) => {
      hiss(sfx, t, 'lowpass', 5000, 0.8, 0.9, 120);
      tone(sfx, t, 'sawtooth', 190, 0.6, 0.35, 30);
    }),
    boost: () => play((t) => {
      hiss(sfx, t, 'bandpass', 400, 0.7, 0.6, 5000);
      tone(sfx, t, 'sawtooth', 90, 0.6, 0.18, 420);
    }),
    gem: (n) => play((t) => tone(sfx, t, 'triangle', hz(81 + [0, 2, 4, 7, 9][n % 5]), 0.18, 0.22)),
    flap: () => play((t) => hiss(sfx, t, 'bandpass', 500, 0.35, 0.2, 1700)),
    clack: () => play((t) => tone(sfx, t, 'square', 240, 0.07, 0.14, 90)),
    crack: () => play((t) => hiss(sfx, t, 'highpass', 2500, 0.15, 0.2)),
    star: (n) => play((t) => [0, 4, 7].forEach((k, i) => tone(sfx, t + i * 0.07, 'triangle', hz(69 + n * 5 + k), 0.4, 0.25))),
  };
})();
