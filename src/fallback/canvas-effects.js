// Canvas 2D / CPU fallback engine, used only when WebGPU is unavailable (or forced with ?engine=canvas).
// It implements a subset of the effects with plain JS pixel loops. Unsupported effects are skipped and
// flagged in the UI - the app never pretends the GPU engine is running.
import { runCpu } from '../cpu/engine.js';
import { hex2rgb } from '../effects/helpers.js';
import { rasterizeLayer, getAsset } from '../layers.js';

const clamp8 = (x) => (x < 0 ? 0 : x > 255 ? 255 : x);
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
const hash = (x, y, s) => { let n = Math.imul(x * 374761393 + y * 668265263 + s * 2147483647, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

const gradLookup = (stops, t, interp) => {
  const st = [...stops].sort((a, b) => a.pos - b.pos).map((s) => ({ pos: s.pos, c: hex2rgb(s.color) }));
  if (t <= st[0].pos) return st[0].c;
  for (let i = 0; i < st.length - 1; i++) {
    if (t <= st[i + 1].pos) {
      let k = Math.min(1, Math.max(0, (t - st[i].pos) / Math.max(1e-5, st[i + 1].pos - st[i].pos)));
      if (+interp === 1) k = k * k * (3 - 2 * k);
      if (+interp === 2) k = 0;
      return st[i].c.map((c, j) => c + (st[i + 1].c[j] - c) * k);
    }
  }
  return st[st.length - 1].c;
};

const gradient = (mode) => (d, w, h, v) => {
  const stops = mode === 'duo' ? [{ pos: 0, color: v.shadow }, { pos: 1, color: v.highlight }]
    : mode === 'tri' ? [{ pos: 0, color: v.shadow }, { pos: v.midPos, color: v.mid }, { pos: 1, color: v.highlight }] : v.stops;
  const lut = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    let t = Math.min(1, Math.max(0, (i / 255 - 0.5) * v.contrast + 0.5 + v.brightness));
    t = t + (t * t * (3 - 2 * t) - t) * (v.curve ?? 0);
    if ((v.posterize ?? 0) > 1.5) t = Math.floor(t * v.posterize - 1e-4) / (v.posterize - 1);
    if (v.reverse) t = 1 - t;
    const c = gradLookup(stops, Math.min(1, Math.max(0, t)), v.interp);
    lut.set([c[0] * 255, c[1] * 255, c[2] * 255], i * 3);
  }
  for (let i = 0; i < d.length; i += 4) {
    const y = Math.round(lum(d[i], d[i + 1], d[i + 2])) * 3;
    d[i] = lut[y]; d[i + 1] = lut[y + 1]; d[i + 2] = lut[y + 2];
  }
};

const shift = (d, w, h, ox, oy, ch) => {
  const src = new Uint8ClampedArray(d);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = Math.min(w - 1, Math.max(0, Math.round(x - ox))), sy = Math.min(h - 1, Math.max(0, Math.round(y - oy)));
    d[(y * w + x) * 4 + ch] = src[(sy * w + sx) * 4 + ch];
  }
};

const boxBlur = (d, w, h, r) => {
  r = Math.max(0, Math.round(r));
  if (!r) return;
  const tmp = new Float32Array(w * h * 4);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) for (let c = 0; c < 4; c++) {
      let acc = 0, n = 0;
      for (let x = -r; x <= r; x++) { const xx = Math.min(w - 1, Math.max(0, x)); acc += d[(y * w + xx) * 4 + c]; n++; }
      for (let x = 0; x < w; x++) {
        tmp[(y * w + x) * 4 + c] = acc / n;
        const a = Math.min(w - 1, x + r + 1), b = Math.max(0, x - r);
        acc += d[(y * w + a) * 4 + c] - d[(y * w + b) * 4 + c];
      }
    }
    for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) {
      let acc = 0, n = 0;
      for (let y = -r; y <= r; y++) { const yy = Math.min(h - 1, Math.max(0, y)); acc += tmp[(yy * w + x) * 4 + c]; n++; }
      for (let y = 0; y < h; y++) {
        d[(y * w + x) * 4 + c] = acc / n;
        const a = Math.min(h - 1, y + r + 1), b = Math.max(0, y - r);
        acc += tmp[(a * w + x) * 4 + c] - tmp[(b * w + x) * 4 + c];
      }
    }
  }
};

const bayer4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

const SUPPORTED = {
  'grad-duo': gradient('duo'), 'grad-tri': gradient('tri'), 'grad-multi': gradient('multi'),
  'grad-reverse': gradient('multi'), 'grad-poster': gradient('multi'), 'grad-contrast': gradient('multi'),
  'glitch-rgb': (d, w, h, v, s) => {
    const a = (v.direction * Math.PI) / 180, dx = Math.cos(a) * s, dy = Math.sin(a) * s;
    shift(d, w, h, dx * v.rOff, dy * v.rOff, 0); shift(d, w, h, dx * v.gOff, dy * v.gOff, 1); shift(d, w, h, dx * v.bOff, dy * v.bOff, 2);
  },
  'glitch-chroma': (d, w, h, v, s) => { shift(d, w, h, v.rOff * s, 0, 0); shift(d, w, h, v.bOff * s, 0, 2); },
  'glitch-hdisp': (d, w, h, v, s) => {
    const src = new Uint8ClampedArray(d);
    for (let y = 0; y < h; y++) {
      const sl = Math.floor((y / h) * v.slices);
      if (hash(sl, 1, v.seed) > v.intensity) continue;
      const off = Math.round((hash(sl, 2, v.seed) - 0.5) * 2 * v.strength * s);
      for (let x = 0; x < w; x++) { const sx = Math.min(w - 1, Math.max(0, x - off)); for (let c = 0; c < 3; c++) d[(y * w + x) * 4 + c] = src[(y * w + sx) * 4 + c]; }
    }
  },
  'glitch-scan': (d, w, h, v, s) => {
    const per = Math.max(1.5, v.scanFreq * s);
    for (let y = 0; y < h; y++) {
      const k = 1 - v.intensity * (1 - (0.5 + 0.5 * Math.sin((y / per) * Math.PI * 2)));
      for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; }
    }
  },
  'glitch-noise': (d, w, h, v, s) => {
    const bs = Math.max(1, Math.round(v.strength * s));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = (hash((x / bs) | 0, (y / bs) | 0, v.seed) - 0.5) * v.noise * 255, i = (y * w + x) * 4;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
  },
  'dither-bayer': (d, w, h, v, s) => {
    const ps = Math.max(1, Math.round(v.pixelSize * s)), n = Math.max(2, Math.round(v.numColors));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = (bayer4[(((y / ps) | 0) & 3) * 4 + (((x / ps) | 0) & 3)] + 0.5) / 16 - 0.5, i = (y * w + x) * 4;
      const g = lum(d[i], d[i + 1], d[i + 2]) / 255 + t * v.intensity * (v.palette === 'gray' ? 1 / (n - 1) : 1) + v.threshold;
      const lv = v.palette === 'gray' ? Math.round(Math.min(1, Math.max(0, g)) * (n - 1)) / (n - 1) : g > 0.5 ? 1 : 0;
      const ink = hex2rgb(v.ink), paper = hex2rgb(v.paper);
      for (let c = 0; c < 3; c++) d[i + c] = (v.palette === 'gray' ? lv : ink[c] + (paper[c] - ink[c]) * lv) * 255;
    }
  },
  'halftone-classic': (d, w, h, v, s) => {
    const cell = Math.max(2, v.spacing * s * v.patternScale), ang = (v.angle * Math.PI) / 180, cs = Math.cos(ang), sn = Math.sin(ang);
    const ink = hex2rgb(v.ink).map((c) => c * 255), paper = hex2rgb(v.paper).map((c) => c * 255);
    const src = new Uint8ClampedArray(d);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const qx = cs * x + sn * y, qy = -sn * x + cs * y;
      const cx = (Math.floor(qx / cell) + 0.5) * cell, cy = (Math.floor(qy / cell) + 0.5) * cell;
      const px = Math.min(w - 1, Math.max(0, Math.round(cs * cx - sn * cy))), py = Math.min(h - 1, Math.max(0, Math.round(sn * cx + cs * cy)));
      const si = (py * w + px) * 4;
      let t = Math.min(1, Math.max(0, (lum(src[si], src[si + 1], src[si + 2]) / 255 - 0.5) * v.contrast + 0.5 + v.brightness));
      t = v.invert ? t : 1 - t;
      const r = 0.5 * v.size * s * v.patternScale * Math.sqrt(t) * v.density;
      const cov = Math.min(1, Math.max(0, r - Math.hypot(qx - cx, qy - cy) + 0.5)), i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) d[i + c] = paper[c] + (ink[c] - paper[c]) * cov;
    }
  },
  'blur-gauss': (d, w, h, v, s) => boxBlur(d, w, h, (v.radius * s) / 2.4),
  'dist-pixelate': (d, w, h, v, s) => {
    const ps = Math.max(1, Math.round(v.size * s)), src = new Uint8ClampedArray(d);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const sx = Math.min(w - 1, Math.floor(x / ps) * ps + (ps >> 1)), sy = Math.min(h - 1, Math.floor(y / ps) * ps + (ps >> 1));
      const si = (sy * w + sx) * 4, i = (y * w + x) * 4;
      d[i] = src[si]; d[i + 1] = src[si + 1]; d[i + 2] = src[si + 2];
    }
  },
  posterize: (d, w, h, v) => { const n = v.levels; for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = (Math.floor((d[i + c] / 255) * n - 1e-4) / (n - 1)) * 255; },
  solarize: (d, w, h, v) => { const t = v.threshold * 255; for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) if (d[i + c] > t) d[i + c] = d[i + c] + (255 - 2 * d[i + c]) * v.amount; },
  invert: (d, w, h, v) => { for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = d[i + c] + (255 - 2 * d[i + c]) * v.amount; },
  vignette: (d, w, h, v) => {
    const col = hex2rgb(v.color).map((c) => c * 255);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const qx = ((x / w - 0.5) * 2) * (1 + (w / h - 1) * v.roundness), qy = (y / h - 0.5) * 2;
      const dd = Math.hypot(qx, qy) / v.size, t = Math.min(1, Math.max(0, (dd - (1 - v.softness)) / (v.softness * 1.5))) * v.amount, i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) d[i + c] += (col[c] - d[i + c]) * t;
    }
  },
  'tex-film': (d, w, h, v, s) => {
    const g = Math.max(1, Math.round(v.grain * s));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = (hash((x / g) | 0, (y / g) | 0, v.seed) - 0.5) * v.intensity * 120, i = (y * w + x) * 4;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
  },
  'tex-noise': (d, w, h, v, s) => SUPPORTED['tex-film'](d, w, h, { ...v, intensity: v.intensity }, s),
};

const blend = (mode, b, t) => {
  b /= 255; t /= 255;
  let r;
  switch (mode) {
    case 1: r = b * t; break;
    case 2: r = 1 - (1 - b) * (1 - t); break;
    case 3: r = b < 0.5 ? 2 * b * t : 1 - 2 * (1 - b) * (1 - t); break;
    case 4: { const dd = b <= 0.25 ? ((16 * b - 12) * b + 4) * b : Math.sqrt(b); r = t <= 0.5 ? b - (1 - 2 * t) * b * (1 - b) : b + (2 * t - 1) * (dd - b); break; }
    case 5: r = t < 0.5 ? 2 * b * t : 1 - 2 * (1 - b) * (1 - t); break;
    case 6: r = Math.abs(b - t); break;
    default: r = t;
  }
  return r * 255;
};

export class CanvasEngine {
  constructor() {
    this.kind = 'canvas2d';
    this.description = 'Canvas 2D fallback (WebGPU unavailable) - reduced effect set';
    this.maxTextureSize = 8192;
    this.ctxs = new WeakMap();
  }
  supports(id, def) { return !!SUPPORTED[id] || !!def?.cpu || !!def?.image; }
  makeSource(bitmap) {
    const c = new OffscreenCanvas(bitmap.width, bitmap.height);
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(bitmap, 0, 0);
    const img = x.getImageData(0, 0, bitmap.width, bitmap.height);
    return { w: img.width, h: img.height, data: img.data };
  }
  releaseSource() {}
  async render(source, stack, opts = {}) {
    const { w, h } = source;
    const s = Math.max(w, h) / (opts.ref || 1200);
    stack = stack.filter((f) => !f.clip); // clipping needs WebGPU: never apply a clipped effect to the whole image
    let cur = new Uint8ClampedArray(source.data);
    for (const fx of stack) {
      const work = new Uint8ClampedArray(cur);
      if (fx.def.image) {
        if (!getAsset(fx.v.asset)) continue;
        const t = rasterizeLayer(fx.v, w, h).getContext('2d').getImageData(0, 0, w, h).data;
        for (let i = 0; i < t.length; i += 4) {
          const a = (t[i + 3] / 255) * fx.opacity, ba = cur[i + 3] / 255, oa = a + ba * (1 - a);
          if (!a) continue;
          for (let c = 0; c < 3; c++) {
            const top = t[i + c] + (blend(fx.blend, cur[i + c], t[i + c]) - t[i + c]) * ba;
            work[i + c] = (top * a + cur[i + c] * ba * (1 - a)) / oa;
          }
          work[i + 3] = oa * 255;
        }
        cur = work;
        continue;
      }
      if (fx.def.cpu) runCpu(fx.def.cpu, work, w, h, fx.v, s);
      else if (SUPPORTED[fx.def.id]) SUPPORTED[fx.def.id](work, w, h, fx.v, s);
      else continue;
      if (fx.opacity < 0.999 || fx.blend !== 0) {
        for (let i = 0; i < work.length; i += 4) for (let c = 0; c < 3; c++) {
          const bl = blend(fx.blend, cur[i + c], clamp8(work[i + c]));
          work[i + c] = cur[i + c] + (bl - cur[i + c]) * fx.opacity;
        }
      }
      cur = work;
      await new Promise((r) => setTimeout(r, 0));
    }
    return { data: cur, w, h, owned: false };
  }
  releaseResult() {}
  present(result, canvas) {
    canvas.width = result.w; canvas.height = result.h;
    let ctx = this.ctxs.get(canvas);
    if (!ctx) { ctx = canvas.getContext('2d'); this.ctxs.set(canvas, ctx); }
    ctx.putImageData(new ImageData(result.data, result.w, result.h), 0, 0);
  }
  async toImageData(result) { return new ImageData(new Uint8ClampedArray(result.data), result.w, result.h); }
  dispose() {}
}
