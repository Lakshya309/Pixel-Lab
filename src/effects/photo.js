// Photo editing: everyday adjustments (Adjust) and colour grading (Colour Grading).
import { R, C, SEL, TOG, pack, hex2rgb } from './helpers.js';

const BANDS = ['Reds', 'Oranges', 'Yellows', 'Greens', 'Aquas', 'Blues', 'Purples', 'Magentas'];
const keys = (p) => BANDS.map((_, i) => p + i);

// ---- colour grading helpers -------------------------------------------------
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
/** A colour's hue as an offset around grey (so "orange" pushes red up and blue down, at equal brightness). */
const hueOf = (hex) => { const c = hex2rgb(hex), l = lum(c); return c.map((x) => x - l); };
const add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k);
const N = (x) => [x, x, x];

/** Pack the shared grading formula (see grade.wgsl). */
const grade = ({ lift = N(0), gamma = N(1), gain = N(1), sat = 1, contrast = 1, pivot = 0.45, fade = 0, amount = 1, rolloff = 0, shadowSat = 1, keep = 0 }) =>
  pack([...lift, ...gamma, ...gain, sat, contrast, pivot, fade, amount, rolloff, shadowSat, keep]);

// Film looks: lift / gamma / gain per channel, saturation, contrast, fade, highlight roll-off.
export const LOOKS = {
  teal: { name: 'Teal & Orange', lift: [-0.02, 0.015, 0.05], gamma: [1.03, 1, 0.96], gain: [1.07, 1, 0.88], sat: 1.15, contrast: 1.12, rolloff: 0.4 },
  portra: { name: 'Warm Portrait Film', lift: [0.035, 0.02, 0], gamma: [1.05, 1.02, 0.96], gain: [1.03, 1, 0.93], sat: 0.9, contrast: 0.95, fade: 0.22, rolloff: 0.7 },
  coolfade: { name: 'Cool Fade', lift: [0, 0.02, 0.05], gamma: [0.98, 1, 1.04], gain: [0.95, 0.98, 1.02], sat: 0.8, contrast: 0.9, fade: 0.42, rolloff: 0.5 },
  bleach: { name: 'Bleach Bypass', sat: 0.45, contrast: 1.35, rolloff: 0.3 },
  cross: { name: 'Cross Process', lift: [-0.02, 0, 0.09], gamma: [1, 1.07, 0.9], gain: [1.05, 1.08, 0.8], sat: 1.25, contrast: 1.2 },
  matte: { name: 'Cinematic Matte', lift: [0.01, 0.015, 0.03], gamma: [1, 1, 1.02], gain: [1.02, 1, 0.96], sat: 0.85, contrast: 1.05, fade: 0.35, rolloff: 0.8 },
  seventies: { name: 'Vintage 70s', lift: [0.05, 0.03, 0], gamma: [1.04, 1, 0.87], gain: [1, 0.97, 0.82], sat: 0.85, contrast: 0.92, fade: 0.3, rolloff: 0.6 },
  golden: { name: 'Golden Hour', lift: [0.02, 0, -0.02], gamma: [1.08, 1.02, 0.9], gain: [1.1, 1.02, 0.85], sat: 1.1, contrast: 1.05, rolloff: 0.5 },
  moody: { name: 'Moody Green', lift: [-0.01, 0.02, 0], gamma: [0.96, 1.03, 0.97], gain: [0.95, 1, 0.92], sat: 0.72, contrast: 1.15, fade: 0.1, shadowSat: 0.6 },
  noir: { name: 'Film Noir', gamma: N(0.95), sat: 0, contrast: 1.4, rolloff: 0.3 },
  pastel: { name: 'Pastel Dream', lift: [0.06, 0.05, 0.07], gamma: [1.06, 1.05, 1.07], gain: [1, 0.98, 1], sat: 0.75, contrast: 0.8, fade: 0.3 },
  vivid: { name: 'Vivid Pop', sat: 1.4, contrast: 1.15, rolloff: 0.3 },
  arctic: { name: 'Arctic Blue', lift: [0, 0.02, 0.06], gamma: [0.96, 1, 1.06], gain: [0.92, 0.98, 1.06], sat: 0.9, contrast: 1.05 },
  neon: { name: 'Cyberpunk Neon', lift: [0.04, 0, 0.08], gamma: [1.02, 0.94, 1.1], gain: [1.08, 0.9, 1.1], sat: 1.3, contrast: 1.15 },
  desert: { name: 'Desert Dust', lift: [0.04, 0.025, 0.01], gamma: [1.05, 1, 0.92], gain: [1.02, 0.96, 0.86], sat: 0.7, contrast: 1.02, fade: 0.25 },
  chrome: { name: 'Classic Chrome', lift: [0, 0.01, 0.02], gamma: [0.98, 1, 1], gain: [1, 0.98, 0.95], sat: 0.78, contrast: 1.12, shadowSat: 0.7, rolloff: 0.5 },
};

export default [
  // ---- Adjust ---------------------------------------------------------------
  {
    id: 'adj-basic', name: 'Light & Colour', category: 'adjust', shader: 'photo', mode: 0, passes: 1,
    thumb: { contrast: 0.45, vibrance: 0.6, temp: 0.25 },
    params: [
      R('exposure', 'Exposure', -3, 3, 0, 0.01, { unit: 'EV' }),
      R('contrast', 'Contrast', -1, 1, 0, 0.01),
      R('highlights', 'Highlights', -1, 1, 0, 0.01),
      R('shadows', 'Shadows', -1, 1, 0, 0.01),
      R('whites', 'Whites', -1, 1, 0, 0.01),
      R('blacks', 'Blacks', -1, 1, 0, 0.01),
      R('temp', 'Temperature (cool ↔ warm)', -1, 1, 0, 0.01),
      R('tint', 'Tint (green ↔ magenta)', -1, 1, 0, 0.01),
      R('vibrance', 'Vibrance', -1, 1, 0, 0.01),
      R('saturation', 'Saturation', -1, 1, 0, 0.01),
    ],
    main: ['exposure', 'contrast', 'highlights', 'shadows', 'whites', 'blacks', 'temp', 'tint', 'vibrance', 'saturation'],
    u: (v) => pack([v.exposure, v.contrast, v.highlights, v.shadows, v.whites, v.blacks, v.temp, v.tint, v.vibrance, v.saturation]),
  },
  {
    id: 'adj-levels', name: 'Levels', category: 'adjust', shader: 'photo', mode: 1, passes: 1,
    thumb: { inBlack: 0.12, inWhite: 0.85, gamma: 1.2 },
    params: [
      SEL('channel', 'Channel', [[0, 'RGB'], [1, 'Red'], [2, 'Green'], [3, 'Blue']], 0),
      R('inBlack', 'Black point', 0, 1, 0, 0.005), R('gamma', 'Midtones', 0.1, 4, 1, 0.01), R('inWhite', 'White point', 0, 1, 1, 0.005),
      R('outBlack', 'Output black', 0, 1, 0, 0.005), R('outWhite', 'Output white', 0, 1, 1, 0.005),
    ],
    u: (v) => pack([v.inBlack, v.inWhite, v.gamma, v.outBlack, v.outWhite, +v.channel]),
  },
  {
    id: 'adj-hsl', name: 'Colour Mixer (HSL)', category: 'adjust', shader: 'photo', mode: 2, passes: 1,
    thumb: { s0: 0.5, h3: -0.6, s3: 0.4, s5: 0.7, l5: -0.4 },
    params: [
      SEL('band', 'Colour', BANDS.map((b, i) => [i, b]), 0),
      ...BANDS.flatMap((b, i) => [R('h' + i, `${b}: hue`, -1, 1, 0, 0.01), R('s' + i, `${b}: saturation`, -1, 1, 0, 0.01), R('l' + i, `${b}: brightness`, -1, 1, 0, 0.01)]),
    ],
    when: Object.fromEntries(BANDS.flatMap((_, i) => ['h', 's', 'l'].map((k) => [k + i, (v) => +v.band === i]))),
    main: ['band', ...keys('h'), ...keys('s'), ...keys('l')],
    u: (v) => pack([...keys('h').map((k) => v[k]), ...keys('s').map((k) => v[k]), ...keys('l').map((k) => v[k])]),
  },
  {
    id: 'adj-detail', name: 'Sharpen & Clarity', category: 'adjust', shader: 'photo', mode: 3, passes: 1,
    thumb: { sharpen: 1.2, clarity: 0.6 },
    params: [
      R('sharpen', 'Sharpen', 0, 3, 0.6, 0.01), R('radius', 'Sharpen radius', 0.5, 4, 1, 0.1, { unit: 'px' }),
      R('texture', 'Texture (fine detail)', -1, 1, 0, 0.01),
      R('clarity', 'Clarity', -1, 1, 0.25, 0.01), R('dehaze', 'Dehaze', -1, 1, 0, 0.01),
      R('cradius', 'Clarity radius', 4, 60, 18, 1, { unit: 'px' }),
    ],
    u: (v, s) => pack([v.sharpen, v.radius * s, v.clarity, v.dehaze, v.cradius * s, v.texture]),
  },
  {
    id: 'adj-bw', name: 'Black & White', category: 'adjust', shader: 'photo', mode: 4, passes: 1,
    params: [
      SEL('preset', 'Look', [['custom', 'Custom'], ['default', 'Default'], ['high', 'High contrast'], ['infrared', 'Infrared'], ['red', 'Red filter'], ['blue', 'Blue filter'], ['dark', 'Darker skies']], 'default'),
      R('red', 'Reds', -2, 3, 0.4, 0.01), R('yellow', 'Yellows', -2, 3, 0.6, 0.01), R('green', 'Greens', -2, 3, 0.4, 0.01),
      R('cyan', 'Cyans', -2, 3, 0.6, 0.01), R('blue', 'Blues', -2, 3, 0.2, 0.01), R('magenta', 'Magentas', -2, 3, 0.8, 0.01),
      C('tint', 'Tint colour', '#c8a77a'), R('tintAmount', 'Tint', 0, 1, 0, 0.01),
    ],
    main: ['preset', 'red', 'yellow', 'green', 'cyan', 'blue', 'magenta', 'tint', 'tintAmount'],
    when: Object.fromEntries(['red', 'yellow', 'green', 'cyan', 'blue', 'magenta'].map((k) => [k, (v) => v.preset === 'custom'])),
    u: (v) => {
      const P = {
        default: [0.4, 0.6, 0.4, 0.6, 0.2, 0.8], high: [0.4, 0.6, 0.4, 0.6, -0.1, 0.4].map((x) => x * 1.25),
        infrared: [-0.4, 2.0, 1.4, -0.6, -0.6, 1.1], red: [1.2, 1.1, -0.1, -0.5, -0.5, 0.9],
        blue: [0, 0, 0.2, 1.1, 1.4, 0.4], dark: [0.6, 0.8, 0.4, -0.1, -0.4, 0.4],
      }[v.preset] || [v.red, v.yellow, v.green, v.cyan, v.blue, v.magenta];
      return pack([...P, v.tintAmount], [v.tint]);
    },
  },

  // ---- Colour grading ----------------------------------------------------------
  {
    id: 'grade-look', name: 'Film Looks', category: 'grade', shader: 'grade', mode: 0, passes: 1,
    params: [
      SEL('look', 'Look', Object.entries(LOOKS).map(([k, l]) => [k, l.name]), 'teal'),
      R('amount', 'Strength', 0, 1, 1, 0.01),
      R('fade', 'Extra fade', 0, 1, 0, 0.01),
    ],
    u: (v) => { const l = LOOKS[v.look] || LOOKS.teal; return grade({ ...l, fade: Math.min(1, (l.fade || 0) + v.fade), amount: v.amount }); },
  },
  {
    id: 'grade-wheels', name: 'Colour Wheels', category: 'grade', shader: 'grade', mode: 0, passes: 1,
    thumb: { shadowStr: 0.7, highStr: 0.6 },
    params: [
      C('shadow', 'Shadows colour', '#2f7f9e'), R('shadowStr', 'Shadows tint', 0, 1, 0.35, 0.01), R('shadowLum', 'Shadows brightness', -1, 1, 0, 0.01),
      C('mid', 'Midtones colour', '#c9a27c'), R('midStr', 'Midtones tint', 0, 1, 0, 0.01), R('midLum', 'Midtones brightness', -1, 1, 0, 0.01),
      C('high', 'Highlights colour', '#ffb36b'), R('highStr', 'Highlights tint', 0, 1, 0.3, 0.01), R('highLum', 'Highlights brightness', -1, 1, 0, 0.01),
      R('sat', 'Saturation', 0, 2, 1, 0.01), R('contrast', 'Contrast', 0.5, 1.6, 1, 0.01),
      TOG('keep', 'Keep brightness', false),
    ],
    main: ['shadow', 'shadowStr', 'shadowLum', 'mid', 'midStr', 'midLum', 'high', 'highStr', 'highLum', 'sat', 'contrast'],
    u: (v) => grade({
      lift: add(N(v.shadowLum * 0.12), hueOf(v.shadow), v.shadowStr * 0.5),
      gamma: add(N(1 + v.midLum * 0.45), hueOf(v.mid), v.midStr * 0.8),
      gain: add(N(1 + v.highLum * 0.35), hueOf(v.high), v.highStr * 0.6),
      sat: v.sat, contrast: v.contrast, keep: v.keep ? 1 : 0,
    }),
  },
  {
    id: 'grade-split', name: 'Split Toning', category: 'grade', shader: 'grade', mode: 0, passes: 1,
    params: [
      C('shadow', 'Shadows colour', '#1f5f8b'), C('high', 'Highlights colour', '#ffb15e'),
      R('amount', 'Strength', 0, 1, 0.55, 0.01), R('balance', 'Balance (shadows ↔ highlights)', -1, 1, 0, 0.01),
      TOG('keep', 'Keep brightness', true),
    ],
    u: (v) => grade({
      lift: hueOf(v.shadow).map((x) => x * v.amount * 0.45 * (1 - Math.max(0, v.balance))),
      gain: add(N(1), hueOf(v.high), v.amount * 0.55 * (1 + Math.min(0, v.balance))),
      keep: v.keep ? 1 : 0,
    }),
  },
  {
    id: 'grade-matte', name: 'Matte & Fade', category: 'grade', shader: 'grade', mode: 0, passes: 1,
    params: [
      R('fade', 'Fade', 0, 1, 0.45, 0.01), R('rolloff', 'Soft highlights', 0, 1, 0.6, 0.01),
      R('sat', 'Saturation', 0, 2, 0.88, 0.01), R('contrast', 'Contrast', 0.5, 1.6, 0.96, 0.01),
      C('tint', 'Shadow tint', '#25324a'), R('tintStr', 'Shadow tint strength', 0, 1, 0.3, 0.01),
    ],
    u: (v) => grade({ lift: hueOf(v.tint).map((x) => x * v.tintStr * 0.3), fade: v.fade, rolloff: v.rolloff, sat: v.sat, contrast: v.contrast }),
  },
];
