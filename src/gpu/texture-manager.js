// Pooled RGBA8 textures. Intermediate targets are reused between effects and frames;
// when image dimensions change the obsolete sizes are destroyed.
export const TEX_FORMAT = 'rgba8unorm';
const USAGE =
  GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST;

export class TextureManager {
  constructor(device) {
    this.device = device;
    this.free = new Map(); // "WxH" -> GPUTexture[]
    this.live = new Set();
    this.views = new WeakMap();
  }

  key(w, h) { return w + 'x' + h; }

  acquire(w, h) {
    const k = this.key(w, h);
    const list = this.free.get(k);
    const tex = list && list.length ? list.pop() : this.device.createTexture({ size: [w, h], format: TEX_FORMAT, usage: USAGE });
    this.live.add(tex);
    return tex;
  }

  release(tex) {
    if (!tex || !this.live.has(tex)) return;
    this.live.delete(tex);
    const k = this.key(tex.width, tex.height);
    const list = this.free.get(k) || [];
    if (list.length >= 6) { tex.destroy(); return; }
    list.push(tex);
    this.free.set(k, list);
  }

  /** Long-lived texture (source images) that is not part of the pool. */
  create(w, h) { return this.device.createTexture({ size: [w, h], format: TEX_FORMAT, usage: USAGE }); }

  view(tex) {
    let v = this.views.get(tex);
    if (!v) { v = tex.createView(); this.views.set(tex, v); }
    return v;
  }

  /** Destroy pooled textures whose size is not in `keep`. */
  trim(keepSizes = []) {
    const keep = new Set(keepSizes.map(([w, h]) => this.key(w, h)));
    for (const [k, list] of this.free) {
      if (keep.has(k)) continue;
      list.forEach((t) => t.destroy());
      this.free.delete(k);
    }
  }

  dispose() {
    this.trim([]);
    this.live.forEach((t) => t.destroy());
    this.live.clear();
  }
}
