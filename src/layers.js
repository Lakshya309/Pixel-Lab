// Extra pictures placed on the canvas. The stack entry holds only an asset id + placement, so undo snapshots
// stay small; the decoded bitmaps live here for the session.
//
// Placement is resolution independent: x / y = centre as a fraction of the canvas, size = width in % of the
// canvas width. Preview and full-resolution export therefore match.
import { R, TOG } from './effects/helpers.js';
import { fitBitmap } from './image-loader.js';

const assets = new Map(); // id -> { id, name, w, h, full, small, thumb }
let n = 0;

export async function addAsset({ bitmap, name }) {
  const small = await fitBitmap(bitmap, 1600);
  const t = new OffscreenCanvas(72, 72), g = t.getContext('2d');
  const k = Math.max(72 / bitmap.width, 72 / bitmap.height);
  g.imageSmoothingQuality = 'high';
  g.drawImage(small, (72 - bitmap.width * k) / 2, (72 - bitmap.height * k) / 2, bitmap.width * k, bitmap.height * k);
  const thumb = URL.createObjectURL(await t.convertToBlob());
  const a = { id: 'img' + ++n, name: name || 'Image', w: bitmap.width, h: bitmap.height, full: bitmap, small, thumb };
  assets.set(a.id, a);
  return a;
}
export const getAsset = (id) => assets.get(id) || null;

/** Free bitmaps nothing refers to any more (only safe when the undo history has been cleared). */
export function pruneAssets(stack) {
  const used = new Set(stack.map((f) => f.params?.asset));
  for (const [id, a] of assets) {
    if (used.has(id)) continue;
    a.full.close(); a.small.close(); URL.revokeObjectURL(a.thumb);
    assets.delete(id);
  }
}

export const IMAGE_DEF = {
  id: 'image', name: 'Image', category: 'layer', image: true,
  params: [
    { key: 'asset', label: 'Picture', type: 'asset', def: null },
    R('size', 'Size', 1, 400, 50, 0.1, { unit: '%' }),
    R('rotation', 'Rotation', -180, 180, 0, 0.5, { unit: '°' }),
    R('corner', 'Rounded corners', 0, 50, 0, 0.5, { unit: '%' }),
    TOG('flipX', 'Flip left to right', false),
    TOG('flipY', 'Flip upside down', false),
    R('x', 'Position X', -0.5, 1.5, 0.5, 0.001),
    R('y', 'Position Y', -0.5, 1.5, 0.5, 0.001),
    { key: 'frame', label: '', type: 'hidden', def: 0 },
    // crop: share of the source picture cut from each edge (left, top, right, bottom)
    { key: 'cl', label: '', type: 'hidden', def: 0 }, { key: 'ct', label: '', type: 'hidden', def: 0 },
    { key: 'cr', label: '', type: 'hidden', def: 0 }, { key: 'cb', label: '', type: 'hidden', def: 0 },
  ],
};

/** Name shown for a stack entry: file name for pictures, effect name otherwise. */
export const layerName = (fx, def) => (def.image && getAsset(fx.params.asset)?.name) || def.name;

/** The part of the source picture that is shown (px of the full-resolution picture). */
export function cropOf(a, p) {
  const l = p.cl || 0, t = p.ct || 0, r = p.cr || 0, b = p.cb || 0;
  return { sx: a.w * l, sy: a.h * t, sw: Math.max(1, a.w * (1 - l - r)), sh: Math.max(1, a.h * (1 - t - b)) };
}
export const isCropped = (p) => !!(p.cl || p.ct || p.cr || p.cb);

/** Centre, width, height (px) and angle (rad) of a picture on a W x H canvas. */
export function layerBox(p, W, H) {
  const a = getAsset(p.asset);
  if (!a) return null;
  const c = cropOf(a, p);
  const w = (p.size / 100) * W;
  return { cx: p.x * W, cy: p.y * H, w, h: p.frame > 0 ? w * p.frame : (w * c.sh) / c.sw, a: (p.rotation * Math.PI) / 180 };
}

/** Is the point (canvas px) inside the picture's rotated box? */
export function hitLayer(p, W, H, px, py) {
  const b = layerBox(p, W, H);
  if (!b) return false;
  const c = Math.cos(b.a), s = Math.sin(b.a), dx = px - b.cx, dy = py - b.cy;
  return Math.abs(dx * c + dy * s) <= b.w / 2 && Math.abs(dy * c - dx * s) <= b.h / 2;
}

/** size (%) that makes a picture fit inside / cover a share of the canvas. */
export function sizeFor(a, W, H, share = 1, cover = false) {
  const k = Math[cover ? 'max' : 'min']((W * share) / a.w, (H * share) / a.h);
  return Math.min(400, Math.max(1, (a.w * k * 100) / W));
}

/** Starting placement for newly added pictures: one goes in the middle, several are spread over a grid. */
export function placeNew(list, W, H, taken = []) {
  const cols = Math.ceil(Math.sqrt((list.length * W) / H)) || 1;
  const grid = list.length > 1 ? Math.min(cols, list.length) : 1;
  const rows = Math.ceil(list.length / grid);
  return list.map((a, i) => {
    const r = Math.floor(i / grid), inRow = r === rows - 1 ? list.length - r * grid : grid;
    let x = ((i % grid) + 0.5) / inRow, y = (r + 0.5) / rows;
    if (list.length === 1) while (taken.some((t) => Math.abs(t.x - x) < 0.005 && Math.abs(t.y - y) < 0.005) && x < 0.9) { x += 0.03; y += 0.03; }
    const k = list.length === 1
      ? Math.min(1, (W * 0.6) / a.w, (H * 0.6) / a.h) // never enlarge a small picture
      : Math.min((W * 0.86) / grid / a.w, (H * 0.86) / rows / a.h);
    return { asset: a.id, x, y, size: Math.min(400, Math.max(1, (a.w * k * 100) / W)) };
  });
}

let surface = null;
/** Draw a picture at its place on a transparent w x h canvas. */
export function rasterizeLayer(v, w, h) {
  const a = getAsset(v.asset);
  if (!surface || surface.width !== w || surface.height !== h) surface = new OffscreenCanvas(w, h);
  const g = surface.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  const b = layerBox(v, w, h);
  g.translate(b.cx, b.cy);
  g.rotate(b.a);
  g.scale(v.flipX ? -1 : 1, v.flipY ? -1 : 1);
  g.imageSmoothingQuality = 'high';
  g.save();
  if (v.corner > 0 || v.frame > 0) { g.beginPath(); g.roundRect(-b.w / 2, -b.h / 2, b.w, b.h, (Math.min(b.w, b.h) * (v.corner || 0)) / 100); g.clip(); }
  // in a frame the photo covers the box and the overflow is cropped
  const c = cropOf(a, v);
  const k = v.frame > 0 ? Math.max(b.w / c.sw, b.h / c.sh) : b.w / c.sw;
  const dw = c.sw * k, dh = c.sh * k;
  const src = dw <= (c.sw * a.small.width) / a.w ? a.small : a.full, q = src.width / a.w; // the small copy is enough when shrinking
  g.drawImage(src, c.sx * q, c.sy * q, c.sw * q, c.sh * q, -dw / 2, -dh / 2, dw, dh);
  g.restore();
  return surface;
}
