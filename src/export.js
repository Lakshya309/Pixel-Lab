// Export dialog: format / quality, full-resolution re-render from the original image, download.
import { state } from './state.js';

const FORMATS = [
  ['image/png', 'PNG', 'png'],
  ['image/jpeg', 'JPEG', 'jpg'],
  ['image/webp', 'WebP', 'webp'],
];

export function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function openExportDialog(modal, pipeline, toast) {
  if (!state.image) return toast('Load an image first.', true);
  const dlg = document.createElement('div');
  dlg.className = 'dlg';
  dlg.innerHTML = `
    <h3>Export image</h3>
    <div class="f"><span>Format</span><select id="x-fmt">${FORMATS.map((f) => `<option value="${f[0]}">${f[1]}</option>`).join('')}</select></div>
    <div class="f" id="x-qrow"><span>Quality</span><div style="display:flex;gap:8px;align-items:center"><input id="x-q" type="range" min="0.3" max="1" step="0.01" value="0.92" /><span id="x-qv" style="width:38px;font-variant-numeric:tabular-nums">92%</span></div></div>
    <div class="info">Output ${state.image.w} × ${state.image.h}px (original resolution)
Effects re-render from the untouched original.</div>
    <div id="x-status" style="color:var(--dim);min-height:16px"></div>
    <div class="btns"><button class="btn" id="x-cancel">Close</button><button class="btn primary" id="x-go">Export</button></div>`;
  modal.innerHTML = '';
  modal.append(dlg);
  modal.hidden = false;
  const $ = (id) => dlg.querySelector('#' + id);
  const fmt = $('x-fmt'), q = $('x-q');
  const sync = () => { $('x-qrow').style.display = fmt.value === 'image/png' ? 'none' : 'grid'; $('x-qv').textContent = Math.round(q.value * 100) + '%'; };
  fmt.onchange = sync; q.oninput = sync; sync();
  const close = () => { modal.hidden = true; modal.innerHTML = ''; };
  $('x-cancel').onclick = close;
  modal.onclick = (e) => { if (e.target === modal) close(); };
  $('x-go').onclick = async () => {
    $('x-go').disabled = true;
    try {
      const t0 = performance.now();
      const { blob, w, h, note } = await pipeline.exportImage({
        format: fmt.value, quality: +q.value, onProgress: (m) => ($('x-status').textContent = m),
      });
      const ext = FORMATS.find((f) => f[0] === fmt.value)[2];
      download(blob, `${state.image.name}-pixellab.${ext}`);
      $('x-status').textContent = `Done: ${w}×${h}px, ${(blob.size / 1024).toFixed(0)} KB in ${((performance.now() - t0) / 1000).toFixed(1)}s. ${note || ''}`;
      window.__lastExport = { w, h, size: blob.size, type: blob.type };
    } catch (e) {
      console.error(e);
      $('x-status').textContent = 'Export failed: ' + (e?.message || e);
    } finally {
      $('x-go').disabled = false;
    }
  };
}
