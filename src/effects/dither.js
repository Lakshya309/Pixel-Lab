import { R, C, SEL, TOG, SEED, pack } from './helpers.js';
import { PALETTE_OPTIONS, buildPalette } from '../cpu/palette.js';

const common = (o = {}) => [
  R('threshold', 'Threshold', -0.5, 0.5, 0, 0.01),
  ...(o.matrix ? [SEL('matrix', 'Matrix size', [[2, '2 × 2'], [4, '4 × 4'], [8, '8 × 8']], 4)] : []),
  R('intensity', 'Intensity', 0, 1.5, 1, 0.01),
  R('pixelSize', 'Pixel size', 1, 32, o.pixelSize ?? 1, 1, { unit: 'px' }),
  SEL('palette', 'Colour palette', PALETTE_OPTIONS, o.palette ?? 'twotone'),
  R('numColors', 'Number of colours', 2, 16, 4, 1),
  TOG('mono', 'Monochrome', o.mono ?? false),
  C('ink', 'Ink (two-tone)', '#0e0e10'),
  C('paper', 'Paper (two-tone)', '#f3eee2'),
  ...(o.seed ? [SEED()] : []),
];

const u = (v, s) => {
  const pal = buildPalette(v);
  const ps = Math.max(1, Math.round(v.pixelSize * s));
  return pack(
    [v.threshold, v.matrix ?? 4, v.intensity, ps, pal.n, v.mono ? 1 : 0, pal.kind, pal.colors.length, pal.spread],
    pal.colors.map((c) => [c[0], c[1], c[2], 0])
  );
};

const D = (id, name, mode, o = {}) => ({
  id, name, category: 'dither', shader: 'dither', mode, passes: 1, params: common(o), u,
});

const cpuD = (id, name, cpu, o = {}) => ({
  id, name, category: 'dither', cpu, params: common({ ...o, matrix: false }), u: () => pack(),
});

export default [
  cpuD('dither-fs', 'Floyd-Steinberg', 'floyd', { mono: true }),
  D('dither-bayer', 'Bayer Ordered', 0, { matrix: true, mono: true }),
  cpuD('dither-atkinson', 'Atkinson', 'atkinson', { mono: true }),
  D('dither-random', 'Random Dither', 1, { seed: true, mono: true }),
  D('dither-blue', 'Blue Noise Dither', 2, { seed: true, mono: true }),
  D('dither-pixel', 'Pixel Dither', 3, { matrix: true, pixelSize: 6, palette: 'gameboy' }),
];
