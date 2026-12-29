// JavaScript implementations of the CPU algorithms. They mirror rust-engine/ one-to-one and are used
// whenever the Rust WASM package has not been built (see cpu/engine.js for the status reported in the UI).
import { makeQuantizer } from './palette.js';

const FLOYD = [[1, 0, 7 / 16], [-1, 1, 3 / 16], [0, 1, 5 / 16], [1, 1, 1 / 16]];
const ATKINSON = [[1, 0, 1 / 8], [2, 0, 1 / 8], [-1, 1, 1 / 8], [0, 1, 1 / 8], [1, 1, 1 / 8], [0, 2, 1 / 8]];

/**
 * Error-diffusion dithering on an RGBA8 buffer (in place).
 * opts: { algo: 'floyd'|'atkinson', ps, pal, bias, strength, mono, serpentine }
 */
export function errorDiffuse(data, w, h, opts) {
  const { algo, ps, pal, bias, strength, mono, serpentine } = opts;
  const kernel = algo === 'atkinson' ? ATKINSON : FLOYD;
  const bw = Math.ceil(w / ps);
  const bh = Math.ceil(h / ps);
  const buf = new Float32Array(bw * bh * 3);
  // box-average down to the dithering grid
  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      let r = 0, g = 0, b = 0, n = 0;
      const x1 = Math.min(w, (bx + 1) * ps), y1 = Math.min(h, (by + 1) * ps);
      for (let y = by * ps; y < y1; y++) {
        let i = (y * w + bx * ps) * 4;
        for (let x = bx * ps; x < x1; x++, i += 4) { r += data[i]; g += data[i + 1]; b += data[i + 2]; n++; }
      }
      const o = (by * bw + bx) * 3;
      r /= n; g /= n; b /= n;
      if (mono) { r = g = b = 0.299 * r + 0.587 * g + 0.114 * b; }
      buf[o] = r; buf[o + 1] = g; buf[o + 2] = b;
    }
  }
  const q = makeQuantizer(pal);
  const out = new Uint8ClampedArray(bw * bh * 3);
  const qc = [0, 0, 0];
  const bias255 = bias * 255;
  for (let y = 0; y < bh; y++) {
    const ltr = !serpentine || (y & 1) === 0;
    for (let k = 0; k < bw; k++) {
      const x = ltr ? k : bw - 1 - k;
      const o = (y * bw + x) * 3;
      const r = buf[o] + bias255, g = buf[o + 1] + bias255, b = buf[o + 2] + bias255;
      q(r, g, b, qc);
      out[o] = qc[0]; out[o + 1] = qc[1]; out[o + 2] = qc[2];
      const er = (r - qc[0]) * strength, eg = (g - qc[1]) * strength, eb = (b - qc[2]) * strength;
      for (let t = 0; t < kernel.length; t++) {
        const dx = ltr ? kernel[t][0] : -kernel[t][0];
        const nx = x + dx, ny = y + kernel[t][1];
        if (nx < 0 || nx >= bw || ny >= bh) continue;
        const wgt = kernel[t][2];
        const no = (ny * bw + nx) * 3;
        buf[no] += er * wgt; buf[no + 1] += eg * wgt; buf[no + 2] += eb * wgt;
      }
    }
  }
  // nearest-neighbour upscale back, alpha untouched
  for (let y = 0; y < h; y++) {
    const by = (y / ps) | 0;
    let i = y * w * 4;
    for (let x = 0; x < w; x++, i += 4) {
      const o = (by * bw + ((x / ps) | 0)) * 3;
      data[i] = out[o]; data[i + 1] = out[o + 1]; data[i + 2] = out[o + 2];
    }
  }
}

const hash32 = (n) => {
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

const sortKey = (r, g, b, by) => {
  switch (by) {
    case 'red': return r / 255;
    case 'sat': { const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx; }
    case 'hue': {
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
      if (d === 0) return 0;
      let hh;
      if (mx === r) hh = ((g - b) / d + 6) % 6; else if (mx === g) hh = (b - r) / d + 2; else hh = (r - g) / d + 4;
      return hh / 6;
    }
    default: return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }
};

/** Threshold pixel sorting. Deterministic for a given seed. opts: { lo, hi, vertical, sortBy, reverse, intensity, seed } */
export function pixelSort(data, w, h, opts) {
  const { lo, hi, vertical, sortBy, reverse, intensity, seed } = opts;
  const px = new Uint32Array(data.buffer, data.byteOffset, w * h);
  const lines = vertical ? w : h;
  const len = vertical ? h : w;
  const stride = vertical ? w : 1;
  const lum = new Float32Array(len);
  const run = new Uint32Array(len);
  const keys = new Float64Array(len);
  for (let line = 0; line < lines; line++) {
    if (hash32(line * 7919 + seed * 104729) > intensity) continue;
    const base = vertical ? line : line * w;
    for (let i = 0; i < len; i++) {
      const o = (base + i * stride) * 4;
      lum[i] = (0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2]) / 255;
    }
    let i = 0;
    while (i < len) {
      while (i < len && (lum[i] < lo || lum[i] > hi)) i++;
      const start = i;
      while (i < len && lum[i] >= lo && lum[i] <= hi) i++;
      const n = i - start;
      if (n < 2) continue;
      const ks = keys.subarray(0, n);
      for (let k = 0; k < n; k++) {
        const o = (base + (start + k) * stride) * 4;
        run[k] = px[base + (start + k) * stride];
        ks[k] = Math.floor(sortKey(data[o], data[o + 1], data[o + 2], sortBy) * 65535) * 65536 + k;
      }
      ks.sort();
      for (let k = 0; k < n; k++) {
        const src = ks[reverse ? n - 1 - k : k] % 65536;
        px[base + (start + k) * stride] = run[src];
      }
    }
  }
}
