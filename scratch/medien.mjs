// Erzeugt Bilder und Klänge für die Scratch-Fassung im Browser (Playwright).
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const read = (p) => fs.readFileSync(new URL(p, import.meta.url));

function inPage() {
  const { WORLDS, sky, layer, alpha } = globalThis.RiderArt;
  const cv = (w, h, f) => {
    const c = document.createElement('canvas');
    c.width = w * 2;
    c.height = h * 2;
    const g = c.getContext('2d');
    g.scale(2, 2);
    f(g, w, h);
    return { png: c.toDataURL('image/png').split(',')[1], w, h };
  };
  const out = { stage: [], near: [], text: {} };
  const K = 640 / 1100;
  for (let i = 0; i < 4; i++) {
    out.stage.push(cv(480, 360, (g) => {
      g.drawImage(sky(i, 960, 720), 0, 0, 480, 360);
      g.drawImage(layer(i, false), -60, 70, 640, 620 * K);
      const f = g.createLinearGradient(0, 230, 0, 360);
      f.addColorStop(0, alpha(WORLDS[i].near, 0));
      f.addColorStop(1, WORLDS[i].near);
      g.fillStyle = f;
      g.fillRect(0, 230, 480, 130);
    }));
    // 640 breite Kachel mit 40 Überstand, damit am Rand keine Lücke entsteht
    out.near.push(cv(680, 340, (g) => {
      const l = layer(i, true);
      for (const o of [-640, 0, 640]) g.drawImage(l, o + 20, 0, 640, 620 * K);
      // Untere Kante läuft weich aus
      g.globalCompositeOperation = 'destination-out';
      const f = g.createLinearGradient(0, 250, 0, 340);
      f.addColorStop(0, 'rgba(0,0,0,0)');
      f.addColorStop(1, 'rgba(0,0,0,1)');
      g.fillStyle = f;
      g.fillRect(0, 250, 680, 90);
    }));
  }
  const text = (name, w, h, lines) => {
    out.text[name] = cv(w, h, (g) => {
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      for (const [s, y, size, color, glow, font = 'Exo'] of lines) {
        g.font = `${size}px ${font}`;
        if (glow) {
          g.shadowColor = glow;
          for (const b of [size * 0.5, size * 0.22]) {
            g.shadowBlur = b * 2;
            g.fillStyle = glow;
            g.fillText(s, w / 2, y);
          }
          g.shadowBlur = 0;
        }
        g.strokeStyle = 'rgba(5,4,20,.85)';
        g.lineWidth = Math.max(2, size * 0.12);
        g.strokeText(s, w / 2, y);
        g.fillStyle = color;
        g.fillText(s, w / 2, y);
      }
    });
  };
  const P = '#ff2f92';
  const C = '#1fe5ff';
  const G = '#12f04c';
  const soft = '#d9dcff';
  text('title', 440, 100, [['NEON STUNT', 50, 68, '#ffffff', P, 'Racing']]);
  text('help', 460, 34, [['Hold: gas  ·  Hold in the air: flip  ·  Let go: land', 17, 14, soft, null]]);
  text('LEVEL', 100, 44, [['LEVEL', 23, 28, '#ffffff', C]]);
  for (let i = 0; i < 10; i++) text('z' + i, 34, 44, [[String(i), 23, 30, '#ffffff', C]]);
  const box = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  // Meldungen stehen auf einer dunklen Karte, damit man sie über der Strecke gut lesen kann
  const card = (name, line, sub, color, size = 28) => {
    text(name, 420, 104, [[line, 40, size, '#ffffff', color], [sub, 78, 14, soft, null]]);
    const inner = out.text[name];
    const top = cv(420, 104, (g) => {
      box(g, 20, 4, 380, 96, 18);
      g.fillStyle = 'rgba(9,6,28,.82)';
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = color;
      g.stroke();
    });
    wait.push(Promise.all([load(top), load(inner)]).then(([u, v]) => { out.text[name] = cv(420, 104, (g) => { g.drawImage(u, 0, 0, 420, 104); g.drawImage(v, 0, 0, 420, 104); }); }));
  };
  const load = (p) => new Promise((ok) => { const m = new Image(); m.onload = () => ok(m); m.src = 'data:image/png;base64,' + p.png; });
  const wait = [];
  const again = 'Tap to try again';
  const msg = { roof: 'Landed on the roof', saw: 'Hit a saw', spikes: 'Hit the spikes', fell: 'Fell off the track', slow: 'Too slow!', fast: 'Too fast!', early: 'Left the balance too early' };
  for (const [k, s] of Object.entries(msg)) card(k, s, again, '#ff2014');
  card('unlocked', 'Level complete!', '+10 diamonds  ·  Next level unlocked  ·  Tap to ride on', G, 34);
  card('done', 'Level complete!', 'Tap for the next level', G, 34);
  card('all done', 'All levels complete!', 'You did it! Tap for the menu', G, 32);
  ['Perfect!', 'Flip!', 'Double flip!', 'Triple flip!'].forEach((s, i) => text('popup' + (i + 1), 220, 46, [[s, 23, 24 + i * 2, '#ffffff', i ? '#ffc21f' : G]]));
  const BIKES = ['ARROW', 'HORNET', 'BLADE', 'STINGRAY', 'TANK', 'SCARAB', 'COMET', 'PHANTOM'];
  const TRAILS = ['LIGHT BAND', 'DOUBLE BEAM', 'PEARLS', 'RAINBOW', 'LIGHTNING', 'AURORA'];
  const LANDS = [['NEON CITY', C], ['EMBER CANYON', '#ffb32e'], ['CRYSTAL CAVE', '#ff6fd8'], ['ORBIT', '#b98cff']];
  for (const s of [...BIKES, ...TRAILS]) text(s, 190, 34, [[s, 17, 20, '#ffffff', null]]);
  for (const [s, c] of LANDS) text(s, 340, 50, [[s, 25, 32, '#ffffff', c, 'Racing']]);
  // Knöpfe mit Schrift
  const button = (name, w, h, s, size, color, dim) => {
    out.text[name] = cv(w, h, (g) => {
      box(g, 1, 1, w - 2, h - 2, h / 2);
      g.fillStyle = color + '40';
      g.fill();
      box(g, 5, 5, w - 10, h - 10, h / 2 - 4);
      const f = g.createLinearGradient(0, 5, 0, h - 5);
      f.addColorStop(0, dim ? '#1c1840' : color);
      f.addColorStop(1, '#120b30');
      g.fillStyle = f;
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = dim ? '#6a6796' : '#ffffff';
      g.stroke();
      g.font = `${size}px Exo`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(5,4,20,.7)';
      g.strokeText(s, w / 2, h / 2 + 1);
      g.fillStyle = dim ? '#a5a3c9' : '#ffffff';
      g.fillText(s, w / 2, h / 2 + 1);
    });
  };
  button('PLAY', 160, 62, 'PLAY', 30, P);
  button('LEVELS', 112, 46, 'LEVELS', 18, '#1f8fe5');
  button('SHOP', 112, 46, 'SHOP', 18, '#8a4dff');
  button('CODE', 64, 34, 'CODE', 13, '#1f8fe5');
  button('BUY', 140, 44, 'BUY', 20, P);
  button('USE', 140, 44, 'SELECT', 20, '#1f8fe5');
  button('IN USE', 140, 44, 'SELECTED', 18, '#12a84c');
  button('NO', 140, 44, 'TOO EXPENSIVE', 13, '#3b3763', true);
  // Kacheln der Level-Übersicht: Farbe je Welt
  const tile = (name, s, color) => {
    out.text[name] = cv(50, 40, (g) => {
      box(g, 2, 2, 46, 36, 9);
      const f = g.createLinearGradient(0, 2, 0, 38);
      f.addColorStop(0, '#2b2160');
      f.addColorStop(1, '#0f0a2b');
      g.fillStyle = f;
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = color;
      g.stroke();
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#ffffff';
      g.font = '18px Exo';
      if (s) { g.fillText(s, 25, 21); return; }
      g.fillStyle = '#8d8ab8';
      box(g, 16, 18, 18, 13, 3);
      g.fill();
      g.strokeStyle = '#8d8ab8';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(25, 17, 5.5, Math.PI, 0);
      g.stroke();
    });
  };
  for (let i = 1; i <= 100; i++) tile('t' + i, String(i), LANDS[Math.floor((i - 1) / 25)][1]);
  tile('t0', '', '#4a4676');
  // Shop: zwei Tafeln; die Vorschau der Leuchtspur bleibt ein Fenster
  out.text.panels = cv(480, 360, (g) => {
    for (const [x, s, c] of [[12, 'BIKES', P], [248, 'TRAILS', C]]) {
      box(g, x, 62, 220, 252, 18);
      if (x > 100) g.roundRect(x + 38, 92, 144, 84, 10);
      g.fillStyle = 'rgba(9,6,28,.8)';
      g.fill('evenodd');
      box(g, x, 62, 220, 252, 18);
      g.lineWidth = 2.5;
      g.strokeStyle = c;
      g.stroke();
      box(g, x + 38, 92, 144, 84, 10);
      g.lineWidth = 1.5;
      g.strokeStyle = 'rgba(255,255,255,.25)';
      g.stroke();
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '15px Exo';
      g.fillStyle = c;
      g.fillText(s, x + 110, 78);
    }
    g.font = '32px Racing';
    g.fillStyle = '#ffffff';
    g.shadowColor = '#8a4dff';
    g.shadowBlur = 24;
    g.fillText('SHOP', 240, 32);
    g.fillText('SHOP', 240, 32);
  });
  return Promise.all(wait).then(() => out);
}

async function sounds() {
  const RATE = 22050;
  const wav = (buf, from, len) => {
    const d = buf.getChannelData(0);
    const n = Math.round(len * RATE);
    const a = new DataView(new ArrayBuffer(44 + n * 2));
    const str = (o, s) => [...s].forEach((c, i) => a.setUint8(o + i, c.charCodeAt(0)));
    str(0, 'RIFF'); a.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); a.setUint32(16, 16, true);
    a.setUint16(20, 1, true); a.setUint16(22, 1, true); a.setUint32(24, RATE, true); a.setUint32(28, RATE * 2, true);
    a.setUint16(32, 2, true); a.setUint16(34, 16, true); str(36, 'data'); a.setUint32(40, n * 2, true);
    const o = Math.round(from * RATE);
    let top = 0;
    for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(d[o + i]));
    for (let i = 0; i < n; i++) a.setInt16(44 + i * 2, (d[o + i] / Math.max(top, 0.01)) * 0.85 * 32767, true);
    let s = '';
    const u = new Uint8Array(a.buffer);
    for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
    return { wav: btoa(s), rate: RATE, count: n };
  };
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  const kit = (ac) => {
    const noise = ac.createBuffer(1, RATE, RATE);
    const nd = noise.getChannelData(0);
    for (let i = 0; i < RATE; i++) nd[i] = Math.random() * 2 - 1;
    return {
      tone(dest, t, type, f, len, vol, f2) {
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
      },
      hiss(dest, t, type, f, len, vol, f2) {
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
        s.start(t, (t * 7.3) % 0.4, len + 0.02);
      },
    };
  };
  // Dieselben Lieder wie im Web-Spiel, zweimal gespielt; der zweite Durchlauf wird zur Schleife.
  const SONGS = [
    { bpm: 122, root: 45, chords: [0, -4, 3, -2], scale: [0, 3, 7, 10, 12, 15], arp: 'square' },
    { bpm: 128, root: 40, chords: [0, 0, 3, 5], scale: [0, 3, 5, 7, 12, 10], arp: 'sawtooth' },
    { bpm: 116, root: 43, chords: [0, 5, -4, 3], scale: [0, 7, 12, 14, 15, 19], arp: 'triangle' },
    { bpm: 132, root: 42, chords: [0, -4, -2, 5], scale: [0, 7, 10, 12, 15, 19], arp: 'square' },
  ];
  const music = [];
  for (const song of SONGS) {
    const len = 60 / song.bpm / 4;
    const loop = len * 128;
    const ac = new OfflineAudioContext(1, Math.ceil(loop * 2 * RATE) + 10, RATE);
    const { tone, hiss } = kit(ac);
    const comp = ac.createDynamicsCompressor();
    comp.connect(ac.destination);
    const bus = ac.createGain();
    bus.gain.value = 0.5;
    bus.connect(comp);
    const echo = ac.createDelay(1);
    echo.delayTime.value = len * 3;
    const fb = ac.createGain();
    fb.gain.value = 0.35;
    echo.connect(fb).connect(echo);
    echo.connect(bus);
    for (let k = 0; k < 256; k++) {
      const step = k % 128;
      const t = k * len + 0.0001;
      const s = step % 16;
      const chord = song.root + song.chords[Math.floor(step / 32) % 4];
      if (s % 4 === 0) tone(bus, t, 'sine', 150, 0.24, 0.9, 42);
      if (s % 2) hiss(bus, t, 'highpass', 8000, 0.05, 0.09);
      if (s % 4 === 2) hiss(bus, t, 'highpass', 8000, 0.05, 0.2);
      if (s % 8 === 4) hiss(bus, t, 'bandpass', 1800, 0.17, 0.5);
      if (s % 4) tone(bus, t, 'sawtooth', hz(chord - 12), len * 0.9, 0.16, hz(chord - 12) * 0.98);
      const note = song.scale[(step * 5 + (step >> 3)) % 6];
      if (s % 2 === 0 || step >= 64) tone(bus, t, song.arp, hz(chord + 12 + note), len * 1.4, 0.075).connect(echo);
      if (step % 32 === 0) for (const n of [0, 7, song.scale[1]]) tone(bus, t, 'triangle', hz(chord + n), len * 30, 0.07);
    }
    music.push({ ...wav(await ac.startRendering(), loop, loop), secs: loop });
  }
  const fx = [];
  const make = async (len, f) => {
    const ac = new OfflineAudioContext(1, Math.ceil(len * RATE), RATE);
    f(kit(ac), ac.destination);
    fx.push(wav(await ac.startRendering(), 0, len));
  };
  await make(0.2, ({ hiss }, d) => hiss(d, 0, 'lowpass', 500, 0.12, 0.5));
  await make(0.5, ({ tone }, d) => { tone(d, 0, 'sine', 110, 0.45, 1, 34); tone(d, 0, 'triangle', hz(81), 0.4, 0.25); });
  await make(0.7, ({ tone, hiss }, d) => { hiss(d, 0, 'bandpass', 400, 0.65, 0.6, 5000); tone(d, 0, 'sawtooth', 90, 0.6, 0.18, 420); });
  await make(0.4, ({ hiss }, d) => hiss(d, 0, 'bandpass', 500, 0.35, 0.2, 1700));
  await make(0.5, ({ tone }, d) => [0, 7].forEach((k, i) => tone(d, i * 0.08, 'triangle', hz(76 + k), 0.3, 0.3)));
  await make(0.9, ({ tone, hiss }, d) => { hiss(d, 0, 'lowpass', 5000, 0.8, 0.9, 120); tone(d, 0, 'sawtooth', 190, 0.6, 0.35, 30); });
  await make(0.9, ({ tone }, d) => [0, 4, 7, 12].forEach((k, i) => tone(d, i * 0.1, 'triangle', hz(69 + k), 0.5, 0.25)));
  await make(0.35, ({ tone }, d) => [0, 5].forEach((k, i) => tone(d, i * 0.06, 'sine', hz(88 + k), 0.24, 0.35)));
  await make(0.7, ({ tone }, d) => [0, 4, 7, 12, 16].forEach((k, i) => tone(d, i * 0.06, 'triangle', hz(76 + k), 0.35, 0.25)));
  await make(0.25, ({ tone }, d) => { tone(d, 0, 'square', 150, 0.1, 0.2, 110); tone(d, 0.11, 'square', 120, 0.12, 0.2, 80); });
  return { music, fx };
}

export async function media() {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const font = (n, f) => `@font-face{font-family:${n};src:url(data:font/woff2;base64,${read('./schrift/' + f).toString('base64')})}`;
  await page.setContent(`<style>${font('Racing', 'racing-sans-one-latin-400-normal.woff2')}${font('Exo', 'exo-2-latin-800-italic.woff2')}</style>`);
  await page.evaluate(() => Promise.all([document.fonts.load('20px Racing'), document.fonts.load('20px Exo')]));
  const art = read('../src/art.js').toString().replace('globalThis.RiderArt = {', 'globalThis.RiderArt = { sky, layer,');
  await page.addScriptTag({ content: art });
  const g = await page.evaluate(inPage);
  const s = await page.evaluate(sounds);
  await browser.close();
  return { ...g, ...s };
}

// ---- Vektorbilder ----
const TAU = Math.PI * 2;
const f1 = (v) => Math.round(v * 10) / 10;
export function bikeSvg(b) {
  const M = 100;
  const W = 420;
  const H = 300;
  const X = (x) => f1(W / 2 + x * M);
  const Y = (y) => f1(H / 2 - (y - 0.62) * M); // Drehpunkt = Mitte des Bikes
  const poly = (p) => p.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ');
  const soft = (p) => {
    let d = '';
    for (let i = 0; i <= p.length; i++) {
      const a = p[i % p.length];
      const c = p[(i + 1) % p.length];
      const m = `${X((a[0] + c[0]) / 2)} ${Y((a[1] + c[1]) / 2)}`;
      d += i ? `Q${X(a[0])} ${Y(a[1])} ${m}` : `M${m}`;
    }
    return d + 'Z';
  };
  const wheel = (x) => {
    let s = `<circle cx="${X(x)}" cy="${Y(0.37)}" r="33" fill="${b.rim === 'disc' ? '#ffffff' : '#05050c'}" stroke="#ffffff" stroke-width="10"/>`;
    if (b.rim === 'ring') s += `<circle cx="${X(x)}" cy="${Y(0.37)}" r="17" fill="none" stroke="${b.color}" stroke-width="6"/>`;
    else if (b.rim === 'disc') s += `<circle cx="${X(x)}" cy="${Y(0.37)}" r="18" fill="${b.color}"/>`;
    else {
      const n = { star: 4, spoke: 3 }[b.rim] || 6;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const c = a + (b.rim === 'turbine' ? 0.8 : 0);
        s += `<line x1="${f1(X(x) + Math.cos(a) * 5)}" y1="${f1(Y(0.37) + Math.sin(a) * 5)}" x2="${f1(X(x) + Math.cos(c) * 28)}" y2="${f1(Y(0.37) + Math.sin(c) * 28)}" stroke="${b.color}" stroke-width="${b.rim === 'star' ? 10 : 6}" stroke-linecap="round"/>`;
      }
    }
    return s;
  };
  const shape = b.soft ? `<path d="${soft(b.body)}"` : `<polygon points="${poly(b.body)}"`;
  return { w: W, h: H, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs><radialGradient id="g"><stop offset="0" stop-color="${b.color}" stop-opacity="0.6"/><stop offset="1" stop-color="${b.color}" stop-opacity="0"/></radialGradient></defs>
<ellipse cx="${W / 2}" cy="${H / 2}" rx="205" ry="135" fill="url(#g)"/>
${wheel(-0.7)}${wheel(0.7)}
<g stroke="#a9aecb" stroke-width="8" stroke-linecap="round"><line x1="${X(-0.7)}" y1="${Y(0.37)}" x2="${X(-0.1)}" y2="${Y(0.56)}"/><line x1="${X(0.7)}" y1="${Y(0.37)}" x2="${X(0.55)}" y2="${Y(0.78)}"/></g>
${shape} fill="${b.hollow ? '#0c0e22' : b.color}" stroke="${b.hollow ? '#ffffff' : b.color}" stroke-width="5" stroke-linejoin="round"/>
${(b.dark || []).map((d) => `<polygon points="${poly(d)}" fill="#060714"/>`).join('')}
<polyline points="${poly(b.line)}" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
</svg>` };
}
const svg = (w, h, inner) => ({ w, h, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>` });
export function sawSvg() {
  const R = 100; // bei Größe 100 % ist der Radius 100
  const c = 125;
  let p = '';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    p += `${f1(c + Math.cos(a) * R)},${f1(c + Math.sin(a) * R)} ${f1(c + Math.cos(a - 0.05) * R * 0.82)},${f1(c + Math.sin(a - 0.05) * R * 0.82)} `;
  }
  let arms = '';
  for (let i = 0; i < 3; i++) arms += `<line x1="${c}" y1="${c}" x2="${f1(c + Math.cos((i / 3) * TAU) * 50)}" y2="${f1(c + Math.sin((i / 3) * TAU) * 50)}" stroke="#a30508" stroke-width="16"/>`;
  return svg(2 * c, 2 * c, `<defs><radialGradient id="g"><stop offset="0.7" stop-color="#ff2014" stop-opacity="0.45"/><stop offset="1" stop-color="#ff2014" stop-opacity="0.02"/></radialGradient></defs><circle cx="${c}" cy="${c}" r="${c - 1}" fill="url(#g)"/><polygon points="${p}" fill="#a30508" stroke="#ff2014" stroke-width="7" stroke-linejoin="round"/><circle cx="${c}" cy="${c}" r="52" fill="#2c0204"/>${arms}<circle cx="${c}" cy="${c}" r="16" fill="#ff2014"/>`);
}
export const wideSvg = () => svg(1200, 1200, '<rect x="0" y="0" width="1200" height="1200" fill="#07061a"/>');
export const sparkSvg = (color) => svg(20, 20, `<circle cx="10" cy="10" r="10" fill="${color}" fill-opacity="0.35"/><circle cx="10" cy="10" r="5" fill="#ffffff"/>`);
export function arrowSvg(dir, twice) {
  const one = (x) => `<polyline points="${x - 6 * dir},11 ${x + 6 * dir},22 ${x - 6 * dir},33" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
  return svg(48, 44, `<rect x="2" y="2" width="44" height="40" rx="10" fill="#120b30" stroke="#1fe5ff" stroke-width="3"/>${twice ? one(17) + one(31) : one(24)}`);
}
export const backSvg = () => svg(44, 36, '<rect x="2" y="2" width="40" height="32" rx="10" fill="#120b30" fill-opacity="0.9" stroke="#1fe5ff" stroke-width="2.5"/><path d="M20 10L12 18L20 26M12 18H32" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>');
// Bei Größe 100 % ist der Diamant 15 breit
export const gemSvg = () => svg(30, 28, `<defs><radialGradient id="g"><stop offset="0" stop-color="#ffc21f" stop-opacity="0.6"/><stop offset="1" stop-color="#ffc21f" stop-opacity="0"/></radialGradient></defs><ellipse cx="15" cy="14" rx="15" ry="14" fill="url(#g)"/><polygon points="9,6.5 21,6.5 25,12 15,24 5,12" fill="#ffc21f" stroke="#ffffff" stroke-width="1.4" stroke-linejoin="round"/><polygon points="9,6.5 12,12 5,12" fill="#ffe9a3"/><polygon points="12,12 18,12 15,24" fill="#ffdb6b"/><polygon points="21,6.5 25,12 18,12" fill="#e59a00"/>`);
export const soundSvg = (on) => svg(40, 34, `<rect x="2" y="2" width="36" height="30" rx="8" fill="#120b30" fill-opacity="0.85" stroke="#1fe5ff" stroke-width="2"/><polygon points="9,14 14,14 20,8 20,26 14,20 9,20" fill="#ffffff"/>${on ? '<path d="M24 12Q28 17 24 22M28 9Q34 17 28 25" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>' : '<path d="M25 13L32 21M32 13L25 21" stroke="#ff2014" stroke-width="3" stroke-linecap="round"/>'}`);
