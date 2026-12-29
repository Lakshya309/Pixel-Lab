// Font management: installed system fonts (Local Font Access API), uploaded font files
// (TTF / OTF / WOFF / WOFF2, persisted in IndexedDB) and a web-safe list. Everything stays local.
import { emit } from '../state.js';

export const WEB_SAFE = ['Arial', 'Arial Black', 'Impact', 'Helvetica', 'Verdana', 'Tahoma', 'Trebuchet MS', 'Georgia',
  'Times New Roman', 'Courier New', 'Comic Sans MS', 'Palatino Linotype', 'Segoe UI', 'Consolas', 'Brush Script MT', 'Old English Text MT',
  'sans-serif', 'serif', 'monospace', 'cursive'];
export const FONT_EXT = /\.(ttf|otf|woff2?)$/i;

export const fonts = { uploaded: [], system: [], systemLoaded: false, systemSupported: typeof window !== 'undefined' && 'queryLocalFonts' in window };

const GENERIC = new Set(['sans-serif', 'serif', 'monospace', 'cursive', 'fantasy']);
export const fontStack = (name) => {
  if (!name) return 'sans-serif';
  if (GENERIC.has(name)) return name;
  return `"${String(name).replace(/"/g, '')}", Impact, "Arial Black", sans-serif`;
};

const DB = 'pixellab-fonts';
const openDb = () => new Promise((res, rej) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore('fonts', { keyPath: 'name' });
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
const idb = async (mode, fn) => {
  try {
    const db = await openDb();
    return await new Promise((res, rej) => {
      const t = db.transaction('fonts', mode);
      const out = fn(t.objectStore('fonts'));
      t.oncomplete = () => res(out?.result);
      t.onerror = () => rej(t.error);
    });
  } catch (e) { console.warn('font storage unavailable', e); return undefined; }
};

async function register(name, buffer) {
  const face = new FontFace(name, buffer);
  await face.load();
  document.fonts.add(face);
  if (!fonts.uploaded.includes(name)) fonts.uploaded.push(name);
}

/** Add a font file chosen/dropped by the user. Returns the CSS family name to use. */
export async function addFontFile(file) {
  if (!FONT_EXT.test(file.name)) throw new Error(`${file.name}: unsupported font format (use TTF, OTF, WOFF or WOFF2)`);
  const buffer = await file.arrayBuffer();
  let name = file.name.replace(FONT_EXT, '').replace(/[-_]+/g, ' ').trim() || 'Custom font';
  try { await register(name, buffer.slice(0)); } catch { throw new Error(`${file.name} could not be read as a font`); }
  await idb('readwrite', (s) => s.put({ name, buffer }));
  emit('fonts');
  return name;
}

export async function restoreFonts() {
  const all = await idb('readonly', (s) => s.getAll());
  for (const f of all || []) { try { await register(f.name, f.buffer.slice(0)); } catch (e) { console.warn('font restore failed', f.name, e); } }
  if (fonts.uploaded.length) emit('fonts');
}

export async function removeFont(name) {
  fonts.uploaded = fonts.uploaded.filter((n) => n !== name);
  for (const f of [...document.fonts]) if (f.family.replace(/"/g, '') === name) document.fonts.delete(f);
  await idb('readwrite', (s) => s.delete(name));
  emit('fonts');
}

/** Ask the browser for the installed fonts (Chrome / Edge: shows a permission prompt). */
export async function loadSystemFonts() {
  if (!fonts.systemSupported) throw new Error('This browser cannot list installed fonts (needs Chrome or Edge). You can still add font files.');
  const list = await window.queryLocalFonts();
  fonts.system = [...new Set(list.map((f) => f.family))].sort((a, b) => a.localeCompare(b));
  fonts.systemLoaded = true;
  emit('fonts');
  return fonts.system.length;
}
