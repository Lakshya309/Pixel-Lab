// Photoshop-style Color Range: eyedropper tools (pick / add / subtract), sampled swatches, a live selection
// thumbnail (Selection / Image) and clicking the canvas to sample. Shift-click adds, Alt-click subtracts.
// Colours are sampled from what this Color Range sees: the stack below it, not the original photo.
import { state, subscribe, selected, emit } from '../state.js';
import { setParam } from '../effect-manager.js';
import { history } from '../history.js';
import { rgb2hex } from '../effects/helpers.js';
import { MAX_ADD, MAX_SUB, samplesOf } from '../effects/select.js';
import { toast, getPipeline } from '../app.js';

let tool = 'pick'; // pick | add | sub
let thumbMode = 'sel'; // sel | img
let thumb = null; // { canvas, id }
let timer = 0, drawing = false, again = false;

const DROP = 'M14.5 4.5l5 5M17 7l-9.500 9.500L5 19l2.500-2.500M12 7.500l4.500 4.500';
const svg = (extra) => `<svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${DROP}"/>${extra}</svg>`;
const TOOLS = [
  ['pick', 'Pick a colour', svg('')],
  ['add', 'Add to the selection (Shift+click)', svg('<path d="M18 15v6M15 18h6"/>')],
  ['sub', 'Remove from the selection (Alt+click)', svg('<path d="M15 18h6"/>')],
];

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const find = (id) => state.stack.find((s) => s.id === id);
const isCR = (f) => f?.type === 'color-range';

/** Sample the colour (a single pixel) this Color Range sees at uv, and add / replace / subtract it. */
export async function sampleAt(id, u, v, mode = tool) {
  const fx = find(id);
  if (!fx) return;
  const img = await getPipeline().renderUpTo(id, false);
  const cx = Math.round(u * (img.width - 1)), cy = Math.round(v * (img.height - 1));
  let r = 0, g = 0, b = 0, a = 0, n = 0;
  for (let y = cy; y <= cy; y++) for (let x = cx; x <= cx; x++) { // one pixel, like Photoshop's point sample
    if (x < 0 || y < 0 || x >= img.width || y >= img.height) continue;
    const i = (y * img.width + x) * 4;
    r += img.data[i]; g += img.data[i + 1]; b += img.data[i + 2]; a += img.data[i + 3]; n++;
  }
  if (!n || a / n < 8) return toast('That spot is transparent. Pick a colour from the picture.', true);
  const s = { c: rgb2hex(r / n / 255, g / n / 255, b / n / 255), x: +u.toFixed(4), y: +v.toFixed(4) };
  let add = [...samplesOf(fx.params)], sub = [...(fx.params.subtract || [])];
  if (mode === 'pick') { add = [s]; sub = []; }
  else if (mode === 'add') { if (add.length >= MAX_ADD) return toast(`Up to ${MAX_ADD} colours. Remove one first.`, true); add.push(s); }
  else { if (sub.length >= MAX_SUB) return toast(`Up to ${MAX_SUB} removed colours.`, true); sub.push(s); }
  setParam(id, 'color1', undefined, false); // older saves: the list now holds the colours
  setParam(id, 'samples', add, false);
  setParam(id, 'subtract', sub, false);
  if (+fx.params.select !== 0) setParam(id, 'select', 0, false);
  history.commit();
  emit('structure');
}

async function drawThumb() {
  if (drawing) { again = true; return; }
  if (!thumb?.canvas.isConnected || !find(thumb.id) || !state.image) return;
  drawing = true;
  try {
    const img = await getPipeline().renderUpTo(thumb.id, thumbMode === 'sel', thumbMode === 'sel' ? { output: 11 } : null);
    const c = thumb.canvas, w = c.clientWidth || 240;
    c.width = w * devicePixelRatio; c.height = Math.round((w * img.height / img.width) * devicePixelRatio);
    const src = new OffscreenCanvas(img.width, img.height);
    src.getContext('2d').putImageData(img, 0, 0);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, c.width, c.height);
  } catch (e) { console.warn('color range thumbnail', e); }
  drawing = false;
  if (again) { again = false; drawThumb(); }
}
const schedule = () => { clearTimeout(timer); timer = setTimeout(drawThumb, 90); };
for (const t of ['params', 'structure', 'image']) subscribe(t, () => thumb && schedule());

/** The block shown in the settings panel for the `samples` param. */
export function colorRangePanel(fx, v) {
  const wrap = el('div', 'cr');
  const tools = el('div', 'seg');
  for (const [id, title, ico] of TOOLS) {
    const b = el('button', 'icon-btn' + (tool === id ? ' on' : ''), ico);
    b.title = title; b.setAttribute('aria-label', title); b.setAttribute('aria-pressed', String(tool === id));
    b.onclick = () => { tool = id; tools.querySelectorAll('button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); };
    tools.append(b);
  }
  const head = el('div', 'cr-head');
  head.append(tools, el('span', 'cr-hint', 'Click the canvas to pick.<br>Shift adds, Alt removes.'));

  // when this cuts out a picture, explain the three steps
  const base = state.stack.find((s) => s.id === fx.clip);
  if (base?.type === 'image') {
    const picked = (v.samples?.length || 0) + (v.subtract?.length || 0);
    const g = el('ol', 'cr-guide');
    const step = (on, html) => { const li = el('li', on ? 'on' : '', html); g.append(li); };
    step(!picked, '<b>Click the part you want to keep</b> (like the lace), <b>or Alt+click what you want gone</b> (like the white paper).');
    step(picked, '<b>Shift+click</b> to keep more colours, <b>Alt+click</b> to remove more. Drag <b>Fuzziness</b> until the edges look clean.');
    step(false, 'Done. What you removed is see-through, so the image underneath shows. Use <b>Invert</b> to swap.');
    wrap.append(g);
    head.querySelector('.cr-hint')?.remove(); // the steps above already say it
  }
  const sw = el('div', 'cr-sw');
  const add = samplesOf(v), sub = v.subtract || [];
  const swatch = (s, i, list, key) => {
    const b = el('button', key === 'subtract' ? 'sub' : '');
    b.style.setProperty('--c', s.c);
    b.title = `${s.c}${key === 'subtract' ? ' (removed)' : ''}. Click to delete`;
    b.setAttribute('aria-label', b.title);
    b.onclick = () => { setParam(fx.id, key, list.filter((_, k) => k !== i), true); emit('structure'); };
    sw.append(b);
  };
  add.forEach((s, i) => swatch(s, i, add, 'samples'));
  sub.forEach((s, i) => swatch(s, i, sub, 'subtract'));
  if (!add.length && !sub.length) sw.append(el('span', 'cr-hint', 'No colours picked yet: everything is selected.'));
  else {
    const clr = el('button', 'btn ghost', 'Clear');
    clr.onclick = () => { setParam(fx.id, 'color1', undefined, false); setParam(fx.id, 'samples', [], false); setParam(fx.id, 'subtract', [], true); emit('structure'); };
    sw.append(clr);
  }

  const canvas = el('canvas', 'cr-thumb');
  canvas.title = 'Click here to pick colours too';
  canvas.onclick = (e) => {
    const r = canvas.getBoundingClientRect();
    sampleAt(fx.id, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, e.altKey ? 'sub' : e.shiftKey ? 'add' : tool);
  };
  const view = el('div', 'seg text');
  for (const [id, label] of [['sel', 'Selection'], ['img', 'Image']]) {
    const b = el('button', thumbMode === id ? 'on' : '', label);
    b.setAttribute('aria-pressed', String(thumbMode === id));
    b.onclick = () => { thumbMode = id; view.querySelectorAll('button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); drawThumb(); };
    view.append(b);
  }
  thumb = { canvas, id: fx.id };
  requestAnimationFrame(drawThumb);
  wrap.append(head, sw, canvas, view);
  return wrap;
}

/** Clicking the canvas samples while a Color Range using sampled colours is selected. */
export function initColorRangePicker(viewport) {
  const active = () => { const f = selected(); return isCR(f) && f.enabled && +f.params.select === 0 && state.image && !state.before ? f : null; };
  const sync = () => viewport.classList.toggle('eyedrop', !!active());
  for (const t of ['structure', 'params', 'image', 'view']) subscribe(t, sync);
  viewport.addEventListener('pointerdown', (e) => {
    const f = active();
    if (!f || e.button !== 0 || e.target.closest('#zoom, #empty, .guide-card, .zin button, .crop, .crop-bar')) return;
    e.stopImmediatePropagation(); // no panning or picture dragging while picking colours
    const x = e.clientX, y = e.clientY;
    window.addEventListener('pointerup', (u) => {
      if (Math.hypot(u.clientX - x, u.clientY - y) > 5) return;
      const r = viewport.getBoundingClientRect();
      const px = (u.clientX - r.left - state.tx) / state.zoom / state.image.w, py = (u.clientY - r.top - state.ty) / state.zoom / state.image.h;
      if (px < 0 || py < 0 || px > 1 || py > 1) return;
      sampleAt(f.id, px, py, u.altKey ? 'sub' : u.shiftKey ? 'add' : tool);
    }, { once: true });
  }, true);
  sync();
}
