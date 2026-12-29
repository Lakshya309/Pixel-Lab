// Top toolbar wiring: upload, undo/redo, before/after, reset, zoom, engine status, export.
import { state, subscribe, emit } from '../state.js';
import { history } from '../history.js';
import { clearStack, removeEffect, duplicateEffect } from '../effect-manager.js';

export function initToolbar(ids, actions) {
  const $ = (id) => document.getElementById(id);
  const file = $('file-input');
  let replace = true;
  const pick = (r) => { replace = r; file.click(); };
  const openPicker = () => pick(true);
  $('btn-add').onclick = () => pick(false);
  $('btn-paste').onclick = () => actions.paste();
  $('btn-copy').onclick = () => actions.copy();
  $('btn-upload').onclick = openPicker;
  $('empty-upload').onclick = openPicker;
  $('empty-sample').onclick = () => actions.sample();
  $('empty-blank').onclick = () => actions.blank(1600, 1000, 'transparent');
  $('new-canvas').onchange = (e) => { const [bg, dim] = e.target.value.split(':'); e.target.value = ''; if (!dim) return; const [w, h] = dim.split('x').map(Number); actions.blank(w, h, bg); };
  file.onchange = () => { actions.files([...file.files], { replace }); file.value = ''; };

  $('btn-undo').onclick = () => history.undo();
  $('btn-redo').onclick = () => history.redo();
  $('btn-reset').onclick = () => { if (state.stack.length) clearStack(); };
  const before = $('btn-before');
  const setBefore = (on) => { state.before = on; before.classList.toggle('on', on); before.setAttribute('aria-pressed', String(on)); emit('view', { render: true }); };
  before.onclick = () => setBefore(!state.before);
  $('z-out').onclick = () => actions.view.zoomBy(1 / 1.25);
  $('z-in').onclick = () => actions.view.zoomBy(1.25);
  $('z-fit').onclick = () => actions.view.fit();
  $('z-100').onclick = () => actions.view.actual();
  // the zoom bar floats over the canvas: keep its clicks from starting a pan
  for (const t of ['pointerdown', 'dblclick']) $('zoom').addEventListener(t, (e) => e.stopPropagation());
  $('btn-export').onclick = () => actions.export();

  const refresh = () => {
    $('btn-undo').disabled = !history.canUndo();
    $('btn-redo').disabled = !history.canRedo();
    $('btn-reset').disabled = !state.stack.length;
    $('btn-copy').disabled = !state.image;
  };
  subscribe('history', refresh);
  subscribe('image', refresh);
  subscribe('params', refresh);
  subscribe('structure', refresh);
  subscribe('zoom', () => { $('z-label').textContent = Math.round(state.zoom * 100) + '%'; });

  const pill = $('engine-pill');
  const setPill = () => {
    const e = state.engine;
    pill.className = 'pill ' + (e.kind === 'webgpu' ? 'ok' : e.kind === 'canvas2d' ? 'warn' : e.kind === 'error' ? 'bad' : '');
    const ms = state.render.count ? ` · ${state.render.ms.toFixed(0)}ms` : '';
    pill.querySelector('span').textContent = e.kind === 'webgpu' ? 'GPU' : e.kind === 'canvas2d' ? 'Limited mode, no GPU' : e.label;
    pill.title = `${e.label}${ms}\nCPU: ${e.cpu}${e.problems?.length ? '\nShader problems:\n' + e.problems.join('\n') : ''}${state.render.skipped?.length ? '\nSkipped (unsupported in fallback): ' + state.render.skipped.join(', ') : ''}`;
  };
  subscribe('status', setPill);
  setPill();
  refresh();

  window.addEventListener('keydown', (e) => {
    if (!document.getElementById('modal').hidden) return; // shortcuts must not act behind a dialog
    if (document.querySelector('#viewport.cropping')) return; // the crop tool owns the keys while it is open
    const tag = e.target.tagName;
    const typing = tag === 'INPUT' && e.target.type !== 'range' || tag === 'SELECT' || tag === 'TEXTAREA';
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); e.shiftKey ? history.redo() : history.undo(); }
    else if (mod && e.key.toLowerCase() === 'y' && !typing) { e.preventDefault(); history.redo(); }
    // Ctrl+C copies the finished picture, unless text on the page is selected
    else if (mod && e.key.toLowerCase() === 'c' && !e.shiftKey && !typing && state.image && !String(getSelection())) { e.preventDefault(); actions.copy(); }
    else if (e.key === '\\' && !typing && !e.repeat) setBefore(true);
    else if ((e.key === '0' || e.key === 'f') && !typing && !mod) actions.view.fit();
    else if (e.key === '1' && !typing && !mod) actions.view.actual();
    else if (!typing && !mod && (e.key === 'Delete' || e.key === 'Backspace') && state.selectedId) { e.preventDefault(); removeEffect(state.selectedId); }
    else if (!typing && mod && e.key.toLowerCase() === 'd' && state.selectedId) { e.preventDefault(); duplicateEffect(state.selectedId); }
  });
  window.addEventListener('keyup', (e) => { if (e.key === '\\') setBefore(false); });
}
