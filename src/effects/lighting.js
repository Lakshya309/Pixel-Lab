// Lighting: light leaks, lens flare, light rays, spotlight, window-blind light, colour gels and sun haze.
import { R, C, SEED, pack } from './helpers.js';

const L = (id, name, mode, params, u, extra = {}) => ({ id, name, category: 'lighting', shader: 'lighting', mode, passes: 1, params, u, ...extra });

export default [
  L('light-leak', 'Light Leak', 0, [
    R('intensity', 'Intensity', 0, 2, 0.9, 0.01), R('size', 'Size', 0.05, 1.5, 0.55, 0.01),
    R('angle', 'Comes from', -180, 180, 0, 1, { unit: '°' }), R('warp', 'Shape', 0, 1.5, 0.8, 0.01),
    R('core', 'Hot core', 0, 1, 0.35, 0.01),
    C('a', 'Colour 1', '#ff7a2f'), C('b', 'Colour 2', '#ff2d6f'), SEED(7),
  ], (v) => pack([v.intensity, v.size, v.angle, v.warp, v.core], [v.a, v.b])),

  L('light-flare', 'Lens Flare', 1, [
    R('cx', 'Light X', -0.2, 1.2, 0.78, 0.005), R('cy', 'Light Y', -0.2, 1.2, 0.22, 0.005),
    R('intensity', 'Intensity', 0, 2, 1, 0.01), R('size', 'Size', 0.2, 3, 1, 0.01),
    R('streaks', 'Star streaks', 0, 1, 0.5, 0.01), R('ghosts', 'Lens ghosts', 0, 1, 0.6, 0.01),
    R('anamorphic', 'Long streak', 0, 1, 0.3, 0.01), R('halo', 'Halo ring', 0, 1, 0.4, 0.01),
    C('tint', 'Tint', '#fff1d6'),
  ], (v) => pack([v.cx, v.cy, v.intensity, v.size, v.streaks, v.ghosts, v.anamorphic, v.halo], [v.tint]),
  { main: ['cx', 'cy', 'intensity', 'size', 'streaks', 'ghosts', 'anamorphic', 'halo', 'tint'] }),

  L('light-rays', 'Light Rays', 2, [
    R('cx', 'Light X', -0.2, 1.2, 0.5, 0.005), R('cy', 'Light Y', -0.2, 1.2, 0.15, 0.005),
    R('intensity', 'Intensity', 0, 2, 0.8, 0.01), R('length', 'Ray length', 0.05, 1, 0.6, 0.01),
    R('threshold', 'Only bright parts', 0, 1, 0.55, 0.01), C('color', 'Colour', '#fff0cf'),
  ], (v) => pack([v.cx, v.cy, v.intensity, v.length, v.threshold], [v.color])),

  L('light-spot', 'Spotlight', 3, [
    R('cx', 'Centre X', 0, 1, 0.5, 0.005), R('cy', 'Centre Y', 0, 1, 0.45, 0.005),
    R('size', 'Size', 0.05, 1.5, 0.45, 0.005), R('softness', 'Softness', 0, 1, 0.7, 0.01),
    R('ambient', 'Darken the rest', 0, 1, 0.6, 0.01), R('boost', 'Brighten the light', 0, 1, 0.15, 0.01),
    R('stretch', 'Stretch', 0.2, 4, 1, 0.01), R('angle', 'Angle', -90, 90, 0, 1, { unit: '°' }),
    C('color', 'Light colour', '#ffe2b8'),
  ], (v) => pack([v.cx, v.cy, v.size, v.softness, v.ambient, v.boost, v.stretch, v.angle], [v.color]),
  { main: ['cx', 'cy', 'size', 'softness', 'ambient', 'boost', 'color'] }),

  L('light-window', 'Window Light', 4, [
    R('angle', 'Angle', -90, 90, 25, 1, { unit: '°' }), R('period', 'Blind spacing', 8, 400, 90, 1, { unit: 'px' }),
    R('open', 'Light gap', 0.05, 0.95, 0.55, 0.01), R('softness', 'Softness', 0, 0.5, 0.12, 0.005),
    R('darkness', 'Shadow darkness', 0, 1, 0.45, 0.01), R('perspective', 'Perspective', -1, 1, 0.3, 0.01),
    R('boost', 'Brighten the light', 0, 1, 0.2, 0.01),
    C('light', 'Light colour', '#ffd9a0'), C('shade', 'Shadow colour', '#4b5a8a'),
  ], (v, s) => pack([v.angle, v.period * s, v.open, v.softness, v.darkness, v.perspective, v.boost], [v.light, v.shade])),

  L('light-gels', 'Colour Gels', 5, [
    C('a', 'Colour 1', '#ff2bd6'), C('b', 'Colour 2', '#20d5ff'),
    R('angle', 'Direction', -180, 180, 0, 1, { unit: '°' }), R('strength', 'Strength', 0, 1, 0.7, 0.01),
    R('spread', 'Blend width', 0.02, 2, 0.8, 0.01),
  ], (v) => pack([v.angle, v.strength, v.spread], [v.a, v.b])),

  L('light-haze', 'Sun Glow & Haze', 6, [
    R('cx', 'Sun X', -0.2, 1.2, 0.85, 0.005), R('cy', 'Sun Y', -0.2, 1.2, 0.12, 0.005),
    R('intensity', 'Glow', 0, 2, 0.9, 0.01), R('size', 'Size', 0.05, 1.5, 0.6, 0.01),
    R('haze', 'Haze', 0, 1, 0.35, 0.01), C('color', 'Colour', '#ffc27a'),
  ], (v) => pack([v.cx, v.cy, v.intensity, v.size, v.haze], [v.color])),
];
