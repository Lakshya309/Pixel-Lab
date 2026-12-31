// Application bootstrap: choose engine (WebGPU or Canvas 2D fallback), build UI, wire everything.
import { state, emit, subscribe } from './state.js';
import { GpuEngine } from './gpu/renderer.js';
import { CanvasEngine } from './fallback/canvas-effects.js';
import { initCpuEngine, cpuStatus } from './cpu/engine.js';
import { ImagePipeline } from './image-pipeline.js';
import { loadFile, makeSample, makeBlank } from './image-loader.js';
import { initPresets } from './presets.js';
import { history } from './history.js';
import * as fx from './effect-manager.js';
import { initToolbar } from './ui/toolbar.js';
import { initSidebar } from './ui/sidebar.js';
import { initEffectControls } from './ui/effect-controls.js';
import { initEffectStack } from './ui/effect-stack.js';
import { initCanvasView } from './ui/canvas-view.js';
import { initLayerGizmo } from './ui/layer-gizmo.js';
import { initCropTool, startCrop, remapStack } from './ui/crop-tool.js';
import { PREVIEW_MAX } from './image-pipeline.js';
import { initColorRangePicker } from './ui/color-range.js';
import { openDesignWizard, rememberFormat } from './ui/design-wizard.js';
import { initDesignGuide, restyle } from './ui/design-guide.js';
import { zonesFor, FORMAT_MAP, STYLE_MAP } from './design/styles.js';
import { drawBackground } from './design/draw.js';
import { addAsset, placeNew, pruneAssets } from './layers.js';
import { openExportDialog } from './export.js';
import { restoreFonts, addFontFile, FONT_EXT } from './text/fonts.js';
import { restoreTextures } from './textures/store.js';
import { EFFECT_MAP } from './effect-registry.js';
import { takeHandoff } from './handoff.js';

const $ = (id) => document.getElementById(id);

let livePipeline = null;
/** Original bitmap of the image being edited (for texture extraction). */
export const currentImage = () => livePipeline?.original || null;
export const getPipeline = () => livePipeline;

let toastTimer = 0;
export function toast(msg, err = false) {
  const t = $('toast');
  t.textContent = msg;
  t.className = 'toast' + (err ? ' err' : '');
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), err ? 6000 : 2600);
}

/** Settings for an effect given in a link. Anything the effect does not know, or cannot hold, is left out. */
function paramsFrom(q, def) {
  const out = {};
  for (const p of def.params) {
    const t = q.get(p.key);
    if (t === null || t === '') continue;
    if (p.type === 'range' && Number.isFinite(+t)) out[p.key] = Math.min(p.max, Math.max(p.min, +t));
    else if (p.type === 'color' && /^#[0-9a-f]{6}$/i.test(t)) out[p.key] = t;
    else if (p.type === 'select') { const o = p.options.find(([v]) => String(v) === t); if (o) out[p.key] = o[0]; }
  }
  return out;
}

export async function startApp() {
  const q = new URLSearchParams(location.search);
  const embed = q.has('embed'); // running inside the front page
  document.documentElement.classList.toggle('embed', embed);
  const forceCanvas = q.get('engine') === 'canvas';
  await initCpuEngine();
  await restoreFonts();
  await restoreTextures();
  state.engine.cpu = cpuStatus.label;

  let engine;
  let gpuFailure = '';
  if (!forceCanvas) {
    const r = await GpuEngine.create();
    if (r.ok) engine = r.engine;
    else gpuFailure = r.reason;
  } else gpuFailure = 'Canvas fallback forced with ?engine=canvas';
  if (!engine) {
    engine = new CanvasEngine();
    console.warn('WebGPU unavailable, using Canvas 2D fallback:', gpuFailure);
    if (!embed) toast('WebGPU unavailable — using the Canvas 2D fallback with a reduced effect set.', true);
  }
  state.engine.kind = engine.kind;
  state.engine.label = engine.kind === 'webgpu' ? engine.description : 'Canvas 2D fallback (no WebGPU)';
  state.engine.problems = engine.shaderProblems || [];
  state.engine.reason = gpuFailure;
  if (engine.shaderProblems?.length) toast('Some shaders failed to compile — see the engine badge tooltip.', true);

  const canvas = $('preview');
  const pipeline = new ImagePipeline(engine, canvas);
  livePipeline = pipeline;
  const getEngine = () => engine;
  const getPipeline = () => pipeline;

  initPresets();
  subscribe('image', () => document.body.classList.toggle('has-image', !!state.image));
  const view = initCanvasView(
    { viewport: $('viewport'), stage: $('stage'), canvas, empty: $('empty'), dropHint: $('drop-hint'), hud: $('hud') },
    (files) => openFiles(files)
  );
  initColorRangePicker($('viewport')); // before the picture tools, so picking a colour wins
  initLayerGizmo($('viewport'));
  // Crop the canvas: a smaller base image, with every picture and word moved so it stays in place.
  initCropTool($('viewport'), {
    onCanvasCrop: async ({ x0, y0, w2, h2 }) => {
      const { w: W, h: H, name, type } = state.image;
      const refOld = pipeline.ref, refNew = Math.min(PREVIEW_MAX, Math.max(w2, h2));
      const bitmap = await createImageBitmap(pipeline.original, x0, y0, w2, h2, { premultiplyAlpha: 'none' });
      remapStack(state.stack, W, H, { x0, y0, w2, h2 }, refOld, refNew);
      await setImage({ bitmap, name, w: w2, h: h2, type });
      emit('structure');
      view.fit?.();
      toast(`Canvas cropped to ${w2} × ${h2} px. Undo cannot bring the cut part back.`);
    },
  });
  $('btn-crop').onclick = () => startCrop(state.stack.find((s) => s.id === state.selectedId));
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'c' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || !state.image) return;
    if (e.target.closest?.('input, select, textarea') || !$('modal').hidden || document.querySelector('.wiz')) return;
    e.preventDefault();
    startCrop(state.stack.find((s) => s.id === state.selectedId));
  });
  initSidebar({ search: $('search'), rail: $('groups'), library: $('library') }, getPipeline, getEngine, toast);
  initEffectControls($('controls'));
  initEffectStack($('stack'), getEngine);

  async function setImage(img, design = null) {
    state.design = design;
    await pipeline.setImage(img);
    history.clear();
    pruneAssets(state.stack);
  }
  /**
   * Open pictures. On an empty canvas (or with `replace`) the first one becomes the canvas and the rest are placed
   * on it as layers; otherwise all of them are added as layers.
   */
  async function openFiles(files, { replace = false } = {}) {
    const fontFiles = files.filter((x) => FONT_EXT.test(x.name));
    for (const ff of fontFiles) { try { toast('Added font: ' + await addFontFile(ff)); } catch (e) { toast(e.message, true); } }
    if (fontFiles.length && fontFiles.length === files.length) return;
    const pics = files.filter((x) => /^image\//.test(x.type) || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(x.name));
    if (!pics.length) return toast('Please choose a JPG, PNG or WebP image.', true);
    if (pics.length > 1) toast(`Loading ${pics.length} images…`);
    const loaded = [], failed = [];
    for (const f of pics) { try { loaded.push(await loadFile(f)); } catch (e) { console.error(e); failed.push(f.name); } }
    const oops = failed.length ? `Could not open ${failed.join(', ')}` : '';
    if (!loaded.length) return toast(oops, true);
    try {
      const base = replace || !state.image ? loaded.shift() : null;
      if (base) await setImage(base);
      if (loaded.length) {
        const list = [];
        for (const img of loaded) list.push(await addAsset(img));
        const taken = state.stack.filter((s) => s.type === 'image').map((s) => s.params);
        fx.addImages(placeNew(list, state.image.w, state.image.h, taken));
      }
      const done = !loaded.length ? `Opened ${base.name}`
        : `${base ? `Opened ${base.name}, then added` : 'Added'} ${loaded.length === 1 ? loaded[0].name : loaded.length + ' images'}. Drag to move.`;
      toast(oops || done, !!oops);
    } catch (e) { console.error(e); toast('Could not open image: ' + (e?.message || e), true); }
  }

  const pastedName = (f) => new File([f], /^image\.\w+$/i.test(f.name || 'image.png') ? 'Pasted image.png' : f.name, { type: f.type });
  // Ctrl+V anywhere. Text pasted into a field is left alone.
  window.addEventListener('paste', (e) => {
    if (!$('modal').hidden) return;
    const pics = [...(e.clipboardData?.files || [])].filter((f) => /^image\//.test(f.type));
    if (pics.length) { e.preventDefault(); openFiles(pics.map(pastedName)); }
    else if (!e.target.closest?.('input, textarea')) toast('There is no picture on the clipboard.', true);
  });
  /** Paste button: needs the browser's clipboard permission. */
  async function pasteImage() {
    try {
      const pics = [];
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => t.startsWith('image/'));
        if (type) pics.push(new File([await item.getType(type)], 'Pasted image.png', { type }));
      }
      if (!pics.length) return toast('There is no picture on the clipboard.', true);
      await openFiles(pics);
    } catch (e) { console.warn(e); toast('The browser blocked clipboard access. Press Ctrl+V instead.', true); }
  }
  /** Finished picture, full resolution, to the clipboard as PNG. */
  async function copyImage() {
    if (!state.image) return toast('Open an image first.', true);
    try {
      toast('Copying…');
      const png = pipeline.exportImage({ format: 'image/png' });
      png.catch(() => {}); // reported by the await below
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png.then((r) => r.blob) })]);
      const { w, h } = await png;
      toast(`Copied ${w} × ${h} image`);
    } catch (e) { console.error(e); toast('Could not copy: ' + (e?.message || e), true); }
  }
  const loadSample = async () => setImage(await makeSample());
  const newCanvas = async (w = 1600, h = 1000, bg = 'transparent') => { state.design = null; await pipeline.setImage(await makeBlank(w, h, bg)); toast(bg === 'transparent' ? `Transparent canvas ${w}×${h}` : `Canvas ${w}×${h}`); };
  fx.setCanvasHook(() => newCanvas());

  /** Guided design: the style's background becomes the canvas, and the layout guide appears on top. */
  async function createDesign(format, style, restyleCurrent = false) {
    const keep = restyleCurrent && !!state.design && state.design.formatId === format.id;
    const c = new OffscreenCanvas(format.w, format.h);
    drawBackground(c.getContext('2d'), style, format.w, format.h, zonesFor(style, format.w, format.h));
    const bitmap = await createImageBitmap(c, { premultiplyAlpha: 'none' });
    const prev = keep ? state.design : null;
    if (!keep) { state.stack.length = 0; state.selectedId = null; emit('structure'); }
    rememberFormat(format);
    await setImage({ bitmap, name: `${style.name} ${format.name}`, w: format.w, h: format.h, type: 'image/png' },
      { styleId: style.id, formatId: format.id, show: true, collapsed: prev ? prev.collapsed : $('viewport').clientWidth < 820 });
    if (keep) restyle();
    view.fit?.();
    emit('design');
    toast(keep ? `Restyled as ${style.name}` : `${style.name} ${format.name.toLowerCase()} ready. Follow the boxes: add your photo and words.`);
  }
  const startDesign = (startAt = 'format', restyleCurrent = false) => openDesignWizard({ onCreate: (f, st) => createDesign(f, st, restyleCurrent), onPhoto: () => $('file-input').click(), startAt });
  initDesignGuide($('viewport'), { changeStyle: () => { rememberFormat(FORMAT_MAP[state.design?.formatId]); startDesign('style', true); } });
  $('btn-design').onclick = () => startDesign();
  $('empty-design').onclick = () => startDesign();

  initToolbar({}, {
    files: openFiles, paste: pasteImage, copy: copyImage, sample: loadSample, blank: newCanvas, view,
    export: () => openExportDialog($('modal'), pipeline, toast),
  });

  // thumbnails need *some* image before the user loads one
  const sample = await makeSample();
  await pipeline.setThumbSource(sample.bitmap);
  emit('status');

  // links from the front page: ?effect=<id> opens a photo with that effect on it (its settings can follow, as in &cell=12),
  // ?design opens the guided start, ?design=<style> opens a poster in that style
  const openSample = async (own) => {
    const blob = own || await (await fetch(import.meta.env.BASE_URL + 'hero/greyhound.webp')).blob();
    await setImage(await loadFile(new File([blob], own ? 'Your photo.png' : 'greyhound.webp', { type: blob.type || 'image/png' })));
  };
  const linked = q.get('effect');
  if (linked && EFFECT_MAP[linked]) {
    try {
      await openSample(q.has('own') && await takeHandoff());
      fx.addEffect(linked, paramsFrom(q, EFFECT_MAP[linked]));
    } catch (e) { console.error(e); toast('Could not open that photo. Choose an image to start.', true); }
  } else if (STYLE_MAP[q.get('design')]) await createDesign(FORMAT_MAP.poster, STYLE_MAP[q.get('design')]);
  else if (q.has('design')) startDesign();
  else if (embed) await openSample();

  // test / automation hooks
  window.__pixellab = { state, engine, pipeline, fx, history, loadSample, newCanvas, openFiles, createDesign, startDesign, copyImage, pasteImage, view, cpuStatus };
  if (embed) parent.postMessage('pixellab-ready', location.origin);
  return { engine, pipeline };
}
