// Texture Lab effects. The texture is referenced by id so history / presets stay plain JSON.
import { R, C, SEL, TOG, pack } from './helpers.js';
import { getTexture, bevelMaps, DEFAULT_ID } from '../textures/store.js';

const rad = (d) => (d * Math.PI) / 180;
const common = (tex, size = 0.5) => [
  { key: 'texture', label: 'Texture', type: 'texture', def: tex },
  R('tile', 'Texture size', 0.08, 2, size, 0.01),
  R('rotation', 'Rotation', -180, 180, 0, 1, { unit: '°' }),
  R('ox', 'Offset X', 0, 1, 0, 0.01),
  R('oy', 'Offset Y', 0, 1, 0, 0.01),
  R('contrast', 'Texture contrast', 0.3, 4, 1, 0.01),
  TOG('invert', 'Invert texture', false),
];
const head = (v) => [v.tile, rad(v.rotation), v.ox, v.oy, v.contrast, v.invert ? 1 : 0];

const T = (id, name, mode, params, u, colors = []) => ({
  id, name, category: 'texlab', shader: 'texlab', mode, passes: 1, params,
  aux: (v) => {
    const t = getTexture(v.texture);
    // emboss also needs smoothed copies of the height map (G fine, B broad)
    return mode === 0
      ? { key: 'emboss|' + t.key, make: () => bevelMaps(v.texture, 2, 12) }
      : { key: t.key, make: () => t.canvas };
  },
  u: (v, s) => pack([...head(v), ...u(v, s)], colors.map((k) => v[k])),
});

const bevel = {
  id: 'lab-bevel', name: 'Lace Bevel & Emboss', category: 'texlab', shader: 'bevel', mode: 0, maskMode: 1, passes: 1,
  params: [
    { key: 'texture', label: 'Design', type: 'texture', def: 'builtin:lace', extract: 'color' },
    R('tile', 'Design size', 0.08, 2, 0.6, 0.01),
    R('rotation', 'Rotation', -180, 180, 0, 1, { unit: '°' }),
    R('ox', 'Position X', -0.5, 0.5, 0, 0.01),
    R('oy', 'Position Y', -0.5, 0.5, 0, 0.01),
    TOG('tiled', 'Repeat design', true),
    TOG('invert', 'Invert design', false),
    SEL('style', 'Style', [[0, 'Inner bevel'], [1, 'Emboss']], 0),
    R('size', 'Bevel size', 1, 40, 7, 1),
    R('depth', 'Depth', 0, 10, 3, 0.1),
    R('angle', 'Light angle', 0, 360, 120, 1, { unit: '°' }),
    R('elevation', 'Light height', 0.2, 2.5, 0.8, 0.01),
    C('hi', 'Highlight', '#ffffff'),
    R('hiOp', 'Highlight opacity', 0, 1, 0.8, 0.01),
    C('lo', 'Shadow', '#1a0c10'),
    R('loOp', 'Shadow opacity', 0, 1, 0.65, 0.01),
    SEL('fill', 'Fill', [[0, 'Colour'], [1, 'Photo (emboss only)']], 0),
    C('color', 'Fill colour', '#f4eee6'),
    R('fillOp', 'Fill opacity', 0, 1, 1, 0.01),
    R('drop', 'Drop shadow', 0, 1, 0.5, 0.01),
    R('distance', 'Shadow distance', 0, 60, 14, 1),
    R('blur', 'Shadow blur', 0, 40, 8, 1),
    SEL('back', 'Background', [[0, 'Your image'], [1, 'Transparent']], 0),
  ],
  aux: (v) => {
    const t = getTexture(v.texture);
    return { key: `bevel|${t.key}|${v.size}|${v.blur}`, make: () => bevelMaps(v.texture, v.size, v.blur) };
  },
  u: (v) => pack(
    [v.tile, rad(v.rotation), v.ox, v.oy, v.tiled ? 1 : 0, v.invert ? 1 : 0, +v.style, v.size, v.depth, rad(v.angle), v.elevation,
      v.hiOp, v.loOp, +v.fill, v.fillOp, v.drop, v.distance, +v.back],
    [v.color, v.hi, v.lo],
  ),
};

export default [
  bevel,
  T('lab-emboss', 'Texture Emboss', 0, [
    ...common('builtin:crumpled', 0.7),
    R('depth', 'Depth', 0, 12, 2.8, 0.1),
    R('angle', 'Light angle', 0, 360, 135, 1, { unit: '°' }),
    R('elevation', 'Light height', 0.2, 2.5, 0.8, 0.01),
    R('strength', 'Shading', 0, 2, 0.85, 0.01),
    R('gloss', 'Gloss', 0, 1.5, 0.25, 0.01),
    R('tone', 'Texture tone', 0, 1, 0, 0.01),
  ], (v) => [v.depth, rad(v.angle), v.elevation, v.strength, v.gloss, v.tone]),
  T('lab-overlay', 'Texture Overlay', 1, [
    ...common(DEFAULT_ID),
    R('amount', 'Amount', 0, 1, 0.85, 0.01),
    SEL('mix', 'Blend mode', [[3, 'Overlay'], [4, 'Soft light'], [5, 'Hard light'], [1, 'Multiply'], [2, 'Screen'], [0, 'Normal']], 3),
  ], (v) => [v.amount, +v.mix]),
  T('lab-displace', 'Texture Displace', 2, [
    ...common('builtin:leather', 0.6),
    R('distance', 'Distance', 0, 80, 18, 1, { unit: 'px' }),
  ], (v, s) => [v.distance * s]),
  T('lab-wear', 'Texture Wear', 3, [
    ...common('builtin:grunge', 0.9),
    R('coverage', 'Coverage', 0, 1, 0.38, 0.01),
    R('soft', 'Softness', 0, 0.4, 0.08, 0.01),
    R('amount', 'Amount', 0, 1, 0.95, 0.01),
    C('paper', 'Worn colour', '#efe6d2'),
    TOG('cut', 'Cut to transparent', false),
  ], (v) => [v.coverage, v.soft, v.amount, v.cut ? 1 : 0], ['paper']),
];
