// CPU processing facade. Prefers the Rust WASM package (rust-engine/pkg, built with `npm run build:wasm`);
// otherwise falls back to the JS mirror of the same algorithms. The rest of the app only sees this API.
import { buildPalette } from './palette.js';
import { errorDiffuse, pixelSort as jsPixelSort } from './algorithms.js';

const loaders = import.meta.glob('../../rust-engine/pkg/pixel_lab_engine.js');
const wasmUrls = import.meta.glob('../../rust-engine/pkg/pixel_lab_engine_bg.wasm', { query: '?url', import: 'default' });

let wasm = null;
export const cpuStatus = { backend: 'js', label: 'JS CPU engine (Rust WASM package not built)' };

export async function initCpuEngine() {
  const key = Object.keys(loaders)[0];
  if (!key) return cpuStatus;
  try {
    const mod = await loaders[key]();
    const url = await Object.values(wasmUrls)[0]?.();
    await mod.default(url ? { module_or_path: url } : undefined);
    wasm = mod;
    cpuStatus.backend = 'wasm';
    cpuStatus.label = 'Rust WASM CPU engine';
  } catch (e) {
    console.warn('Rust WASM engine failed to load, using JS mirror:', e);
    cpuStatus.label = 'JS CPU engine (Rust WASM failed to load)';
  }
  return cpuStatus;
}

const flat = (pal) => Float32Array.from(pal.colors.flat());

function dither(algo, data, w, h, v, s) {
  const pal = buildPalette(v);
  const ps = Math.max(1, Math.round(v.pixelSize * s));
  const mono = !!v.mono;
  const strength = v.intensity;
  if (wasm) {
    wasm.process_dither(new Uint8Array(data.buffer, data.byteOffset, data.length), w, h, algo === 'atkinson' ? 1 : 0,
      ps, pal.kind, pal.n, flat(pal), v.threshold, strength, mono, true);
  } else {
    errorDiffuse(data, w, h, { algo, ps, pal, bias: v.threshold, strength, mono, serpentine: true });
  }
}

// --- public API (stable regardless of backend) ---
export const processDither = (data, w, h, v, s = 1) => dither('floyd', data, w, h, v, s);
export const processAtkinson = (data, w, h, v, s = 1) => dither('atkinson', data, w, h, v, s);
export function pixelSort(data, w, h, v) {
  const vertical = v.direction === 'v';
  if (wasm) {
    wasm.pixel_sort(new Uint8Array(data.buffer, data.byteOffset, data.length), w, h, v.lo, v.hi, vertical, v.sortBy, !!v.reverse, v.intensity, v.seed | 0);
  } else {
    jsPixelSort(data, w, h, { lo: v.lo, hi: v.hi, vertical, sortBy: v.sortBy, reverse: !!v.reverse, intensity: v.intensity, seed: v.seed | 0 });
  }
}

/** Run a named CPU effect on an RGBA8 buffer in place. `s` is the resolution scale factor. */
export function runCpu(name, data, w, h, v, s) {
  if (name === 'floyd') processDither(data, w, h, v, s);
  else if (name === 'atkinson') processAtkinson(data, w, h, v, s);
  else if (name === 'pixelsort') pixelSort(data, w, h, v);
  else throw new Error('Unknown CPU effect ' + name);
}
