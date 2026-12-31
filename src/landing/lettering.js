// The second line of the headline, drawn by the editor's own engine: it wears the effect that is on the photo below and
// follows the same slider. The real words stay in the page underneath, so they can be read out, selected and found.
import { EFFECT_MAP, defaultParams } from '../effect-registry.js';

const INK = '#171b22', PAPER = '#8fd3ee', MARK = '#ff5a3c', FONT = 'Climate Crisis';
const mix = (a, b, t) => a + (b - a) * t;

// effect on the photo -> the same effect on letters. `t` runs 0..1 with the slider, `em` is the letter size in pixels.
// `on` says what the effect is given: nothing (it draws the letters itself), the letters on a ground, or a flat colour
// that is cut to the letters afterwards.
const STYLES = {
  'halftone-cmyk': { type: 'tx-halftone-fade', on: 'none', set: (t, em) => ({ ink: INK, ink2: INK, cell: em * mix(0.03, 0.1, t), blur: em * 0.012, soft: 0.02, amount: 1.9, amount2: 0.12, amount3: 0.95 }) },
  'tx-chrome': { type: 'tx-liquify', on: 'none', set: (t, em) => ({ blur: em * 0.09, cell: em * 0.6, warp: em * 0.012 * t, warpScale: em * 0.5, drip: em * 0.13 * t }) },
  'glass-fluted': { type: 'glass-fluted', on: 'letters', ground: PAPER, ink: INK, set: (t, em) => ({ width: em * mix(0.04, 0.2, t), refraction: 0.45, frost: 0, highlight: 0, shadow: 0, dispersion: 0.05 }) },
  'light-window': { type: 'light-window', on: 'flat', ground: MARK, set: (t, em) => ({ angle: mix(-30, 28, t), period: em * 0.42, shade: INK, light: '#ffffff', darkness: 1, boost: 0.1, softness: 0.05 }) },
  ascii: { type: 'ascii', on: 'letters', ground: '#000', ink: '#fff', set: (t, em) => ({ cell: em * mix(0.3, 0.1, t), colorMode: 1, ink: INK, ink2: INK, transparent: true, glow: 0, wash: 0, detail: 0, dither: false }) },
};

export async function createLettering(line, lab, frame) {
  if (lab.engine.kind !== 'webgpu') return () => {};
  // the engine draws letters inside the editor's page, so that page needs the font too
  const face = new frame.contentWindow.FontFace(FONT, `url(${new URL(`${import.meta.env.BASE_URL}fonts/climate-crisis.woff`, location.href)})`);
  frame.contentDocument.fonts.add(await face.load());
  await document.fonts.load(`40px "${FONT}"`);

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  line.append(canvas);
  const out = canvas.getContext('2d');
  let place = null, last = null, busy = false;

  // where the words are, in canvas pixels; there is room around them for drips and dots
  function measure() {
    const css = getComputedStyle(line), size = parseFloat(css.fontSize), box = line.getBoundingClientRect();
    const rows = [...line.querySelectorAll('span')].reduce((a, s) => {
      const top = Math.round(s.getBoundingClientRect().top);
      if (a.at(-1)?.top === top) a.at(-1).text += ' ' + s.textContent; else a.push({ top, text: s.textContent });
      return a;
    }, []);
    const pad = size * 0.2, below = size * 0.35;
    const w = box.width + pad * 2, h = box.height + pad + below;
    const k = Math.min(devicePixelRatio || 1, 2, 2600 / w);
    canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
    canvas.style.cssText = `left:${-pad}px;top:${-pad}px;width:${w}px;height:${h}px`;
    out.font = `${size}px "${FONT}"`;
    const m = out.measureText('x'), lh = parseFloat(css.lineHeight);
    const base = pad + (lh - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
    const wide = Math.max(...rows.map((r) => out.measureText(r.text).width));
    place = { rows: rows.map((r) => r.text), em: size * k, lh: lh * k, base: base * k, left: pad * k, wide: wide * k };
  }

  function picture(ground, ink) {
    const c = new OffscreenCanvas(canvas.width, canvas.height), g = c.getContext('2d');
    if (ground) { g.fillStyle = ground; g.fillRect(0, 0, c.width, c.height); }
    if (ink) { g.fillStyle = ink; g.font = `${place.em}px "${FONT}"`; place.rows.forEach((r, i) => g.fillText(r, place.left, place.base + i * place.lh)); }
    return c;
  }

  async function paint([look, t]) {
    const style = STYLES[look], def = EFFECT_MAP[style.type], { em, lh, base, left, wide, rows } = place;
    const { width: w, height: h } = canvas;
    const v = { ...defaultParams(def), ...style.set(t, em) };
    if (def.text) Object.assign(v, {
      text: rows.join('\n'), font: FONT, weight: 400, size: em, spacing: 0, thicken: 0, uppercase: false, align: 'left', lineHeight: lh / em,
      x: (left + wide / 2) / w, y: (base - 0.8 * em + (lh * (rows.length - 1) + em) / 2) / h,
    });
    const src = lab.engine.makeSource(picture(style.on === 'none' ? null : style.ground, style.on === 'letters' ? style.ink : null));
    const r = await lab.engine.render(src, [{ def, v, opacity: 1, blend: 0 }], { ref: Math.max(w, h) });
    const img = await lab.engine.toImageData(r);
    lab.engine.releaseResult(r); lab.engine.releaseSource(src);
    if (canvas.width !== w || canvas.height !== h) return; // resized meanwhile
    out.putImageData(new ImageData(img.data, w, h), 0, 0);
    if (style.on === 'flat') { out.globalCompositeOperation = 'destination-in'; out.drawImage(picture(null, '#000'), 0, 0); out.globalCompositeOperation = 'source-over'; }
    line.classList.add('drawn');
  }

  // only the newest request is drawn when the slider moves faster than the letters
  async function draw(look, t) {
    if (!STYLES[look]) return;
    last = [look, t];
    if (busy) return;
    busy = true;
    try {
      for (let job; job !== last;) { job = last; if (!place) measure(); await paint(job); }
    } catch (e) { console.warn('Headline effect:', e); line.classList.remove('drawn'); canvas.width = 0; }
    busy = false;
  }
  addEventListener('resize', () => { place = null; if (last) draw(...last); });
  return draw;
}
