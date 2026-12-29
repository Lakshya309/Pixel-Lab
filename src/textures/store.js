// Texture library: built-in procedural height maps (generated locally, nothing downloaded) and textures
// extracted from the user's own photos (persisted in IndexedDB). Effects store only the texture id.
import { emit } from '../state.js';

export const TEX_SIZE = 1024;

// ---- procedural built-ins --------------------------------------------------------------
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/** Tileable value noise sampled on a `period` x `period` lattice. */
function noise(period, seed, periodY = period) {
  const r = rng(seed);
  const g = Float32Array.from({ length: period * periodY }, r);
  return (u, v) => {
    const x = u * period, y = v * periodY;
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const at = (i, j) => g[(((j % periodY) + periodY) % periodY) * period + (((i % period) + period) % period)];
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

/** Tileable Worley noise: distance difference between the two nearest points (0 on cell borders). */
function cells(n, seed) {
  const r = rng(seed);
  const pts = Array.from({ length: n * n }, () => [r(), r()]);
  return (u, v) => {
    const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y);
    let a = 9, b = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const p = pts[((yi + j + n) % n) * n + ((xi + i + n) % n)];
      const d = Math.hypot(xi + i + p[0] - x, yi + j + p[1] - y);
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    return b - a;
  };
}

function paint(fn) {
  const c = new OffscreenCanvas(TEX_SIZE, TEX_SIZE);
  const g = c.getContext('2d');
  const img = g.createImageData(TEX_SIZE, TEX_SIZE);
  for (let y = 0; y < TEX_SIZE; y++) for (let x = 0; x < TEX_SIZE; x++) {
    const i = (y * TEX_SIZE + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = fn(x / TEX_SIZE, y / TEX_SIZE) * 255;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

const BUILTIN = {
  paper: ['Paper', () => { const a = noise(256, 1), b = noise(512, 2), c = noise(32, 3); return (u, v) => 0.5 + (a(u, v) - 0.5) * 0.35 + (b(u, v) - 0.5) * 0.25 + (c(u, v) - 0.5) * 0.2; }],
  canvas: ['Canvas weave', () => { const n = noise(256, 4); return (u, v) => { const wx = Math.sin(u * Math.PI * 2 * 90), wy = Math.sin(v * Math.PI * 2 * 90); return 0.5 + (wx * wy > 0 ? Math.abs(wx) : Math.abs(wy)) * 0.45 - 0.22 + (n(u, v) - 0.5) * 0.25; }; }],
  concrete: ['Concrete', () => { const a = noise(12, 5), b = noise(48, 6), c = noise(192, 7), d = noise(512, 8); return (u, v) => { const h = a(u, v) * 0.4 + b(u, v) * 0.3 + c(u, v) * 0.2 + d(u, v) * 0.1; return d(v, u) > 0.83 && c(v, u) > 0.6 ? h - 0.3 : h; }; }],
  brushed: ['Brushed metal', () => { const a = noise(8, 9, 512), b = noise(32, 10, 256); return (u, v) => 0.5 + (a(u, v) - 0.5) * 0.6 + (b(u, v) - 0.5) * 0.25; }],
  cracked: ['Cracked paint', () => { const w = cells(9, 11), f = cells(28, 12), n = noise(64, 13); return (u, v) => { const du = u + (n(u, v) - 0.5) * 0.03, dv = v + (n(v, u) - 0.5) * 0.03; const k = Math.min(1, w((du + 1) % 1, (dv + 1) % 1) * 14); const s = Math.min(1, f((du + 1) % 1, (dv + 1) % 1) * 6); return 0.12 + k * 0.55 + s * 0.12 + (n(u, v) - 0.5) * 0.15; }; }],
  crumpled: ['Crumpled paper', () => { const a = cells(5, 14), b = cells(11, 15), n = noise(256, 16); return (u, v) => 0.25 + a(u, v) * 0.45 + b(u, v) * 0.25 + (n(u, v) - 0.5) * 0.08; }],
  leather: ['Leather', () => { const a = cells(34, 17), n = noise(48, 18); return (u, v) => Math.min(1, Math.sqrt(a(u, v)) * 0.7 + n(u, v) * 0.3); }],
  grunge: ['Grunge wear', () => { const a = noise(6, 19), b = noise(24, 20), c = noise(96, 21), d = noise(384, 22); return (u, v) => Math.max(0, Math.min(1, (a(u, v) * 0.4 + b(u, v) * 0.3 + c(u, v) * 0.2 + d(u, v) * 0.1 - 0.5) * 2.2 + 0.5)); }],
};

function lace() {
  const c = new OffscreenCanvas(TEX_SIZE, TEX_SIZE), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
  g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round';
  const step = TEX_SIZE / 2, ring = (x, y, r, w) => { g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); };
  const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  // net ground
  g.lineWidth = 4;
  for (let i = -TEX_SIZE; i <= TEX_SIZE * 2; i += 64) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + TEX_SIZE, TEX_SIZE); g.stroke();
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i - TEX_SIZE, TEX_SIZE); g.stroke();
  }
  const flower = (x, y, R) => {
    g.fillStyle = '#000'; dot(x, y, R * 1.02); g.fillStyle = '#fff';
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; dot(x + Math.cos(a) * R, y + Math.sin(a) * R, R * 0.09); }
    ring(x, y, R * 0.82, 10);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.save(); g.translate(x, y); g.rotate(a);
      g.lineWidth = 12; g.beginPath(); g.ellipse(R * 0.46, 0, R * 0.28, R * 0.15, 0, 0, Math.PI * 2); g.stroke();
      dot(R * 0.46, 0, R * 0.05); g.restore();
    }
    ring(x, y, R * 0.17, 11); dot(x, y, R * 0.07);
  };
  for (let j = 0; j <= 2; j++) for (let i = 0; i <= 2; i++) flower(i * step, j * step, step * 0.4);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) flower((i + 0.5) * step, (j + 0.5) * step, step * 0.24);
  return c;
}
BUILTIN.lace = ['Lace', null];

const builtinCache = new Map();
const builtinCanvas = (key) => {
  if (!builtinCache.has(key)) builtinCache.set(key, key === 'lace' ? lace() : paint(BUILTIN[key][1]()));
  return builtinCache.get(key);
};

// ---- user textures ----------------------------------------------------------------------
const user = new Map(); // id -> { id, name, canvas }
const DEFAULT_ID = 'builtin:paper';

export const listTextures = () => [
  ...[...user.values()].map((t) => ({ id: t.id, name: t.name, user: true, auto: t.auto })),
  ...Object.keys(BUILTIN).map((k) => ({ id: 'builtin:' + k, name: BUILTIN[k][0], user: false })),
];

/** Always returns something drawable: an unknown / deleted id falls back to the paper built-in. */
export function getTexture(id) {
  const u = user.get(id);
  if (u) return { key: u.id, canvas: u.canvas };
  const k = String(id).startsWith('builtin:') && BUILTIN[String(id).slice(8)] ? String(id).slice(8) : 'paper';
  return { key: 'builtin:' + k, canvas: builtinCanvas(k) };
}

const thumbs = new Map();
export function textureThumb(id) {
  const t = getTexture(id);
  if (!thumbs.has(t.key)) {
    const c = document.createElement('canvas'); c.width = c.height = 96;
    const part = t.key === 'builtin:lace' || t.key.startsWith('user:') ? t.canvas.width : 512;
    c.getContext('2d').drawImage(t.canvas, 0, 0, part, part, 0, 0, 96, 96);
    thumbs.set(t.key, c.toDataURL());
  }
  return thumbs.get(t.key);
}

const DB = 'pixellab-textures';
const openDb = () => new Promise((res, rej) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore('textures', { keyPath: 'id' });
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
const idb = async (mode, fn) => {
  const db = await openDb();
  try {
    return await new Promise((res, rej) => {
      const t = db.transaction('textures', mode);
      const out = fn(t.objectStore('textures'));
      t.oncomplete = () => res(out?.result);
      t.onerror = () => rej(t.error);
    });
  } finally { db.close(); }
};

export async function restoreTextures() {
  try {
    for (const rec of (await idb('readonly', (s) => s.getAll())) || []) {
      const bmp = await createImageBitmap(rec.blob);
      const canvas = new OffscreenCanvas(bmp.width, bmp.height);
      canvas.getContext('2d').drawImage(bmp, 0, 0);
      bmp.close();
      user.set(rec.id, { id: rec.id, name: rec.name, canvas, auto: rec.auto });
    }
  } catch (e) { console.warn('texture storage unavailable', e); }
  emit('textures');
}

export const getAuto = (id) => user.get(id)?.auto || null;

export async function saveTexture(name, canvas, auto = null) {
  const id = 'user:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const rec = { id, name: name.trim() || 'My texture', canvas, auto };
  user.set(id, rec);
  let persisted = true;
  try {
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    await idb('readwrite', (s) => s.put({ id, name: rec.name, blob, auto }));
  } catch (e) { console.warn('could not store texture', e); persisted = false; }
  emit('textures');
  return { id, persisted };
}

export async function removeTexture(id) {
  user.delete(id);
  thumbs.delete(id);
  try { await idb('readwrite', (s) => s.delete(id)); } catch (e) { console.warn(e); }
  emit('textures');
}

export { DEFAULT_ID };

// ---- extraction -------------------------------------------------------------------------
/**
 * Pull the surface texture out of a square region of a photo: luminance minus its blurred self
 * (removes lighting and colour, keeps grain/cracks/weave), normalised to mid-grey.
 *  detail: feature size to keep, in output pixels    gain: contrast    seamless: cross-fade edges
 */
export function extractTexture(bitmap, { x, y, size }, { detail = 24, gain = 1, seamless = true } = {}, out = TEX_SIZE) {
  const c = new OffscreenCanvas(out, out);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(bitmap, x, y, size, size, 0, 0, out, out);
  const img = g.getImageData(0, 0, out, out);
  const n = out * out;
  const lum = new Float32Array(n);
  for (let i = 0; i < n; i++) lum[i] = (0.299 * img.data[i * 4] + 0.587 * img.data[i * 4 + 1] + 0.114 * img.data[i * 4 + 2]) / 255;

  // box blur ×2 with running sums
  const radius = Math.max(1, Math.round((detail * out) / TEX_SIZE));
  const low = Float32Array.from(lum), tmp = new Float32Array(n);
  const blur1d = (src, dst, step, stride) => {
    for (let line = 0; line < out; line++) {
      const o = line * stride;
      const at = (i) => src[o + Math.min(out - 1, Math.max(0, i)) * step];
      let sum = 0;
      for (let i = -radius; i <= radius; i++) sum += at(i);
      for (let i = 0; i < out; i++) { dst[o + i * step] = sum / (2 * radius + 1); sum += at(i + radius + 1) - at(i - radius); }
    }
  };
  for (let k = 0; k < 2; k++) { blur1d(low, tmp, 1, out); blur1d(tmp, low, out, 1); }

  const hi = new Float32Array(n);
  let sq = 0;
  for (let i = 0; i < n; i++) { hi[i] = lum[i] - low[i]; sq += hi[i] * hi[i]; }
  const norm = (0.18 / Math.max(0.01, Math.sqrt(sq / n))) * gain;

  const half = out >> 1;
  for (let py = 0; py < out; py++) for (let px = 0; px < out; px++) {
    let v = hi[py * out + px];
    if (seamless) {
      // blend towards a half-offset copy near the borders, so opposite edges match
      const wx = Math.min(1, Math.min(px, out - 1 - px) / (out * 0.18));
      const wy = Math.min(1, Math.min(py, out - 1 - py) / (out * 0.18));
      const w = wx * wy;
      if (w < 1) {
        const other = hi[((py + half) % out) * out + ((px + half) % out)];
        v = (v * w + other * (1 - w)) / Math.hypot(w, 1 - w);
      }
    }
    const i = (py * out + px) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 127.5 + v * norm * 255;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/**
 * Photoshop-style colour range on a square region: white = selected. `mirror` folds the crop into a
 * seamless 2 x 2 tile without ghosting the shapes.
 */
export function extractMask(bitmap, { x, y, size }, { colors = [], fuzz = 60, select = 0, invert = false, mirror = true } = {}, out = TEX_SIZE) {
  const part = mirror ? out >> 1 : out;
  const c = new OffscreenCanvas(part, part);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(bitmap, x, y, size, size, 0, 0, part, part);
  const img = g.getImageData(0, 0, part, part);
  const d = img.data;
  const picks = colors.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  const step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a || 1))); return t * t * (3 - 2 * t); };
  const f = Math.max(1, fuzz);
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], gr = d[i + 1], b = d[i + 2], l = 0.299 * r + 0.587 * gr + 0.114 * b;
    let w = 0;
    if (select === 1) w = step(190 - f * 0.5, 190 + f * 0.25, l);
    else if (select === 2) w = 1 - step(45, 45 + f, Math.abs(l - 128));
    else if (select === 3) w = 1 - step(65 - f * 0.25, 65 + f * 0.5, l);
    else for (const p of picks) w = Math.max(w, 1 - step(f * 0.4, f, Math.hypot((r - p[0]) * 0.9, (gr - p[1]) * 1.2, (b - p[2]) * 0.8) / 1.7));
    if (invert) w = 1 - w;
    d[i] = d[i + 1] = d[i + 2] = w * d[i + 3];
    d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  if (!mirror) return c;
  const full = new OffscreenCanvas(out, out), fg = full.getContext('2d');
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    fg.setTransform(sx, 0, 0, sy, sx < 0 ? out : 0, sy < 0 ? out : 0);
    fg.drawImage(c, 0, 0);
  }
  return full;
}

/** Pack a design for the bevel shader: R = mask, G = blurred by `bevel` texels, B = blurred by `shadow`. */
export function bevelMaps(id, bevel, shadow) {
  const mask = getTexture(id).canvas;
  const N = TEX_SIZE, pad = 96;
  const out = new OffscreenCanvas(N, N), og = out.getContext('2d');
  og.fillStyle = '#000'; og.fillRect(0, 0, N, N);
  // wrap the tile around itself first so the blur has no seam at the edges
  const wrap = new OffscreenCanvas(N + pad * 2, N + pad * 2), wg = wrap.getContext('2d');
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) wg.drawImage(mask, pad + i * N, pad + j * N, N, N);
  const tmp = new OffscreenCanvas(N, N), tg = tmp.getContext('2d');
  for (const [blur, colour] of [[0, '#f00'], [bevel, '#0f0'], [shadow, '#00f']]) {
    tg.globalCompositeOperation = 'copy';
    tg.filter = blur ? `blur(${blur}px)` : 'none';
    tg.drawImage(wrap, -pad, -pad);
    tg.filter = 'none';
    tg.globalCompositeOperation = 'multiply';
    tg.fillStyle = colour; tg.fillRect(0, 0, N, N);
    og.globalCompositeOperation = 'lighter';
    og.drawImage(tmp, 0, 0);
  }
  return out;
}
