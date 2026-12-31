// WebGPU effect engine. Every effect is one or more fullscreen render passes that read a GPU texture and
// write a pooled GPU texture; the image never leaves the GPU unless a CPU (Rust/JS) effect needs it.
import { initDevice } from './device.js';
import { TextureManager } from './texture-manager.js';
import { Pipelines } from './pipelines.js';
import { runCpu } from '../cpu/engine.js';
import { hex2rgb } from '../effects/helpers.js';
import { rasterizeMask } from '../text/text-renderer.js';
import { rasterizeLayer, getAsset } from '../layers.js';

const UNIFORM_FLOATS = 104; // 26 vec4

export class GpuEngine {
  constructor(dev) {
    this.kind = 'webgpu';
    this.dev = dev;
    this.device = dev.device;
    this.tm = new TextureManager(this.device);
    this.pipes = new Pipelines(this.device);
    this.ubuf = this.device.createBuffer({ size: UNIFORM_FLOATS * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.uarr = new Float32Array(UNIFORM_FLOATS);
    this.sampler = this.device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });
    this.ctxs = new WeakMap();
    this.auxCache = new Map(); // key -> long-lived GPU texture (glyph atlases, user textures)
    this.canvasFormat = navigator.gpu.getPreferredCanvasFormat();
    this.lastError = null;
    this.maxTextureSize = dev.maxTextureSize;
    this.description = `WebGPU · ${dev.name}${dev.software ? ' (software adapter)' : ''}`;
  }

  static async create() {
    const dev = await initDevice();
    if (!dev.ok) return { ok: false, reason: dev.reason };
    const eng = new GpuEngine(dev);
    const problems = await eng.pipes.validate();
    if (problems.length) {
      console.error('WGSL compilation problems:\n' + problems.join('\n'));
      eng.shaderProblems = problems;
    }
    dev.device.addEventListener?.('uncapturederror', (e) => { eng.lastError = e.error?.message; console.error('WebGPU error:', e.error?.message); });
    return { ok: true, engine: eng };
  }

  // ---- sources -----------------------------------------------------------
  /** Upload a decoded bitmap as a long-lived GPU texture. */
  makeSource(bitmap) {
    const w = bitmap.width, h = bitmap.height;
    const tex = this.tm.create(w, h);
    this.device.queue.copyExternalImageToTexture({ source: bitmap, flipY: false }, { texture: tex, premultipliedAlpha: false }, [w, h]);
    return { w, h, tex };
  }
  releaseSource(src) { src?.tex?.destroy(); }

  // ---- drawing -----------------------------------------------------------
  _writeUniforms(w, h, seed, mode, pass, passes, packed) {
    const f = this.uarr;
    f.fill(0);
    f[0] = w; f[1] = h; f[2] = seed; f[3] = mode; f[4] = pass; f[5] = passes;
    const p = packed.p || [];
    for (let i = 0; i < Math.min(32, p.length); i++) f[8 + i] = +p[i] || 0;
    const c = packed.c || [];
    for (let i = 0; i < Math.min(16, c.length); i++) {
      const col = typeof c[i] === 'string' ? [...hex2rgb(c[i]), 0] : c[i];
      f[40 + i * 4] = col[0]; f[41 + i * 4] = col[1]; f[42 + i * 4] = col[2]; f[43 + i * 4] = col[3] ?? 0;
    }
    this.device.queue.writeBuffer(this.ubuf, 0, f);
  }

  _draw(pipeline, srcTex, auxTex, target, maskTex = auxTex) {
    const bg = this.device.createBindGroup({
      layout: this.pipes.bgl,
      entries: [
        { binding: 0, resource: { buffer: this.ubuf } },
        { binding: 1, resource: this.tm.view(srcTex) },
        { binding: 2, resource: this.tm.view(auxTex) },
        { binding: 3, resource: this.sampler },
        { binding: 4, resource: this.tm.view(maskTex) },
      ],
    });
    const enc = this.device.createCommandEncoder();
    const pass = enc.beginRenderPass({
      colorAttachments: [{ view: this.tm.view(target), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 0 } }],
    });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bg);
    pass.draw(3);
    pass.end();
    this.device.queue.submit([enc.finish()]);
  }

  /** Upload an effect's auxiliary image once and keep the most recently used ones. */
  _auxTexture({ key, make }) {
    let tex = this.auxCache.get(key);
    if (tex) this.auxCache.delete(key);
    else {
      const canvas = make();
      tex = this.tm.create(canvas.width, canvas.height);
      this.device.queue.copyExternalImageToTexture({ source: canvas }, { texture: tex }, [canvas.width, canvas.height]);
    }
    this.auxCache.set(key, tex);
    while (this.auxCache.size > 16) {
      const [oldKey, oldTex] = this.auxCache.entries().next().value;
      this.auxCache.delete(oldKey);
      oldTex.destroy();
    }
    return tex;
  }

  _runGpuEffect(fx, base, w, h, s) {
    const { def, v } = fx;
    const pipeline = this.pipes.get(def.shader);
    const packed = def.u(v, s);
    const passes = def.passes || 1;
    const aux = def.aux ? this._auxTexture(def.aux(v, s)) : base;
    let input = base;
    let out = null;
    for (let i = 0; i < passes; i++) {
      out = this.tm.acquire(w, h);
      this._writeUniforms(w, h, v.seed ?? 0, def.mode ?? 0, i, passes, packed);
      this._draw(pipeline, input, aux, out, base); // later passes can still read the untouched picture
      if (input !== base) this.tm.release(input);
      input = out;
    }
    return out;
  }

  async _runCpuEffect(fx, base, w, h, s) {
    const img = await this.readback(base, w, h);
    runCpu(fx.def.cpu, img, w, h, fx.v, s);
    const out = this.tm.acquire(w, h);
    this.device.queue.writeTexture({ texture: out }, img, { bytesPerRow: w * 4 }, { width: w, height: h });
    return out;
  }

  /** Text layer: glyph mask -> warp -> blur H/V -> style shader -> composite over the stack (opacity + blend applied here). */
  _runText(fx, base, w, h, s, keepMask) {
    const { v, def } = fx;
    const { canvas, bbox } = rasterizeMask(v, w, h, s);
    const M = this.tm.acquire(w, h);
    this.device.queue.copyExternalImageToTexture({ source: canvas }, { texture: M }, [w, h]);
    const packed = def.u(v, s);
    packed.p[12] = bbox[0]; packed.p[13] = bbox[1]; packed.p[14] = bbox[2]; packed.p[15] = bbox[3];
    const pipe = this.pipes.get('textfx');
    const pass = (i, src, aux) => {
      const t = this.tm.acquire(w, h);
      this._writeUniforms(w, h, v.seed ?? 0, def.mode, i, 4, packed);
      this._draw(pipe, src, aux, t);
      return t;
    };
    const Wt = pass(0, M, M); this.tm.release(M);
    const B1 = pass(1, Wt, Wt);
    const Hh = pass(2, B1, B1); this.tm.release(B1);
    const L = pass(3, Hh, Wt); this.tm.release(Hh); this.tm.release(Wt);
    const out = this.tm.acquire(w, h);
    this._writeUniforms(w, h, 0, fx.blend, 0, 1, { p: [fx.opacity] });
    this._draw(this.pipes.get('textlayer'), base, L, out);
    if (keepMask) keepMask(L); else this.tm.release(L); // the glyph layer's alpha is the clipping mask
    return out;
  }

  /**
   * A placed picture, composited with its own opacity + blend. Effects clipped to it change only the
   * picture's own pixels first (as in Photoshop), so "Delete the rest" shows the image underneath.
   */
  async _runImage(fx, base, w, h, s, keepMask, children = []) {
    let L = this.tm.acquire(w, h);
    this.device.queue.copyExternalImageToTexture({ source: rasterizeLayer(fx.v, w, h) }, { texture: L }, [w, h]);
    for (const c of children) {
      const res = c.def.cpu ? await this._runCpuEffect(c, L, w, h, s) : this._runGpuEffect(c, L, w, h, s);
      let next = res;
      if (c.opacity < 0.999 || c.blend !== 0) {
        next = this.tm.acquire(w, h);
        this._writeUniforms(w, h, 0, c.blend, 0, 1, { p: [c.opacity] });
        this._draw(this.pipes.get('composite'), L, res, next);
        this.tm.release(res);
      }
      this.tm.release(L);
      L = next;
    }
    const out = this.tm.acquire(w, h);
    this._writeUniforms(w, h, 0, fx.blend, 0, 1, { p: [fx.opacity] });
    this._draw(this.pipes.get('textlayer'), base, L, out);
    if (keepMask) keepMask(L); else this.tm.release(L);
    return out;
  }

  /** Coverage of an element (lace design, colour selection) in the alpha channel. */
  _elementMask(fx, base, w, h, s) {
    const { def, v } = fx;
    const out = this.tm.acquire(w, h);
    const aux = def.aux ? this._auxTexture(def.aux(v, s)) : base;
    this._writeUniforms(w, h, v.seed ?? 0, def.maskMode, 0, 1, def.u(v, s));
    this._draw(this.pipes.get(def.shader), base, aux, out);
    return out;
  }

  /**
   * Render `stack` (array of { def, v, opacity, blend }) from `source`. Returns a result that must be
   * released with releaseResult() after it has been presented / read back.
   */
  async render(source, stack, opts = {}) {
    const { w, h } = source;
    const s = Math.max(w, h) / (opts.ref || 1200);
    this.device.pushErrorScope('validation');
    let cur = source.tex;
    let owned = false;
    const wanted = new Set(stack.map((f) => f.clip).filter(Boolean));
    const masks = new Map(); // element id -> mask texture
    // plain effects clipped to a picture run on that picture alone, before it is placed
    const ids = new Set(stack.map((f) => f.id));
    const inLayer = new Map();
    for (const f of stack) {
      const base = f.clip && stack.find((b) => b.id === f.clip);
      if (base?.def.image && !f.def.text && !f.def.image && !wanted.has(f.id) && ids.has(base.id)) {
        if (!inLayer.has(base.id)) inLayer.set(base.id, []);
        inLayer.get(base.id).push(f);
      }
    }
    const handled = new Set([...inLayer.values()].flat());
    for (const fx of stack) {
      if (handled.has(fx)) continue;
      // clipped to an element that is hidden, gone or not below this effect: apply nothing
      if (fx.clip && !masks.has(fx.clip)) continue;
      if (fx.def.image && !getAsset(fx.v.asset)) continue;
      const isElement = wanted.has(fx.id);
      const keep = isElement ? (tex) => masks.set(fx.id, tex) : null;
      let next;
      if (fx.def.text) {
        next = this._runText(fx, cur, w, h, s, keep);
      } else if (fx.def.image) {
        next = await this._runImage(fx, cur, w, h, s, keep, inLayer.get(fx.id));
      } else {
        if (isElement && fx.def.maskMode != null) masks.set(fx.id, this._elementMask(fx, cur, w, h, s));
        const res = fx.def.cpu ? await this._runCpuEffect(fx, cur, w, h, s) : this._runGpuEffect(fx, cur, w, h, s);
        next = res;
        if (fx.opacity < 0.999 || fx.blend !== 0) {
          next = this.tm.acquire(w, h);
          this._writeUniforms(w, h, 0, fx.blend, 0, 1, { p: [fx.opacity] });
          this._draw(this.pipes.get('composite'), cur, res, next);
          this.tm.release(res);
        }
      }
      if (fx.clip) {
        const clipped = this.tm.acquire(w, h);
        this._writeUniforms(w, h, 0, 0, 0, 1, {});
        this._draw(this.pipes.get('clip'), cur, next, clipped, masks.get(fx.clip));
        this.tm.release(next);
        next = clipped;
      }
      if (owned) this.tm.release(cur);
      cur = next;
      owned = true;
    }
    masks.forEach((t) => this.tm.release(t));
    const err = await this.device.popErrorScope();
    if (err) { this.lastError = err.message; console.error('WebGPU validation error:', err.message); }
    return { tex: cur, w, h, owned };
  }

  /** Free pooled intermediate textures of every size not listed (called when the image changes). */
  keepSizes(sizes) { this.tm.trim(sizes); }

  releaseResult(r) { if (r?.owned) this.tm.release(r.tex); }

  // ---- output ------------------------------------------------------------
  present(result, canvas) {
    if (canvas.width !== result.w) canvas.width = result.w;
    if (canvas.height !== result.h) canvas.height = result.h;
    let ctx = this.ctxs.get(canvas);
    if (!ctx) {
      ctx = canvas.getContext('webgpu');
      ctx.configure({ device: this.device, format: this.canvasFormat, alphaMode: 'premultiplied' });
      this.ctxs.set(canvas, ctx);
    }
    this._writeUniforms(result.w, result.h, 0, 0, 0, 1, {});
    this._draw(this.pipes.get('blit', this.canvasFormat), result.tex, result.tex, ctx.getCurrentTexture());
  }

  async readback(tex, w, h) {
    const bpr = Math.ceil((w * 4) / 256) * 256;
    const buf = this.device.createBuffer({ size: bpr * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = this.device.createCommandEncoder();
    enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: bpr, rowsPerImage: h }, [w, h]);
    this.device.queue.submit([enc.finish()]);
    await buf.mapAsync(GPUMapMode.READ);
    const mapped = new Uint8Array(buf.getMappedRange());
    const out = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) out.set(mapped.subarray(y * bpr, y * bpr + w * 4), y * w * 4);
    buf.unmap();
    buf.destroy();
    return out;
  }

  async toImageData(result) {
    return new ImageData(await this.readback(result.tex, result.w, result.h), result.w, result.h);
  }

  dispose() { this.auxCache.forEach((t) => t.destroy()); this.auxCache.clear(); this.tm.dispose(); this.ubuf.destroy(); }
}
