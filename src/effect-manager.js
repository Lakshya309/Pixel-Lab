// All stack mutations go through here so history, rendering and the UI stay in sync.
import { state, emit, newId, selected, bumpIds } from './state.js';
import { history } from './history.js';
import { EFFECT_MAP, defaultParams } from './effect-registry.js';
import { hex2rgb, rgb2hex } from './effects/helpers.js';

const find = (id) => state.stack.find((s) => s.id === id);

let canvasHook = null;
export const setCanvasHook = (f) => { canvasHook = f; };

export function addEffect(type, params = {}, extra = {}) {
  const def = EFFECT_MAP[type];
  if (!def) throw new Error('Unknown effect ' + type);
  if (def.text && !state.image && canvasHook) canvasHook(); // text with no image -> start on a transparent canvas
  const fx = { id: newId(), type, params: { ...defaultParams(def), ...structuredClone(params) }, enabled: true, opacity: 1, blend: 0, ...extra };
  state.stack.push(fx);
  state.selectedId = fx.id;
  history.commit();
  emit('structure');
  return fx;
}

/** Place several pictures at once (one undo step). */
export function addImages(placements) {
  for (const p of placements) state.stack.push({ id: newId(), type: 'image', params: { ...defaultParams(EFFECT_MAP.image), ...p }, enabled: true, opacity: 1, blend: 0 });
  state.selectedId = state.stack[state.stack.length - 1]?.id ?? null;
  history.commit();
  emit('structure');
}

export function removeEffect(id) {
  const i = state.stack.findIndex((s) => s.id === id);
  if (i < 0) return;
  state.stack.splice(i, 1);
  for (const f of state.stack) if (f.clip === id) { f.clip = null; f.enabled = false; } // don't spill onto the whole image
  if (state.selectedId === id) state.selectedId = state.stack[Math.min(i, state.stack.length - 1)]?.id ?? null;
  history.commit();
  emit('structure');
}

/** Elements are things with their own shape, which other effects can be clipped to. */
export const isElement = (type) => !!(EFFECT_MAP[type]?.text || EFFECT_MAP[type]?.image || EFFECT_MAP[type]?.maskMode != null);

/** Restrict an effect to one element below it (null = whole image). */
export function setClip(id, targetId) {
  const fx = find(id);
  if (!fx) return;
  fx.clip = targetId || null;
  const t = find(targetId);
  // sit right after a picture or text, so whatever lies in front of it is left alone
  if (t && (EFFECT_MAP[t.type].image || EFFECT_MAP[t.type].text)) {
    state.stack.splice(state.stack.indexOf(fx), 1);
    let at = state.stack.indexOf(t) + 1;
    while (state.stack[at]?.clip === t.id) at++;
    state.stack.splice(at, 0, fx);
  }
  history.commit();
  emit('structure');
}

export function duplicateEffect(id) {
  const i = state.stack.findIndex((s) => s.id === id);
  if (i < 0) return;
  const copy = { ...structuredClone(state.stack[i]), id: newId() };
  state.stack.splice(i + 1, 0, copy);
  state.selectedId = copy.id;
  history.commit();
  emit('structure');
}

export function moveEffect(id, toIndex) {
  const i = state.stack.findIndex((s) => s.id === id);
  if (i < 0) return;
  toIndex = Math.max(0, Math.min(state.stack.length - 1, toIndex));
  if (i === toIndex) return;
  const [fx] = state.stack.splice(i, 1);
  state.stack.splice(toIndex, 0, fx);
  history.commit();
  emit('structure');
}

export function select(id) {
  if (state.selectedId === id) return;
  state.selectedId = id;
  emit('structure');
}

/** Generic field setter. `commit` false while a slider is being dragged. */
export function setField(id, field, value, commit = true) {
  const fx = find(id);
  if (!fx) return;
  fx[field] = value;
  emit('params', { id, field });
  if (commit) history.commit();
}

export function setParam(id, key, value, commit = true) {
  const fx = find(id);
  if (!fx) return;
  fx.params[key] = value;
  emit('params', { id, key });
  if (commit) history.commit();
}

export function resetParam(id, key) {
  const fx = find(id);
  if (!fx) return;
  fx.params[key] = structuredClone(defaultParams(EFFECT_MAP[fx.type])[key]);
  history.commit();
  emit('structure');
}

export function resetEffect(id) {
  const fx = find(id);
  if (!fx) return;
  const { asset } = fx.params;
  fx.params = defaultParams(EFFECT_MAP[fx.type]);
  if (asset) fx.params.asset = asset; // resetting a picture keeps the picture
  fx.opacity = 1;
  fx.blend = 0;
  history.commit();
  emit('structure');
}

const rnd = (a, b) => a + Math.random() * (b - a);
export function randomizeEffect(id) {
  const fx = find(id);
  if (!fx) return;
  const def = EFFECT_MAP[fx.type];
  for (const p of def.params) {
    if (p.type === 'maketexture' || p.key === 'preview') continue;
    if (p.type === 'range') {
      // bias towards the middle of the range so results stay usable
      const span = p.max - p.min;
      const v = p.min + span * (0.15 + 0.7 * Math.random());
      fx.params[p.key] = p.key === 'seed' ? Math.floor(rnd(0, 999)) : Math.round(v / p.step) * p.step;
    } else if (p.type === 'select') {
      fx.params[p.key] = p.options[Math.floor(Math.random() * p.options.length)][0];
    } else if (p.type === 'toggle') {
      fx.params[p.key] = Math.random() < 0.3 ? !p.def : p.def;
    } else if (p.type === 'color') {
      fx.params[p.key] = rgb2hex(...hslToRgb(Math.random(), rnd(0.45, 0.9), rnd(0.25, 0.65)));
    } else if (p.type === 'gradient') {
      const n = 3 + Math.floor(Math.random() * 3);
      const h0 = Math.random();
      fx.params[p.key] = Array.from({ length: n }, (_, i) => ({
        pos: i / (n - 1),
        color: rgb2hex(...hslToRgb((h0 + i * rnd(0.08, 0.25)) % 1, rnd(0.5, 0.95), 0.12 + (0.76 * i) / (n - 1))),
      }));
    }
  }
  history.commit();
  emit('structure');
}

function hslToRgb(h, s, l) {
  const f = (n) => {
    const k = (n + h * 12) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
  };
  return [f(0), f(8), f(4)];
}

export function replaceStack(items) {
  const built = items.map((it) => ({
    id: newId(), type: it.type, params: { ...defaultParams(EFFECT_MAP[it.type]), ...structuredClone(it.params || {}) },
    enabled: it.enabled !== false, opacity: it.opacity ?? 1, blend: it.blend ?? 0,
  }));
  // presets store clip targets as positions, because ids are reassigned
  items.forEach((it, i) => { if (Number.isInteger(it.clipTo) && built[it.clipTo]) built[i].clip = built[it.clipTo].id; });
  state.stack = built;
  bumpIds(state.stack);
  state.selectedId = state.stack[state.stack.length - 1]?.id ?? null;
  history.commit();
  emit('structure');
}

export function clearStack() { replaceStack([]); }
export const currentEffect = selected;
void hex2rgb;
