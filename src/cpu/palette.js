// Palette construction shared by the GPU dither shader and the CPU error-diffusion engines.
import { hex2rgb } from '../effects/helpers.js';

const LISTS = {
  gameboy: { colors: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'], spread: 0.34 },
  cga: { colors: ['#000000', '#55ffff', '#ff55ff', '#ffffff'], spread: 0.55 },
  pico8: {
    colors: ['#000000', '#1d2b53', '#7e2553', '#008751', '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8',
      '#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c', '#ff77a8', '#ffccaa'],
    spread: 0.28,
  },
  sepia: { colors: ['#1b120b', '#4a3322', '#8a6a47', '#c9a97b', '#f3e4c4'], spread: 0.26 },
  amber: { colors: ['#000000', '#2b1500', '#7a3d00', '#d17a00', '#ffb000'], spread: 0.26 },
};

export const PALETTE_OPTIONS = [
  ['twotone', 'Two-tone (ink / paper)'],
  ['gray', 'Grayscale levels'],
  ['rgb', 'RGB levels'],
  ['gameboy', 'Game Boy'],
  ['cga', 'CGA'],
  ['pico8', 'PICO-8 (16)'],
  ['sepia', 'Sepia ramp'],
  ['amber', 'Amber terminal'],
];

/** kind: 0 = explicit colour list, 1 = gray levels, 2 = per-channel levels. colours are 0..1 rgb triples. */
export function buildPalette(v) {
  const n = Math.max(2, Math.round(v.numColors || 2));
  switch (v.palette) {
    case 'gray': return { kind: 1, n, colors: [], spread: 1 / (n - 1) };
    case 'rgb': return { kind: 2, n, colors: [], spread: 1 / (n - 1) };
    case 'twotone': return { kind: 0, n: 2, colors: [hex2rgb(v.ink), hex2rgb(v.paper)], spread: 1 };
    default: {
      const l = LISTS[v.palette] || LISTS.gameboy;
      return { kind: 0, n: l.colors.length, colors: l.colors.map(hex2rgb), spread: l.spread };
    }
  }
}

/** Flat nearest-colour quantiser for CPU engines. Returns fn(r,g,b,out[3]) in 0..255 space. */
export function makeQuantizer(pal) {
  if (pal.kind === 1) {
    const n = pal.n;
    return (r, g, b, o) => {
      const y = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const q = Math.round(Math.min(1, Math.max(0, y)) * (n - 1)) / (n - 1) * 255;
      o[0] = o[1] = o[2] = q;
    };
  }
  if (pal.kind === 2) {
    const n = pal.n;
    const f = (x) => Math.round(Math.min(1, Math.max(0, x / 255)) * (n - 1)) / (n - 1) * 255;
    return (r, g, b, o) => { o[0] = f(r); o[1] = f(g); o[2] = f(b); };
  }
  const cols = pal.colors.map((c) => [c[0] * 255, c[1] * 255, c[2] * 255]);
  return (r, g, b, o) => {
    let best = Infinity, bi = 0;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      const d = (r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2;
      if (d < best) { best = d; bi = i; }
    }
    o[0] = cols[bi][0]; o[1] = cols[bi][1]; o[2] = cols[bi][2];
  };
}
