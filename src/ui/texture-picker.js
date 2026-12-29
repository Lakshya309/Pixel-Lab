// Control for the `texture` param type: swatch grid + extract-from-photo buttons.
import { listTextures, textureThumb, removeTexture } from '../textures/store.js';
import { openTextureLab } from './texture-lab.js';
import { importTextureFiles, pickTextureFiles } from '../textures/auto.js';

export function texturePicker(value, onPick, { toast, currentImage, mode = 'surface' }) {
  const wrap = document.createElement('div');
  wrap.className = 'tex-pick';
  const all = listTextures();
  const current = all.some((t) => t.id === value) ? value : 'builtin:paper';

  const bar = document.createElement('div');
  bar.className = 'font-bar';
  const file = document.createElement('input');
  file.type = 'file'; file.accept = 'image/png,image/jpeg,image/webp'; file.hidden = true;
  const button = (label, title, fn) => {
    const b = document.createElement('button');
    b.className = 'btn'; b.textContent = label; b.title = title; b.onclick = fn;
    bar.append(b);
    return b;
  };
  const lab = (bitmap, name, done) => openTextureLab({
    modal: document.getElementById('modal'), toast, bitmap, name, mode, onSave: (id) => { done?.(); onPick(id); },
  });
  button('Add images', 'Add texture or pattern images: they are analysed and get the best settings automatically', () => pickTextureFiles(toast)).classList.add('primary');
  button('From photo', 'Extract a texture by hand: choose the area and settings', () => file.click());
  button('From this image', 'Extract a texture from the image you are editing', () => {
    const img = currentImage();
    if (!img) return toast('Load an image first.', true);
    lab(img, 'From image');
  });
  file.onchange = async () => {
    const f = file.files[0];
    file.value = '';
    if (!f) return;
    try {
      const bmp = await createImageBitmap(f);
      lab(bmp, f.name.replace(/\.[^.]+$/, ''), () => bmp.close());
    } catch { toast('Could not open ' + f.name, true); }
  };

  const grid = document.createElement('div');
  grid.className = 'tex-grid';
  for (const t of all) {
    const cell = document.createElement('div');
    cell.className = 'tex-cell';
    const b = document.createElement('button');
    b.className = 'tex-sw' + (t.id === current ? ' sel' : '');
    b.style.backgroundImage = `url(${textureThumb(t.id)})`;
    b.title = t.name;
    b.setAttribute('aria-label', t.name);
    b.setAttribute('aria-pressed', String(t.id === current));
    b.onclick = () => onPick(t.id, t.auto);
    cell.append(b);
    if (t.user) {
      const del = document.createElement('button');
      del.className = 'tex-del'; del.textContent = '✕'; del.title = 'Delete this texture';
      del.onclick = () => { if (confirm(`Delete the texture "${t.name}"? This cannot be undone.`)) removeTexture(t.id); };
      cell.append(del);
    }
    grid.append(cell);
  }
  const name = document.createElement('small');
  name.className = 'tex-name';
  name.textContent = all.find((t) => t.id === current)?.name || '';
  wrap.addEventListener('dragover', (e) => { e.preventDefault(); e.stopPropagation(); wrap.classList.add('over'); });
  wrap.addEventListener('dragleave', () => wrap.classList.remove('over'));
  wrap.addEventListener('drop', (e) => {
    e.preventDefault(); e.stopPropagation(); wrap.classList.remove('over');
    importTextureFiles([...e.dataTransfer.files].filter((f) => /^image\//.test(f.type)), toast);
  });
  wrap.append(bar, grid, name, file);
  return wrap;
}
