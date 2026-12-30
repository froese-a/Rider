// Bikes und Leuchtspuren. Alles ist reine Optik, das Fahrverhalten bleibt gleich.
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
  globalThis.RiderBikes = { BIKES, TRAILS, paint, trail };
})();
