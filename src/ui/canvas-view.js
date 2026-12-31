// Centre canvas: zoom, pan, fit, 100%, drag & drop upload, before/after, empty state.
import { state, emit, subscribe } from '../state.js';

export function initCanvasView({ viewport, stage, canvas, empty, dropHint, hud }, onFiles) {
  const k = () => (state.image && canvas.width ? (state.zoom * state.image.w) / canvas.width : 1);

  function apply() {
    const s = k();
    stage.style.transform = `translate(${state.tx}px, ${state.ty}px) scale(${s})`;
    stage.classList.toggle('pixelated', s >= 2);
    empty.hidden = !!state.image;
    viewport.classList.toggle('has-image', !!state.image);
    stage.style.visibility = state.image ? 'visible' : 'hidden';
    hud.textContent = state.image ? `${state.image.w} × ${state.image.h} px${state.before ? ' (original)' : ''}` : '';
    emit('zoom');
  }

  function fit() {
    if (!state.image) return;
    const vw = viewport.clientWidth, vh = viewport.clientHeight;
    state.zoom = Math.min((vw - 48) / state.image.w, (vh - 48) / state.image.h);
    state.fit = true;
    center();
  }
  function center() {
    const s = k();
    state.tx = (viewport.clientWidth - canvas.width * s) / 2;
    state.ty = (viewport.clientHeight - canvas.height * s) / 2;
    apply();
  }
  function zoomTo(z, cx = viewport.clientWidth / 2, cy = viewport.clientHeight / 2) {
    if (!state.image) return;
    z = Math.min(32, Math.max(0.02, z));
    const s0 = k();
    const ix = (cx - state.tx) / s0, iy = (cy - state.ty) / s0; // canvas-space point under cursor
    state.zoom = z;
    state.fit = false;
    const s1 = k();
    state.tx = cx - ix * s1;
    state.ty = cy - iy * s1;
    apply();
  }

  const embedded = () => document.documentElement.classList.contains('embed'); // on the front page the wheel scrolls the page, Ctrl + wheel zooms
  viewport.addEventListener('wheel', (e) => {
    if (!state.image || (embedded() && !e.ctrlKey)) return;
    e.preventDefault();
    const r = viewport.getBoundingClientRect();
    zoomTo(state.zoom * Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });

  let drag = null;
  viewport.addEventListener('pointerdown', (e) => {
    if (!state.image || e.button > 1 || e.target.closest('button, input, select, textarea, .guide-card, .crop, .crop-bar')) return; // controls on the canvas get their clicks
    drag = { x: e.clientX, y: e.clientY, tx: state.tx, ty: state.ty };
    viewport.setPointerCapture(e.pointerId);
    viewport.classList.add('panning');
  });
  viewport.addEventListener('pointermove', (e) => {
    if (!drag) return;
    state.tx = drag.tx + e.clientX - drag.x;
    state.ty = drag.ty + e.clientY - drag.y;
    state.fit = false;
    apply();
  });
  const end = () => { drag = null; viewport.classList.remove('panning'); };
  viewport.addEventListener('pointerup', end);
  viewport.addEventListener('pointercancel', end);
  viewport.addEventListener('dblclick', () => fit());

  // drag & drop
  let depth = 0;
  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  window.addEventListener('dragenter', (e) => { if (hasFiles(e)) { depth++; dropHint.classList.add('on'); } });
  window.addEventListener('dragleave', (e) => { if (hasFiles(e) && --depth <= 0) { depth = 0; dropHint.classList.remove('on'); } });
  window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('drop', (e) => {
    depth = 0; dropHint.classList.remove('on');
    if (!hasFiles(e)) return;
    e.preventDefault();
    onFiles([...e.dataTransfer.files]);
  });

  new ResizeObserver(() => { if (state.fit && state.image) fit(); }).observe(viewport);
  let lastW = 0;
  subscribe('image', () => { lastW = 0; });
  // the canvas gets its real size after the first render of a new image: re-fit then
  subscribe('status', () => {
    if (canvas.width === lastW || !state.image) return;
    lastW = canvas.width;
    if (state.fit) fit(); else apply();
  });
  subscribe('view', apply);
  apply();
  return {
    fit, apply, center,
    zoomBy: (f) => zoomTo(state.zoom * f),
    actual: () => zoomTo(1),
  };
}
