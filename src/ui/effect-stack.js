// Bottom strip: the applied effects, first to last. Drag a card header to reorder; blend, clipping and the rest live in the settings panel.
//
// Interaction notes:
//  - Only the card HEADER (grip + name) starts a drag, so the opacity slider never moves the card.
//  - Selecting a card rebuilds the row, so the horizontal scroll position is saved/restored and the selection is scrolled into view.
import { state, subscribe } from '../state.js';
import { EFFECT_MAP } from '../effect-registry.js';
import { icon } from './icons.js';
import { select, setField, removeEffect, moveEffect } from '../effect-manager.js';
import { history } from '../history.js';
import { layerName, getAsset } from '../layers.js';

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

export function initEffectStack(root, getEngine) {
  let justDragged = false;

  // Pointer-based reordering (mouse, pen, touch via the grip). Escape or a lost pointer cancels.
  function startDrag(e, card, id) {
    if (e.button !== 0) return;
    const x0 = e.clientX;
    let active = false, to = -1;
    const clear = () => root.querySelectorAll('.drop-l, .drop-r').forEach((n) => n.classList.remove('drop-l', 'drop-r'));
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      if (!active && Math.abs(ev.clientX - x0) < 6) return;
      active = true;
      card.classList.add('dragging');
      const box = root.getBoundingClientRect(); // scroll when held near an edge
      if (ev.clientX < box.left + 40) root.scrollLeft -= 14; else if (ev.clientX > box.right - 40) root.scrollLeft += 14;
      const others = [...root.querySelectorAll('.st-card')].filter((c) => c !== card);
      to = others.filter((c) => { const r = c.getBoundingClientRect(); return ev.clientX > r.left + r.width / 2; }).length;
      clear();
      if (others[to]) others[to].classList.add('drop-l'); else others[to - 1]?.classList.add('drop-r');
    };
    const end = (ev) => {
      if (ev.type === 'keydown' ? ev.key !== 'Escape' : ev.pointerId !== e.pointerId) return;
      window.removeEventListener('pointermove', move);
      for (const t of ['pointerup', 'pointercancel', 'keydown']) window.removeEventListener(t, end);
      clear();
      card.classList.remove('dragging');
      if (!active) return;
      justDragged = true; // swallow the click that follows a drag
      setTimeout(() => { justDragged = false; });
      if (ev.type === 'pointerup' && to >= 0 && to !== state.stack.findIndex((f) => f.id === id)) moveEffect(id, to);
    };
    window.addEventListener('pointermove', move);
    for (const t of ['pointerup', 'pointercancel', 'keydown']) window.addEventListener(t, end);
  }

  function markSelection() {
    root.querySelectorAll('.st-card').forEach((c) => c.classList.toggle('sel', c.dataset.id === state.selectedId));
  }

  function build() {
    const keepScroll = root.scrollLeft;
    root.innerHTML = '';
    if (!state.stack.length) { root.append(el('div', 'st-empty', 'Your effects line up here. Pick one on the left to begin.')); return; }
    const engine = getEngine();
    state.stack.forEach((fx, i) => {
      const def = EFFECT_MAP[fx.type];
      const card = el('div', 'st-card' + (fx.id === state.selectedId ? ' sel' : '') + (fx.enabled ? '' : ' off'));
      card.dataset.id = fx.id;
      const unsupported = engine?.supports && !engine.supports(def.id, def);

      // ---- header: the drag handle -------------------------------------------------
      const head = el('div', 't');
      head.title = 'Drag to reorder';
      const names = el('span', 'names');
      const target = fx.clip && state.stack.find((f) => f.id === fx.clip);
      const where = unsupported ? 'Needs a GPU, skipped' : target ? 'Only on ' + layerName(target, EFFECT_MAP[target.type]) : 'Whole image';
      const title = layerName(fx, def);
      const nm = el('span', 'nm'), sb = el('span', 'sub');
      nm.textContent = title; nm.title = title;
      sb.textContent = def.image && !target ? 'Picture' : where;
      names.append(nm, sb);
      card.classList.toggle('clipped', !!target);
      head.append(el('span', 'grip', icon('grip', 16)));
      const pic = def.image && getAsset(fx.params.asset);
      if (pic) { const im = el('img', 'pic'); im.src = pic.thumb; im.alt = ''; im.draggable = false; head.append(im); }
      head.append(names);
      head.addEventListener('pointerdown', (e) => startDrag(e, card, fx.id));

      const tool = (name, title, fn, cls = '') => {
        const b = el('button', 'icon-btn ' + cls, icon(name, 16)); b.title = title; b.setAttribute('aria-label', title + ' ' + layerName(fx, def));
        b.addEventListener('pointerdown', (e) => e.stopPropagation());
        b.onclick = (e) => { e.stopPropagation(); fn(); };
        head.append(b);
      };
      tool(fx.enabled ? 'eye' : 'eyeOff', fx.enabled ? 'Hide' : 'Show', () => { setField(fx.id, 'enabled', !fx.enabled, true); build(); });
      tool('close', 'Remove', () => removeEffect(fx.id), 'danger');
      card.append(head);

      // ---- opacity ------------------------------------------------------------------
      const r2 = el('label', 'r2');
      const op = el('input'); op.type = 'range'; op.min = 0; op.max = 100; op.value = Math.round(fx.opacity * 100); op.title = 'Opacity';
      const pc = el('span', 'pc', op.value + '%');
      op.addEventListener('input', () => { pc.textContent = op.value + '%'; setField(fx.id, 'opacity', op.value / 100, false); });
      op.addEventListener('change', () => history.commit());
      // never let slider gestures bubble into card selection
      op.addEventListener('pointerdown', (e) => e.stopPropagation());
      op.setAttribute('aria-label', 'Opacity of ' + title);
      r2.append(op, pc);
      card.append(r2);

      // ---- selection + reordering ---------------------------------------------------
      card.addEventListener('click', () => { if (!justDragged) select(fx.id); });
      root.append(card);
    });
    root.scrollLeft = keepScroll;
    const sel = root.querySelector('.st-card.sel');
    if (sel) {
      const a = sel.offsetLeft, b = a + sel.offsetWidth;
      if (a < root.scrollLeft + 8) root.scrollLeft = a - 24;
      else if (b > root.scrollLeft + root.clientWidth - 8) root.scrollLeft = b - root.clientWidth + 24;
    }
  }

  // mouse wheel scrolls the stack sideways
  root.addEventListener('wheel', (e) => {
    if (e.target.closest('select')) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && root.scrollWidth > root.clientWidth) {
      root.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  }, { passive: false });

  subscribe('structure', build);
  subscribe('status', () => { /* fallback support flags can change once the engine is known */ });
  build();
  return { rebuild: build, markSelection };
}
