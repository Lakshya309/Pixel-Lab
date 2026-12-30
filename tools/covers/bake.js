// Makes the library cover of every effect: one of the photos in public/covers/photos run through the real effect.
// Development only; see receive.mjs.
import { EFFECTS, defaultParams } from '/src/effect-registry.js';

const REF = 620; // lower = coarser patterns
// effect id -> [photo, settings that show the effect off at card size]
const MAP = {
  'color-range': ['car', { select: 1, output: 3, fuzz: 90 }], invert: ['rooster'],
  'adj-basic': ['canoe', { exposure: 0.35, contrast: 0.35, temp: 0.35, vibrance: 0.6 }], 'adj-levels': ['icecream', { gamma: 1.25, inBlack: 0.12 }],
  'adj-hsl': ['car', { h0: -1, s0: 0.3, h4: 1, s4: 0.4 }], 'adj-detail': ['zebra', { sharpen: 1.6, clarity: 0.6 }], 'adj-bw': ['fisherman', { preset: 'high' }],
  'grade-look': ['street', { look: 'teal' }], 'grade-wheels': ['horse', { shadowStr: 0.9, highStr: 0.5 }], 'grade-split': ['bust', { amount: 1 }], 'grade-matte': ['armchair', { fade: 0.7 }],
  'dist-ripple': ['zebra', { amp: 16, wl: 60 }], 'glitch-chroma': ['bust', { rOff: 22, bOff: -22 }], 'glitch-sort': ['dahlia', { lo: 0.12, hi: 0.95, intensity: 1 }],
  'glitch-scan': ['curls', { scanFreq: 7, intensity: 0.9 }], 'lab-overlay': ['cat', { contrast: 3, amount: 1, mix: 5 }], 'tex-bleed': ['bust', { grain: 6, intensity: 1.4, contrast: 1.8 }],
  outline: ['icecream', { width: 2.4, threshold: 0.35 }], 'halftone-circular': ['bust', { size: 8, spacing: 8 }],
  'light-leak': ['curls'], 'light-flare': ['rider'], 'light-rays': ['stairs', { cx: 0.5, cy: 0.1, threshold: 0.4 }], 'light-spot': ['bust', { ambient: 0.8 }],
  'light-window': ['cat'], 'light-gels': ['bust', { strength: 0.95 }], 'light-haze': ['canoe'],
  'glass-fluted': ['dahlia', { width: 46 }], 'glass-frosted': ['rooster'], 'glass-blocks': ['citrus', { size: 84 }], 'glass-wavy': ['zebra'], 'glass-panel': ['street'],
};
// anything not named above takes the next photo of its family, so neighbours never match
const POOL = {
  ascii: ['cat'], text: ['silk', 'asphalt', 'plaster', 'velvet', 'metal', 'paper', 'pool', 'bonnet', 'dusk'],
  halftone: ['fisherman', 'dahlia', 'car', 'bust', 'dancer', 'octopus'], dither: ['horse', 'cat', 'stairs', 'curls', 'canoe', 'rooster'],
  gradient: ['bust', 'octopus', 'zebra', 'horse', 'stairs', 'cat', 'dancer'], glitch: ['rider', 'bust', 'street', 'fisherman', 'curls', 'car', 'canoe', 'armchair'],
  distort: ['canoe', 'pool', 'dahlia', 'rooster', 'icecream'], blur: ['dancer', 'rider', 'dahlia', 'street', 'curls'],
  stylize: ['stairs', 'rooster', 'horse', 'icecream', 'octopus', 'armchair'], relief: ['bust', 'dahlia', 'octopus', 'rooster', 'horse', 'canoe'],
  texture: ['horse', 'dancer', 'icecream', 'bust', 'car', 'armchair', 'octopus', 'rooster', 'canoe', 'fisherman'], texlab: ['silk', 'car', 'cat', 'dahlia', 'rooster'],
  adjust: ['citrus'], grade: ['horse'], lighting: ['bust'], glass: ['dahlia'],
};
// text styles need a ground they can be read on
const GROUND = { 'tx-plain': 'metal', 'tx-ink': 'paper', 'tx-ink-wet': 'paper', 'tx-neon': 'velvet', 'tx-riso': 'paper', 'tx-halftone-blur': 'plaster', 'tx-halftone-color': 'paper', 'tx-halftone-fade': 'metal', 'tx-gold': 'velvet', 'tx-chrome': 'silk', 'tx-holo': 'asphalt', 'tx-glass': 'dusk', 'tx-glass-fill': 'pool', 'tx-glass-liquify': 'silk', 'tx-gel': 'plaster', 'tx-liquify-gel': 'bonnet', 'tx-liquid-chrome': 'dusk', 'tx-liquify': 'asphalt', 'tx-grain': 'velvet' };

/** `large`: twice the size, saved as <id>-lg, for the landing page. */
export async function bake(only = null, large = false) {
  const { engine } = window.__pixellab;
  const n = {}, sources = {}, failed = [], photos = {};
  for (const def of EFFECTS) {
    const pool = POOL[def.category] || ['bust'];
    n[def.category] = (n[def.category] ?? -1) + 1;
    const [photo, set] = MAP[def.id] || [GROUND[def.id] || pool[n[def.category] % pool.length]];
    photos[def.id] = photo;
    if (def.image || (only && !only.includes(def.id))) continue;
    try {
      sources[photo] ||= engine.makeSource(await createImageBitmap(await (await fetch(`/covers/photos/${photo}.webp`)).blob(), { premultiplyAlpha: 'none', ...(large ? { resizeWidth: 832, resizeHeight: 624, resizeQuality: 'high' } : {}) }));
      const v = { ...defaultParams(def), ...def.thumb, ...set };
      if (def.text) Object.assign(v, { text: 'Aa', size: 330, x: 0.5, y: 0.53, uppercase: false });
      const r = await engine.render(sources[photo], [{ def, v, opacity: 1, blend: 0 }], { ref: REF });
      const img = await engine.toImageData(r);
      engine.releaseResult(r);
      const c = new OffscreenCanvas(img.width, img.height);
      c.getContext('2d').putImageData(img, 0, 0);
      await fetch('http://127.0.0.1:5199/' + def.id + (large ? '-lg' : ''), { method: 'POST', body: await c.convertToBlob({ type: 'image/webp', quality: 0.8 }) });
    } catch (e) { failed.push(def.id + ': ' + e.message); }
  }
  Object.values(sources).forEach((s) => engine.releaseSource(s));
  return { made: EFFECTS.length - failed.length, failed, photos };
}
