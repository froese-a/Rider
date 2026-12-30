// Bikes, Leuchtspuren und Explosionen. Alles ist reine Optik, das Fahrverhalten bleibt gleich.
// Koordinaten: Fahrtrichtung rechts, y nach oben, Räder bei x = ±0.7.
(() => {
  const TAU = Math.PI * 2;
  const BIKES = [
    { name: 'Pfeil', price: 0, color: '#ff2f92', rim: 'ring',
      body: [[-1.15, 1], [-0.5, 0.72], [-0.15, 0.48], [0.35, 0.43], [1.12, 0.6], [0.85, 0.86], [0.35, 1.06], [-0.05, 0.86], [-0.5, 0.92]],
      line: [[-1.15, 1], [-0.45, 0.82], [0, 0.7], [0.45, 0.66], [1.12, 0.6]] },
    { name: 'Hornisse', price: 150, color: '#ffc21f', rim: 'spoke',
      body: [[-1.1, 1.18], [-0.78, 0.8], [-0.3, 0.7], [-0.2, 0.42], [0.3, 0.38], [0.5, 0.62], [1.12, 0.52], [0.96, 0.82], [0.56, 1.1], [0.25, 1.12], [0.05, 0.92], [-0.35, 0.94]],
      line: [[-1.1, 1.18], [-0.62, 0.86], [0.1, 0.78], [0.5, 0.86], [0.96, 0.82]],
      dark: [[[-0.5, 0.9], [-0.36, 0.72], [-0.24, 0.7], [-0.36, 0.93]], [[-0.12, 0.9], [0, 0.5], [0.13, 0.48], [0.04, 0.9]]] },
    { name: 'Klinge', price: 300, color: '#3ea6ff', rim: 'disc',
      body: [[-1.35, 0.9], [-0.25, 0.6], [-0.05, 0.4], [0.42, 0.4], [1.38, 0.5], [0.6, 0.94], [0.12, 1.02], [-0.3, 0.84]],
      line: [[-1.35, 0.9], [-0.1, 0.72], [1.38, 0.5]],
      dark: [[[0.2, 0.93], [0.52, 0.86], [0.76, 0.75], [0.3, 0.8]]] },
    { name: 'Rochen', price: 500, color: '#9d6bff', rim: 'turbine', soft: true,
      body: [[-1.45, 0.72], [-0.6, 1.02], [0.1, 1.16], [0.85, 0.96], [1.3, 0.55], [0.6, 0.5], [0.1, 0.28], [-0.4, 0.5]],
      line: [[-1.2, 0.78], [-0.4, 0.84], [0.4, 0.8], [1.08, 0.62]] },
    { name: 'Panzer', price: 800, color: '#ff5a36', rim: 'star',
      body: [[-1.14, 0.7], [-1.06, 1.1], [-0.45, 1.14], [-0.3, 0.97], [0.1, 0.97], [0.3, 1.14], [0.86, 1.04], [1.16, 0.72], [0.52, 0.52], [0.4, 0.28], [-0.4, 0.28], [-0.5, 0.56]],
      line: [[-1.1, 0.86], [-0.3, 0.82], [0.3, 0.82], [1.06, 0.82]],
      dark: [[[-0.3, 0.7], [0.3, 0.7], [0.24, 0.4], [-0.24, 0.4]]] },
    { name: 'Skarabäus', price: 1200, color: '#1fd98a', rim: 'ring', soft: true,
      body: [[-1.15, 0.55], [-0.95, 1.05], [-0.2, 1.32], [0.5, 1.18], [1, 0.8], [1.3, 0.4], [0.4, 0.4], [-0.4, 0.34]],
      line: [[-0.95, 0.74], [-0.2, 0.7], [0.5, 0.74], [1.02, 0.58]],
      dark: [[[-0.32, 1.14], [-0.24, 1.18], [-0.12, 0.72], [-0.22, 0.72]]] },
    { name: 'Komet', price: 1700, color: '#ff8a1f', rim: 'turbine',
      body: [[-1.42, 1.16], [-0.8, 0.9], [-1.28, 0.82], [-0.62, 0.68], [-0.2, 0.42], [0.4, 0.38], [1.02, 0.52], [1.18, 0.74], [0.6, 1.04], [0.2, 1.1], [-0.1, 0.92], [-0.5, 0.95]],
      line: [[-1.42, 1.16], [-0.5, 0.82], [0.2, 0.76], [1.18, 0.74]],
      dark: [[[0.28, 1], [0.6, 0.94], [0.9, 0.8], [0.4, 0.84]]] },
    { name: 'Phantom', price: 2400, color: '#ffffff', rim: 'spoke', hollow: true,
      body: [[-1.25, 1.18], [-0.6, 0.82], [-0.25, 0.8], [-0.1, 0.5], [0.45, 0.34], [1.24, 0.62], [1, 0.72], [0.7, 1.12], [0.3, 1], [0, 1.08], [-0.45, 0.96]],
      line: [[-0.6, 0.82], [0.1, 0.72], [0.6, 0.78], [1, 0.72]] },
  ];
  const TRAILS = [
    { name: 'Lichtband', price: 0 },
    { name: 'Doppelstrahl', price: 100 },
    { name: 'Perlen', price: 200 },
    { name: 'Regenbogen', price: 350 },
    { name: 'Blitz', price: 550 },
    { name: 'Nordlicht', price: 800 },
  ];

  function path(g, pts, soft) {
    g.beginPath();
    const n = pts.length;
    if (!soft) pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    else {
      for (let i = 0; i <= n; i++) {
        const p = pts[i % n];
        const q = pts[(i + 1) % n];
        const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        if (i) g.quadraticCurveTo(p[0], p[1], m[0], m[1]);
        else g.moveTo(m[0], m[1]);
      }
    }
    g.closePath();
  }
  function wheel(g, x, rim, color, turn) {
    g.save();
    g.translate(x, 0.37);
    g.beginPath();
    g.arc(0, 0, 0.33, 0, TAU);
    g.fillStyle = rim === 'disc' ? '#ffffff' : '#05050c';
    g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 0.1;
    g.stroke();
    g.rotate(turn);
    g.strokeStyle = g.fillStyle = color;
    g.lineWidth = 0.055;
    g.beginPath();
    if (rim === 'ring') {
      g.arc(0, 0, 0.17, 0.4, TAU - 0.9);
      g.stroke();
    } else if (rim === 'disc') {
      g.arc(0, 0, 0.2, 0, Math.PI);
      g.fill();
    } else {
      const n = rim === 'star' ? 4 : rim === 'spoke' ? 3 : 6;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const b = a + (rim === 'turbine' ? 0.8 : 0);
        g.moveTo(Math.cos(a) * 0.05, Math.sin(a) * 0.05);
        g.lineTo(Math.cos(b) * 0.28, Math.sin(b) * 0.28);
      }
      g.lineWidth = rim === 'star' ? 0.1 : 0.055;
      g.stroke();
    }
    g.restore();
  }
  // g ist bereits auf Meter skaliert, y zeigt nach oben.
  function paint(g, i, turn = 0, q = 0) {
    const b = BIKES[i] || BIKES[0];
    g.save();
    g.lineCap = g.lineJoin = 'round';
    wheel(g, -0.7, b.rim, b.color, turn);
    wheel(g, 0.7, b.rim, b.color, turn);
    g.strokeStyle = '#a9aecb';
    g.lineWidth = 0.08;
    g.beginPath();
    g.moveTo(-0.7, 0.37);
    g.lineTo(-0.1, 0.56 + q);
    g.moveTo(0.7, 0.37);
    g.lineTo(0.55, 0.78 + q);
    g.stroke();
    g.translate(0, q);
    path(g, b.body, b.soft);
    if (b.hollow) g.fillStyle = 'rgba(12,14,34,.9)';
    else {
      const f = g.createLinearGradient(0, 1.2, 0, 0.3);
      f.addColorStop(0, b.color);
      f.addColorStop(1, b.color + 'b0');
      g.fillStyle = f;
    }
    g.fill();
    if (b.hollow) {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 0.05;
      g.stroke();
    }
    for (const d of b.dark || []) {
      path(g, d);
      g.fillStyle = 'rgba(6,7,20,.85)';
      g.fill();
    }
    g.beginPath();
    b.line.forEach(([x, y], n) => (n ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.strokeStyle = '#ffffff';
    g.lineWidth = 0.065;
    g.stroke();
    g.restore();
  }
  // Zeichnet eine Spur durch Bildpunkte pts (alt nach neu). w = Breite, clock = Zeit
  function trail(g, i, pts, w, color, second, clock) {
    const n = pts.length;
    g.lineCap = 'round';
    for (let k = 1; k < n; k++) {
      const u = k / n;
      const [x0, y0] = pts[k - 1];
      const [x1, y1] = pts[k];
      g.globalAlpha = u * 0.8;
      const seg = (dx0, dy0, dx1, dy1, c, lw) => {
        g.beginPath();
        g.moveTo(x0 + dx0, y0 + dy0);
        g.lineTo(x1 + dx1, y1 + dy1);
        g.strokeStyle = c;
        g.lineWidth = lw;
        g.stroke();
      };
      if (i === 1) {
        const o = w * 0.9;
        seg(0, -o, 0, -o, color, w * 0.4 * u);
        seg(0, o, 0, o, second, w * 0.4 * u);
      } else if (i === 2) {
        if (k % 2) continue;
        g.beginPath();
        g.arc(x1, y1, w * u * 0.65, 0, TAU);
        g.fillStyle = k % 4 ? color : '#ffffff';
        g.fill();
      } else if (i === 3) seg(0, 0, 0, 0, `hsl(${(k * 14 + clock * 260) % 360} 100% 62%)`, w * 1.3 * u);
      else if (i === 4) {
        const z = (q) => Math.sin(q * 12.99 + Math.floor(clock * 24) * 7.3) * w * 1.5 * (1 - q / n);
        seg(0, z(k - 1), 0, z(k), k % 3 ? color : '#ffffff', w * 0.5);
      } else if (i === 5) {
        const h = w * (3 + Math.sin(k * 0.5 + clock * 7) * 1.4) * u;
        g.globalAlpha = u * 0.4;
        seg(0, -h / 2, 0, -h / 2, k % 2 ? color : second, h);
        g.globalAlpha = u;
        seg(0, 0, 0, 0, '#ffffff', w * 0.3);
      } else seg(0, 0, 0, 0, color, w * u);
    }
    g.globalAlpha = 1;
  }
  // ---- Explosionen beim Sturz ----
  // Jede ist allein durch die Zeit t (Sekunden seit dem Sturz) bestimmt. So läuft dieselbe
  // im Spiel und als Vorschau in der Garage. "sound" wählt den Klang in audio.js.
  const BLASTS = [
    { name: 'Funken', price: 0 },
    { name: 'Konfetti', price: 100, sound: 'pop' },
    { name: 'Feuerball', price: 200, sound: 'boom' },
    { name: 'Pixel', price: 300, sound: 'chip' },
    { name: 'Splitter', price: 450, sound: 'glass' },
    { name: 'Feuerwerk', price: 600, sound: 'rocket' },
    { name: 'Blitzschlag', price: 850, sound: 'zap' },
    { name: 'Schwarzes Loch', price: 1200, sound: 'hole' },
    { name: 'Supernova', price: 1800, sound: 'nova' },
  ];
  const BLAST_TIME = 2.2;
  // g ist auf Meter skaliert, y zeigt nach oben, 0/0 ist die Unfallstelle.
  // color, second = Farben der Welt, few = weniger Teile, wind = Fahrt nach rechts beim Sturz
  function blast(g, i, t, color, second, seed = 1, few = false, wind = 0) {
    if (t < 0 || t > BLAST_TIME) return;
    const r = (n) => {
      const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const out = (k, speed = 3) => 1 - Math.exp(-speed * k); // schnell los, dann ausrollen
    const fade = (from, to) => Math.max(0, Math.min(1, (to - t) / (to - from)));
    const count = (n) => (few ? Math.ceil(n / 3) : n);
    const show = (a) => { g.globalAlpha = Math.max(0, Math.min(1, a)); };
    const disc = (x, y, s, c) => {
      if (s <= 0) return;
      g.beginPath();
      g.arc(x, y, s, 0, TAU);
      g.fillStyle = c;
      g.fill();
    };
    const ring = (s, w, c, x = 0, y = 0) => {
      if (s <= 0 || w <= 0) return;
      g.beginPath();
      g.arc(x, y, s, 0, TAU);
      g.strokeStyle = c;
      g.lineWidth = w;
      g.stroke();
    };
    const dash = (x0, y0, x1, y1, w, c) => {
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.strokeStyle = c;
      g.lineWidth = w;
      g.stroke();
    };
    const poly = (x, y, s, turn, n, c, flat = 1) => {
      g.beginPath();
      for (let k = 0; k < n; k++) {
        const a = turn + (k / n) * TAU;
        g[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * s, y + Math.sin(a) * s * flat);
      }
      g.closePath();
      g.fillStyle = c;
      g.fill();
    };
    g.save();
    g.lineCap = g.lineJoin = 'round';
    const drift = wind * 0.12 * out(t, 2);
    if (i !== 7) g.translate(drift, 0);
    if (i === 1) {
      // Konfetti: hoch hinaus, dann flattert es herunter
      const colors = ['#ff4f9a', '#ffd23f', '#3fe0ff', '#7dff6a', '#b98cff', '#ffffff'];
      show(fade(1.5, 2.2));
      for (let k = 0; k < count(80); k++) {
        const a = Math.PI / 2 + (r(k) - 0.5) * 2.8;
        const d = (2 + r(k + 200) * 6) * out(t, 3.5);
        const x = Math.cos(a) * d + Math.sin(t * 5 + k) * 0.25;
        const y = Math.sin(a) * d - 1.3 * t * t;
        poly(x, y, 0.16 + r(k + 90) * 0.12, k + t * 3, 4, colors[k % 6], Math.cos(t * (6 + r(k) * 8) + k));
      }
      ring(4 * out(t, 5), 0.25 * fade(0, 0.5), '#ffffff');
    } else if (i === 2) {
      // Feuerball: Glut quillt auf und wird zu Rauch
      for (let k = 0; k < count(34); k++) {
        const late = r(k + 50) * 0.22;
        const q = t - late;
        if (q < 0) continue;
        const a = r(k) * TAU;
        const d = (0.5 + r(k + 100) * 2.6) * out(q, 4);
        const heat = 1 - q / (0.7 + r(k + 30) * 0.9);
        const s = (0.5 + r(k + 60) * 0.7) * out(q, 7) * (0.8 + q * 0.5);
        show(heat > 0 ? 0.5 + heat * 0.5 : 0.5 * fade(1.1, 2.1));
        disc(Math.cos(a) * d, Math.sin(a) * d * 0.8 + q * q * 0.9 + q, s, heat > 0.72 ? '#fff6c8' : heat > 0.45 ? '#ffc02e' : heat > 0.18 ? '#ff7a1a' : heat > 0 ? '#c8321a' : '#2b2233');
      }
      show(fade(0.5, 1.4));
      for (let k = 0; k < count(26); k++) {
        const a = r(k + 300) * TAU;
        const d = (3 + r(k + 330) * 5) * out(t, 2.6);
        disc(Math.cos(a) * d, Math.sin(a) * d - 2 * t * t, 0.09, k % 3 ? '#ffc02e' : '#ffffff');
      }
      show(1);
      ring(6 * out(t, 5), 0.4 * fade(0, 0.55), '#ff9a3a');
    } else if (i === 3) {
      // Pixel: springt in Rastern auseinander
      const grid = 0.32;
      show(1);
      for (let k = 0; k < count(90); k++) {
        const end = 0.8 + r(k + 40) * 1.3;
        if (t > end) continue;
        const a = r(k) * TAU;
        const d = (0.6 + r(k + 100) * 6) * out(t, 3);
        const x = Math.round((Math.cos(a) * d) / grid) * grid;
        const y = Math.round((Math.sin(a) * d - 1.6 * t * t) / grid) * grid;
        const s = grid * (k % 4 ? 1 : 2) * (t > end - 0.25 ? 0.5 : 1);
        g.fillStyle = [color, second, '#ffffff', color][k % 4];
        g.fillRect(x - s / 2, y - s / 2, s * 0.9, s * 0.9);
      }
      const q = Math.round((5 * out(t, 5)) / grid) * grid;
      show(fade(0, 0.5));
      g.strokeStyle = '#ffffff';
      g.lineWidth = grid / 2;
      g.strokeRect(-q, -q, q * 2, q * 2);
    } else if (i === 4) {
      // Splitter: spitze Dreiecke aus Glas
      for (let k = 0; k < count(38); k++) {
        const a = (k / count(38)) * TAU + r(k) * 0.4;
        const d = (1 + r(k + 100) * 6) * out(t, 3.2);
        const s = (0.35 + r(k + 60) * 0.75) * fade(0.9, 2.1);
        const x = Math.cos(a) * d;
        const y = Math.sin(a) * d - 1.5 * t * t;
        const turn = a + t * (r(k + 20) - 0.5) * 9;
        show(0.45);
        poly(x, y, s, turn, 3, k % 3 ? color : second, 0.8);
        show(fade(1.2, 2.1));
        g.strokeStyle = k % 4 ? '#ffffff' : second;
        g.lineWidth = 0.06;
        g.stroke();
      }
      for (let k = 0; k < 3; k++) {
        const q = t - k * 0.1;
        if (q < 0) continue;
        show(1 - q / 0.7);
        g.beginPath();
        for (let n = 0; n < 4; n++) {
          const a = Math.PI / 2 + (n / 3) * TAU + k * 0.35;
          g[n ? 'lineTo' : 'moveTo'](Math.cos(a) * 6 * out(q, 4), Math.sin(a) * 6 * out(q, 4));
        }
        g.strokeStyle = k % 2 ? second : color;
        g.lineWidth = 0.16;
        g.stroke();
      }
    } else if (i === 5) {
      // Feuerwerk: fünf Kugeln nacheinander
      const colors = ['#ffd23f', '#ff4f9a', '#3fe0ff', '#7dff6a', '#ffffff'];
      for (let n = 0; n < 5; n++) {
        const q = t - n * 0.24;
        if (q < 0) continue;
        const cx = n ? (r(n * 9) - 0.5) * 7 : 0;
        const cy = n ? 1.2 + r(n * 9 + 1) * 4 : 0;
        if (n && q < 0.2) {
          show(1);
          dash(cx * (q / 0.2) * 0.7, cy * (q / 0.2) * 0.7, cx * (q / 0.2), cy * (q / 0.2), 0.12, '#ffffff');
          continue;
        }
        const v = n ? q - 0.2 : q;
        const rays = few ? 10 : 22;
        show(1 - v / 1.1);
        for (let k = 0; k < rays; k++) {
          const a = (k / rays) * TAU + n;
          const far = (k % 2 ? 3 : 2) * (n ? 0.9 : 1.3);
          const at = far * out(v, 4);
          const tail = far * out(Math.max(0, v - 0.13), 4);
          const sink = v * v * 1.1;
          const c = k % 2 ? colors[n] : colors[(n + 2) % 5];
          dash(cx + Math.cos(a) * tail, cy + Math.sin(a) * tail - sink, cx + Math.cos(a) * at, cy + Math.sin(a) * at - sink, 0.1, c);
          disc(cx + Math.cos(a) * at, cy + Math.sin(a) * at - sink, 0.1, '#ffffff');
        }
      }
    } else if (i === 6) {
      // Blitzschlag: einer von oben, danach zucken Blitze nach allen Seiten
      const bolt = (x0, y0, x1, y1, w, n) => {
        const beat = Math.floor(t * 18);
        const len = Math.hypot(x1 - x0, y1 - y0);
        for (const [lw, c] of [[w * 2.6, color], [w, '#ffffff']]) {
          g.beginPath();
          for (let k = 0; k <= 9; k++) {
            const off = k % 9 ? (r(n * 31 + k + beat * 7) - 0.5) * len * 0.2 : 0;
            g[k ? 'lineTo' : 'moveTo'](x0 + ((x1 - x0) * k) / 9 - ((y1 - y0) / len) * off, y0 + ((y1 - y0) * k) / 9 + ((x1 - x0) / len) * off);
          }
          g.strokeStyle = c;
          g.lineWidth = lw;
          g.stroke();
        }
      };
      if (t < 0.55) {
        show(fade(0.25, 0.55));
        bolt((r(3) - 0.5) * 4, 16, 0, 0, 0.2, 99);
      }
      const n = few ? 4 : 9;
      for (let k = 0; k < n; k++) {
        const born = 0.08 + r(k + 5) * 0.6;
        const q = t - born;
        if (q < 0 || q > 0.7) continue;
        const a = (k / n) * TAU + r(k);
        const d = 2.5 + r(k + 70) * 3.5;
        show(1 - q / 0.7);
        bolt(0, 0, Math.cos(a) * d, Math.sin(a) * d, 0.08, k);
      }
      show(fade(0.3, 1.3));
      for (let k = 0; k < count(30); k++) {
        const a = r(k + 400) * TAU;
        const d = (1 + r(k + 430) * 5) * out(t, 3);
        disc(Math.cos(a) * d, Math.sin(a) * d - 2 * t * t, 0.07, k % 2 ? second : '#ffffff');
      }
      show(fade(0.2, 1.1));
      disc(0, 0, 0.7 * fade(0, 1.1), '#ffffff');
      show(1);
      ring(5 * out(t, 5), 0.3 * fade(0, 0.6), color);
    } else if (i === 7) {
      // Schwarzes Loch: saugt alles ein, fällt zusammen und stößt eine Welle aus
      const hole = t < 1.25 ? 1.25 * out(t, 6) : Math.max(0, 1.25 * (1 - (t - 1.25) / 0.12));
      if (t < 1.4) {
        for (let k = 0; k < count(70); k++) {
          const p = (t * (0.7 + r(k) * 0.7) + r(k + 100)) % 1;
          const d = hole + (1 - p) ** 1.5 * 6;
          const a = r(k + 200) * TAU + p * 5 + t * 2;
          show(p * 1.2 * Math.min(1, t * 6));
          const b = a - 0.35;
          dash(Math.cos(b) * (d + 0.35), Math.sin(b) * (d + 0.35) * 0.72, Math.cos(a) * d, Math.sin(a) * d * 0.72, 0.09, k % 3 ? color : k % 2 ? second : '#ffffff');
        }
        show(1);
        disc(0, 0, hole, '#000000');
        ring(hole, 0.16, '#ffffff');
        g.save();
        g.rotate(0.3);
        g.scale(1, 0.26);
        ring(hole * 1.9, 0.3, second);
        ring(hole * 2.4, 0.18, color);
        g.restore();
      }
      const q = t - 1.3;
      if (q > 0) {
        show(1 - q / 0.9);
        disc(0, 0, 1.6 * (1 - Math.min(1, q / 0.3)), '#ffffff');
        ring(8 * out(q, 4), 0.5 * (1 - q / 0.9), '#ffffff');
        ring(6 * out(q, 4), 0.35 * (1 - q / 0.9), second);
        for (let k = 0; k < count(36); k++) {
          const a = (k / count(36)) * TAU;
          const d = (3 + r(k) * 5) * out(q, 4);
          dash(Math.cos(a) * d * 0.8, Math.sin(a) * d * 0.8, Math.cos(a) * d, Math.sin(a) * d, 0.1, k % 2 ? color : '#ffffff');
        }
      }
    } else if (i === 8) {
      // Supernova: Stern bläht sich auf, Strahlen und Ringe in allen Farben
      const hue = (n) => `hsl(${(n * 360 + t * 160) % 360} 100% 65%)`;
      const swell = t < 0.25 ? 0.5 + t * 6 : 2 * Math.exp(-(t - 0.25) * 2.2);
      const rays = few ? 10 : 26;
      for (let k = 0; k < rays; k++) {
        const a = (k / rays) * TAU + t * 0.35;
        const d = (4 + r(k) * 6) * out(Math.max(0, t - 0.15), 4);
        if (d < 0.05) continue;
        show(0.75 * fade(0.4, 1.7));
        const w = 0.05 + r(k + 9) * 0.05;
        g.beginPath();
        g.moveTo(Math.cos(a - w) * swell * 0.6, Math.sin(a - w) * swell * 0.6);
        g.lineTo(Math.cos(a) * d, Math.sin(a) * d);
        g.lineTo(Math.cos(a + w) * swell * 0.6, Math.sin(a + w) * swell * 0.6);
        g.fillStyle = hue(k / rays);
        g.fill();
      }
      for (let n = 0; n < 3; n++) {
        const q = t - 0.2 - n * 0.17;
        if (q < 0) continue;
        show(1 - q / 1.4);
        g.save();
        g.rotate(n * 1.05 + 0.4);
        g.scale(1, n ? 0.38 : 1);
        ring((9 - n * 1.5) * out(q, 2.6), 0.32 * (1 - Math.min(1, q / 1.4)), hue(n / 3));
        g.restore();
      }
      show(fade(1.2, 2.2));
      for (let k = 0; k < count(60); k++) {
        const a = r(k + 500) * TAU + t * 0.8;
        const d = (1 + r(k + 560) * 7) * out(Math.max(0, t - 0.2), 2.4);
        disc(Math.cos(a) * d, Math.sin(a) * d, 0.05 + 0.08 * r(k + 3) * (1 + Math.sin(t * 20 + k)), k % 3 ? hue(r(k)) : '#ffffff');
      }
      show(1);
      disc(0, 0, swell, hue(0.1));
      disc(0, 0, swell * 0.8, '#ffffff');
    } else {
      // Funken: dieselbe Art wie die Teilchen im Spiel, nur für die Vorschau
      show(fade(0.4, 1.2));
      for (let k = 0; k < count(60); k++) {
        const a = r(k) * TAU;
        const d = (1 + r(k + 100) * 6) * out(t, 3);
        const l = Math.max(0, 0.7 - t * 0.6);
        dash(Math.cos(a) * d, Math.sin(a) * d - 2 * t * t, Math.cos(a) * (d + l), Math.sin(a) * (d + l) - 2 * t * t, 0.09, k % 3 ? second : k % 2 ? color : '#ffffff');
      }
      ring(6 * out(t, 5), 0.25 * fade(0, 0.55), '#ffffff');
    }
    g.restore();
    g.globalAlpha = 1;
  }
  globalThis.RiderBikes = { BIKES, TRAILS, BLASTS, BLAST_TIME, paint, trail, blast };
})();
