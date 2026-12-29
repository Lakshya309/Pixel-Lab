import { R, C, SEL, TOG, SEED, pack } from './helpers.js';

// ---- blur ------------------------------------------------------------------
// p: 0 radius px, 1 angle, 2 cx, 3 cy, 4 amount, 5 threshold, 6 type
const bu = (v, s) => pack([(v.radius ?? 0) * s, v.angle ?? 0, v.cx ?? 0.5, v.cy ?? 0.5, v.amount ?? 1, v.threshold ?? 0, +(v.type ?? 0)], [v.tint ?? '#ffffff']);
const B = (id, name, mode, passes, params) => ({ id, name, category: 'blur', shader: 'blur', mode, passes, params, u: bu });

// ---- distortion ------------------------------------------------------------
const D = (id, name, mode, params, u) => ({ id, name, category: 'distort', shader: 'distortion', mode, passes: 1, params, u });

// ---- stylize ---------------------------------------------------------------
const K = (id, name, mode, params, u) => ({ id, name, category: 'stylize', shader: 'color', mode, passes: 1, params, u });

export default [
  B('blur-gauss', 'Gaussian Blur', 0, 2, [R('radius', 'Radius', 0, 80, 8, 0.1, { unit: 'px' })]),
  B('blur-motion', 'Motion Blur', 1, 1, [
    R('radius', 'Length', 1, 200, 30, 1, { unit: 'px' }), R('angle', 'Angle', 0, 360, 0, 1, { unit: '°' }),
  ]),
  B('blur-radial', 'Radial Blur', 2, 1, [
    R('amount', 'Amount', 0, 2, 0.45, 0.01), SEL('type', 'Type', [[0, 'Zoom'], [1, 'Spin']], 0),
    R('cx', 'Centre X', 0, 1, 0.5, 0.01), R('cy', 'Centre Y', 0, 1, 0.5, 0.01),
  ]),
  B('blur-glow', 'Glow', 3, 3, [
    R('radius', 'Radius', 1, 80, 16, 0.5, { unit: 'px' }), R('amount', 'Intensity', 0, 3, 1, 0.01),
    R('threshold', 'Threshold', 0, 1, 0.3, 0.01), C('tint', 'Glow colour', '#ffffff'),
  ]),
  B('blur-bloom', 'Bloom', 3, 3, [
    R('radius', 'Radius', 1, 120, 30, 0.5, { unit: 'px' }), R('amount', 'Intensity', 0, 3, 1.4, 0.01),
    R('threshold', 'Threshold', 0, 1, 0.62, 0.01), C('tint', 'Bloom colour', '#fff2dc'),
  ]),

  D('dist-wave', 'Wave Distortion', 0, [
    R('amp', 'Amplitude', 0, 120, 18, 0.5, { unit: 'px' }), R('wl', 'Wavelength', 4, 600, 120, 1, { unit: 'px' }),
    R('angle', 'Direction', 0, 360, 0, 1, { unit: '°' }), R('phase', 'Phase', 0, 360, 0, 1, { unit: '°' }), TOG('both', 'Both axes', false),
  ], (v, s) => pack([v.amp * s, v.wl * s, v.angle, v.phase, v.both ? 1 : 0])),
  D('dist-ripple', 'Ripple', 1, [
    R('amp', 'Amplitude', 0, 80, 12, 0.5, { unit: 'px' }), R('wl', 'Wavelength', 4, 300, 48, 1, { unit: 'px' }),
    R('decay', 'Falloff', 0, 5, 0.8, 0.05), R('phase', 'Phase', 0, 360, 0, 1, { unit: '°' }),
    R('cx', 'Centre X', 0, 1, 0.5, 0.01), R('cy', 'Centre Y', 0, 1, 0.5, 0.01),
  ], (v, s) => pack([v.amp * s, v.wl * s, v.cx, v.cy, v.decay, v.phase])),
  D('dist-swirl', 'Swirl', 2, [
    R('radius', 'Radius', 0.05, 1.2, 0.6, 0.01), R('angle', 'Angle', -1080, 1080, 360, 1, { unit: '°' }),
    R('cx', 'Centre X', 0, 1, 0.5, 0.01), R('cy', 'Centre Y', 0, 1, 0.5, 0.01),
  ], (v) => pack([v.radius, v.angle, v.cx, v.cy])),
  D('dist-pixelate', 'Pixelate', 3, [R('size', 'Pixel size', 2, 100, 14, 1, { unit: 'px' })], (v, s) => pack([Math.max(1, v.size * s)])),
  D('dist-mosaic', 'Mosaic', 4, [
    R('size', 'Tile size', 6, 100, 24, 1, { unit: 'px' }), R('grout', 'Grout width', 0, 8, 1.6, 0.1, { unit: 'px' }),
    R('variation', 'Tile variation', 0, 1, 0.3, 0.01), C('groutColor', 'Grout colour', '#16130f'), SEED(1),
  ], (v, s) => pack([v.size * s, v.grout * s, v.variation], [v.groutColor])),

  K('sobel', 'Sobel Edge Detection', 0, [
    R('strength', 'Strength', 0.1, 6, 1.6, 0.05), R('threshold', 'Threshold', 0, 1, 0.12, 0.01),
    R('width', 'Edge width', 0.5, 6, 1, 0.1, { unit: 'px' }), TOG('invert', 'Invert', false),
    C('edge', 'Edge colour', '#ffffff'), C('bg', 'Background', '#000000'),
  ], (v, s) => pack([v.strength, v.threshold, v.invert ? 1 : 0, v.width * s], [v.edge, v.bg])),
  K('outline', 'Outline', 1, [
    R('width', 'Line width', 0.5, 8, 1.6, 0.1, { unit: 'px' }), R('strength', 'Strength', 0.2, 8, 3, 0.05),
    R('threshold', 'Threshold', 0, 1, 0.2, 0.01), C('color', 'Line colour', '#0a0a0a'),
  ], (v, s) => pack([v.width * s, v.strength, v.threshold], [v.color])),
  K('threshold', 'Threshold', 6, [
    R('level', 'Threshold', 0, 1, 0.5, 0.005), R('softness', 'Edge softness', 0, 0.3, 0.01, 0.005),
    SEL('type', 'Mode', [[0, 'Brightness'], [1, 'Per channel (RGB)'], [2, 'Adaptive (local)']], 0),
    R('radius', 'Adaptive radius', 2, 80, 16, 1, { unit: 'px' }), TOG('invert', 'Invert', false),
    C('dark', 'Dark colour', '#0b0b0c'), C('light', 'Light colour', '#f4f1e8'),
  ], (v, s) => pack([v.level, v.softness, v.invert ? 1 : 0, +v.type, v.radius * s], [v.dark, v.light])),
  K('posterize', 'Posterize', 2, [R('levels', 'Levels', 2, 16, 4, 1)], (v) => pack([v.levels])),
  K('solarize', 'Solarize', 3, [R('threshold', 'Threshold', 0, 1, 0.5, 0.01), R('amount', 'Amount', 0, 1, 1, 0.01)], (v) => pack([v.threshold, v.amount])),
  K('vignette', 'Vignette', 5, [
    R('amount', 'Amount', 0, 1, 0.85, 0.01), R('size', 'Size', 0.2, 1.6, 1.0, 0.01), R('softness', 'Softness', 0.02, 1, 0.55, 0.01),
    R('roundness', 'Roundness', 0, 1, 0.6, 0.01), C('color', 'Colour', '#000000'),
  ], (v) => pack([v.amount, v.size, v.softness, v.roundness], [v.color])),
];
