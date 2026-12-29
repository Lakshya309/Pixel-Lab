// Crop, for a placed picture or for the whole canvas. While cropping, the whole picture is shown; the box shows
// what stays and everything outside it is dimmed. Drag inside the box to move it, drag its edges or corners to
// resize it, pick a shape (square, 4:5, 16:9…) to lock its proportions. Enter or Done applies, Esc cancels.
//
// A picture's crop is non-destructive: it is stored as the share cut from each edge, so it can be changed or
// reset later. Cropping the canvas makes the canvas smaller and moves the pictures and words so that they stay
// where they were on the image.
import { state, subscribe, emit } from '../state.js';
import { EFFECT_MAP } from '../effect-registry.js';
import { setParam, select } from '../effect-manager.js';
import { history } from '../history.js';
import { getAsset, layerBox, cropOf } from '../layers.js';
import { toast } from '../app.js';

const RATIOS = [['Free', 0], ['Original', -1], ['1:1', 1], ['4:5', 4 / 5], ['3:2', 3 / 2], ['16:9', 16 / 9], ['9:16', 9 / 16]];
const MIN = 12; // smallest box, screen px
const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

let viewport, overlay, frame, ghost, rect, bar, ratioRow;
let job = null; // { kind: 'picture' | 'canvas', fx, p0, full: {cx, cy, w, h, a}, r: {l, t, w, h}, ratio, original }
let replaceCanvas = null;

export const cropping = () => !!job;

export function initCropTool(vp, { onCanvasCrop }) {
  viewport = vp;
  replaceCanvas = onCanvasCrop;
  overlay = document.createElement('div');
  overlay.className = 'crop';
  overlay.hidden = true;
  overlay.innerHTML = `<div class="crop-frame"><canvas class="crop-ghost"></canvas><div class="crop-rect"><span class="crop-grid"></span>${HANDLES.map((h) => `<i data-h="${h}"></i>`).join('')}</div></div>`;
  frame = overlay.querySelector('.crop-frame');
  ghost = overlay.querySelector('.crop-ghost');
  rect = overlay.querySelector('.crop-rect');

  bar = document.createElement('div');
  bar.className = 'crop-bar';
  bar.hidden = true;
  bar.innerHTML = `<b class="crop-title"></b><div class="seg crop-ratios"></div>
    <button class="btn ghost" data-act="reset" title="Back to the whole picture">Reset</button>
    <button class="btn ghost" data-act="cancel" title="Cancel (Esc)">Cancel</button>
    <button class="btn primary" data-act="done" title="Done (Enter)">Done</button>`;
  ratioRow = bar.querySelector('.crop-ratios');
  for (const [label, v] of RATIOS) {
    const b = document.createElement('button');
    b.textContent = label;
    b.dataset.r = v;
    b.onclick = () => setRatio(v);
    ratioRow.append(b);
  }
  bar.onclick = (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'done') finish(true);
    else if (a === 'cancel') finish(false);
    else if (a === 'reset') { job.r = { l: 0, t: 0, w: 1, h: 1 }; setRatio(0); }
  };
  viewport.append(overlay, bar);

  overlay.addEventListener('pointerdown', onDown);
  overlay.addEventListener('dblclick', (e) => { if (e.target.closest('.crop-rect')) finish(true); });
  overlay.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true }); // the canvas zooms itself
  window.addEventListener('keydown', (e) => {
    if (!job) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); finish(false); }
    else if (e.key === 'Enter' && !e.target.closest?.('input, textarea')) { e.preventDefault(); e.stopImmediatePropagation(); finish(true); }
  }, true);
  for (const t of ['zoom', 'view', 'image']) subscribe(t, () => job && layout());
  subscribe('image', () => job && finish(false));
}

/** Start cropping the selected picture, or the canvas when no picture is selected. */
export function startCrop(fx = null) {
  if (!state.image || job) return;
  if (state.before) return toast('Turn off Compare first.', true);
  if (fx && EFFECT_MAP[fx.type]?.image) return cropPicture(fx);
  cropCanvas();
}

function cropPicture(fx) {
  const a = getAsset(fx.params.asset);
  if (!a) return toast('This picture is no longer loaded.', true);
  const { w: W, h: H } = state.image;
  const p = fx.params, p0 = { ...p };
  // a design box (frame) crops by covering; turn that into a real crop so it can be edited
  if (p.frame > 0) {
    const c = cropOf(a, p), b = layerBox(p, W, H);
    const k = Math.max(b.w / c.sw, b.h / c.sh), vw = b.w / k, vh = b.h / k;
    p.cl = (c.sx + (c.sw - vw) / 2) / a.w; p.cr = 1 - p.cl - vw / a.w;
    p.ct = (c.sy + (c.sh - vh) / 2) / a.h; p.cb = 1 - p.ct - vh / a.h;
    p.frame = 0;
  }
  // edges as seen on screen (a flipped picture shows its right edge on the left)
  const L = p.flipX ? p.cr : p.cl, R = p.flipX ? p.cl : p.cr, T = p.flipY ? p.cb : p.ct, B = p.flipY ? p.ct : p.cb;
  const b = layerBox(p, W, H);
  const fw = b.w / (1 - L - R), fh = (fw * a.h) / a.w;
  const dx = (fw * (L - R)) / 2, dy = (fh * (T - B)) / 2, cos = Math.cos(b.a), sin = Math.sin(b.a);
  job = {
    kind: 'picture', fx, p0, enabled: fx.enabled, ratio: 0, original: a.w / a.h,
    full: { cx: b.cx - (dx * cos - dy * sin), cy: b.cy - (dx * sin + dy * cos), w: fw, h: fh, a: b.a },
    r: { l: L, t: T, w: 1 - L - R, h: 1 - T - B },
  };
  // show the whole picture while cropping
  const g = ghost.getContext('2d'), s = Math.min(1, 1600 / Math.max(a.w, a.h));
  ghost.width = Math.max(1, Math.round(a.w * s)); ghost.height = Math.max(1, Math.round(a.h * s));
  g.setTransform(p.flipX ? -1 : 1, 0, 0, p.flipY ? -1 : 1, p.flipX ? ghost.width : 0, p.flipY ? ghost.height : 0);
  g.drawImage(a.small, 0, 0, ghost.width, ghost.height);
  ghost.hidden = false;
  fx.enabled = false; // the ghost stands in for it
  emit('params', { id: fx.id });
  open('Crop picture');
}

function cropCanvas() {
  const { w: W, h: H } = state.image;
  select(null);
  job = { kind: 'canvas', ratio: 0, original: W / H, full: { cx: W / 2, cy: H / 2, w: W, h: H, a: 0 }, r: { l: 0, t: 0, w: 1, h: 1 } };
  ghost.hidden = true;
  open('Crop canvas');
}

function open(title) {
  bar.querySelector('.crop-title').textContent = title;
  bar.querySelector('[data-act="reset"]').title = job.kind === 'canvas' ? 'Keep the whole canvas' : 'Back to the whole picture';
  overlay.hidden = bar.hidden = false;
  viewport.classList.add('cropping');
  markRatio();
  layout();
}

/** Lock the box to a shape: the biggest box of that shape around the current centre. */
function setRatio(v) {
  job.ratio = Number(v);
  markRatio();
  const ratio = job.ratio < 0 ? job.original : job.ratio;
  if (ratio > 0) {
    const { w: fw, h: fh } = job.full, r = job.r;
    const cx = (r.l + r.w / 2) * fw, cy = (r.t + r.h / 2) * fh;
    let w = r.w * fw, h = w / ratio;
    if (h > r.h * fh) { h = r.h * fh; w = h * ratio; }
    if (job.ratio !== 0 && r.w === 1 && r.h === 1) { w = Math.min(fw, fh * ratio); h = w / ratio; } // whole picture: use as much as fits
    const x = Math.min(Math.max(cx - w / 2, 0), fw - w), y = Math.min(Math.max(cy - h / 2, 0), fh - h);
    job.r = { l: x / fw, t: y / fh, w: w / fw, h: h / fh };
  }
  layout();
}
const markRatio = () => { for (const b of ratioRow.children) b.classList.toggle('on', Number(b.dataset.r) === job.ratio); };

function layout() {
  const z = state.zoom, f = job.full, r = job.r;
  frame.style.width = f.w * z + 'px';
  frame.style.height = f.h * z + 'px';
  frame.style.transform = `translate(${state.tx + f.cx * z}px, ${state.ty + f.cy * z}px) translate(-50%, -50%) rotate(${f.a}rad)`;
  Object.assign(rect.style, { left: r.l * 100 + '%', top: r.t * 100 + '%', width: r.w * 100 + '%', height: r.h * 100 + '%' });
  const px = (v, n) => Math.round(v * n);
  const a = job.kind === 'picture' ? getAsset(job.fx.params.asset) : state.image;
  rect.dataset.size = `${px(r.w, a.w)} × ${px(r.h, a.h)}`;
}

function onDown(e) {
  if (e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();
  const h = e.target.dataset?.h || (e.target.closest('.crop-rect') ? 'move' : null);
  if (!h) return;
  overlay.setPointerCapture(e.pointerId);
  const f = job.full, z = state.zoom, fw = f.w * z, fh = f.h * z; // in screen px
  const s = { x: job.r.l * fw, y: job.r.t * fh, w: job.r.w * fw, h: job.r.h * fh };
  const cos = Math.cos(f.a), sin = Math.sin(f.a);
  const ratio = job.ratio < 0 ? job.original : job.ratio;
  const move = (ev) => {
    const gx = ev.clientX - e.clientX, gy = ev.clientY - e.clientY;
    const dx = gx * cos + gy * sin, dy = gy * cos - gx * sin; // into the picture's own (unrotated) directions
    let x, y, w, h;
    if (hd === 'move') {
      w = s.w; h = s.h;
      x = Math.min(Math.max(s.x + dx, 0), fw - w);
      y = Math.min(Math.max(s.y + dy, 0), fh - h);
    } else {
      ({ x, y, w, h } = resize(s, hd, dx, dy, fw, fh, ratio > 0 ? ratio : 0));
    }
    job.r = { l: x / fw, t: y / fh, w: w / fw, h: h / fh };
    layout();
  };
  const hd = h;
  const up = () => { overlay.removeEventListener('pointermove', move); overlay.removeEventListener('pointerup', up); overlay.removeEventListener('pointercancel', up); };
  overlay.addEventListener('pointermove', move);
  overlay.addEventListener('pointerup', up);
  overlay.addEventListener('pointercancel', up);
}

/** New box after dragging handle `hd` by (dx, dy); the opposite side stays put; `ratio` (w/h) keeps the shape. */
function resize(s, hd, dx, dy, fw, fh, ratio) {
  const W_ = hd.includes('w'), E = hd.includes('e'), N = hd.includes('n'), S = hd.includes('s');
  // the point that stays put: opposite edge, or the middle of the side for edge handles
  const ax = W_ ? s.x + s.w : E ? s.x : s.x + s.w / 2;
  const ay = N ? s.y + s.h : S ? s.y : s.y + s.h / 2;
  let w = W_ ? s.w - dx : E ? s.w + dx : s.w;
  let h = N ? s.h - dy : S ? s.h + dy : s.h;
  if (ratio) {
    if ((W_ || E) && !(N || S)) h = w / ratio;
    else if ((N || S) && !(W_ || E)) w = h * ratio;
    else if (Math.abs(w / s.w) > Math.abs(h / s.h)) h = w / ratio; else w = h * ratio;
  }
  w = Math.max(MIN, w); h = Math.max(MIN, h);
  if (ratio) { if (w / h > ratio) h = w / ratio; else w = h * ratio; }
  const wMax = W_ ? ax : E ? fw - ax : 2 * Math.min(ax, fw - ax);
  const hMax = N ? ay : S ? fh - ay : 2 * Math.min(ay, fh - ay);
  if (ratio) { const k = Math.min(1, wMax / w, hMax / h); w *= k; h *= k; }
  else { w = Math.min(w, wMax); h = Math.min(h, hMax); }
  const x = W_ ? ax - w : E ? ax : ax - w / 2;
  const y = N ? ay - h : S ? ay : ay - h / 2;
  return { x, y, w, h };
}

async function finish(apply) {
  const j = job;
  if (!j) return;
  job = null;
  overlay.hidden = bar.hidden = true;
  viewport.classList.remove('cropping');
  if (j.kind === 'picture') {
    const { fx, p0 } = j;
    fx.enabled = j.enabled;
    if (!apply) { Object.assign(fx.params, p0); emit('params', { id: fx.id }); emit('structure'); return; }
    const { w: W, h: H } = state.image, f = j.full, r = j.r, p = fx.params;
    const L = r.l, T = r.t, R = Math.max(0, 1 - r.l - r.w), B = Math.max(0, 1 - r.t - r.h);
    const dx = (f.w * (L - R)) / 2, dy = (f.h * (T - B)) / 2, cos = Math.cos(f.a), sin = Math.sin(f.a);
    const set = {
      cl: p.flipX ? R : L, cr: p.flipX ? L : R, ct: p.flipY ? B : T, cb: p.flipY ? T : B,
      size: ((f.w * r.w) / W) * 100, x: (f.cx + dx * cos - dy * sin) / W, y: (f.cy + dx * sin + dy * cos) / H, frame: 0,
    };
    for (const [k, v] of Object.entries(set)) setParam(fx.id, k, k.startsWith('c') && v < 0.0005 ? 0 : v, false);
    history.commit();
    emit('structure');
    toast(L || T || R || B ? 'Cropped. Press C or Crop again to change it; nothing is thrown away.' : 'Crop removed.');
    return;
  }
  if (!apply) return;
  const { w: W, h: H } = state.image, r = j.r;
  const x0 = Math.round(r.l * W), y0 = Math.round(r.t * H);
  const w2 = Math.max(1, Math.round(r.w * W)), h2 = Math.max(1, Math.round(r.h * H));
  if (w2 === W && h2 === H) return;
  await replaceCanvas({ x0, y0, w2, h2 });
}

/**
 * Move everything on the canvas so that it stays in place on the cropped canvas.
 * Positions are shares of the canvas, sizes of pictures are % of its width, text is sized at a reference scale.
 */
export function remapStack(stack, W, H, { x0, y0, w2, h2 }, refOld, refNew) {
  const mx = (v) => (v * W - x0) / w2, my = (v) => (v * H - y0) / h2;
  const textScale = (Math.max(W, H) / refOld) * (refNew / Math.max(w2, h2));
  for (const fx of stack) {
    const def = EFFECT_MAP[fx.type], p = fx.params;
    if (!def || !p) continue;
    if (def.image) { p.size *= W / w2; p.x = mx(p.x); p.y = my(p.y); continue; }
    if (def.text) {
      p.x = mx(p.x); p.y = my(p.y);
      if (typeof p.size === 'number') p.size *= textScale;
      if (typeof p.spacing === 'number') p.spacing *= textScale;
      continue;
    }
    if (typeof p.cx === 'number') p.cx = mx(p.cx);
    if (typeof p.cy === 'number') p.cy = my(p.cy);
    for (const k of ['samples', 'subtract']) if (Array.isArray(p[k])) for (const s of p[k]) { s.x = mx(s.x); s.y = my(s.y); }
  }
}
