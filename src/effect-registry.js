// Single source of truth for every effect: parameter schema, defaults and shader uniform packing.
import halftone from './effects/halftone.js';
import dither from './effects/dither.js';
import glitch from './effects/glitch.js';
import gradient from './effects/gradient.js';
import relief from './effects/relief.js';
import texture from './effects/texture.js';
import additional from './effects/additional.js';
import text from './effects/text.js';
import ascii from './effects/ascii.js';
import texlab from './effects/texlab.js';
import select from './effects/select.js';
import photo from './effects/photo.js';
import glass from './effects/glass.js';
import lighting from './effects/lighting.js';
import { CATEGORIES } from './effects/helpers.js';
import { IMAGE_DEF } from './layers.js';

export { CATEGORIES };
export const EFFECTS = [...select, ...photo, ...lighting, ...glass, ...ascii, ...texlab, ...halftone, ...dither, ...glitch, ...gradient, ...relief, ...texture, ...additional, ...text];
export const EFFECT_MAP = Object.fromEntries([...EFFECTS, IMAGE_DEF].map((e) => [e.id, e])); // pictures are layers, not library effects

export const defaultParams = (def) => {
  const o = {};
  for (const p of def.params) if (p.type !== 'maketexture') o[p.key] = structuredClone(p.def);
  return o;
};

/** Merge stored params over defaults so presets/old saves never miss a key. */
export const resolveParams = (def, params) => ({ ...defaultParams(def), ...(params || {}) });

export const effectsIn = (cat) => EFFECTS.filter((e) => e.category === cat);
