// "Extract texture" playground. Two ways to make a texture from a photo:
//  surface - the grain / cracks / weave of a surface
//  color   - a design (lace, ornament, pattern) picked out by colour range
import { extractTexture, extractMask, saveTexture } from '../textures/store.js';

const hex = (r, g, b) => '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('');

export async function openTextureLab({ modal, toast, bitmap, name = '', onSave, mode = 'surface', preset = {} }) {
  const dlg = document.createElement('div');
  dlg.className = 'dlg lab';
  dlg.innerHTML = `
    <h3>Make a texture</h3>
    <div class="f"><span>Method</span><select id="l-mode"><option value="color">Color range (lace, patterns, ornament)</option><option value="surface">Surface detail (grain, cracks, weave)</option></select></div>
    <p class="lab-hint" id="l-hint"></p>
    <div class="lab-grid">
      <div><canvas id="l-src"></canvas></div>
      <div><canvas id="l-out" width="320" height="320"></canvas><small>Tiled 2 × 2 preview</small></div>
    </div>
    <div class="f"><span>Area size</span><input id="l-size" type="range" min="0.1" max="1" step="0.01" value="1" /></div>
    <div class="surf">
      <div class="f"><span>Detail size</span><input id="l-detail" type="range" min="2" max="120" step="1" value="24" /></div>
      <div class="f"><span>Strength</span><input id="l-gain" type="range" min="0.3" max="2.5" step="0.05" value="1" /></div>
    </div>
    <div class="col">
      <div class="f"><span>Picked</span><div class="l-picked"><span id="l-swatches"></span><button class="btn" id="l-clear" type="button">Clear</button></div></div>
      <div class="f"><span>Select</span><select id="l-select"><option value="0">Picked colours</option><option value="1">Highlights</option><option value="2">Midtones</option><option value="3">Shadows</option></select></div>
      <div class="f"><span>Fuzziness</span><input id="l-fuzz" type="range" min="1" max="200" step="1" value="60" /></div>
      <div class="f"><span>Invert</span><label class="switch"><input id="l-invert" type="checkbox" /><i></i></label></div>
    </div>
    <div class="f"><span>Seamless</span><label class="switch"><input id="l-seam" type="checkbox" checked /><i></i></label></div>
    <div class="f"><span>Name</span><input id="l-name" type="text" maxlength="40" /></div>
    <div class="btns"><button class="btn" id="l-cancel">Cancel</button><button class="btn primary" id="l-save">Save texture</button></div>`;
  modal.innerHTML = '';
  modal.append(dlg);
  modal.hidden = false;
  const $ = (id) => dlg.querySelector('#' + id);
  $('l-name').value = name.slice(0, 40);
  $('l-mode').value = mode;
  if (preset.fuzz) $('l-fuzz').value = preset.fuzz;
  if (preset.select != null) $('l-select').value = String(preset.select);
  $('l-invert').checked = !!preset.invert;

  const src = $('l-src'), out = $('l-out');
  const k = Math.min(1, 320 / Math.max(bitmap.width, bitmap.height));
  src.width = Math.round(bitmap.width * k);
  src.height = Math.round(bitmap.height * k);
  const sg = src.getContext('2d'), og = out.getContext('2d');
  // an unshaded copy to sample colours from
  const probe = new OffscreenCanvas(src.width, src.height).getContext('2d', { willReadFrequently: true });
  probe.drawImage(bitmap, 0, 0, src.width, src.height);
  const short = Math.min(bitmap.width, bitmap.height);
  let cx = bitmap.width / 2, cy = bitmap.height / 2;
  let colors = [...(preset.colors || [])];

  const isColor = () => $('l-mode').value === 'color';
  const region = () => {
    const size = Math.max(8, short * +$('l-size').value);
    return {
      size,
      x: Math.min(bitmap.width - size, Math.max(0, cx - size / 2)),
      y: Math.min(bitmap.height - size, Math.max(0, cy - size / 2)),
    };
  };
  const build = (size) => (isColor()
    ? extractMask(bitmap, region(), { colors, fuzz: +$('l-fuzz').value, select: +$('l-select').value, invert: $('l-invert').checked, mirror: $('l-seam').checked }, size)
    : extractTexture(bitmap, region(), { detail: +$('l-detail').value, gain: +$('l-gain').value, seamless: $('l-seam').checked }, size));

  let queued = false;
  const draw = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const r = region();
      sg.drawImage(bitmap, 0, 0, src.width, src.height);
      sg.fillStyle = 'rgba(0,0,0,0.45)';
      sg.fillRect(0, 0, src.width, src.height);
      sg.drawImage(bitmap, r.x, r.y, r.size, r.size, r.x * k, r.y * k, r.size * k, r.size * k);
      sg.strokeStyle = '#3e4b8e'; sg.lineWidth = 2;
      sg.strokeRect(r.x * k, r.y * k, r.size * k, r.size * k);
      const t = build(320);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) og.drawImage(t, i * 160, j * 160, 160, 160);
    });
  };

  const sync = () => {
    const color = isColor();
    dlg.querySelector('.col').hidden = !color;
    dlg.querySelector('.surf').hidden = color;
    $('l-hint').textContent = color
      ? 'Click the colours that make up your design (up to 6). Drag to move the box. White in the preview is the design.'
      : 'Drag the box over the surface you want.';
    const sw = $('l-swatches');
    sw.innerHTML = '';
    colors.forEach((c) => { const i = document.createElement('i'); i.style.background = c; i.title = c; sw.append(i); });
    if (!colors.length) sw.textContent = 'none yet ';
    draw();
  };

  const at = (e) => {
    const b = src.getBoundingClientRect();
    return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height];
  };
  let start = null, dragged = false;
  const move = (e) => { const [u, v] = at(e); cx = u * bitmap.width; cy = v * bitmap.height; draw(); };
  src.addEventListener('pointerdown', (e) => { src.setPointerCapture(e.pointerId); start = [e.clientX, e.clientY]; dragged = false; if (!isColor()) move(e); });
  src.addEventListener('pointermove', (e) => {
    if (!start || !(e.buttons & 1)) return;
    if (Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 4) dragged = true;
    if (dragged || !isColor()) move(e);
  });
  src.addEventListener('pointerup', (e) => {
    if (start && !dragged && isColor()) {
      const [u, v] = at(e);
      const p = probe.getImageData(Math.min(src.width - 1, Math.max(0, u * src.width)), Math.min(src.height - 1, Math.max(0, v * src.height)), 1, 1).data;
      colors = [...colors, hex(p[0], p[1], p[2])].slice(-6);
      $('l-select').value = '0';
      sync();
    }
    start = null;
  });
  $('l-clear').onclick = () => { colors = []; sync(); };
  $('l-mode').onchange = sync;
  for (const id of ['l-size', 'l-detail', 'l-gain', 'l-seam', 'l-fuzz', 'l-select', 'l-invert']) $(id).addEventListener('input', draw);

  const close = () => { modal.hidden = true; modal.innerHTML = ''; };
  modal.onclick = (e) => { if (e.target === modal) close(); };
  $('l-cancel').onclick = close;
  $('l-save').onclick = async () => {
    if (isColor() && +$('l-select').value === 0 && !colors.length) return toast('Click at least one colour in the picture first.', true);
    $('l-save').disabled = true;
    const canvas = build(1024);
    const { id, persisted } = await saveTexture($('l-name').value, canvas);
    close();
    toast(persisted ? 'Texture saved to your library' : 'Texture added for this session only (browser storage unavailable)', !persisted);
    onSave?.(id);
  };
  sync();
}
