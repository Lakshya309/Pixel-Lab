// One-step texture import: look at the image, decide whether it is a DESIGN (lace, ornament, pattern on a plain
// ground) or a SURFACE (grain, stone, fabric, paint), extract it accordingly, and remember the best settings.
import { extractTexture, extractMask, saveTexture, getAuto } from './store.js';
import { addEffect, setParam } from '../effect-manager.js';
import { selected, emit } from '../state.js';
import { history } from '../history.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const hex = (c) => '#' + c.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
// same metric as extractMask, so the threshold found here carries over
const dist = (a, b) => Math.hypot((a[0] - b[0]) * 0.9, (a[1] - b[1]) * 1.2, (a[2] - b[2]) * 0.8) / 1.7;

function analyse(bitmap, region) {
  const N = 192;
  const g = new OffscreenCanvas(N, N).getContext('2d', { willReadFrequently: true });
  g.drawImage(bitmap, region.x, region.y, region.size, region.size, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N).data;
  const px = (x, y) => { const i = (y * N + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };

  const border = [];
  for (let i = 0; i < N; i++) border.push(px(i, 0), px(i, N - 1), px(0, i), px(N - 1, i));
  const ground = [0, 1, 2].map((k) => border.map((p) => p[k]).sort((a, b) => a - b)[border.length >> 1]);

  // Otsu split of "distance from the ground colour": a strong two-class split means a design on a background
  const hist = new Float64Array(256), D = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = Math.min(255, dist(px(x, y), ground)); D[y * N + x] = v; hist[v | 0]++; }
  const total = N * N;
  let mean = 0, varT = 0;
  for (let i = 0; i < 256; i++) mean += (i * hist[i]) / total;
  for (let i = 0; i < 256; i++) varT += ((i - mean) ** 2 * hist[i]) / total;
  let w = 0, m = 0, best = 0, thr = 0, sep = 0;
  for (let i = 0; i < 255; i++) {
    w += hist[i] / total; m += (i * hist[i]) / total;
    if (w <= 0 || w >= 1) continue;
    const between = (mean * w - m) ** 2 / (w * (1 - w));
    if (between > best) { best = between; thr = i + 1; sep = (mean - m) / (1 - w) - m / w; }
  }

  let fg = 0, edges = 0, rough = 0, borderGround = 0;
  const sum = [0, 0, 0];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const on = D[y * N + x] > thr, p = px(x, y);
    if (on) { fg++; sum[0] += p[0]; sum[1] += p[1]; sum[2] += p[2]; }
    if (x < N - 1) { if (on !== D[y * N + x + 1] > thr) edges++; rough += Math.abs(p[1] - px(x + 1, y)[1]); }
    if (y < N - 1 && on !== D[(y + 1) * N + x] > thr) edges++;
  }
  for (const p of border) if (dist(p, ground) <= thr) borderGround++;
  const cover = fg / total;
  const eta = varT > 0 ? best / varT : 0;
  return {
    design: eta > 0.72 && sep > 55 && cover > 0.04 && cover < 0.7,
    ground: hex(ground), thr, cover,
    ink: fg ? sum.map((v) => v / fg) : [244, 238, 230],
    stroke: (2 * fg) / Math.max(1, edges) * (1024 / N), // mean stroke width in texture texels
    rough: rough / (total - N),
    plainBorder: borderGround / border.length > 0.94,
  };
}

/** Extract + store one image. Returns { id, kind, persisted }. */
export async function importTexture(bitmap, name) {
  const size = Math.min(bitmap.width, bitmap.height);
  const region = { size, x: (bitmap.width - size) / 2, y: (bitmap.height - size) / 2 };
  const a = analyse(bitmap, region);
  let canvas, auto;
  if (a.design) {
    canvas = extractMask(bitmap, region, { colors: [a.ground], fuzz: clamp(a.thr / 0.7, 20, 220), select: 0, invert: true, mirror: !a.plainBorder });
    const [r, g, b] = a.ink;
    const colourful = (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(1, Math.max(r, g, b)) > 0.3;
    const bevel = Math.round(clamp(a.stroke * 0.35, 3, 16));
    auto = {
      effect: 'lab-bevel',
      params: {
        tile: 0.6, size: bevel, depth: 3.2, angle: 120, elevation: 0.75, style: 0, fill: 0,
        color: colourful ? hex(a.ink) : '#f4eee6', fillOp: 1, hiOp: 0.85, loOp: 0.6, drop: 0.55,
        distance: Math.round(clamp(bevel * 1.6, 8, 26)), blur: Math.round(clamp(bevel, 5, 14)), invert: false, tiled: true,
      },
    };
  } else {
    // coarse, high-contrast surfaces get a larger feature window and a gentler relief
    canvas = extractTexture(bitmap, region, { detail: Math.round(clamp(56 - a.rough * 2, 18, 56)), gain: 1, seamless: true });
    const busy = clamp(a.rough / 18, 0, 1);
    auto = {
      effect: 'lab-emboss',
      params: {
        tile: 0.65, depth: +(3.4 - busy * 1.4).toFixed(1), angle: 135, elevation: 0.9,
        strength: +(0.9 - busy * 0.25).toFixed(2), gloss: 0.25, tone: 0.12, contrast: 1, invert: false,
      },
    };
  }
  const saved = await saveTexture(name, canvas, auto);
  return { ...saved, kind: a.design ? 'design' : 'surface' };
}

/** Put a texture on the image with its remembered settings (reusing the selected effect when it fits). */
export function applyTexture(id, targetType) {
  const auto = getAuto(id);
  const sel = selected();
  const type = targetType || auto?.effect || 'lab-emboss';
  if (sel && sel.type === type) {
    const params = { ...(auto?.effect === type ? auto.params : {}), texture: id };
    for (const [k, v] of Object.entries(params)) setParam(sel.id, k, v, false);
    history.commit();
    emit('structure');
  } else addEffect(type, { ...(auto?.effect === type ? auto.params : {}), texture: id });
}

/** Import any number of image files and apply the last one. */
export async function importTextureFiles(files, toast) {
  let last, designs = 0, surfaces = 0, unsaved = false;
  for (const f of files) {
    try {
      const bmp = await createImageBitmap(f);
      last = await importTexture(bmp, f.name.replace(/\.[^.]+$/, ''));
      bmp.close();
      last.kind === 'design' ? designs++ : surfaces++;
      unsaved ||= !last.persisted;
    } catch (e) { console.warn(e); toast('Could not use ' + f.name, true); }
  }
  if (!last) return;
  applyTexture(last.id);
  const what = [designs && `${designs} design${designs > 1 ? 's' : ''}`, surfaces && `${surfaces} surface${surfaces > 1 ? 's' : ''}`].filter(Boolean).join(' and ');
  toast(`Added ${what} with auto settings${unsaved ? ' (this session only: browser storage unavailable)' : ''}`, unsaved);
}

export function pickTextureFiles(toast) {
  const i = document.createElement('input');
  i.type = 'file'; i.multiple = true; i.accept = 'image/png,image/jpeg,image/webp';
  i.onchange = () => importTextureFiles([...i.files], toast);
  i.click();
}
