// Rasterises the glyph MASK (white text, transparent background). All looks are made by the GPU text shader.
import { fontStack } from './fonts.js';

export function rasterizeMask(v, w, h, s) {
  const c = new OffscreenCanvas(w, h);
  const text = v.uppercase ? String(v.text ?? '').toUpperCase() : String(v.text ?? '');
  const out = { canvas: c, bbox: [0.3, 0.3, 0.7, 0.7] };
  if (!text.trim()) return out;
  const g = c.getContext('2d');
  const lines = text.split('\n');
  const size = Math.max(2, v.size * s);
  g.font = `${v.italic ? 'italic ' : ''}${v.weight} ${size}px ${fontStack(v.font)}`;
  g.letterSpacing = `${v.spacing * s}px`;
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  const widths = lines.map((l) => Math.max(0, g.measureText(l).width - v.spacing * s));
  const bw = Math.max(...widths, 1);
  const lh = size * v.lineHeight;
  const th = lh * (lines.length - 1) + size;
  const cx = v.x * w, cy = v.y * h, rot = (v.rotation * Math.PI) / 180;
  g.translate(cx, cy);
  g.rotate(rot);
  g.fillStyle = '#fff';
  g.strokeStyle = '#fff';
  g.lineWidth = Math.max(0, v.thicken || 0) * 2 * s;
  lines.forEach((t, i) => {
    const x = v.align === 'left' ? -bw / 2 : v.align === 'right' ? bw / 2 - widths[i] : -widths[i] / 2;
    const y = -th / 2 + size * 0.8 + i * lh;
    if (g.lineWidth > 0) g.strokeText(t, x, y);
    g.fillText(t, x, y);
  });
  // bbox of the visible glyph block (rotated corners)
  const hw = bw / 2, y0 = -th / 2 + size * 0.1, y1 = th / 2 - size * 0.02;
  let x0 = 1e9, x1 = -1e9, ya = 1e9, yb = -1e9;
  for (const [px, py] of [[-hw, y0], [hw, y0], [hw, y1], [-hw, y1]]) {
    const X = cx + px * Math.cos(rot) - py * Math.sin(rot), Y = cy + px * Math.sin(rot) + py * Math.cos(rot);
    x0 = Math.min(x0, X); x1 = Math.max(x1, X); ya = Math.min(ya, Y); yb = Math.max(yb, Y);
  }
  out.bbox = [ya / h, yb / h, x0 / w, x1 / w];
  return out;
}
