import { R, C, SEL, TOG, GRAD, pack, hex2rgb } from './helpers.js';

const stopsOf = (v) => {
  let stops;
  if (v._mode === 'duo') stops = [{ pos: 0, color: v.shadow }, { pos: 1, color: v.highlight }];
  else if (v._mode === 'tri') stops = [{ pos: 0, color: v.shadow }, { pos: v.midPos, color: v.mid }, { pos: 1, color: v.highlight }];
  else if (v._mode === 'preset') stops = PALETTES[v.palette] || PALETTES.sunset;
  else stops = v.stops;
  return [...stops].sort((a, b) => a.pos - b.pos).slice(0, 8);
};

const u = (v) => {
  const st = stopsOf(v);
  return pack(
    [st.length, v.brightness, v.contrast, v.reverse ? 1 : 0, +v.interp, v.posterize ?? 0, v.curve ?? 0],
    st.map((s) => [...hex2rgb(s.color), s.pos])
  );
};

const mk = (c) => c.map((x, i) => ({ pos: i / (c.length - 1), color: x }));
export const PALETTES = {
  sunset: mk(['#0b0a2e', '#7a1fa2', '#ff4e50', '#ffe29a']),
  fire: mk(['#000000', '#5a0a00', '#e03c00', '#ffd23f', '#ffffff']),
  ocean: mk(['#02111f', '#0b4f6c', '#1fa2c9', '#a8f0e8']),
  thermal: mk(['#000428', '#2a00a8', '#c8179a', '#ff8a00', '#ffff6a', '#ffffff']),
  neon: mk(['#0d0221', '#541388', '#f72585', '#00f5d4']),
  forest: mk(['#0b1d0e', '#2d5a27', '#8fb339', '#f1f7c8']),
  gold: mk(['#120a00', '#6b4200', '#d9a520', '#fff3b0']),
  mono: mk(['#000000', '#ffffff']),
  infrared: mk(['#00001a', '#6a00f4', '#ff006e', '#ffbe0b', '#fffbe6']),
  vintage: mk(['#2b2118', '#7a5c3e', '#c9a97b', '#f3e4c4']),
};
const tone = (o = {}) => [
  R('brightness', 'Brightness', -0.5, 0.5, 0, 0.01),
  R('contrast', 'Contrast', 0.2, 3, o.contrast ?? 1, 0.01),
  SEL('interp', 'Interpolation', [[0, 'Linear'], [1, 'Smooth'], [2, 'Stepped']], 0),
  TOG('reverse', 'Reverse gradient', o.reverse ?? false),
];

const G = (id, name, mode, params) => ({
  id, name, category: 'gradient', shader: 'gradient-map', mode: 0, passes: 1,
  params, u: (v, s) => u({ ...v, _mode: mode }, s),
});

const SUNSET = [
  { pos: 0, color: '#0b0a2e' }, { pos: 0.35, color: '#7a1fa2' }, { pos: 0.65, color: '#ff4e50' }, { pos: 1, color: '#ffe29a' },
];

export default [
  G('grad-preset', 'Preset Gradient Map', 'preset', [
    SEL('palette', 'Palette', Object.keys(PALETTES).map((k) => [k, k[0].toUpperCase() + k.slice(1)]), 'thermal'), ...tone(),
  ]),
  G('grad-duo', 'Duotone', 'duo', [
    C('shadow', 'Shadow colour', '#1b1464'), C('highlight', 'Highlight colour', '#ffd6a5'), ...tone(),
  ]),
  G('grad-tri', 'Tritone', 'tri', [
    C('shadow', 'Shadow colour', '#0d1b3d'), C('mid', 'Midtone colour', '#c2185b'), C('highlight', 'Highlight colour', '#ffe9b0'),
    R('midPos', 'Midtone position', 0.05, 0.95, 0.5, 0.01), ...tone(),
  ]),
  G('grad-multi', 'Multi-stop Gradient', 'multi', [GRAD('stops', 'Gradient stops', SUNSET), ...tone()]),
  G('grad-reverse', 'Reverse Gradient', 'multi', [
    GRAD('stops', 'Gradient stops', [{ pos: 0, color: '#04193a' }, { pos: 0.5, color: '#1fa2c9' }, { pos: 1, color: '#f6f1d1' }]),
    ...tone({ reverse: true }),
  ]),
  G('grad-poster', 'Posterize Map', 'multi', [
    GRAD('stops', 'Gradient stops', [
      { pos: 0, color: '#10002b' }, { pos: 0.3, color: '#5a189a' }, { pos: 0.55, color: '#ff6d00' }, { pos: 0.8, color: '#ffd60a' }, { pos: 1, color: '#fffbe6' },
    ]),
    R('posterize', 'Posterize levels', 2, 12, 5, 1), ...tone(),
  ]),
  G('grad-contrast', 'Contrast Gradient', 'multi', [
    GRAD('stops', 'Gradient stops', [{ pos: 0, color: '#000000' }, { pos: 0.5, color: '#e63946' }, { pos: 1, color: '#ffffff' }]),
    R('curve', 'Contrast curve', 0, 1, 1, 0.01), ...tone({ contrast: 1.5 }),
  ]),
];
