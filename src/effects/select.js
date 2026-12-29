// Photoshop-style Color Range and Invert.
// Color Range only makes a selection: the picture is unchanged unless "With the selection" says otherwise.
// Other effects use the selection through "Apply to → Only Color Range".
import { R, C, SEL, TOG, pack } from './helpers.js';

export const MAX_ADD = 8, MAX_SUB = 4;

/** Older saves stored up to three colours as color1..color3 + count. */
export const samplesOf = (v) => (Array.isArray(v.samples) && (v.samples.length || v.subtract?.length || !v.color1) ? v.samples
  : [v.color1, v.color2, v.color3].slice(0, +v.count || 1).map((c) => ({ c, x: 0.5, y: 0.5 })));

export default [
  {
    id: 'color-range', name: 'Color Range', category: 'adjust', shader: 'select', mode: 0, maskMode: 2, passes: 1,
    params: [
      SEL('select', 'Select', [
        [0, 'Sampled colours'], [1, 'Reds'], [2, 'Yellows'], [3, 'Greens'], [4, 'Cyans'], [5, 'Blues'], [6, 'Magentas'],
        [7, 'Highlights'], [8, 'Midtones'], [9, 'Shadows'], [10, 'Skin tones'],
      ], 0),
      { key: 'samples', label: 'Colours', type: 'crsamples', def: [] },
      { key: 'subtract', label: '', type: 'hidden', def: [] },
      TOG('localized', 'Localized colour clusters', false),
      R('range', 'Range', 1, 100, 40, 1, { unit: '%' }),
      R('fuzz', 'Fuzziness', 0, 200, 40, 1),
      TOG('invert', 'Invert', false),
      SEL('preview', 'Preview', [[0, 'None'], [1, 'Grayscale'], [2, 'Black matte'], [3, 'White matte'], [4, 'Quick mask']], 0),
      SEL('output', 'Result', [[0, 'Selection only'], [1, 'Delete the rest'], [2, 'Fill with colour'], [3, 'Keep colour, grey the rest']], 0),
      C('fill', 'Fill colour', '#ffffff'),
      { key: 'toTexture', label: 'Texture (optional)', type: 'maketexture' },
    ],
    u: (v) => {
      const add = samplesOf(v).slice(0, MAX_ADD), sub = (v.subtract || []).slice(0, MAX_SUB);
      const pos = add.flatMap((s) => [s.x ?? 0.5, s.y ?? 0.5]);
      const out = +v.output === 4 ? 0 : +v.output; // 4 was "keep image" in older saves
      const c = [...add.map((s) => s.c), ...Array(8 - add.length).fill('#000000'), ...sub.map((s) => s.c), ...Array(4 - sub.length).fill('#000000'), v.fill];
      return pack([+v.select, v.fuzz, v.invert ? 1 : 0, out, add.length, sub.length, v.localized ? 1 : 0, v.range / 100, ...pos], c);
    },
  },
  {
    id: 'invert', name: 'Invert', category: 'adjust', shader: 'select', mode: 1, passes: 1,
    params: [
      SEL('channel', 'Channels', [[0, 'All (negative)'], [1, 'Lightness only'], [2, 'Red'], [3, 'Green'], [4, 'Blue']], 0),
      R('amount', 'Amount', 0, 1, 1, 0.01),
    ],
    u: (v) => pack([+v.channel, v.amount]),
  },
];
