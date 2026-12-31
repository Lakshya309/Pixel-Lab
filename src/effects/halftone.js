import { R, C, SEL, TOG, pack } from './helpers.js';

const common = (o = {}) => [
  R('size', 'Dot size', 2, 40, o.size ?? 6, 0.5, { unit: 'px' }),
  R('spacing', 'Dot spacing', 3, 60, o.spacing ?? 6, 0.5, { unit: 'px' }),
  R('angle', 'Angle', 0, 180, o.angle ?? 45, 1, { unit: '°' }),
  R('detail', 'Detail', 0, 1, 0.75, 0.01),
  R('contrast', 'Contrast', 0.2, 3, 1.2, 0.05),
  R('brightness', 'Brightness', -0.5, 0.5, 0, 0.01),
  R('density', 'Density', 0.2, 1.6, 1, 0.01),
  R('patternScale', o.scaleLabel ?? 'Pattern scale', 0.3, 3, 1, 0.05),
  TOG('invert', 'Invert', false),
  SEL('colorMode', 'Color mode', [[0, 'Ink on paper'], [1, 'Original colours'], [2, 'Ink over image']], o.colorMode ?? 0),
  C('ink', 'Ink', o.ink ?? '#141414'),
  C('paper', 'Paper', o.paper ?? '#f1ebdc'),
];

const u = (v, s) =>
  pack(
    [v.size * s, v.spacing * s, v.angle, v.contrast, v.brightness, v.density, v.patternScale, v.invert ? 1 : 0, +v.colorMode, v.waveAmp ?? 0.5, v.detail ?? 0.75],
    [v.ink, v.paper]
  );

const H = (id, name, mode, o = {}, extra = []) => ({
  id, name, category: 'halftone', shader: 'halftone', mode, passes: 1,
  params: [...common(o), ...extra], u,
});

const cmykU = (v, s) =>
  pack(
    [v.size * s, v.spacing * s, v.angC, v.angM, v.angY, v.angK, v.contrast, v.brightness, v.density, v.detail ?? 0.75],
    [v.inkC, v.inkM, v.inkY, v.inkK, v.paper]
  );

export default [
  H('halftone-classic', 'Classic Halftone', 0),
  {
    id: 'halftone-cmyk', name: 'CMYK Halftone', category: 'halftone', shader: 'cmyk', mode: 0, passes: 1,
    params: [
      R('size', 'Dot size', 2, 40, 5.5, 0.5, { unit: 'px' }),
      R('spacing', 'Dot spacing', 3, 60, 5.5, 0.5, { unit: 'px' }),
      R('angC', 'Cyan angle', 0, 180, 15, 1, { unit: '°' }),
      R('angM', 'Magenta angle', 0, 180, 75, 1, { unit: '°' }),
      R('angY', 'Yellow angle', 0, 180, 0, 1, { unit: '°' }),
      R('angK', 'Black angle', 0, 180, 45, 1, { unit: '°' }),
      R('detail', 'Detail', 0, 1, 0.75, 0.01),
      R('contrast', 'Contrast', 0.2, 3, 1.1, 0.05),
      R('brightness', 'Brightness', -0.5, 0.5, 0, 0.01),
      R('density', 'Density', 0.2, 1.6, 1, 0.01),
      C('inkC', 'Cyan ink', '#00aeef'),
      C('inkM', 'Magenta ink', '#ec008c'),
      C('inkY', 'Yellow ink', '#fff200'),
      C('inkK', 'Black ink', '#1a1a1a'),
      C('paper', 'Paper', '#f7f3e8'),
    ],
    u: cmykU,
  },
  H('halftone-circular', 'Circular Halftone', 1, { spacing: 7, size: 7 }),
  H('halftone-line', 'Line Halftone', 2, { spacing: 6, size: 6, angle: 30 }),
  H('halftone-news', 'Newspaper Print', 3, { ink: '#1b1a17', paper: '#e9e1cd', spacing: 5, size: 5 }),
  H('halftone-wave', 'Wave Halftone', 4, { spacing: 7, size: 6.5, angle: 0, scaleLabel: 'Wavelength scale' }, [
    R('waveAmp', 'Wave amount', 0, 2, 0.6, 0.01),
  ]),
];
