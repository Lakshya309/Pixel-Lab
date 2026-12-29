// Guided design: what you are making (formats), how it should feel (styles) and where things go (layouts).
// Everything is plain data so a style can be previewed, explained and turned into a canvas with guides.

export const FORMATS = [
  { id: 'ig-post', name: 'Instagram post', w: 1080, h: 1080, hint: 'Square feed post' },
  { id: 'ig-story', name: 'Story or Reel cover', w: 1080, h: 1920, hint: 'Instagram, TikTok, WhatsApp' },
  { id: 'poster', name: 'Poster or flyer', w: 1414, h: 2000, hint: 'A-size, print or share' },
  { id: 'pin', name: 'Pinterest pin', w: 1000, h: 1500, hint: 'Tall 2:3' },
  { id: 'yt', name: 'YouTube thumbnail', w: 1280, h: 720, hint: '16:9' },
  { id: 'slide', name: 'Presentation slide', w: 1920, h: 1080, hint: '16:9 widescreen' },
  { id: 'x-post', name: 'X / LinkedIn post', w: 1600, h: 900, hint: 'Wide image post' },
  { id: 'banner', name: 'Banner or header', w: 1584, h: 396, hint: 'LinkedIn, X, website' },
];

export const MOODS = [
  ['all', 'All'], ['clean', 'Clean'], ['bold', 'Bold'], ['elegant', 'Elegant'], ['retro', 'Retro'],
  ['playful', 'Playful'], ['future', 'Futuristic'], ['textured', 'Textured'], ['classic', 'Classic'],
  ['dramatic', 'Dark & dramatic'], ['dreamy', 'Soft & dreamy'], ['natural', 'Natural'],
];

// x, y, w, h are fractions of the canvas. kind: photo | headline | body | tag
const Z = (id, kind, x, y, w, h) => ({ id, kind, x, y, w, h });
const LAYOUTS = {
  centered: {
    tall: [Z('tag', 'tag', 0.3, 0.06, 0.4, 0.04), Z('photo', 'photo', 0.18, 0.13, 0.64, 0.43), Z('headline', 'headline', 0.1, 0.63, 0.8, 0.14), Z('body', 'body', 0.2, 0.81, 0.6, 0.05)],
    wide: [Z('tag', 'tag', 0.4, 0.05, 0.2, 0.06), Z('photo', 'photo', 0.34, 0.15, 0.32, 0.46), Z('headline', 'headline', 0.14, 0.64, 0.72, 0.17), Z('body', 'body', 0.28, 0.84, 0.44, 0.07)],
    strip: [Z('photo', 'photo', 0.04, 0.12, 0.2, 0.76), Z('headline', 'headline', 0.3, 0.2, 0.62, 0.38), Z('body', 'body', 0.3, 0.64, 0.5, 0.16)],
  },
  swiss: {
    tall: [Z('tag', 'tag', 0.07, 0.05, 0.4, 0.035), Z('headline', 'headline', 0.07, 0.1, 0.86, 0.26), Z('photo', 'photo', 0.07, 0.4, 0.86, 0.44), Z('body', 'body', 0.07, 0.87, 0.55, 0.06)],
    wide: [Z('tag', 'tag', 0.05, 0.06, 0.3, 0.06), Z('headline', 'headline', 0.05, 0.16, 0.42, 0.46), Z('body', 'body', 0.05, 0.7, 0.36, 0.12), Z('photo', 'photo', 0.52, 0.08, 0.43, 0.84)],
    strip: [Z('headline', 'headline', 0.04, 0.18, 0.44, 0.5), Z('body', 'body', 0.04, 0.72, 0.4, 0.14), Z('photo', 'photo', 0.55, 0.1, 0.41, 0.8)],
  },
  fullbleed: {
    tall: [Z('photo', 'photo', 0, 0, 1, 1), Z('tag', 'tag', 0.07, 0.05, 0.3, 0.035), Z('headline', 'headline', 0.07, 0.67, 0.86, 0.16), Z('body', 'body', 0.07, 0.86, 0.6, 0.05)],
    wide: [Z('photo', 'photo', 0, 0, 1, 1), Z('tag', 'tag', 0.05, 0.07, 0.25, 0.06), Z('headline', 'headline', 0.05, 0.54, 0.6, 0.24), Z('body', 'body', 0.05, 0.81, 0.45, 0.07)],
    strip: [Z('photo', 'photo', 0, 0, 1, 1), Z('headline', 'headline', 0.04, 0.22, 0.55, 0.42), Z('body', 'body', 0.04, 0.68, 0.4, 0.14)],
  },
  split: {
    tall: [Z('photo', 'photo', 0, 0, 1, 0.55), Z('headline', 'headline', 0.07, 0.6, 0.86, 0.2), Z('body', 'body', 0.07, 0.84, 0.6, 0.06)],
    wide: [Z('photo', 'photo', 0, 0, 0.5, 1), Z('tag', 'tag', 0.56, 0.1, 0.25, 0.06), Z('headline', 'headline', 0.56, 0.22, 0.39, 0.4), Z('body', 'body', 0.56, 0.68, 0.36, 0.12)],
    strip: [Z('photo', 'photo', 0, 0, 0.4, 1), Z('headline', 'headline', 0.45, 0.2, 0.5, 0.42), Z('body', 'body', 0.45, 0.68, 0.4, 0.14)],
  },
  magazine: {
    tall: [Z('headline', 'headline', 0.05, 0.03, 0.9, 0.13), Z('photo', 'photo', 0.05, 0.18, 0.9, 0.66), Z('body', 'body', 0.05, 0.87, 0.62, 0.06), Z('tag', 'tag', 0.72, 0.875, 0.23, 0.04)],
    wide: [Z('headline', 'headline', 0.04, 0.05, 0.92, 0.2), Z('photo', 'photo', 0.04, 0.3, 0.6, 0.64), Z('body', 'body', 0.67, 0.34, 0.29, 0.26), Z('tag', 'tag', 0.67, 0.84, 0.2, 0.06)],
    strip: [Z('headline', 'headline', 0.03, 0.12, 0.45, 0.4), Z('body', 'body', 0.03, 0.62, 0.42, 0.18), Z('photo', 'photo', 0.52, 0.08, 0.45, 0.84)],
  },
  poster: {
    tall: [Z('headline', 'headline', 0.05, 0.05, 0.9, 0.4), Z('photo', 'photo', 0.05, 0.49, 0.56, 0.44), Z('body', 'body', 0.65, 0.49, 0.3, 0.2), Z('tag', 'tag', 0.65, 0.86, 0.3, 0.06)],
    wide: [Z('headline', 'headline', 0.04, 0.08, 0.56, 0.6), Z('body', 'body', 0.04, 0.75, 0.5, 0.14), Z('photo', 'photo', 0.63, 0.08, 0.33, 0.84)],
    strip: [Z('headline', 'headline', 0.03, 0.1, 0.62, 0.62), Z('body', 'body', 0.03, 0.76, 0.5, 0.14), Z('photo', 'photo', 0.7, 0.1, 0.27, 0.8)],
  },
  bento: {
    tall: [Z('headline', 'headline', 0.06, 0.05, 0.88, 0.16), Z('photo', 'photo', 0.06, 0.24, 0.55, 0.4), Z('photo2', 'photo', 0.64, 0.24, 0.3, 0.4), Z('body', 'body', 0.06, 0.68, 0.4, 0.12), Z('photo3', 'photo', 0.5, 0.68, 0.44, 0.26)],
    wide: [Z('headline', 'headline', 0.04, 0.08, 0.4, 0.34), Z('body', 'body', 0.04, 0.48, 0.36, 0.14), Z('photo', 'photo', 0.47, 0.08, 0.3, 0.84), Z('photo2', 'photo', 0.79, 0.08, 0.17, 0.4), Z('photo3', 'photo', 0.79, 0.52, 0.17, 0.4)],
    strip: [Z('headline', 'headline', 0.03, 0.15, 0.4, 0.45), Z('body', 'body', 0.03, 0.66, 0.36, 0.16), Z('photo', 'photo', 0.46, 0.12, 0.25, 0.76), Z('photo2', 'photo', 0.73, 0.12, 0.24, 0.76)],
  },
  collage: {
    tall: [Z('photo', 'photo', 0.07, 0.07, 0.55, 0.36), Z('photo2', 'photo', 0.38, 0.32, 0.55, 0.36), Z('headline', 'headline', 0.06, 0.72, 0.88, 0.14), Z('body', 'body', 0.06, 0.88, 0.6, 0.05)],
    wide: [Z('photo', 'photo', 0.04, 0.08, 0.32, 0.56), Z('photo2', 'photo', 0.28, 0.34, 0.32, 0.56), Z('headline', 'headline', 0.64, 0.2, 0.32, 0.36), Z('body', 'body', 0.64, 0.62, 0.3, 0.14)],
    strip: [Z('photo', 'photo', 0.03, 0.1, 0.2, 0.8), Z('photo2', 'photo', 0.2, 0.15, 0.2, 0.8), Z('headline', 'headline', 0.46, 0.2, 0.5, 0.42), Z('body', 'body', 0.46, 0.68, 0.4, 0.14)],
  },
};

const LABEL = { photo: 'Your photo', headline: 'Headline', body: 'Details', tag: 'Small label' };
const ACTION = { photo: 'Add photo', headline: 'Add headline', body: 'Add details', tag: 'Add label' };

/** Zones of a style on a W x H canvas, with labels and the style's advice for each. */
export function zonesFor(style, W, H) {
  const ar = W / H;
  const set = LAYOUTS[style.layout] || LAYOUTS.centered;
  const list = ar >= 2.4 ? set.strip : ar > 1.2 ? set.wide : set.tall;
  return list.map((z) => ({
    ...z, label: LABEL[z.kind], action: ACTION[z.kind],
    tip: style.tips?.[z.id] || style.tips?.[z.kind] || DEFAULT_TIPS[z.kind],
    sample: z.kind === 'headline' ? style.sample : z.kind === 'body' ? style.details || 'Saturday 12 July · 7 PM · Free entry' : z.kind === 'tag' ? style.tagText || 'NEW' : '',
  }));
}
const DEFAULT_TIPS = {
  photo: 'One clear subject works best. It fills this box; you can drag it or resize it after.',
  headline: 'Three to six words. This is what people read first.',
  body: 'Date, place, price or a short line. Keep it to one or two lines.',
  tag: 'A tiny label: brand, issue number or "New".',
};

import { STYLES } from './style-list.js';
export { STYLES };
export const STYLE_MAP = Object.fromEntries(STYLES.map((s) => [s.id, s]));
export const FORMAT_MAP = Object.fromEntries(FORMATS.map((f) => [f.id, f]));
