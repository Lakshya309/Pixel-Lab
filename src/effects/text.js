// Text effects: the glyph mask is rendered on a transparent layer and styled on the GPU (src/gpu/shaders/textfx.wgsl).
import { R, C, SEL, TOG, SEED, pack } from './helpers.js';

export const METALS = {
  silver: ['#ffffff', '#d3dbe6', '#8091a8', '#1c2430', '#080b10', '#8f99a7', '#e9eef4', '#ffffff'],
  chromeblue: ['#f4fbff', '#a9d6ff', '#3b82c4', '#0b1f3a', '#050b14', '#5d7a99', '#c9dbec', '#ffffff'],
  gold: ['#fff7cf', '#f5d36b', '#c9921c', '#5a3504', '#241200', '#a56a12', '#f0c85a', '#fff3b8'],
  rosegold: ['#fff1ee', '#f4c3b8', '#c98376', '#5e2d2a', '#2b1211', '#b76e63', '#f1c1b6', '#fff4f1'],
  copper: ['#ffe6d0', '#e89a62', '#a8501e', '#451c08', '#1f0a02', '#9a4a1c', '#e8a06a', '#ffe9d6'],
  holo: ['#ffffff', '#9ae8ff', '#b79bff', '#ff7ad9', '#ffe08a', '#7dffb5', '#8ec9ff', '#ffffff'],
  steel: ['#c9ced6', '#8b93a0', '#4a5260', '#14181f', '#07090c', '#3c4552', '#8b93a0', '#d6dae0'],
};
const METAL_OPTS = [['silver', 'Silver chrome'], ['chromeblue', 'Blue sky chrome'], ['gold', 'Gold'], ['rosegold', 'Rose gold'], ['copper', 'Copper'], ['holo', 'Holographic'], ['steel', 'Dark steel']];

const TEXT = {
  text: 'Chrome', font: 'Impact', size: 230, weight: 400, italic: false, uppercase: false, spacing: 2, lineHeight: 0.95,
  align: 'center', x: 0.5, y: 0.5, rotation: 0, thicken: 0,
};
const textParams = (d) => [
  { key: 'text', label: 'Text', type: 'text', def: d.text },
  { key: 'font', label: 'Font', type: 'font', def: d.font },
  R('size', 'Size', 20, 900, d.size, 1, { unit: 'px' }),
  SEL('weight', 'Weight', [[300, 'Light'], [400, 'Regular'], [600, 'Semi-bold'], [700, 'Bold'], [900, 'Black']], d.weight),
  TOG('italic', 'Italic', d.italic), TOG('uppercase', 'UPPERCASE', d.uppercase),
  R('thicken', 'Thicken', 0, 40, d.thicken, 0.5, { unit: 'px' }),
  R('spacing', 'Letter spacing', -30, 120, d.spacing, 0.5, { unit: 'px' }),
  R('lineHeight', 'Line height', 0.5, 2.5, d.lineHeight, 0.01),
  SEL('align', 'Alignment', [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']], d.align),
  R('x', 'Position X', 0, 1, d.x, 0.005), R('y', 'Position Y', 0, 1, d.y, 0.005),
  R('rotation', 'Rotation', -180, 180, d.rotation, 0.5, { unit: '°' }),
];
const liquify = (w = 0, ws = 70, dr = 0) => [
  R('warp', 'Liquify warp', 0, 120, w, 0.5, { unit: 'px' }), R('warpScale', 'Liquify scale', 10, 300, ws, 1, { unit: 'px' }),
  R('drip', 'Drips / melt', 0, 400, dr, 1, { unit: 'px' }), SEED(3),
];

// style param groups per shader mode
const S = {
  metal: (o = {}) => [
    SEL('palette', 'Metal', METAL_OPTS, o.palette || 'silver'),
    R('blur', 'Bevel size', 2, 70, o.blur ?? 20, 0.5, { unit: 'px' }), R('depth', 'Bevel depth', 0.2, 6, o.depth ?? 2.6, 0.05),
    R('amount', 'Reflection', 0.2, 2.5, o.amount ?? 1.2, 0.01), R('amount2', 'Sky → ground shift', 0, 1.5, o.amount2 ?? 0.5, 0.01),
    R('grain', 'Surface grain', 0, 1, o.grain ?? 0.15, 0.01),
  ],
  liquid: (o = {}) => [
    SEL('palette', 'Metal', METAL_OPTS, o.palette || 'silver'),
    R('blur', 'Bevel size', 2, 70, o.blur ?? 22, 0.5, { unit: 'px' }), R('depth', 'Bevel depth', 0.2, 6, o.depth ?? 2.4, 0.05),
    R('amount', 'Reflection', 0.2, 2.5, o.amount ?? 1.4, 0.01), R('amount2', 'Sky → ground shift', 0, 1.5, o.amount2 ?? 0.4, 0.01),
    R('amount3', 'Ripple', 0, 1.5, o.amount3 ?? 0.22, 0.01), R('cell', 'Ripple size', 20, 250, o.cell ?? 150, 1, { unit: 'px' }),
    R('soft', 'Reflection bands', 0.5, 5, o.soft ?? 1.0, 0.05), R('grain', 'Surface grain', 0, 1, o.grain ?? 0.1, 0.01),
  ],
  ink: (o = {}) => [
    C('ink', 'Ink colour', o.ink || '#14141a'), C('rim', 'Edge pooling colour', o.rim || '#000000'),
    R('blur', 'Bleed spread', 2, 60, o.blur ?? 12, 0.5, { unit: 'px' }), R('amount', 'Feathering', 0, 40, o.amount ?? 6, 0.5, { unit: 'px' }),
    R('amount2', 'Edge roughness', 0, 1, o.amount2 ?? 0.3, 0.01), R('amount3', 'Ink threshold', 0.15, 0.75, o.amount3 ?? 0.42, 0.01),
    R('grain', 'Splatter & fibres', 0, 1, o.grain ?? 0.6, 0.01), R('cell', 'Noise size', 3, 50, o.cell ?? 10, 0.5, { unit: 'px' }),
  ],
  bhalf: (o = {}) => [
    C('ink', 'Dot colour', o.ink || '#111111'), C('ink2', 'Gradient colour', o.ink2 || '#111111'),
    R('blur', 'Blur spread', 2, 90, o.blur ?? 34, 0.5, { unit: 'px' }), R('amount', 'Dot gain', 0.4, 3.5, o.amount ?? 1.7, 0.01),
    R('soft', 'Dot blur', 0, 1.2, o.soft ?? 0.75, 0.01), R('cell', 'Dot size', 4, 70, o.cell ?? 20, 0.5, { unit: 'px' }),
    R('angle', 'Dot angle', 0, 90, o.angle ?? 45, 1, { unit: '°' }), R('amount2', 'Colour gradient', 0, 1, o.amount2 ?? 0, 0.01),
    R('amount3', 'Solid core', 0, 1, o.amount3 ?? 0, 0.01),
  ],
  hfade: (o = {}) => [
    C('ink', 'Top colour', o.ink || '#111111'), C('ink2', 'Bottom colour', o.ink2 || '#111111'),
    R('blur', 'Blur spread', 2, 60, o.blur ?? 12, 0.5, { unit: 'px' }), R('amount', 'Dot gain', 0.4, 3.5, o.amount ?? 1.9, 0.01),
    R('soft', 'Dot blur', 0, 1.2, o.soft ?? 0.12, 0.01), R('cell', 'Dot size', 4, 60, o.cell ?? 11, 0.5, { unit: 'px' }),
    R('angle', 'Dot angle', 0, 90, o.angle ?? 45, 1, { unit: '°' }),
    R('amount2', 'Fade start', 0, 1, o.amount2 ?? 0.3, 0.01), R('amount3', 'Fade length', 0.1, 1, o.amount3 ?? 0.65, 0.01),
  ],
  neon: (o = {}) => [
    C('glow', 'Glow colour', o.glow || '#ff2bd6'), R('blur', 'Glow size', 4, 90, o.blur ?? 26, 0.5, { unit: 'px' }),
    R('amount', 'Glow strength', 0.3, 3.5, o.amount ?? 1.6, 0.01), R('amount2', 'Core whiteness', 0, 1, o.amount2 ?? 0.9, 0.01),
  ],
  gel: (o = {}) => [
    C('top', 'Top colour', o.top || '#ff6ec7'), C('bottom', 'Bottom colour', o.bottom || '#7a5cff'), C('rim', 'Rim light', o.rim || '#ffd6f5'),
    R('blur', 'Puffiness', 2, 70, o.blur ?? 16, 0.5, { unit: 'px' }), R('depth', 'Depth', 0.2, 6, o.depth ?? 2.4, 0.05),
  ],
  grain: (o = {}) => [
    C('c1', 'Colour 1', o.c1 || '#2b5bff'), C('c2', 'Colour 2', o.c2 || '#ff5fa8'), C('c3', 'Colour 3', o.c3 || '#ffd36b'),
    R('blur', 'Glow spread', 10, 140, o.blur ?? 50, 0.5, { unit: 'px' }), R('amount', 'Strength', 0.4, 3.5, o.amount ?? 1.7, 0.01),
    R('amount2', 'Solid core', 0, 1, o.amount2 ?? 0.55, 0.01), R('grain', 'Grain', 0, 1, o.grain ?? 0.7, 0.01),
    R('angle', 'Gradient angle', 0, 360, o.angle ?? 90, 1, { unit: '°' }),
  ],
  riso: (o = {}) => [
    C('c1', 'Ink A', o.c1 || '#ff4f87'), C('c2', 'Ink B', o.c2 || '#2d6bff'),
    R('amount', 'Misregistration', 0, 40, o.amount ?? 8, 0.5, { unit: 'px' }), R('angle', 'Offset angle', 0, 360, o.angle ?? 35, 1, { unit: '°' }),
    R('cell', 'Grain size', 1, 12, o.cell ?? 3, 0.5, { unit: 'px' }), R('soft', 'Grain softness', 0.05, 0.6, o.soft ?? 0.25, 0.01),
  ],
  plain: (o = {}) => [
    C('fill', 'Colour', o.fill || '#111111'), C('shadow', 'Shadow colour', o.shadow || '#000000'),
    R('amount', 'Shadow', 0, 1, o.amount ?? 0, 0.01), R('blur', 'Shadow softness', 2, 60, o.blur ?? 14, 0.5, { unit: 'px' }),
  ],
  glass: (o = {}) => [
    C('tint', 'Glass tint', o.tint || '#f4faff'), C('line', 'Edge line', o.line || '#5b6475'), C('shadow', 'Shadow colour', o.shadow || '#2a3350'),
    R('blur', 'Tube size', 3, 40, o.blur ?? 10, 0.5, { unit: 'px' }), R('depth', 'Roundness', 0.4, 6, o.depth ?? 2.6, 0.05),
    R('amount', 'Hollowness', 0, 1, o.amount ?? 0.8, 0.01), R('amount2', 'Glass body', 0, 0.6, o.amount2 ?? 0.1, 0.01),
    R('amount3', 'Soft shadow', 0, 1, o.amount3 ?? 0.35, 0.01),
  ],
};

const numU = (v, s) => [
  (v.blur || 0) * s, v.depth || 0, v.amount || 0, v.amount2 || 0, v.amount3 || 0, v.grain || 0, (v.cell || 0) * s, v.soft || 0,
  (v.warp || 0) * s, Math.max(4, (v.warpScale || 60) * s), (v.drip || 0) * s, ((v.angle || 0) * Math.PI) / 180, 0, 1, 0, 1,
];
const COLS = {
  metal: (v) => METALS[v.palette] || METALS.silver, liquid: (v) => METALS[v.palette] || METALS.silver,
  ink: (v) => [v.ink, v.rim], bhalf: (v) => [v.ink, v.ink2], hfade: (v) => [v.ink, v.ink2], neon: (v) => [v.glow],
  gel: (v) => [v.top, v.bottom, v.rim], grain: (v) => [v.c1, v.c2, v.c3], riso: (v) => [v.c1, v.c2], plain: (v) => [v.fill, v.shadow], glass: (v) => [v.tint, v.line, v.shadow],
};
const MODE = { metal: 0, liquid: 1, ink: 2, bhalf: 3, hfade: 4, neon: 5, gel: 6, grain: 7, riso: 8, glass: 9, plain: 10 };

const T = (id, name, kind, text = {}, style = {}, warp = []) => ({
  id, name, category: 'text', text: true, mode: MODE[kind],
  params: [...textParams({ ...TEXT, ...text }), ...S[kind](style), ...liquify(...warp)],
  u: (v, s) => pack(numU(v, s), COLS[kind](v)),
});

export default [
  T('tx-plain', 'Plain Text', 'plain', { text: 'Headline', font: 'Arial', weight: 700, size: 160, spacing: 0, lineHeight: 1.05 }),
  T('tx-chrome', 'Chrome', 'metal', { text: 'CHROME', font: 'Impact', size: 250 }),
  T('tx-liquid-chrome', 'Liquid Chrome', 'liquid', { text: 'LIQUID', font: 'Impact', size: 250 }, {}, [10, 120, 0]),
  T('tx-gold', 'Gold Foil', 'metal', { text: 'GOLD', font: 'Georgia', weight: 700, size: 260, thicken: 1 }, { palette: 'gold', amount: 1.3 }),
  T('tx-holo', 'Holo Chrome', 'liquid', { text: 'HOLO', font: 'Arial Black', weight: 900, size: 240 }, { palette: 'holo', amount3: 0.2, soft: 1.0 }),
  T('tx-ink', 'Ink Bleed', 'ink', { text: 'Ink Bleed', font: 'Georgia', weight: 700, size: 230 }),
  T('tx-ink-wet', 'Wet Ink', 'ink', { text: 'WET INK', font: 'Impact', size: 230 }, { blur: 20, amount: 11, amount2: 0.45, amount3: 0.38, grain: 0.9, cell: 14 }),
  T('tx-halftone-blur', 'Blurry Halftone', 'bhalf', { text: 'BLUR', font: 'Impact', size: 280 }),
  T('tx-halftone-color', 'Blurry Halftone Colour', 'bhalf', { text: 'DOTS', font: 'Arial Black', weight: 900, size: 260 }, { ink: '#ff3d7f', ink2: '#ff9a3d', amount2: 1, blur: 30, cell: 14 }),
  T('tx-halftone-fade', 'Halftone Fade', 'hfade', { text: 'FADE', font: 'Impact', size: 280 }),
  T('tx-liquify', 'Liquify Chrome', 'liquid', { text: 'MELT', font: 'Impact', size: 270 }, { amount3: 0.3 }, [20, 130, 70]),
  T('tx-liquify-gel', 'Liquify Gel', 'gel', { text: 'FLOW', font: 'Arial Black', weight: 900, size: 250 }, {}, [30, 120, 80]),
  T('tx-glass', 'Fluid Glass', 'glass', { text: 'ON THE\nGO', font: 'Georgia', weight: 700, size: 190, lineHeight: 0.9, spacing: 2 }, { blur: 15, amount: 0.62, depth: 3.4, amount2: 0.16, amount3: 0.5 }),
  T('tx-glass-fill', 'Fluid Glass Filled', 'glass', { text: 'FLUID', font: 'Arial Black', weight: 900, size: 190 }, { amount: 0.1, amount2: 0.2, blur: 14 }),
  T('tx-glass-liquify', 'Liquified Glass', 'glass', { text: 'FLUID\nTYPE', font: 'Georgia', weight: 700, size: 180, lineHeight: 0.9 }, { amount: 0.62, blur: 14, depth: 3.2, amount2: 0.16, amount3: 0.5 }, [16, 100, 60]),
  T('tx-neon', 'Neon Tube', 'neon', { text: 'NEON', font: 'Arial', weight: 700, size: 230, spacing: 10 }),
  T('tx-gel', 'Glossy Gel', 'gel', { text: 'GEL', font: 'Arial Black', weight: 900, size: 300 }),
  T('tx-grain', 'Grain Glow', 'grain', { text: 'GLOW', font: 'Arial Black', weight: 900, size: 260 }),
  T('tx-riso', 'Riso Misprint', 'riso', { text: 'RISO', font: 'Impact', size: 290 }),
];
