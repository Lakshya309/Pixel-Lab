// Drawing for guided designs: a style's background (with its decorations), live example cards, and fitting
// text into a layout box. Pure Canvas 2D, so the same code makes the small previews and the full-size canvas.
import { fontStack } from '../text/fonts.js';

/** Small seeded random, so a style's decorations look the same in the preview and on the canvas. */
export function seeded(seed = 7) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const alpha = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

function base(g, bg, W, H) {
  const c = bg.colors;
  if (bg.type === 'linear') {
    const gr = g.createLinearGradient(0, 0, 0, H);
    c.forEach((col, i) => gr.addColorStop(i / Math.max(1, c.length - 1), col));
    g.fillStyle = gr;
  } else if (bg.type === 'radial') {
    const gr = g.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, Math.hypot(W, H) * 0.6);
    gr.addColorStop(0, c[0]); gr.addColorStop(1, c[1] || c[0]);
    g.fillStyle = gr;
  } else g.fillStyle = c[0];
  g.fillRect(0, 0, W, H);
  if (bg.type === 'mesh') { // soft colour blobs
    const spots = [[0.1, 0.12], [0.92, 0.2], [0.15, 0.85], [0.85, 0.9], [0.5, 0.5]];
    spots.forEach(([x, y], i) => {
      const col = c[(i + 1) % c.length], r = Math.max(W, H) * 0.55;
      const gr = g.createRadialGradient(x * W, y * H, 0, x * W, y * H, r);
      gr.addColorStop(0, alpha(col, 0.9)); gr.addColorStop(1, alpha(col, 0));
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    });
  }
}

function grain(g, W, H, amount) {
  if (!amount) return;
  const id = g.getImageData(0, 0, W, H), d = id.data;
  const rnd = seeded(11);
  for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * amount * 2; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(id, 0, 0);
}

// Decorations. Each gets (g, W, H, rnd, palette, zones, m = min side). They stay near edges or behind boxes.
const DECOR = {
  swissbar: (g, W, H, r, p, z, m) => { g.fillStyle = p[2]; g.fillRect(W - m * 0.09, 0, m * 0.045, H); },
  bauhaus: (g, W, H, r, p, z, m) => {
    g.fillStyle = p[2]; g.beginPath(); g.arc(W * 0.86, H * 0.16, m * 0.2, 0, 7); g.fill();
    g.fillStyle = p[3]; g.fillRect(W * 0.04, H * 0.82, m * 0.22, m * 0.22);
    g.fillStyle = p[4]; g.beginPath(); g.moveTo(W * 0.96, H * 0.98); g.lineTo(W * 0.7, H * 0.98); g.lineTo(W * 0.96, H * 0.7); g.fill();
  },
  memphis: (g, W, H, r, p, z, m) => {
    for (let i = 0; i < 26; i++) {
      const x = r() * W, y = r() * H, c = p[2 + (i % 3)], s = m * (0.015 + r() * 0.03);
      g.fillStyle = c; g.strokeStyle = c; g.lineWidth = m * 0.008;
      if (i % 3 === 0) { g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); }
      else if (i % 3 === 1) { g.beginPath(); for (let k = 0; k < 5; k++) g.lineTo(x + k * s, y + (k % 2 ? s : -s)); g.stroke(); }
      else { g.save(); g.translate(x, y); g.rotate(r() * 3); g.fillRect(-s, -s / 3, s * 2, s / 1.5); g.restore(); }
    }
  },
  popdots: (g, W, H, r, p, z, m) => {
    g.fillStyle = alpha(p[2], 0.35);
    const step = m * 0.035;
    for (let y = 0; y < H; y += step) for (let x = (y / step) % 2 ? step / 2 : 0; x < W; x += step) {
      const k = 1 - y / H; g.beginPath(); g.arc(x, y, step * 0.32 * k, 0, 7); g.fill();
    }
  },
  dots: (g, W, H, r, p, z, m) => {
    for (let i = 0; i < 900; i++) { g.fillStyle = alpha(p[1 + (i % (p.length - 1))], 0.25); g.beginPath(); g.arc(r() * W, r() * H, m * 0.004, 0, 7); g.fill(); }
  },
  deco: (g, W, H, r, p, z, m) => {
    g.strokeStyle = p[1]; g.lineWidth = m * 0.004;
    g.strokeRect(m * 0.04, m * 0.04, W - m * 0.08, H - m * 0.08);
    g.strokeRect(m * 0.06, m * 0.06, W - m * 0.12, H - m * 0.12);
    for (let i = 0; i < 13; i++) { // sunburst fan at the top
      const a = Math.PI * (1 + i / 12);
      g.beginPath(); g.moveTo(W / 2, m * 0.06); g.lineTo(W / 2 + Math.cos(a + Math.PI) * m * 0.18, m * 0.06 - Math.sin(a + Math.PI) * m * 0.18); g.stroke();
    }
  },
  laurel: (g, W, H, r, p, z, m) => {
    g.strokeStyle = p[2]; g.fillStyle = p[2]; g.lineWidth = m * 0.003;
    g.strokeRect(m * 0.05, m * 0.05, W - m * 0.1, H - m * 0.1);
    const cx = W / 2, cy = H - m * 0.12, R = m * 0.08;
    for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
      const a = Math.PI / 2 + side * (0.3 + i * 0.28);
      g.save(); g.translate(cx + Math.cos(a) * R, cy - Math.sin(a) * R * 0.6); g.rotate(-a + Math.PI / 2);
      g.beginPath(); g.ellipse(0, 0, m * 0.006, m * 0.016, 0, 0, 7); g.fill(); g.restore();
    }
  },
  ornate: (g, W, H, r, p, z, m) => {
    g.strokeStyle = p[1]; g.lineWidth = m * 0.006;
    g.strokeRect(m * 0.05, m * 0.05, W - m * 0.1, H - m * 0.1);
    g.lineWidth = m * 0.003;
    for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) for (let k = 1; k < 5; k++) {
      g.beginPath(); g.arc(x, y, m * 0.04 * k, 0, 7); g.stroke();
    }
  },
  filigree: (g, W, H, r, p, z, m) => {
    g.strokeStyle = alpha(p[1], 0.8); g.lineWidth = m * 0.0025;
    for (const [x, y, sx, sy] of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]]) {
      g.save(); g.translate(x, y); g.scale(sx, sy);
      for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(m * 0.1, m * 0.1, m * (0.02 + k * 0.012), Math.PI, Math.PI * 1.5 + k * 0.2); g.stroke(); }
      g.beginPath(); g.moveTo(m * 0.04, m * 0.25); g.bezierCurveTo(m * 0.04, m * 0.04, m * 0.04, m * 0.04, m * 0.25, m * 0.04); g.stroke();
      g.restore();
    }
  },
  leaves: (g, W, H, r, p, z, m) => {
    for (let i = 0; i < 40; i++) {
      const corner = i % 4, x = corner % 2 ? W - r() * m * 0.25 : r() * m * 0.25, y = corner > 1 ? H - r() * m * 0.25 : r() * m * 0.25;
      g.save(); g.translate(x, y); g.rotate(r() * 6.3); g.fillStyle = alpha(i % 3 ? p[3] : p[1], 0.75);
      g.beginPath(); g.ellipse(0, 0, m * 0.012, m * 0.035, 0, 0, 7); g.fill(); g.restore();
    }
  },
  faces: (g, W, H, r, p, z, m) => {
    [[0.88, 0.12, p[2]], [0.1, 0.9, p[3]], [0.9, 0.86, p[2]]].forEach(([x, y, c]) => {
      const R = m * 0.09; g.fillStyle = c; g.beginPath(); g.arc(x * W, y * H, R, 0, 7); g.fill();
      g.fillStyle = p[1]; for (const dx of [-0.3, 0.3]) { g.beginPath(); g.arc(x * W + dx * R, y * H - 0.15 * R, R * 0.1, 0, 7); g.fill(); }
      g.strokeStyle = p[1]; g.lineWidth = R * 0.08; g.beginPath(); g.arc(x * W, y * H + 0.05 * R, R * 0.35, 0.2, Math.PI - 0.2); g.stroke();
    });
  },
  pixels: (g, W, H, r, p, z, m) => {
    const s = m * 0.025;
    for (let i = 0; i < 70; i++) { g.fillStyle = p[1 + (i % (p.length - 1))]; g.globalAlpha = 0.25 + r() * 0.5; g.fillRect(Math.floor((r() * W) / s) * s, Math.floor((r() * H) / s) * s, s, s); }
    g.globalAlpha = 1;
    for (let x = 0; x < W; x += s) { g.fillStyle = p[4] || p[2]; g.fillRect(x, H - s * (1 + ((x / s) % 3 === 0)), s, s * 3); }
  },
  sketch: (g, W, H, r, p, z, m) => {
    g.strokeStyle = alpha(p[2], 0.15); g.lineWidth = 1;
    const s = m * 0.04;
    for (let x = 0; x < W; x += s) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y < H; y += s) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.strokeStyle = alpha(p[1], 0.4); g.lineWidth = m * 0.003;
    for (let i = 0; i < 6; i++) { g.beginPath(); const x = r() * W, y = r() * H; g.moveTo(x, y); g.quadraticCurveTo(x + m * 0.1, y - m * 0.05, x + m * 0.2, y + m * 0.02); g.stroke(); }
  },
  woodband: (g, W, H, r, p, z, m) => {
    const y = H * 0.9, h = H * 0.1; g.fillStyle = p[2]; g.fillRect(0, y, W, h);
    g.strokeStyle = alpha('#000000', 0.08); g.lineWidth = m * 0.002;
    for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(0, y + (i + 0.5) * h / 8); g.bezierCurveTo(W / 3, y + r() * h, (2 * W) / 3, y + r() * h, W, y + (i + 0.5) * h / 8); g.stroke(); }
  },
  mandala: (g, W, H, r, p, z, m) => {
    g.strokeStyle = alpha(p[2], 0.25); g.lineWidth = m * 0.003;
    const cx = W / 2, cy = H * 0.38;
    for (let k = 1; k < 8; k++) {
      g.beginPath(); g.arc(cx, cy, m * 0.06 * k, 0, 7); g.stroke();
      for (let i = 0; i < 6 * k; i++) { const a = (i / (6 * k)) * 6.283; g.beginPath(); g.arc(cx + Math.cos(a) * m * 0.06 * k, cy + Math.sin(a) * m * 0.06 * k, m * 0.012, 0, 7); g.stroke(); }
    }
  },
  florals: (g, W, H, r, p, z, m) => {
    for (let i = 0; i < 18; i++) {
      const x = r() < 0.5 ? r() * W * 0.18 : W - r() * W * 0.18, y = r() * H, R = m * (0.02 + r() * 0.03);
      g.fillStyle = alpha(i % 2 ? p[2] : p[3], 0.55);
      for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283; g.beginPath(); g.arc(x + Math.cos(a) * R, y + Math.sin(a) * R, R * 0.7, 0, 7); g.fill(); }
    }
  },
  gingham: (g, W, H, r, p, z, m) => {
    const s = m * 0.04, top = H * 0.9;
    g.fillStyle = alpha(p[2], 0.35);
    for (let x = 0; x < W; x += s * 2) g.fillRect(x, top, s, H - top);
    for (let y = top; y < H; y += s * 2) g.fillRect(0, y, W, s);
  },
  damask: (g, W, H, r, p, z, m) => {
    g.fillStyle = alpha(p[2], 0.25);
    const s = m * 0.14;
    for (let y = 0; y < H + s; y += s) for (let x = ((y / s) % 2) * s / 2; x < W + s; x += s) {
      g.beginPath(); g.ellipse(x, y, s * 0.18, s * 0.32, 0, 0, 7); g.fill();
    }
    g.strokeStyle = p[1]; g.lineWidth = m * 0.012; g.strokeRect(m * 0.04, m * 0.04, W - m * 0.08, H - m * 0.08);
  },
  nouveau: (g, W, H, r, p, z, m) => {
    g.strokeStyle = p[1]; g.lineWidth = m * 0.006;
    g.beginPath(); g.moveTo(m * 0.06, H - m * 0.06); g.lineTo(m * 0.06, H * 0.3); g.quadraticCurveTo(m * 0.06, m * 0.06, W / 2, m * 0.06);
    g.quadraticCurveTo(W - m * 0.06, m * 0.06, W - m * 0.06, H * 0.3); g.lineTo(W - m * 0.06, H - m * 0.06); g.stroke();
    g.fillStyle = alpha(p[3], 0.6);
    for (let i = 0; i < 14; i++) { const y = H * (0.35 + i * 0.045); for (const x of [m * 0.06, W - m * 0.06]) { g.beginPath(); g.ellipse(x, y, m * 0.012, m * 0.025, i % 2 ? 0.6 : -0.6, 0, 7); g.fill(); } }
  },
  celestial: (g, W, H, r, p, z, m) => {
    g.fillStyle = p[1]; g.beginPath(); g.arc(W / 2, m * 0.12, m * 0.05, 0, 7); g.fill();
    g.strokeStyle = p[1]; g.lineWidth = m * 0.003;
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * m * 0.065, m * 0.12 + Math.sin(a) * m * 0.065); g.lineTo(W / 2 + Math.cos(a) * m * 0.1, m * 0.12 + Math.sin(a) * m * 0.1); g.stroke(); }
    g.beginPath(); g.arc(W * 0.12, H * 0.88, m * 0.05, 0, 7); g.fill(); g.fillStyle = p[0]; g.beginPath(); g.arc(W * 0.12 + m * 0.02, H * 0.88 - m * 0.01, m * 0.045, 0, 7); g.fill();
    g.fillStyle = p[3];
    for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(r() * W, r() * H, m * 0.003, 0, 7); g.fill(); }
  },
  kitsch: (g, W, H, r, p, z, m) => {
    for (let i = 0; i < 60; i++) { g.fillStyle = alpha(p[3], 0.7); g.beginPath(); g.ellipse(r() * W, r() * H, m * 0.018, m * 0.012, r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 10; i++) star(g, r() * W, r() * H, m * 0.03, p[0]);
  },
  sparkles: (g, W, H, r, p, z, m) => { for (let i = 0; i < 18; i++) star(g, r() * W, r() * H, m * (0.01 + r() * 0.025), '#ffffff'); },
  hearts: (g, W, H, r, p, z, m) => {
    for (let i = 0; i < 24; i++) {
      const x = r() * W, y = r() * H, s = m * (0.012 + r() * 0.02);
      if (i % 3) heart(g, x, y, s, alpha(p[2 + (i % 3)], 0.8)); else star(g, x, y, s, alpha(p[4] || p[2], 0.9));
    }
  },
  bows: (g, W, H, r, p, z, m) => {
    for (const [x, y] of [[0.12, 0.1], [0.88, 0.1], [0.5, 0.95]]) {
      g.fillStyle = p[2]; const s = m * 0.05;
      g.beginPath(); g.moveTo(x * W, y * H); g.lineTo(x * W - s, y * H - s * 0.6); g.lineTo(x * W - s, y * H + s * 0.6); g.fill();
      g.beginPath(); g.moveTo(x * W, y * H); g.lineTo(x * W + s, y * H - s * 0.6); g.lineTo(x * W + s, y * H + s * 0.6); g.fill();
    }
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 30; i++) { const a = (i / 30) * 6.283; g.beginPath(); g.arc(W / 2 + Math.cos(a) * W * 0.46, H / 2 + Math.sin(a) * H * 0.47, m * 0.008, 0, 7); g.fill(); }
  },
  code: (g, W, H, r, p, z, m) => {
    g.font = `${m * 0.022}px ${fontStack('Consolas')}`; g.fillStyle = alpha(p[1], 0.35);
    for (let x = 0; x < W; x += m * 0.03) { const n = Math.floor(r() * 14); for (let k = 0; k < n; k++) g.fillText(r() < 0.5 ? '0' : '1', x, (k + r() * 3) * m * 0.03); }
  },
  scanlines: (g, W, H, r, p, z, m) => { g.fillStyle = 'rgba(255,255,255,0.04)'; for (let y = 0; y < H; y += m * 0.008) g.fillRect(0, y, W, m * 0.003); },
  vaporgrid: (g, W, H, r, p, z, m) => {
    const hz = H * 0.62;
    const sun = g.createLinearGradient(0, hz - m * 0.3, 0, hz);
    sun.addColorStop(0, '#ffd319'); sun.addColorStop(1, '#ff2e97');
    g.fillStyle = sun; g.beginPath(); g.arc(W / 2, hz, m * 0.26, Math.PI, 0); g.fill();
    g.fillStyle = p[0]; for (let i = 0; i < 5; i++) g.fillRect(0, hz - m * (0.03 + i * 0.045), W, m * 0.008 * (5 - i) * 0.6);
    g.fillStyle = p[0]; g.fillRect(0, hz, W, H - hz);
    g.strokeStyle = '#ff2e97'; g.lineWidth = m * 0.003;
    for (let i = 0; i < 14; i++) { const y = hz + (H - hz) * (i / 14) ** 2; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    for (let i = -12; i <= 12; i++) { g.beginPath(); g.moveTo(W / 2 + i * W * 0.02, hz); g.lineTo(W / 2 + i * W * 0.15, H); g.stroke(); }
  },
  windows: (g, W, H, r, p, z, m) => {
    for (const [x, y, w, h] of [[0.06, 0.08, 0.34, 0.2], [0.62, 0.74, 0.32, 0.18]]) {
      g.fillStyle = '#c0c0c0'; g.fillRect(x * W, y * H, w * W, h * H);
      g.fillStyle = '#000080'; g.fillRect(x * W, y * H, w * W, m * 0.03);
      g.strokeStyle = '#ffffff'; g.lineWidth = m * 0.003; g.strokeRect(x * W, y * H, w * W, h * H);
    }
  },
  bento: (g, W, H, r, p, z, m) => {
    for (const b of z) { g.fillStyle = p[3] || '#ffffff'; g.beginPath(); g.roundRect(b.x * W - m * 0.012, b.y * H - m * 0.012, b.w * W + m * 0.024, b.h * H + m * 0.024, m * 0.03); g.fill(); }
  },
  neocards: (g, W, H, r, p, z, m) => {
    for (const b of z.filter((k) => k.kind !== 'tag')) {
      const x = b.x * W + m * 0.015, y = b.y * H + m * 0.015, w = b.w * W - m * 0.03, h = b.h * H - m * 0.03;
      g.fillStyle = p[1]; g.fillRect(x + m * 0.015, y + m * 0.015, w, h);
      g.fillStyle = b.kind === 'photo' ? p[3] : '#ffffff'; g.fillRect(x, y, w, h);
      g.strokeStyle = p[1]; g.lineWidth = m * 0.006; g.strokeRect(x, y, w, h);
    }
  },
  glasscard: (g, W, H, r, p, z, m) => {
    const t = z.filter((k) => k.kind !== 'photo');
    if (!t.length) return;
    const x0 = Math.min(...t.map((k) => k.x)), y0 = Math.min(...t.map((k) => k.y)), x1 = Math.max(...t.map((k) => k.x + k.w)), y1 = Math.max(...t.map((k) => k.y + k.h));
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = m * 0.003;
    g.beginPath(); g.roundRect(x0 * W - m * 0.03, y0 * H - m * 0.03, (x1 - x0) * W + m * 0.06, (y1 - y0) * H + m * 0.06, m * 0.04); g.fill(); g.stroke();
  },
  spray: (g, W, H, r, p, z, m) => {
    for (let i = 0; i < 5; i++) {
      const x = r() * W, y = r() * H, R = m * (0.12 + r() * 0.15), c = p[1 + (i % 3)];
      const gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, alpha(c, 0.5)); gr.addColorStop(1, alpha(c, 0));
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.fillStyle = alpha(c, 0.5); for (let k = 0; k < 4; k++) g.fillRect(x + (r() - 0.5) * R, y, m * 0.006, R * (0.5 + r()));
    }
  },
  arches: (g, W, H, r, p, z, m) => {
    g.strokeStyle = alpha(p[1], 0.6); g.lineWidth = m * 0.006;
    const w = W * 0.7, x = (W - w) / 2, top = H * 0.06;
    g.beginPath(); g.moveTo(x, H * 0.95); g.lineTo(x, top + w * 0.5); g.quadraticCurveTo(x, top, W / 2, top); g.quadraticCurveTo(x + w, top, x + w, top + w * 0.5); g.lineTo(x + w, H * 0.95); g.stroke();
  },
  tape: (g, W, H, r, p, z, m) => {
    for (const b of z.filter((k) => k.kind === 'photo')) for (const [dx, a] of [[0.1, -0.5], [0.9, 0.5]]) {
      g.save(); g.translate((b.x + b.w * dx) * W, b.y * H); g.rotate(a); g.fillStyle = 'rgba(246,239,226,0.75)'; g.fillRect(-m * 0.06, -m * 0.018, m * 0.12, m * 0.036); g.restore();
    }
  },
  gears: (g, W, H, r, p, z, m) => {
    for (const [x, y, R] of [[0.08, 0.1, 0.1], [0.92, 0.88, 0.14], [0.9, 0.08, 0.06]]) {
      g.save(); g.translate(x * W, y * H); g.fillStyle = alpha(p[1], 0.5);
      for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.fillRect(-m * R * 0.12, -m * R * 1.15, m * R * 0.24, m * R * 0.3); }
      g.beginPath(); g.arc(0, 0, m * R, 0, 7); g.fill(); g.fillStyle = p[0]; g.beginPath(); g.arc(0, 0, m * R * 0.4, 0, 7); g.fill(); g.restore();
    }
  },
  surreal: (g, W, H, r, p, z, m) => {
    for (const [x, y, R] of [[0.82, 0.14, 0.08], [0.15, 0.3, 0.04], [0.7, 0.4, 0.025]]) {
      const gr = g.createRadialGradient(x * W - R * m * 0.3, y * H - R * m * 0.3, 0, x * W, y * H, R * m);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, p[2]); g.fillStyle = gr; g.beginPath(); g.arc(x * W, y * H, R * m, 0, 7); g.fill();
    }
  },
  gridlines: (g, W, H, r, p, z, m) => {
    g.strokeStyle = alpha(p[1], 0.12); g.lineWidth = 1;
    const s = m * 0.05;
    for (let x = 0; x < W; x += s) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y < H; y += s) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.fillStyle = p[2]; g.fillRect(W - m * 0.08, H - m * 0.08, m * 0.04, m * 0.04);
  },
  boomerang: (g, W, H, r, p, z, m) => {
    for (let i = 0; i < 8; i++) {
      g.save(); g.translate(r() * W, r() * H); g.rotate(r() * 6); g.fillStyle = alpha(p[2 + (i % 3)], 0.8);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(m * 0.05, -m * 0.06, m * 0.1, 0); g.quadraticCurveTo(m * 0.05, -m * 0.03, 0, 0); g.fill(); g.restore();
    }
    for (let i = 0; i < 6; i++) star(g, r() * W, r() * H, m * 0.025, p[1]);
  },
  bubbles: (g, W, H, r, p, z, m) => {
    for (let i = 0; i < 16; i++) {
      const x = r() * W, y = r() * H, R = m * (0.02 + r() * 0.06);
      const gr = g.createRadialGradient(x - R * 0.4, y - R * 0.4, 0, x, y, R);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.15)'); gr.addColorStop(1, 'rgba(120,210,255,0.35)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
    }
  },
  sun: (g, W, H, r, p, z, m) => { g.fillStyle = alpha(p[2], 0.85); g.beginPath(); g.arc(W * 0.78, H * 0.2, m * 0.11, 0, 7); g.fill(); },
  desert: (g, W, H, r, p, z, m) => {
    g.fillStyle = p[4]; g.beginPath(); g.arc(W * 0.75, H * 0.94, m * 0.16, Math.PI, 0); g.fill();
    g.fillStyle = p[2]; g.fillRect(W * 0.05, H * 0.86, W * 0.22, H * 0.14); g.fillRect(W * 0.08, H * 0.8, W * 0.14, H * 0.06);
    g.fillStyle = p[1]; g.fillRect(0, H * 0.94, W, H * 0.06);
  },
  stripes: (g, W, H, r, p, z, m) => {
    g.fillStyle = p[1]; const s = m * 0.03;
    for (let y = H * 0.9; y < H; y += s * 2) g.fillRect(0, y, W, s);
    g.strokeStyle = p[2]; g.lineWidth = m * 0.008;
    const x = W - m * 0.1, y = m * 0.1;
    g.beginPath(); g.moveTo(x, y - m * 0.05); g.lineTo(x, y + m * 0.05); g.arc(x, y + m * 0.0, m * 0.05, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
  },
  aurora: (g, W, H, r, p, z, m) => {
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = alpha(p[1 + i], 0.35); g.lineWidth = m * 0.12;
      g.beginPath(); g.moveTo(-W * 0.1, H * (0.2 + i * 0.15)); g.bezierCurveTo(W * 0.3, H * (0.05 + i * 0.2), W * 0.6, H * (0.45 + i * 0.1), W * 1.1, H * (0.15 + i * 0.12)); g.stroke();
    }
  },
};

function star(g, x, y, s, c) {
  g.fillStyle = c; g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, R = i % 2 ? s * 0.25 : s; g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); }
  g.fill();
}
function heart(g, x, y, s, c) {
  g.fillStyle = c; g.beginPath(); g.moveTo(x, y + s * 0.6);
  g.bezierCurveTo(x - s * 1.2, y - s * 0.2, x - s * 0.5, y - s, x, y - s * 0.35);
  g.bezierCurveTo(x + s * 0.5, y - s, x + s * 1.2, y - s * 0.2, x, y + s * 0.6); g.fill();
}

/** A style's full background, drawn on g at W x H (zones let cards sit behind the layout boxes). */
export function drawBackground(g, style, W, H, zones = []) {
  const bg = style.bg;
  base(g, bg, W, H);
  if (bg.decor && DECOR[bg.decor]) DECOR[bg.decor](g, W, H, seeded(5), [bg.colors[0], ...style.palette.slice(1)], zones, Math.min(W, H));
  if (bg.type === 'paper' || bg.noise) grain(g, W, H, bg.noise || 12);
}

/** Text size (px on a W x H canvas) that fits `text` into a box of bw x bh with the given type settings. */
export function fitText(text, t, bw, bh, g = new OffscreenCanvas(8, 8).getContext('2d')) {
  const lines = String(text).split('\n').map((l) => (t.upper ? l.toUpperCase() : l));
  g.font = `${t.weight} 100px ${fontStack(t.font)}`;
  g.letterSpacing = `${t.spacing || 0}px`;
  const w = Math.max(...lines.map((l) => g.measureText(l).width), 1);
  const lh = t.lineHeight || 1;
  const k = Math.min((bw * 0.96) / w, bh / ((lines.length - 1) * lh + 1) / 1.0);
  return { px: Math.max(6, 100 * k), lines, width: w * k };
}

function drawText(g, text, t, box, W, H) {
  const bw = box.w * W, bh = box.h * H;
  const { px, lines } = fitText(text, t, bw, bh, g);
  g.font = `${t.weight} ${px}px ${fontStack(t.font)}`;
  g.letterSpacing = `${((t.spacing || 0) * px) / 100}px`;
  g.fillStyle = t.color; g.textBaseline = 'alphabetic';
  const lh = px * (t.lineHeight || 1), th = lh * (lines.length - 1) + px;
  const y0 = box.y * H + (bh - th) / 2 + px * 0.8;
  lines.forEach((l, i) => {
    const lw = g.measureText(l).width;
    const x = t.align === 'left' ? box.x * W : t.align === 'right' ? (box.x + box.w) * W - lw : box.x * W + (bw - lw) / 2;
    g.fillText(l, x, y0 + i * lh);
  });
  g.letterSpacing = '0px';
}

/** A stand-in photo: sky, sun, hills. */
function fakePhoto(g, x, y, w, h, seed) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  const sky = g.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, ['#8fb8de', '#e7b98f', '#9aa7c9'][seed % 3]); sky.addColorStop(1, '#f3dcc2');
  g.fillStyle = sky; g.fillRect(x, y, w, h);
  g.fillStyle = '#fff3d6'; g.beginPath(); g.arc(x + w * 0.7, y + h * 0.35, Math.min(w, h) * 0.12, 0, 7); g.fill();
  g.fillStyle = '#6b7a8a'; g.beginPath(); g.moveTo(x, y + h * 0.75); g.lineTo(x + w * 0.35, y + h * 0.45); g.lineTo(x + w * 0.65, y + h * 0.8); g.lineTo(x, y + h); g.fill();
  g.fillStyle = '#3e4c59'; g.beginPath(); g.moveTo(x + w * 0.3, y + h); g.lineTo(x + w * 0.7, y + h * 0.55); g.lineTo(x + w * 1.05, y + h * 0.9); g.lineTo(x + w, y + h); g.fill();
  g.restore();
}

/** Example of a style in a format: background, photos and its type. Used on the style cards. Without `photo` a drawn stand-in is used. */
export function drawExample(canvas, style, zones, W, H, photo = null) {
  const g = canvas.getContext('2d');
  canvas.width = W; canvas.height = H;
  drawBackground(g, style, W, H, zones);
  zones.forEach((z, i) => {
    if (z.kind === 'photo') {
      const r = style.layout === 'bento' || style.id === 'glass' ? Math.min(W, H) * 0.03 : 0;
      g.save(); g.beginPath(); g.roundRect(z.x * W, z.y * H, z.w * W, z.h * H, r); g.clip();
      const [x, y, w, h] = [z.x * W, z.y * H, z.w * W, z.h * H];
      if (photo) { const s = Math.max(w / photo.width, h / photo.height); g.drawImage(photo, x + (w - photo.width * s) / 2, y + (h - photo.height * s) / 2, photo.width * s, photo.height * s); }
      else fakePhoto(g, x, y, w, h, i);
      g.restore();
    }
  });
  for (const z of zones) {
    if (z.kind === 'photo') continue;
    const t = z.kind === 'headline' ? style.head : { ...style.body, lineHeight: 1.2 };
    const box = z.kind === 'headline' ? z : { ...z, h: z.h * 0.6, y: z.y + z.h * 0.2 };
    drawText(g, z.sample, t, box, W, H);
  }
}
