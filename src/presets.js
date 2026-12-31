// Preset library: 10 built-in multi-effect presets + user presets persisted in localStorage.
import { state, emit } from './state.js';
import { EFFECT_MAP } from './effect-registry.js';
import { replaceStack } from './effect-manager.js';

const KEY = 'pixellab.presets.v1';
const fx = (type, params = {}, opacity = 1, blend = 0) => ({ type, params, opacity, blend });

export const BUILTIN = [
  { id: 'b-ascii-neon', name: 'ASCII Neon', builtin: true, stack: [
    fx('ascii', { cell: 8, ramp: 'detailed', glow: 0.5, wash: 0.12, saturation: 1.8, contrast: 1.3, edges: 0.2 }),
    fx('blur-bloom', { threshold: 0.6, amount: 0.7 }),
    fx('vignette', { amount: 0.45 }),
  ] },
  { id: 'b-ascii-term', name: 'ASCII Terminal', builtin: true, stack: [
    fx('ascii', { cell: 8, colorMode: 1, glow: 0.45, wash: 0, edges: 0.2, contrast: 1.35 }),
    fx('glitch-scan', { intensity: 0.25 }),
    fx('vignette', { amount: 0.6 }),
  ] },
  { id: 'b-ascii-paper', name: 'ASCII Typewriter', builtin: true, stack: [
    fx('ascii', { cell: 7.5, colorMode: 1, ink: '#1c1a17', bg: '#efe7d6', glow: 0, wash: 0, edges: 0.2, contrast: 1.3 }),
    fx('tex-paper', { intensity: 0.55 }, 1, 1),
  ] },
  { id: 'b-riso', name: 'Risograph Print', builtin: true, stack: [
    fx('tex-riso', { ink: '#e8467c', paper: '#f4eddc', intensity: 0.85 }),
    fx('tex-paper', { intensity: 0.6 }, 1, 1),
    fx('glitch-rgb', { rOff: 3, gOff: 0, bOff: -2, direction: 20 }, 0.5),
  ] },
  { id: 'b-cyber', name: 'Cyber Glitch', builtin: true, stack: [
    fx('grad-tri', { shadow: '#07021f', mid: '#ff2bd6', highlight: '#00f0ff' }),
    fx('glitch-hdisp', { strength: 60, intensity: 0.5, seed: 21 }),
    fx('glitch-rgb', { rOff: 14, bOff: -14 }),
    fx('glitch-scan', { intensity: 0.5 }),
    fx('blur-bloom', { threshold: 0.7, amount: 1 }),
  ] },
  { id: 'b-xerox', name: 'Xerox Poster', builtin: true, stack: [
    fx('tex-xerox', { contrast: 1.7, intensity: 0.6 }),
    fx('tex-dust', { intensity: 0.9, density: 0.6 }),
    fx('tex-bleed', { intensity: 0.5 }, 0.7),
  ] },
  { id: 'b-news', name: 'Vintage Newspaper', builtin: true, stack: [
    fx('halftone-news', { spacing: 4.5, size: 4.5 }),
    fx('tex-paper', { tint: '#e6d9bb', intensity: 0.8 }, 1, 1),
    fx('tex-vintage', { intensity: 0.3 }, 0.55),
    fx('tex-dust', { intensity: 0.7 }),
  ] },
  { id: 'b-retro', name: 'Retro Gaming', builtin: true, stack: [
    fx('dither-pixel', { pixelSize: 5, palette: 'gameboy' }),
    fx('glitch-scan', { scanFreq: 3, intensity: 0.35 }),
    fx('vignette', { amount: 0.5 }),
  ] },
  { id: 'b-duo', name: 'Editorial Duotone', builtin: true, stack: [
    fx('grad-duo', { shadow: '#0b1d3a', highlight: '#ffcf8b', contrast: 1.15 }),
    fx('tex-film', { intensity: 0.5 }),
    fx('vignette', { amount: 0.55, softness: 0.7 }),
  ] },
  { id: 'b-psy', name: 'Psychedelic Distortion', builtin: true, stack: [
    fx('grad-multi', { stops: [
      { pos: 0, color: '#12005e' }, { pos: 0.25, color: '#ff00a8' }, { pos: 0.5, color: '#ffd800' }, { pos: 0.75, color: '#00e5a0' }, { pos: 1, color: '#3d5aff' },
    ] }),
    fx('dist-swirl', { angle: 420, radius: 0.7 }),
    fx('dist-wave', { amp: 14, wl: 90, both: true }),
    fx('glitch-chroma', { rOff: 10, bOff: -10 }),
  ] },
  { id: 'b-film', name: 'Analog Film', builtin: true, stack: [
    fx('tex-vintage', { intensity: 0.45 }),
    fx('tex-film', { intensity: 0.8, grain: 1.8 }),
    fx('blur-glow', { amount: 0.5, threshold: 0.55, radius: 22, tint: '#ffd9a8' }),
    fx('vignette', { amount: 0.6 }),
  ] },
  { id: 'b-cmyk', name: 'Experimental CMYK', builtin: true, stack: [
    fx('halftone-cmyk', { size: 5.5, spacing: 5.5, angM: 62 }),
    fx('glitch-rgb', { rOff: 6, bOff: -6, direction: 90 }, 0.8),
    fx('tex-paper', { intensity: 0.5 }, 1, 1),
  ] },
  { id: 'b-engrave', name: 'Monochrome Engraving', builtin: true, stack: [
    fx('emboss-engrave', { frequency: 6, strength: 0.8 }),
    fx('tex-paper', { tint: '#f1e9d6', intensity: 0.55 }, 1, 1),
    fx('vignette', { amount: 0.35 }),
  ] },
];

function loadCustom() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}
const saveCustom = () => localStorage.setItem(KEY, JSON.stringify(state.presets.filter((p) => !p.builtin)));

export function initPresets() {
  state.presets = [...BUILTIN, ...loadCustom()];
  emit('presets');
}

const serialize = (list) => list.map((s) => ({ clipTo: s.clip ? list.findIndex((t) => t.id === s.clip) : undefined, type: s.type, params: structuredClone(s.params), opacity: s.opacity, blend: s.blend, enabled: s.enabled }));
const isPicture = (s) => !!EFFECT_MAP[s.type]?.image;
/** The part of the stack a preset can hold: no pictures, and nothing clipped to one. */
export const presetItems = () => {
  const pics = new Set(state.stack.filter(isPicture).map((s) => s.id));
  return serialize(state.stack.filter((s) => !isPicture(s) && !pics.has(s.clip)));
};

export function savePreset(name) {
  name = (name || '').trim() || 'Untitled preset';
  state.presets.push({ id: 'c-' + Date.now().toString(36), name, builtin: false, stack: presetItems() });
  saveCustom();
  emit('presets');
}

export function duplicatePreset(id) {
  const p = state.presets.find((x) => x.id === id);
  if (!p) return;
  state.presets.push({ id: 'c-' + Date.now().toString(36), name: p.name + ' copy', builtin: false, stack: structuredClone(p.stack) });
  saveCustom();
  emit('presets');
}

export function deletePreset(id) {
  const p = state.presets.find((x) => x.id === id);
  if (!p || p.builtin) return;
  state.presets = state.presets.filter((x) => x.id !== id);
  saveCustom();
  emit('presets');
}

export function applyPreset(id) {
  const p = state.presets.find((x) => x.id === id);
  if (!p) return;
  const pics = serialize(state.stack.filter(isPicture)).map((s) => (s.clipTo === -1 ? { ...s, clipTo: undefined } : s));
  const look = p.stack.filter((s) => EFFECT_MAP[s.type]).map((s) => ({ ...s, clipTo: Number.isInteger(s.clipTo) ? s.clipTo + pics.length : undefined }));
  replaceStack([...pics, ...look]);
}
