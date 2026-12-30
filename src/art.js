// Vier Welten: Farben, Himmel und Kulissen. Alles wird gezeichnet, nichts geladen.
(() => {
  const TAU = Math.PI * 2;
  const WORLDS = [
    { name: 'Neonstadt', a: '#1fe5ff', b: '#ff2f92', top: '#04040f', low: '#22104e', far: '#120b30', near: '#0a0720', block: '#07061a' },
    { name: 'Glutschlucht', a: '#ffb32e', b: '#c98bff', top: '#0c0306', low: '#4d1216', far: '#2b0a10', near: '#170509', block: '#120406' },
    { name: 'Kristallhöhle', a: '#ff6fd8', b: '#ffe14d', top: '#010b0d', low: '#064039', far: '#052a28', near: '#021716', block: '#021211' },
    { name: 'Orbit', a: '#b98cff', b: '#5ff0ff', top: '#030310', low: '#24104f', far: '#181038', near: '#0c0822', block: '#090619' },
  ];
  const TW = 1100; // Breite einer Kulissenkachel
  const TH = 620;

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }
  function seeded(n) {
    let a = n * 7919;
    return () => {
      a = (a * 16807 + 11) % 2147483647;
      return a / 2147483647;
    };
  }
  const alpha = (hex, x) => hex + Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, '0');
  function glow(g, x, y, r, color, k) {
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, alpha(color, k));
    f.addColorStop(0.4, alpha(color, k * 0.35));
    f.addColorStop(1, alpha(color, 0));
    g.fillStyle = f;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function path(g, pts) {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  }

  // ---- Himmel, einmal in Bildschirmgröße ----
  function sky(i, W, H) {
    const w = WORLDS[i];
    const c = canvas(W, H);
    const g = c.getContext('2d');
    const r = seeded(i + 3);
    const f = g.createLinearGradient(0, 0, 0, H);
    f.addColorStop(0, w.top);
    f.addColorStop(0.72, w.low);
    f.addColorStop(1, w.near);
    g.fillStyle = f;
    g.fillRect(0, 0, W, H);
    const m = Math.min(W, H);
    if (i !== 2) {
      for (let n = 0; n < 130; n++) {
        const s = r() < 0.1 ? 2 : 1;
        g.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.6})`;
        g.fillRect(r() * W, r() * H * (i === 3 ? 1 : 0.6), s, s);
      }
    }
    if (i === 0) {
      // Mond aus Lichtringen über der Stadt
      const x = W * 0.7;
      const y = H * 0.33;
      glow(g, x, y, m * 0.75, w.b, 0.5);
      for (let n = 0; n < 7; n++) {
        g.strokeStyle = alpha(n % 2 ? w.b : '#ff9bd0', 0.85 - n * 0.1);
        g.lineWidth = 5 - n * 0.6;
        g.beginPath();
        g.arc(x, y, m * (0.09 + n * 0.028), n * 0.5, n * 0.5 + TAU * (0.95 - n * 0.08));
        g.stroke();
      }
    } else if (i === 1) {
      const x = W * 0.42;
      const y = H * 0.5;
      const R = m * 0.34;
      glow(g, x, y, m * 1.05, '#ff5a2e', 0.65);
      const s = g.createLinearGradient(0, y - R, 0, y + R);
      s.addColorStop(0, '#ffe08a');
      s.addColorStop(0.55, '#ff7a35');
      s.addColorStop(1, '#c81f3a');
      g.fillStyle = s;
      g.beginPath();
      g.arc(x, y, R, 0, TAU);
      g.fill();
      g.strokeStyle = 'rgba(60,8,16,.5)';
      for (let n = 0; n < 4; n++) {
        g.lineWidth = 3 + n * 2;
        g.beginPath();
        g.ellipse(x - R * 0.2, y + R * (0.05 + n * 0.22), R * (1.1 - n * 0.15), R * 0.06, -0.06, 0.1, 2.9);
        g.stroke();
      }
    } else if (i === 2) {
      // Polarlicht in der Höhle
      for (let n = 0; n < 3; n++) {
        for (let x = 0; x < W; x += 3) {
          const y = H * (0.2 + n * 0.1) + Math.sin(x / 90 + n * 2) * 36 + Math.sin(x / 37 + n) * 12;
          const h = H * 0.26 * (0.6 + 0.4 * Math.sin(x / 53 + n * 4));
          const q = g.createLinearGradient(0, y - h, 0, y);
          q.addColorStop(0, alpha(n === 1 ? w.b : w.a, 0));
          q.addColorStop(1, alpha(n === 1 ? w.b : w.a, 0.2));
          g.fillStyle = q;
          g.fillRect(x, y - h, 3, h);
        }
      }
      glow(g, W * 0.5, H * 0.62, m * 0.8, w.a, 0.3);
    } else {
      const x = W * 0.72;
      const y = H * 0.36;
      const R = m * 0.27;
      glow(g, W * 0.15, H * 0.2, m * 0.8, '#ff4fd0', 0.22);
      glow(g, x, y, m * 0.7, w.a, 0.45);
      const ring = (from, to) => {
        for (let n = 0; n < 9; n++) {
          g.strokeStyle = alpha(n % 3 ? w.b : '#ffffff', 0.75 - n * 0.06);
          g.lineWidth = n % 3 ? 2 : 1;
          g.beginPath();
          g.ellipse(x, y, R * (1.35 + n * 0.075), R * (0.3 + n * 0.018), -0.35, from, to);
          g.stroke();
        }
      };
      ring(Math.PI, TAU);
      const s = g.createLinearGradient(x - R, y - R, x + R, y + R);
      s.addColorStop(0, '#e9d4ff');
      s.addColorStop(0.35, '#8a4dff');
      s.addColorStop(1, '#14083a');
      g.fillStyle = s;
      g.beginPath();
      g.arc(x, y, R, 0, TAU);
      g.fill();
      ring(0, Math.PI);
    }
    return c;
  }

  // ---- Kulissen, waagerecht kachelbar ----
  function layer(i, near) {
    const w = WORLDS[i];
    const c = canvas(TW, TH);
    const g = c.getContext('2d');
    const r = seeded(i * 10 + (near ? 1 : 2));
    const fill = near ? w.near : w.far;
    // Zeichnet dreimal versetzt, damit die Ränder zusammenpassen.
    const tile = (x, f) => {
      for (const o of [-TW, 0, TW]) {
        g.save();
        g.translate(x + o, 0);
        f();
        g.restore();
      }
    };
    const shade = (y) => {
      const q = g.createLinearGradient(0, y, 0, TH);
      q.addColorStop(0, fill);
      q.addColorStop(1, w.block);
      return q;
    };
    if (i === 0) {
      const n = near ? 9 : 16;
      for (let k = 0; k < n; k++) {
        const x = (k / n) * TW + r() * 20;
        const bw = (near ? 78 : 50) + r() * 40;
        const y = TH * (near ? 0.38 + r() * 0.42 : 0.12 + r() * 0.5);
        const kind = Math.floor(r() * 3);
        const lit = Array.from({ length: 90 }, () => r());
        const color = r() < 0.5 ? w.a : w.b;
        tile(x, () => {
          g.fillStyle = shade(y);
          if (kind === 0) g.fillRect(0, y, bw, TH - y);
          else if (kind === 1) {
            path(g, [[0, TH], [0, y + 34], [bw * 0.7, y], [bw, y + 14], [bw, TH]]);
            g.fill();
          } else {
            g.fillRect(0, y + 30, bw, TH - y);
            g.fillRect(bw * 0.2, y, bw * 0.6, 40);
            g.fillRect(bw * 0.48, y - 46, 3, 50);
            g.fillStyle = w.b;
            g.fillRect(bw * 0.48 - 1, y - 48, 5, 5);
          }
          let q = 0;
          for (let yy = y + 46; yy < TH - 20 && q < 90; yy += near ? 17 : 12) {
            for (let xx = 9; xx < bw - 10 && q < 90; xx += near ? 14 : 10) {
              const v = lit[q++];
              if (v > 0.72) {
                g.fillStyle = alpha(v > 0.93 ? '#ffffff' : color, near ? 0.75 : 0.42);
                g.fillRect(xx, yy, near ? 6 : 4, near ? 5 : 3);
              }
            }
          }
          if (near && kind === 0) {
            g.strokeStyle = color;
            g.lineWidth = 2;
            g.strokeRect(bw * 0.25, y + 12, bw * 0.5, 22);
          }
        });
      }
    } else if (i === 1) {
      const n = near ? 5 : 8;
      for (let k = 0; k < n; k++) {
        const x = (k / n) * TW + r() * 40;
        const bw = (near ? 190 : 120) + r() * 90;
        const y = TH * (near ? 0.42 + r() * 0.3 : 0.2 + r() * 0.32);
        const j = Array.from({ length: 8 }, () => r());
        tile(x, () => {
          const top = [[bw * 0.17, y + 26 * j[0]], [bw * 0.36, y], [bw * 0.66, y + 8 * j[1]], [bw * 0.8, y + 30 * j[2]]];
          path(g, [[-30, TH], [bw * 0.06, y + 130], [bw * 0.13, y + 110], ...top, [bw * 0.86, y + 120], [bw * 0.95, y + 138], [bw + 34, TH]]);
          g.fillStyle = shade(y);
          g.fill();
          path(g, top);
          g.strokeStyle = alpha(near ? w.b : w.a, near ? 0.85 : 0.5);
          g.lineWidth = near ? 3 : 2;
          g.stroke();
          g.strokeStyle = alpha(w.b, near ? 0.2 : 0.14);
          for (let q = 0; q < 5; q++) {
            const yy = y + 50 + q * 34;
            path(g, [[bw * 0.14, yy + 10 * j[q]], [bw * 0.5, yy - 4], [bw * 0.84, yy + 12 * j[q + 2]]]);
            g.stroke();
          }
        });
      }
    } else if (i === 2) {
      const n = near ? 12 : 18;
      for (let k = 0; k < n; k++) {
        const x = (k / n) * TW + r() * 30;
        const h = TH * (near ? 0.2 + r() * 0.42 : 0.34 + r() * 0.45);
        const bw = (near ? 56 : 38) * (0.6 + r());
        const lean = (r() - 0.5) * 120;
        const color = r() < 0.25 ? w.b : w.a;
        tile(x, () => {
          const tip = [lean, TH - h];
          path(g, [[-bw / 2, TH], [lean - bw * 0.36, TH - h + bw], tip, [lean + bw * 0.4, TH - h + bw * 0.8], [bw / 2, TH]]);
          g.fillStyle = shade(TH - h);
          g.fill();
          path(g, [[0, TH], [lean + bw * 0.08, TH - h + bw * 1.1], tip, [lean + bw * 0.4, TH - h + bw * 0.8], [bw / 2, TH]]);
          const q = g.createLinearGradient(0, TH - h, 0, TH);
          q.addColorStop(0, alpha(color, near ? 0.5 : 0.32));
          q.addColorStop(0.7, alpha(color, 0));
          g.fillStyle = q;
          g.fill();
          path(g, [[lean - bw * 0.36, TH - h + bw], tip, [lean + bw * 0.4, TH - h + bw * 0.8]]);
          g.strokeStyle = alpha(color, near ? 0.8 : 0.4);
          g.lineWidth = 1.5;
          g.stroke();
        });
      }
    } else {
      const n = near ? 6 : 12;
      for (let k = 0; k < n; k++) {
        const x = (k / n) * TW + r() * 60;
        const y = TH * (0.25 + r() * 0.65);
        const R = (near ? 34 : 15) + r() * (near ? 46 : 22);
        const j = Array.from({ length: 9 }, () => 0.7 + r() * 0.4);
        const st = near && k % 3 === 0;
        tile(x, () => {
          if (st) {
            // Raumstation mit Solarflügeln
            g.fillStyle = fill;
            g.strokeStyle = alpha(w.b, 0.8);
            g.lineWidth = 2;
            for (const d of [-1, 1]) {
              g.fillRect(d * 62 - 34, y - 13, 68, 26);
              for (let q = 0; q < 4; q++) g.strokeRect(d * 62 - 34 + q * 17, y - 13, 17, 26);
            }
            g.fillRect(-20, y - 30, 40, 60);
            g.strokeRect(-20, y - 30, 40, 60);
            g.fillStyle = w.a;
            for (let q = 0; q < 3; q++) g.fillRect(-9, y - 19 + q * 15, 18, 5);
            return;
          }
          const p = j.map((v, q) => [Math.cos((q / 9) * TAU) * R * v, y + Math.sin((q / 9) * TAU) * R * v]);
          path(g, p);
          g.closePath();
          const q = g.createLinearGradient(-R, y - R, R, y + R);
          q.addColorStop(0, near ? '#4d3a86' : '#33265f');
          q.addColorStop(0.5, fill);
          g.fillStyle = q;
          g.fill();
          path(g, p.slice(4, 8));
          g.strokeStyle = alpha(w.a, near ? 0.75 : 0.4);
          g.lineWidth = near ? 2.5 : 1.5;
          g.stroke();
        });
      }
    }
    return c;
  }

  const cache = {};
  function scenery(i, W, H) {
    const key = i + '|' + W + '|' + H;
    let c = cache[i];
    if (!c || c.key !== key) c = cache[i] = { key, sky: sky(i, W, H), far: layer(i, false), near: layer(i, true) };
    return c;
  }
  // Zeichnet Himmel und Kulissen einer Welt. ox/oy: Kameraposition in Pixeln,
  // unabhängig vom Zoom, sonst springt der Hintergrund, wenn die Kamera heranfährt.
  function backdrop(ctx, i, W, H, ox, oy, a) {
    const c = scenery(i, W, H);
    ctx.globalAlpha = a;
    ctx.drawImage(c.sky, 0, 0, W, H);
    const k = Math.max(0.8, H / 900);
    const put = (img, speed, drop) => {
      const w = TW * k;
      const h = TH * k;
      const y = H * 0.3 + drop + Math.max(-60, Math.min(120, oy * speed * 0.35));
      let x = -((ox * speed) % w);
      if (x > 0) x -= w;
      for (; x < W; x += w) ctx.drawImage(img, x, y, w, h);
      if (y + h < H) {
        ctx.fillStyle = WORLDS[i].block;
        if (i !== 3) ctx.fillRect(0, y + h - 1, W, H - y - h + 2);
      }
    };
    put(c.far, 0.018, 0);
    put(c.near, 0.045, H * 0.1);
    ctx.globalAlpha = 1;
  }

  globalThis.RiderArt = { WORLDS, backdrop, scenery, alpha, canvas };
})();
