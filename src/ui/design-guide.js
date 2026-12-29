// Layout guide for a guided design: dashed boxes on the canvas say what goes where ("Your photo", "Headline"),
// with one-click buttons that place a photo or styled text exactly in the box. A small card explains the
// style: its colours, fonts, background and the finishing touches that suit it. Guides are never exported.
import { state, subscribe, emit } from '../state.js';
import { STYLE_MAP, FORMAT_MAP, zonesFor } from '../design/styles.js';
import { fitText } from '../design/draw.js';
import { addEffect, addImages, setClip } from '../effect-manager.js';
import { EFFECT_MAP } from '../effect-registry.js';
import { history } from '../history.js';
import { addAsset } from '../layers.js';
import { loadFile } from '../image-loader.js';
import { icon } from './icons.js';
import { toast, getPipeline } from '../app.js';

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const TEXT_KINDS = new Set(['headline', 'body', 'tag']);
const KIND_ICON = { photo: 'image', headline: 'text', body: 'text', tag: 'text' };

let layer, card, picker, pendingZone = null, onChangeStyle = null;

const design = () => state.design && STYLE_MAP[state.design.styleId] && state.image ? state.design : null;
const styleOf = () => STYLE_MAP[state.design.styleId];
const zones = () => zonesFor(styleOf(), state.image.w, state.image.h);
const filled = (z) => state.stack.some((s) => s.zone === z.id && s.enabled);

export function initDesignGuide(viewport, { changeStyle }) {
  onChangeStyle = changeStyle;
  layer = el('div', 'guides');
  layer.setAttribute('aria-hidden', 'false');
  card = el('div', 'guide-card');
  picker = el('input'); picker.type = 'file'; picker.accept = 'image/png,image/jpeg,image/webp'; picker.hidden = true;
  picker.onchange = async () => { const f = picker.files[0]; picker.value = ''; if (f && pendingZone) await addPhoto(pendingZone, f); };
  viewport.append(layer, card, picker);

  // drop a photo straight onto a box
  let depth = 0;
  window.addEventListener('dragenter', (e) => { if (design() && e.dataTransfer?.types.includes('Files')) { depth++; layer.classList.add('dropping'); } });
  window.addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; layer.classList.remove('dropping'); } });
  window.addEventListener('drop', () => { depth = 0; layer.classList.remove('dropping'); });

  for (const t of ['zoom', 'view', 'image', 'structure', 'design']) subscribe(t, render);
  window.addEventListener('resize', render);
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'g' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select')) return;
    if (design()) { state.design.show = !state.design.show; render(); }
  });
  render();
}

function place(box, z) {
  const W = state.image.w, H = state.image.h, k = state.zoom;
  Object.assign(box.style, { left: `${state.tx + z.x * W * k}px`, top: `${state.ty + z.y * H * k}px`, width: `${z.w * W * k}px`, height: `${z.h * H * k}px` });
}

function render() {
  const d = design();
  layer.hidden = !d || !d.show || state.before;
  card.hidden = !d;
  card.classList.toggle('folded', !!d?.collapsed);
  if (!d) return;
  renderCard(d);
  if (layer.hidden) return;
  layer.innerHTML = '';
  const all = zones();
  const inside = (o, z) => o.x >= z.x - 0.001 && o.y >= z.y - 0.001 && o.x + o.w <= z.x + z.w + 0.001 && o.y + o.h <= z.y + z.h + 0.001;
  for (const z of all) {
    const done = filled(z);
    // A full-bleed photo sits behind the words: its button goes to a free corner so it never covers them.
    const backdrop = z.kind === 'photo' && all.some((o) => o !== z && inside(o, z));
    const box = el('div', `zone k-${z.kind}${done ? ' done' : ''}${backdrop ? ' backdrop' : ''}`);
    place(box, z);
    const chip = el('span', 'zchip', `${icon(KIND_ICON[z.kind] || 'plus', 13)}${esc(z.label)}${done ? ' ✓' : ''}`);
    box.append(chip);
    if (!done) {
      const inner = el('div', 'zin');
      const b = el('button', 'btn primary', `${icon('plus', 15)}${esc(z.action)}`);
      b.onclick = (e) => { e.stopPropagation(); z.kind === 'photo' ? choosePhoto(z) : addText(z); };
      inner.append(b);
      if (backdrop) b.title = z.tip;
      else if (z.w * state.image.w * state.zoom > 170 && z.h * state.image.h * state.zoom > 90) inner.append(el('small', '', esc(z.tip)));
      box.append(inner);
    }
    box.addEventListener('dragover', (e) => { if (z.kind === 'photo') { e.preventDefault(); e.stopPropagation(); box.classList.add('over'); } });
    box.addEventListener('dragleave', () => box.classList.remove('over'));
    box.addEventListener('drop', (e) => {
      if (z.kind !== 'photo') return;
      e.preventDefault(); e.stopPropagation(); box.classList.remove('over'); layer.classList.remove('dropping');
      const f = [...e.dataTransfer.files].find((x) => /^image\//.test(x.type));
      if (f) addPhoto(z, f);
    });
    layer.append(box);
  }
}

function renderCard(d) {
  const s = styleOf();
  const f = FORMAT_MAP[d.formatId];
  const open = !d.collapsed;
  card.innerHTML = '';
  const head = el('div', 'gc-head');
  const t = el('button', 'gc-title', `<small>${esc(f?.name || 'Design')} · style</small><b>${esc(s.name)}</b>`);
  t.title = open ? 'Hide the style guide' : 'Show the style guide';
  t.setAttribute('aria-expanded', String(open));
  t.onclick = () => { d.collapsed = !d.collapsed; render(); };
  const eye = el('button', 'icon-btn' + (d.show ? ' on' : ''), icon(d.show ? 'eye' : 'eyeOff', 16));
  eye.title = `${d.show ? 'Hide' : 'Show'} layout guides (G). They are never exported.`;
  eye.setAttribute('aria-label', eye.title); eye.setAttribute('aria-pressed', String(d.show));
  eye.onclick = () => { d.show = !d.show; render(); };
  head.append(t, eye);
  card.append(head);
  if (!open) return;

  const todo = zones().filter((z) => !filled(z));
  card.append(el('p', 'gc-next', todo.length
    ? `<b>Next:</b> ${esc(todo[0].action.toLowerCase())}. ${esc(todo[0].tip)}`
    : '<b>Layout done.</b> Click any text to change the words on the right. Try a finishing touch below, then Export.'));

  const sec = (title) => { card.append(el('h4', '', title)); };
  sec('Colours');
  const sw = el('div', 'gc-sw');
  for (const c of s.palette) {
    const b = el('button'); b.style.background = c; b.title = `${c}: click to copy`; b.setAttribute('aria-label', `Copy colour ${c}`);
    b.onclick = async () => { try { await navigator.clipboard.writeText(c); toast(`Copied ${c}`); } catch { toast(c); } };
    sw.append(b);
  }
  card.append(sw);
  sec('Fonts');
  card.append(el('p', '', `Headline: <b>${esc(s.head.font)}</b>${s.head.upper ? ', capitals' : ''}<br>Details: <b>${esc(s.body.font)}</b>`));
  sec('Background');
  card.append(el('p', '', esc(s.bgTip)));
  if (s.fx.length) {
    sec('Finishing touches');
    const fxRow = el('div', 'gc-fx');
    for (const x of s.fx) {
      if (!EFFECT_MAP[x.type]) continue;
      const b = el('button', 'btn', `${icon('plus', 14)}${esc(x.label)}`);
      b.title = x.on === 'photo' ? 'Applied to your photos only' : 'Applied to the whole design';
      b.onclick = () => finish(x);
      fxRow.append(b);
    }
    card.append(fxRow);
  }
  const change = el('button', 'btn ghost', 'Try another style');
  change.title = 'Pick a different style. Your photos and words are kept and restyled where possible';
  change.onclick = () => onChangeStyle?.();
  card.append(change);
}

function choosePhoto(z) { pendingZone = z; picker.click(); }

async function addPhoto(z, file) {
  try {
    const a = await addAsset(await loadFile(file));
    const W = state.image.w, H = state.image.h;
    const round = ['bento', 'rebus'].includes(styleOf().id) || styleOf().layout === 'bento' ? 6 : styleOf().id === 'glass' ? 8 : 0;
    addImages([{ asset: a.id, x: z.x + z.w / 2, y: z.y + z.h / 2, size: z.w * 100, frame: (z.h * H) / (z.w * W), corner: round }]);
    // keep photos under the words
    const fx = state.stack.pop();
    fx.zone = z.id;
    const firstText = state.stack.findIndex((s) => EFFECT_MAP[s.type]?.text);
    state.stack.splice(firstText < 0 ? state.stack.length : firstText, 0, fx);
    state.selectedId = fx.id;
    history.commit();
    emit('structure');
    toast('Photo placed. Drag to move it, drag a corner to resize.');
  } catch (e) { console.error(e); toast('Could not open ' + file.name, true); }
}

/** Styled text that fits the box. */
const typeOf = (z, s) => (z.kind === 'headline' ? s.head : z.kind === 'tag' ? { ...s.body, color: s.palette[2] || s.body.color } : s.body);

/** Size and position that make the words fill their box without spilling out. */
function fitInZone(z, text, t) {
  const W = state.image.w, H = state.image.h;
  const bh = z.kind === 'headline' ? z.h * H : z.h * H * 0.62;
  const fit = fitText(text, t, z.w * W, bh);
  const ref = getPipeline()?.ref || Math.min(1200, Math.max(W, H));
  const size = Math.max(20, Math.min(900, (fit.px * ref) / Math.max(W, H)));
  const left = t.align === 'left', right = t.align === 'right';
  const cxPx = left ? z.x * W + fit.width / 2 : right ? (z.x + z.w) * W - fit.width / 2 : (z.x + z.w / 2) * W;
  return { size, x: cxPx / W, spacing: ((t.spacing || 0) * size) / 100 };
}

function addText(z, text = z.sample, quiet = false) {
  const s = styleOf();
  const isHead = z.kind === 'headline';
  const t = typeOf(z, s);
  const { size, x, spacing } = fitInZone(z, text, t);
  const type = isHead && s.headFx && EFFECT_MAP[s.headFx] ? s.headFx : 'tx-plain';
  const weight = [300, 400, 600, 700, 900].reduce((a, b) => (Math.abs(b - t.weight) < Math.abs(a - t.weight) ? b : a));
  const params = {
    text, font: t.font, weight, uppercase: !!t.upper, spacing,
    lineHeight: t.lineHeight || 1, align: t.align || 'center', x, y: z.y + z.h / 2, size,
    ...(type === 'tx-plain' ? { fill: t.color, amount: isHead ? s.headShadow || 0 : 0 } : {}),
    ...(isHead ? s.headStyle || {} : {}),
  };
  addEffect(type, params, { zone: z.id });
  const fx = state.stack.find((e) => e.id === state.selectedId);
  if (fx) fx.fit = { text, size };
  if (quiet) return;
  toast('Added. Type your own words in the Text box on the right.');
  setTimeout(() => document.querySelector('#controls textarea, #controls input[type=text]')?.focus(), 50);
}

/** A finishing touch: on every photo, or on the whole design. */
function finish(x) {
  if (x.on === 'photo') {
    const photos = state.stack.filter((s) => s.type === 'image' && s.enabled);
    if (!photos.length) return toast('Add a photo first, then this styles it.', true);
    for (const p of photos) { addEffect(x.type, x.params || {}); setClip(state.selectedId, p.id); }
  } else addEffect(x.type, x.params || {});
  history.commit();
  emit('structure');
  toast(`${x.label} added. Fine-tune it on the right.`);
}

/** After a style change: photos move into the new layout's boxes, words are re-set in the new style. */
export function restyle() {
  const zs = zones();
  const W = state.image.w, H = state.image.h;
  const texts = state.stack.filter((s) => s.zone && EFFECT_MAP[s.type]?.text).map((s) => ({ zone: s.zone, text: s.params.text }));
  state.stack.splice(0, state.stack.length, ...state.stack.filter((s) => !(s.zone && EFFECT_MAP[s.type]?.text)));
  for (const p of state.stack.filter((s) => s.zone && s.type === 'image')) {
    const z = zs.find((k) => k.id === p.zone) || zs.find((k) => k.kind === 'photo');
    if (z) Object.assign(p.params, { x: z.x + z.w / 2, y: z.y + z.h / 2, size: z.w * 100, frame: (z.h * H) / (z.w * W) });
  }
  for (const t of texts) { const z = zs.find((k) => k.id === t.zone); if (z) addText(z, t.text, true); }
  state.selectedId = null;
  history.commit();
  emit('structure');
}

/** Typing new words into a box re-fits them, as long as the size was not changed by hand. */
subscribe('params', () => {
  const fx = state.stack.find((e) => e.id === state.selectedId);
  if (!fx?.zone || !fx.fit || !state.design || fx.params.text === fx.fit.text) return;
  if (Math.abs(fx.params.size - fx.fit.size) > 0.01) { fx.fit = null; return; } // the user took over the size
  const z = zones().find((k) => k.id === fx.zone);
  if (!z || !fx.params.text.trim()) return;
  const t = typeOf(z, styleOf());
  const p = fitInZone(z, fx.params.text, t);
  Object.assign(fx.params, p);
  fx.fit = { text: fx.params.text, size: p.size };
  queueMicrotask(() => emit('params'));
});
