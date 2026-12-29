// Direct manipulation of pictures on the canvas: click to select, drag to move, corners to resize, top knob to
// rotate, arrow keys to nudge. Everywhere else the canvas still pans (the middle button always pans).
import { state, subscribe, selected, emit } from '../state.js';
import { EFFECT_MAP } from '../effect-registry.js';
import { select, setParam } from '../effect-manager.js';
import { history } from '../history.js';
import { layerBox, hitLayer } from '../layers.js';

const isImage = (f) => f && EFFECT_MAP[f.type]?.image;
const SNAP = 6; // screen px

export function initLayerGizmo(viewport) {
  const box = document.createElement('div');
  box.className = 'gizmo';
  box.hidden = true;
  box.innerHTML = ['-1,-1', '1,-1', '1,1', '-1,1'].map((c) => `<i data-corner="${c}"></i>`).join('') + '<b data-rotate title="Drag to rotate. Hold Shift for 15° steps"></b>';
  viewport.append(box);

  const active = () => { const f = selected(); return isImage(f) && f.enabled && state.image && !state.before ? f : null; };

  function place() {
    const f = active();
    const b = f && layerBox(f.params, state.image.w, state.image.h);
    box.hidden = !b;
    if (!b) return;
    const z = state.zoom;
    box.style.width = b.w * z + 'px';
    box.style.height = b.h * z + 'px';
    box.style.transform = `translate(${state.tx + b.cx * z}px, ${state.ty + b.cy * z}px) translate(-50%, -50%) rotate(${b.a}rad)`;
  }
  for (const t of ['structure', 'params', 'zoom', 'image', 'view']) subscribe(t, place);

  const toCanvas = (e) => {
    const r = viewport.getBoundingClientRect();
    return [(e.clientX - r.left - state.tx) / state.zoom, (e.clientY - r.top - state.ty) / state.zoom];
  };
  /** Picture under the pointer: the selected one wins, then the front-most. */
  function pick(e) {
    if (!state.image || state.before) return null;
    const [x, y] = toCanvas(e), { w, h } = state.image;
    const hit = (f) => isImage(f) && f.enabled && hitLayer(f.params, w, h, x, y);
    return hit(selected()) ? selected() : [...state.stack].reverse().find(hit) || null;
  }
  const chrome = (e) => e.target.closest('#zoom, #empty, .guide-card, .zin button, .crop, .crop-bar');

  viewport.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || chrome(e)) return;
    const { corner } = e.target.dataset || {};
    const rotate = e.target.dataset?.rotate !== undefined;
    const f = corner || rotate ? active() : pick(e);
    if (!f) {
      // a plain click beside the pictures drops the selection; a drag still pans
      if (active()) {
        const x = e.clientX, y = e.clientY;
        window.addEventListener('pointerup', (u) => { if (Math.hypot(u.clientX - x, u.clientY - y) < 4) select(null); }, { once: true });
      }
      return;
    }
    e.stopImmediatePropagation(); // no panning
    document.activeElement?.blur?.();
    if (f.id !== state.selectedId) select(f.id);

    const { w: W, h: H } = state.image;
    const [x0, y0] = toCanvas(e);
    const p0 = { ...f.params }, b = layerBox(p0, W, H);
    const cos = Math.cos(b.a), sin = Math.sin(b.a);
    const set = (o) => { for (const [k, v] of Object.entries(o)) setParam(f.id, k, v, false); };
    let started = false;

    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      if (!started && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 3) return;
      started = true;
      const [x, y] = toCanvas(ev);
      if (corner) { // uniform resize, opposite corner stays put
        const [sx, sy] = corner.split(',').map(Number);
        const dx = (sx * b.w) / 2, dy = (sy * b.h) / 2;
        const ax = b.cx - (dx * cos - dy * sin), ay = b.cy - (dx * sin + dy * cos);
        const lx = (x - ax) * cos + (y - ay) * sin, ly = (y - ay) * cos - (x - ax) * sin;
        const k0 = (lx * dx + ly * dy) / (2 * (dx * dx + dy * dy));
        const size = Math.min(400, Math.max(1, p0.size * k0)), k = size / p0.size;
        set({ size, x: (ax + (dx * cos - dy * sin) * k) / W, y: (ay + (dx * sin + dy * cos) * k) / H });
      } else if (rotate) {
        let a = (Math.atan2(y - b.cy, x - b.cx) * 180) / Math.PI + 90;
        const step = ev.shiftKey ? 15 : 90, near = Math.round(a / step) * step;
        if (ev.shiftKey || Math.abs(a - near) < 2.5) a = near;
        a = ((((a + 180) % 360) + 360) % 360) - 180;
        set({ rotation: Math.round(a * 2) / 2 });
      } else {
        let cx = b.cx + x - x0, cy = b.cy + y - y0;
        if (Math.abs(cx - W / 2) * state.zoom < SNAP) cx = W / 2;
        if (Math.abs(cy - H / 2) * state.zoom < SNAP) cy = H / 2;
        set({ x: Math.min(1.5, Math.max(-0.5, cx / W)), y: Math.min(1.5, Math.max(-0.5, cy / H)) });
      }
    };
    const end = (ev) => {
      if (ev.type === 'keydown' ? ev.key !== 'Escape' : ev.pointerId !== e.pointerId) return;
      window.removeEventListener('pointermove', move);
      for (const t of ['pointerup', 'pointercancel', 'keydown']) window.removeEventListener(t, end);
      if (!started) return;
      if (ev.type !== 'pointerup') set({ x: p0.x, y: p0.y, size: p0.size, rotation: p0.rotation }); // cancelled
      history.commit();
      emit('structure'); // refresh the sliders
    };
    window.addEventListener('pointermove', move);
    for (const t of ['pointerup', 'pointercancel', 'keydown']) window.addEventListener(t, end);
  }, true);

  viewport.addEventListener('pointermove', (e) => { if (!e.buttons) viewport.classList.toggle('over-layer', !chrome(e) && !!pick(e)); });
  viewport.addEventListener('dblclick', (e) => { if (!chrome(e) && pick(e)) e.stopImmediatePropagation(); }, true);

  let timer = 0;
  window.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const f = active();
    if (!d || !f || e.ctrlKey || e.metaKey || e.altKey || !document.getElementById('modal').hidden || e.target.closest?.('input, select, textarea')) return;
    e.preventDefault();
    const k = e.shiftKey ? 10 : 1;
    setParam(f.id, 'x', f.params.x + (d[0] * k) / state.image.w, false);
    setParam(f.id, 'y', f.params.y + (d[1] * k) / state.image.h, false);
    clearTimeout(timer); // one undo step per burst of key presses
    timer = setTimeout(() => { history.commit(); emit('structure'); }, 400);
  });
  place();
}
