// Non-destructive pipeline: Original bitmap -> preview-resolution GPU source -> effect stack -> canvas.
// Every render restarts from the untouched source; full-resolution export reprocesses the original.
import { state, emit, subscribe } from './state.js';
import { EFFECT_MAP, resolveParams, EFFECTS, defaultParams } from './effect-registry.js';
import { fitBitmap } from './image-loader.js';

export const PREVIEW_MAX = 1200;
export const THUMB_MAX = 176;

export class ImagePipeline {
  constructor(engine, canvas) {
    this.engine = engine;
    this.canvas = canvas;
    this.original = null;
    this.preview = null; // { w,h,tex|data }
    this.thumbSrc = null;
    this.dirty = false;
    this.running = false;
    this.timer = 0;
    this.thumbGen = 0;
    this.thumbs = new Map(); // id -> ImageData
    subscribe('structure', () => this.request());
    subscribe('params', () => this.request());
    subscribe('textures', () => this.request());
    subscribe('view', (e) => e?.render && this.request());
  }

  get ref() { return this.original ? Math.min(PREVIEW_MAX, Math.max(this.original.width, this.original.height)) : PREVIEW_MAX; }

  /** Stack -> engine items (disabled effects dropped, params resolved against defaults). */
  items(stack = state.stack) {
    return stack.filter((s) => s.enabled && EFFECT_MAP[s.type]).map((s) => {
      const def = EFFECT_MAP[s.type];
      return { id: s.id, clip: s.clip || null, def, v: resolveParams(def, s.params), opacity: s.opacity, blend: +s.blend };
    });
  }

  /** Items below an entry (or up to and including it, optionally with changed settings). */
  itemsUpTo(id, include = false, override = null) {
    const at = state.stack.findIndex((s) => s.id === id);
    const list = this.items(state.stack.slice(0, include ? at + 1 : at));
    const last = list[list.length - 1];
    if (include && override && last?.id === id) list[list.length - 1] = { ...last, v: { ...last.v, ...override }, opacity: 1, blend: 0 };
    return list;
  }

  async renderUpTo(id, include = false, override = null) {
    const r = await this.engine.render(this.preview, this.itemsUpTo(id, include, override), { ref: this.ref });
    const img = await this.engine.toImageData(r);
    this.engine.releaseResult(r);
    return img;
  }

  async setImage(img) {
    this.original?.close?.();
    if (this.preview) this.engine.releaseSource(this.preview);
    this.original = img.bitmap;
    const pb = await fitBitmap(img.bitmap, PREVIEW_MAX);
    this.preview = this.engine.makeSource(pb);
    if (pb !== img.bitmap) pb.close();
    this.engine.keepSizes?.([[this.preview.w, this.preview.h], [this.thumbSrc?.w, this.thumbSrc?.h]].filter((s) => s[0]));
    state.image = { name: img.name, w: img.w, h: img.h, type: img.type };
    emit('image');
    await this.setThumbSource(img.bitmap);
    this.request(true);
  }

  async setThumbSource(bitmap) {
    const tb = await fitBitmap(bitmap, THUMB_MAX);
    if (this.thumbSrc) this.engine.releaseSource(this.thumbSrc);
    this.thumbSrc = this.engine.makeSource(tb);
    if (tb !== bitmap) tb.close();
    this.renderThumbs();
  }

  request(immediate = false) {
    this.dirty = true;
    state.render.pending = true;
    if (this.running) return;
    const hasCpu = this.items().some((i) => i.def.cpu);
    clearTimeout(this.timer);
    const go = () => { if (!this.running) { this.running = true; requestAnimationFrame(() => this.loop()); } };
    if (hasCpu && !immediate) this.timer = setTimeout(go, 130); // debounce heavy CPU stages
    else go();
  }

  async loop() {
    while (this.dirty) {
      this.dirty = false;
      try { await this.renderOnce(); } catch (e) { console.error('Render failed', e); state.render.error = String(e?.message || e); emit('status'); }
      await new Promise((r) => requestAnimationFrame(r));
    }
    this.running = false;
    state.render.pending = false;
    emit('status');
  }

  async renderOnce() {
    if (!this.preview) return;
    const t0 = performance.now();
    let items = state.before ? [] : this.items();
    const sel = state.stack.find((s) => s.id === state.selectedId);
    // editing a Color Range with a canvas preview: show its selection (Grayscale, mattes, Quick mask)
    if (!state.before && sel?.type === 'color-range' && sel.enabled && +sel.params.preview > 0) items = this.itemsUpTo(sel.id, true, { output: 10 + +sel.params.preview });
    const result = await this.engine.render(this.preview, items, { ref: this.ref });
    this.engine.present(result, this.canvas);
    this.engine.releaseResult(result);
    state.render.ms = performance.now() - t0;
    state.render.count++;
    state.render.error = null;
    state.render.skipped = this.engine.supports ? items.filter((i) => !this.engine.supports(i.def.id, i.def)).map((i) => i.def.name) : [];
    emit('status');
  }

  /** Full-resolution render of the stack from the original bitmap. */
  async exportImage({ format = 'image/png', quality = 0.92, onProgress } = {}) {
    if (!this.original) throw new Error('No image loaded');
    const limit = this.engine.maxTextureSize || 8192;
    const ow = this.original.width, oh = this.original.height;
    let bmp = this.original;
    let note = '';
    if (Math.max(ow, oh) > limit) {
      bmp = await fitBitmap(this.original, limit);
      note = `Image exceeds this GPU's ${limit}px texture limit; exported at ${bmp.width}×${bmp.height}.`;
    }
    onProgress?.('Uploading original…');
    const src = this.engine.makeSource(bmp);
    try {
      onProgress?.(`Rendering ${src.w}×${src.h}…`);
      const result = await this.engine.render(src, this.items(), { ref: this.ref });
      onProgress?.('Encoding…');
      const img = await this.engine.toImageData(result);
      this.engine.releaseResult(result);
      const base = new OffscreenCanvas(img.width, img.height);
      base.getContext('2d').putImageData(img, 0, 0);
      let out = base;
      if (format === 'image/jpeg') {
        out = new OffscreenCanvas(img.width, img.height);
        const g = out.getContext('2d');
        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, img.width, img.height);
        g.drawImage(base, 0, 0);
      }
      const blob = await out.convertToBlob({ type: format, quality });
      return { blob, w: img.width, h: img.height, note };
    } finally {
      this.engine.releaseSource(src);
      if (bmp !== this.original) bmp.close();
    }
  }

  /** Thumbnails for the effect library: each effect's defaults applied to a small copy of the image. */
  async renderThumbs() {
    const gen = ++this.thumbGen;
    for (const def of EFFECTS) {
      if (gen !== this.thumbGen || !this.thumbSrc) return;
      if (this.engine.supports && !this.engine.supports(def.id, def)) { this.thumbs.set(def.id, null); emit('thumb', def.id); continue; }
      try {
        const item = { def, v: { ...defaultParams(def), ...def.thumb }, opacity: 1, blend: 0 };
        let src = this.thumbSrc;
        if (def.text) { // text effects preview on a transparent layer, shown over neutral grey
          src = this.textThumb ||= this.engine.makeSource(await createImageBitmap(new ImageData(176, 120)));
          item.v = { ...item.v, text: 'Aa', size: 200, y: 0.54, x: 0.5, uppercase: false };
        }
        const r = await this.engine.render(src, [item], { ref: 440 });
        let img = await this.engine.toImageData(r);
        this.engine.releaseResult(r);
        if (def.text) {
          const cv = new OffscreenCanvas(img.width, img.height), cg = cv.getContext('2d');
          cg.fillStyle = '#8d8f96'; cg.fillRect(0, 0, img.width, img.height);
          const tc = new OffscreenCanvas(img.width, img.height); tc.getContext('2d').putImageData(img, 0, 0);
          cg.drawImage(tc, 0, 0);
          img = cg.getImageData(0, 0, img.width, img.height);
        }
        this.thumbs.set(def.id, img);
      } catch (e) { console.warn('thumb failed', def.id, e); this.thumbs.set(def.id, null); }
      emit('thumb', def.id);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
}
