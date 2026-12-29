import { R, SEL, TOG, SEED, pack } from './helpers.js';

// p: 0 r, 1 g, 2 b, 3 dir, 4 slices, 5 strength, 6 scan period, 7 noise, 8 intensity
const u = (v, s) =>
  pack([
    (v.rOff ?? v.split ?? 0) * s,
    (v.gOff ?? 0) * s,
    (v.bOff ?? -(v.split ?? 0)) * s,
    v.direction ?? 0,
    v.slices ?? 20,
    (v.strength ?? 0) * s,
    (v.scanFreq ?? 4) * s,
    v.noise ?? 0,
    v.intensity ?? 0.5,
  ]);

const G = (id, name, mode, params) => ({ id, name, category: 'glitch', shader: 'glitch', mode, passes: 1, params, u });

const channels = (r, g, b) => [
  R('rOff', 'Red offset', -80, 80, r, 0.5, { unit: 'px' }),
  R('gOff', 'Green offset', -80, 80, g, 0.5, { unit: 'px' }),
  R('bOff', 'Blue offset', -80, 80, b, 0.5, { unit: 'px' }),
];

export default [
  G('glitch-rgb', 'RGB Split', 0, [...channels(10, 0, -10), R('direction', 'Direction', 0, 360, 0, 1, { unit: '°' })]),
  G('glitch-chroma', 'Chromatic Aberration', 1, channels(8, 0, -8)),
  G('glitch-hdisp', 'Horizontal Displacement', 2, [
    R('slices', 'Slice count', 2, 200, 28, 1),
    R('strength', 'Displacement strength', 0, 300, 50, 1, { unit: 'px' }),
    R('intensity', 'Glitch intensity', 0, 1, 0.45, 0.01),
    R('split', 'Colour split', 0, 30, 4, 0.5, { unit: 'px' }),
    SEED(3),
  ]),
  G('glitch-vdisp', 'Vertical Displacement', 3, [
    R('slices', 'Slice count', 2, 200, 20, 1),
    R('strength', 'Displacement strength', 0, 300, 40, 1, { unit: 'px' }),
    R('intensity', 'Glitch intensity', 0, 1, 0.4, 0.01),
    R('split', 'Colour split', 0, 30, 3, 0.5, { unit: 'px' }),
    SEED(5),
  ]),
  G('glitch-scan', 'Scanlines', 4, [
    R('scanFreq', 'Scanline period', 2, 40, 4, 0.5, { unit: 'px' }),
    R('intensity', 'Glitch intensity', 0, 1, 0.55, 0.01),
  ]),
  G('glitch-noise', 'Digital Noise', 5, [
    R('noise', 'Noise amount', 0, 1, 0.35, 0.01),
    R('strength', 'Noise block size', 1, 24, 2, 1, { unit: 'px' }),
    R('intensity', 'Glitch intensity', 0, 1, 0.3, 0.01),
    SEED(7),
  ]),
  {
    id: 'glitch-sort', name: 'Pixel Sorting', category: 'glitch', cpu: 'pixelsort', u: () => pack(),
    params: [
      R('lo', 'Lower threshold', 0, 1, 0.22, 0.01),
      R('hi', 'Upper threshold', 0, 1, 0.85, 0.01),
      SEL('direction', 'Direction', [['h', 'Horizontal'], ['v', 'Vertical']], 'h'),
      SEL('sortBy', 'Sort by', [['luma', 'Brightness'], ['hue', 'Hue'], ['red', 'Red'], ['sat', 'Saturation']], 'luma'),
      TOG('reverse', 'Reverse order', false),
      R('intensity', 'Glitch intensity', 0, 1, 0.8, 0.01),
      SEED(11),
    ],
  },
  G('glitch-vhs', 'VHS Distortion', 6, [
    R('strength', 'Displacement strength', 0, 80, 14, 0.5, { unit: 'px' }),
    R('split', 'Colour bleed', 0, 20, 4, 0.5, { unit: 'px' }),
    R('scanFreq', 'Scanline period', 2, 20, 3, 0.5, { unit: 'px' }),
    R('noise', 'Noise amount', 0, 1, 0.22, 0.01),
    R('intensity', 'Glitch intensity', 0, 1, 0.65, 0.01),
    SEED(2),
  ]),
];
