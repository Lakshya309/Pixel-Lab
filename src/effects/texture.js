import { R, C, SEL, SEED, TEX_BLEND, pack } from './helpers.js';

// p: 0 grain px, 1 intensity, 2 scale, 3 density, 4 contrast, 5 blend
const T = (id, name, mode, colors, params) => ({
  id, name, category: 'texture', shader: 'texture', mode, passes: 1, params,
  u: (v, s) => pack([v.grain * s, v.intensity, v.scale * s, v.density, v.contrast, v.blend ?? 0], colors.map((k) => v[k])),
});

const grain = (d, label = 'Grain size') => R('grain', label, 0.5, 20, d, 0.1, { unit: 'px' });
const inten = (d) => R('intensity', 'Grain intensity', 0, 1.5, d, 0.01);
const scale = (d) => R('scale', 'Texture scale', 0.2, 8, d, 0.05);
const dens = (d) => R('density', 'Density', 0, 1, d, 0.01);
const con = (d) => R('contrast', 'Contrast', 0.3, 3, d, 0.01);
const blend = (d) => SEL('blend', 'Blend mode', TEX_BLEND, d);
const op = () => null;

export default [
  T('tex-film', 'Film Grain', 0, [], [grain(1.6), inten(0.6), dens(0.6), con(1), blend(3), SEED(4)]),
  T('tex-paper', 'Paper Grain', 1, ['tint'], [
    grain(1.5), inten(0.7), scale(1), con(1), blend(1), C('tint', 'Paper tint', '#efe3c8'), SEED(2),
  ]),
  T('tex-riso', 'Risograph Texture', 2, ['ink', 'paper'], [
    grain(1.4), inten(0.8), dens(0.55), con(1.3), C('ink', 'Ink colour', '#e8467c'), C('paper', 'Paper colour', '#f5efe0'), SEED(6),
  ]),
  T('tex-xerox', 'Xerox / Photocopy', 3, ['ink', 'paper'], [
    grain(1.2), inten(0.5), scale(1), dens(0.5), con(1.4), C('ink', 'Toner colour', '#101010'), C('paper', 'Paper colour', '#f4f3ee'), SEED(8),
  ]),
  T('tex-noise', 'Noise Overlay', 4, [], [grain(1.5), inten(0.5), scale(1), con(1), blend(3), SEED(9)]),
  T('tex-dust', 'Dust and Scratches', 5, [], [
    grain(1.5, 'Speck size'), inten(0.85), scale(1), dens(0.55), SEED(13),
  ]),
  T('tex-bleed', 'Ink Bleed', 6, [], [grain(1.5, 'Bleed radius'), inten(0.75), scale(1), con(1.1), SEED(5)]),
  T('tex-screen', 'Screen Print', 7, ['ink1', 'ink2', 'paper'], [
    grain(1.6, 'Misregistration'), inten(0.5), dens(0.5), con(1.2),
    C('ink1', 'Ink 1', '#1a3a8f'), C('ink2', 'Ink 2', '#f2542d'), C('paper', 'Paper colour', '#f3ead6'), SEED(3),
  ]),
  T('tex-vintage', 'Vintage Print', 8, ['tint', 'black'], [
    grain(1.4), inten(0.5), scale(1), dens(0.4), con(1),
    C('tint', 'Tint', '#ffe8c8'), C('black', 'Faded black', '#2b1f17'), SEED(10),
  ]),
  T('tex-grunge', 'Grunge Texture', 9, [], [grain(1.5, 'Speck size'), inten(0.8), scale(1), dens(0.5), con(1.2), blend(1), SEED(12)]),
];
void op;
