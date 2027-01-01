// The big picture in the hero: a cut-out photo printed in halftone dots. The page opens with a ready-made print; once the
// editor below is running, its engine prints the photo again at any dot size as the pointer moves across it.
import { EFFECT_MAP, defaultParams } from '../effect-registry.js';

export const DOT = 9; // the dot size of the ready-made print, public/hero/icecream-print.webp
const FINE = 5, COARSE = 34;

export async function livePrint(box, lab) {
  if (lab.engine.kind !== 'webgpu') return null;
  const photo = new Image();
  photo.src = `${import.meta.env.BASE_URL}hero/icecream.webp`;
  await photo.decode();
  const { width: w, height: h } = photo, def = EFFECT_MAP['halftone-cmyk'];
  // printed on white, cut to the photo's outline afterwards; the small sheet keeps up with a moving pointer
  const [full, small] = [1, 0.5].map((k) => {
    const c = new OffscreenCanvas(Math.round(w * k), Math.round(h * k)), s = c.getContext('2d');
    s.fillStyle = '#fff'; s.fillRect(0, 0, c.width, c.height); s.drawImage(photo, 0, 0, c.width, c.height);
    return c;
  });
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = canvas.getContext('2d');

  async function print(size, sheet = full) {
    const k = sheet.width / w;
    const src = lab.engine.makeSource(sheet);
    const r = await lab.engine.render(src, [{ def, v: { ...defaultParams(def), size: size * k, spacing: size * k }, opacity: 1, blend: 0 }], { ref: sheet.height });
    const img = await lab.engine.toImageData(r);
    lab.engine.releaseResult(r); lab.engine.releaseSource(src);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, w, h);
    if (k === 1) g.putImageData(new ImageData(img.data, w, h), 0, 0);
    else { sheet.out ??= new OffscreenCanvas(sheet.width, sheet.height); sheet.out.getContext('2d').putImageData(new ImageData(img.data, sheet.width, sheet.height), 0, 0); g.drawImage(sheet.out, 0, 0, w, h); }
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(photo, 0, 0);
    if (!canvas.isConnected) box.append(canvas);
  }

  let want = DOT, at = DOT, busy = false;
  async function follow() {
    if (busy) return;
    busy = true;
    try {
      while (Math.abs(want - at) > 0.05) {
        at = Math.abs(want - at) < 0.3 ? want : at + (want - at) * 0.3;
        await print(at, at === want ? full : small);
        await new Promise(requestAnimationFrame);
      }
    } catch (e) { console.warn('Hero picture:', e); canvas.remove(); want = at = DOT; }
    busy = false;
  }
  box.classList.add('live');
  box.addEventListener('pointermove', (e) => {
    const r = box.getBoundingClientRect(), t = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    want = FINE + (COARSE - FINE) * t * t;
    follow();
  });
  for (const type of ['pointerleave', 'pointercancel']) box.addEventListener(type, () => { want = DOT; follow(); });
  return { canvas, print };
}
