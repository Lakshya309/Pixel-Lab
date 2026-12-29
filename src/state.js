// Tiny pub/sub store. Topics:
//  structure - stack list / selection changed (UI rebuilds)      params - a parameter value changed (render only)
//  image - source image changed       view - zoom/pan/before changed      status - engine/render status changed
//  presets / favorites - library lists changed                   busy - export/progress overlay
export const state = {
  image: null, // { name, w, h, type }
  stack: [], // [{ id, type, params, enabled, opacity, blend }]
  selectedId: null,
  before: false,
  zoom: 1,
  tx: 0,
  ty: 0,
  fit: true,
  engine: { kind: 'none', label: 'Starting…', cpu: '', problems: [] },
  render: { ms: 0, count: 0, pending: false },
  favorites: new Set(JSON.parse(localStorage.getItem('pixellab.favs') || '[]')),
  presets: [],
  library: { q: '', group: 'all' },
  busy: null,
};

const subs = new Map();
export const subscribe = (topic, fn) => {
  if (!subs.has(topic)) subs.set(topic, new Set());
  subs.get(topic).add(fn);
  return () => subs.get(topic).delete(fn);
};
export const emit = (topic, payload) => subs.get(topic)?.forEach((fn) => fn(payload));

let counter = 1;
export const newId = () => 'fx' + counter++;
export const bumpIds = (stack) => {
  for (const s of stack) {
    const n = parseInt(String(s.id).replace(/\D/g, ''), 10);
    if (n >= counter) counter = n + 1;
  }
};

export const selected = () => state.stack.find((s) => s.id === state.selectedId) || null;

export function toggleFavorite(id) {
  state.favorites.has(id) ? state.favorites.delete(id) : state.favorites.add(id);
  localStorage.setItem('pixellab.favs', JSON.stringify([...state.favorites]));
  emit('favorites');
}
