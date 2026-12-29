// Parameter schema helpers + uniform packing shared by all effect definitions.

export const hex2rgb = (h) => {
  h = String(h || '#000000').replace('#', '');
  if (h.length === 3) h = [...h].map((x) => x + x).join('');
  const n = parseInt(h, 16) || 0;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
export const rgb2hex = (r, g, b) =>
  '#' + [r, g, b].map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('');

export const R = (key, label, min, max, def, step = 1, extra = {}) => ({ key, label, type: 'range', min, max, def, step, ...extra });
export const C = (key, label, def) => ({ key, label, type: 'color', def });
export const SEL = (key, label, options, def) => ({ key, label, type: 'select', options, def });
export const TOG = (key, label, def) => ({ key, label, type: 'toggle', def });
export const GRAD = (key, label, def) => ({ key, label, type: 'gradient', def });
export const SEED = (def = 1) => R('seed', 'Random seed', 0, 999, def, 1);

export const BLEND_MODES = [
  [0, 'Normal'], [1, 'Multiply'], [2, 'Screen'], [3, 'Overlay'], [4, 'Soft Light'], [5, 'Hard Light'], [6, 'Difference'],
];
export const TEX_BLEND = BLEND_MODES.slice(0, 5);

/** pack numbers + colours into the layout the shaders expect. */
export const pack = (p = [], c = []) => ({ p, c });

export const CATEGORIES = [
  { id: 'adjust', name: 'Adjust' },
  { id: 'grade', name: 'Colour Grading' },
  { id: 'lighting', name: 'Lighting' },
  { id: 'glass', name: 'Glass' },
  { id: 'ascii', name: 'ASCII' },
  { id: 'texlab', name: 'Texture Lab' },
  { id: 'halftone', name: 'Halftone' },
  { id: 'dither', name: 'Dithering' },
  { id: 'glitch', name: 'Glitch' },
  { id: 'gradient', name: 'Gradient Map' },
  { id: 'relief', name: 'Emboss & Relief' },
  { id: 'texture', name: 'Texture & Print' },
  { id: 'blur', name: 'Blur & Glow' },
  { id: 'distort', name: 'Distortion' },
  { id: 'stylize', name: 'Stylize' },
  { id: 'text', name: 'Text' },
];
