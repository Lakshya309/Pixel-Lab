// Modern glass looks: fluted (reeded) glass, frosted glass, glass blocks, wavy glass and a liquid-glass panel.
import { R, C, SEL, pack } from './helpers.js';

const G = (id, name, mode, params, u, extra = {}) => ({ id, name, category: 'glass', shader: 'glass', mode, passes: 1, params, u, ...extra });

export default [
  G('glass-fluted', 'Fluted Glass', 0, [
    R('width', 'Rib width', 4, 200, 34, 1, { unit: 'px' }),
    R('refraction', 'Refraction', -2, 2, 1, 0.01),
    R('angle', 'Angle', -90, 90, 0, 1, { unit: '°' }),
    SEL('profile', 'Rib shape', [[0, 'Round reeds'], [1, 'Prism (sharp)'], [2, 'Soft wave']], 0),
    R('frost', 'Frost along ribs', 0, 60, 4, 0.5, { unit: 'px' }),
    R('highlight', 'Highlight', 0, 1, 0.35, 0.01),
    R('shadow', 'Shadow', 0, 1, 0.45, 0.01),
    R('dispersion', 'Rainbow edges', 0, 0.5, 0.06, 0.005),
    C('tint', 'Glass tint', '#d8ecf0'), R('tintAmount', 'Tint', 0, 1, 0, 0.01),
  ], (v, s) => pack([v.width * s, v.refraction, v.angle, +v.profile, v.frost * s, v.highlight, v.shadow, v.dispersion, v.tintAmount], [v.tint]),
  { main: ['width', 'refraction', 'angle', 'profile', 'frost', 'highlight', 'shadow', 'dispersion'] }),

  G('glass-frosted', 'Frosted Glass', 1, [
    R('frost', 'Frost', 0, 60, 14, 0.5, { unit: 'px' }), R('grain', 'Grain size', 1, 24, 2, 0.5, { unit: 'px' }),
    R('sheen', 'Sheen', 0, 1, 0.35, 0.01),
    C('tint', 'Glass tint', '#eaf4ff'), R('tintAmount', 'Tint', 0, 1, 0.15, 0.01),
  ], (v, s) => pack([v.frost * s, v.grain * s, v.sheen, v.tintAmount], [v.tint])),

  G('glass-blocks', 'Glass Blocks', 2, [
    R('size', 'Block size', 8, 300, 70, 1, { unit: 'px' }), R('refraction', 'Refraction', -1.5, 1.5, 0.8, 0.01),
    R('bevel', 'Bevel', 0, 1, 0.3, 0.01), R('frost', 'Frost', 0, 40, 3, 0.5, { unit: 'px' }),
    R('highlight', 'Highlight', 0, 1, 0.5, 0.01), R('shadow', 'Shadow', 0, 1, 0.5, 0.01),
    R('dispersion', 'Rainbow edges', 0, 0.5, 0.04, 0.005),
    C('tint', 'Glass tint', '#cfe8e4'), R('tintAmount', 'Tint', 0, 1, 0, 0.01),
  ], (v, s) => pack([v.size * s, v.refraction, v.bevel, v.frost * s, v.highlight, v.shadow, v.dispersion, v.tintAmount], [v.tint])),

  G('glass-wavy', 'Wavy Glass', 3, [
    R('scale', 'Wave size', 8, 400, 90, 1, { unit: 'px' }), R('strength', 'Strength', 0, 120, 24, 0.5, { unit: 'px' }),
    R('stretch', 'Stretch (tall ↔ flat)', 0.2, 6, 2.5, 0.05),
    R('frost', 'Frost', 0, 40, 1, 0.5, { unit: 'px' }), R('highlight', 'Highlight', 0, 1, 0.4, 0.01),
    R('dispersion', 'Rainbow edges', 0, 0.5, 0.08, 0.005),
    C('tint', 'Glass tint', '#d9f0ff'), R('tintAmount', 'Tint', 0, 1, 0, 0.01),
  ], (v, s) => pack([v.scale * s, v.strength * s, v.frost * s, v.highlight, v.dispersion, v.stretch, v.tintAmount], [v.tint])),

  G('glass-panel', 'Liquid Glass Panel', 4, [
    R('cx', 'Centre X', 0, 1, 0.5, 0.005), R('cy', 'Centre Y', 0, 1, 0.5, 0.005),
    R('w', 'Width', 0.05, 1.2, 0.62, 0.005), R('h', 'Height', 0.05, 1.2, 0.4, 0.005),
    R('corner', 'Corner radius', 0, 300, 60, 1, { unit: 'px' }),
    R('blur', 'Blur behind', 0, 60, 14, 0.5, { unit: 'px' }),
    R('refraction', 'Edge bend', 0, 120, 36, 0.5, { unit: 'px' }),
    R('edge', 'Edge thickness', 2, 120, 34, 1, { unit: 'px' }),
    R('rim', 'Rim light', 0, 1, 0.55, 0.01),
    R('dispersion', 'Rainbow edges', 0, 0.5, 0.12, 0.005),
    R('shadow', 'Shadow', 0, 1, 0.45, 0.01),
    C('tint', 'Glass tint', '#ffffff'), R('tintAmount', 'Milkiness', 0, 1, 0.25, 0.01),
  ], (v, s) => pack([v.cx, v.cy, v.w, v.h, v.corner * s, v.blur * s, v.refraction * s, v.rim, v.dispersion, v.tintAmount, v.edge * s, v.shadow], [v.tint]),
  { main: ['cx', 'cy', 'w', 'h', 'corner', 'blur', 'refraction', 'rim'] }),
];
