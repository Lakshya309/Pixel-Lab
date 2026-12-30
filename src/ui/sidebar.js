// Left sidebar: effect library (search, categories, thumbnails, favourites) and preset manager.
import { state, subscribe, emit, toggleFavorite } from '../state.js';
import { EFFECTS, CATEGORIES } from '../effect-registry.js';
import { addEffect, replaceStack } from '../effect-manager.js';
import { icon } from './icons.js';
import { pickTextureFiles } from '../textures/auto.js';
import { presetItems, applyPreset, savePreset, duplicatePreset, deletePreset } from '../presets.js';

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

const GROUPS = [
  { id: 'all', name: 'All', icon: 'grid' },
  { id: 'text', name: 'Text', icon: 'text', cats: ['text'] },
  { id: 'ascii', name: 'ASCII', icon: 'ascii', cats: ['ascii'] },
  { id: 'texture', name: 'Textures', icon: 'texture', cats: ['texlab', 'texture', 'relief'] },
  { id: 'dots', name: 'Dots', icon: 'dots', cats: ['halftone', 'dither'] },
  { id: 'colour', name: 'Photo', icon: 'color', cats: ['adjust', 'grade', 'gradient'] },
  { id: 'glass', name: 'Glass', icon: 'glass', cats: ['glass'] },
  { id: 'distort', name: 'Distort', icon: 'distort', cats: ['glitch', 'distort'] },
  { id: 'light', name: 'Light', icon: 'light', cats: ['lighting', 'blur', 'stylize'] },
  { id: 'favorites', name: 'Saved', icon: 'star' },
  { id: 'presets', name: 'Presets', icon: 'presets' },
];

export function initSidebar({ search, rail, library }, getPipeline, getEngine, toast) {
  const L = state.library;
  const cardCanvases = new Map();

  function paintThumb(id) {
    const c = cardCanvases.get(id);
    const img = getPipeline()?.thumbs.get(id);
    if (!c || !img) return;
    c.width = img.width; c.height = img.height;
    c.getContext('2d').putImageData(img, 0, 0);
  }

  function renderRail() {
    rail.innerHTML = '';
    for (const g of GROUPS) {
      const b = el('button', g.id === L.group ? 'active' : '', icon(g.icon, 20) + `<span>${g.name}</span>`);
      b.setAttribute('aria-pressed', String(g.id === L.group));
      b.onclick = () => {
        L.group = g.id; L.q = search.value = '';
        rail.querySelectorAll('button').forEach((x) => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', String(x === b)); });
        renderLibrary(); library.scrollTop = 0;
      };
      rail.append(b);
    }
  }

  function card(def) {
    const engine = getEngine();
    const b = el('div', 'fx-card' + (engine?.supports && !engine.supports(def.id, def) ? ' unsupported' : ''));
    b.tabIndex = 0;
    b.title = 'Add ' + def.name;
    b.setAttribute('role', 'button');
    const cv = el('canvas');
    cv.width = 4; cv.height = 3;
    cardCanvases.set(def.id, cv);
    const nm = el('div', 'nm', def.name);
    const star = el('button', 'star' + (state.favorites.has(def.id) ? ' on' : ''), icon('star', 16));
    star.title = state.favorites.has(def.id) ? 'Remove from Saved' : 'Save for later';
    star.setAttribute('aria-label', star.title);
    star.onclick = (e) => { e.stopPropagation(); toggleFavorite(def.id); };
    // the cover shows the effect at its best; pointing at the card shows it on your own picture
    const cover = el('img', 'cover');
    cover.src = import.meta.env.BASE_URL + 'covers/' + def.id + '.webp';
    cover.alt = ''; cover.loading = 'lazy'; cover.decoding = 'async';
    cover.onerror = () => cover.remove();
    b.append(cv, cover, nm, star);
    b.onclick = () => addEffect(def.id);
    b.onkeydown = (e) => { if (e.target === b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); addEffect(def.id); } };
    paintThumb(def.id);
    return b;
  }

  function renderLibrary() {
    library.innerHTML = '';
    cardCanvases.clear();
    const q = L.q.trim().toLowerCase();
    if (L.group === 'presets') return renderPresets();
    const group = GROUPS.find((g) => g.id === L.group) || GROUPS[0];
    let list = EFFECTS;
    if (q) list = list.filter((e) => e.name.toLowerCase().includes(q) || e.category.includes(q)); // search always covers everything
    else if (group.id === 'favorites') list = list.filter((e) => state.favorites.has(e.id));
    else if (group.cats) list = list.filter((e) => group.cats.includes(e.category));
    if (!list.length) {
      library.append(el('div', 'lib-title', q ? 'No matches' : 'Nothing saved yet'), el('div', 'note', q ? 'Try a shorter word.' : 'Point at an effect and press its star to keep it here.'));
      return;
    }
    const groups = q || group.id === 'favorites' ? [{ id: null, name: q ? 'Results' : 'Saved effects' }] : CATEGORIES;
    for (const g of groups) {
      const items = g.id ? list.filter((e) => e.category === g.id) : list;
      if (!items.length) continue;
      const sec = el('div', 'lib-section');
      if (g.name) sec.append(el('div', 'lib-title', g.name));
      const grid = el('div', 'grid');
      items.forEach((d) => grid.append(card(d)));
      if (g.id === 'texlab') {
        const add = el('button', 'btn primary tex-add', 'Add texture images');
        add.title = 'Images are analysed, given the best settings, applied and saved to your textures';
        add.onclick = () => pickTextureFiles(toast);
        sec.append(add);
      }
      sec.append(grid);
      library.append(sec);
    }
  }

  function renderPresets() {
    const save = el('div', 'save-row');
    const inp = el('input'); inp.type = 'text'; inp.placeholder = 'Name this look'; inp.setAttribute('aria-label', 'Preset name'); inp.maxLength = 40;
    const btn = el('button', 'btn', 'Save');
    btn.onclick = () => {
      if (!presetItems().length) return toast('Add at least one effect first. Presets save effects, not pictures.', true);
      savePreset(inp.value);
      toast('Preset saved');
    };
    save.append(inp, btn);
    library.append(save);
    const q = L.q.trim().toLowerCase();
    const mk = (title, list) => {
      if (!list.length) return;
      const sec = el('div', 'lib-section');
      sec.append(el('div', 'lib-title', title));
      for (const p of list) {
        const row = el('div', 'preset');
        const load = el('button', 'load'); load.title = 'Use this preset';
        load.append(p.name, el('small', '', `${p.stack.length} effect${p.stack.length > 1 ? 's' : ''}`));
        load.onclick = () => applyPreset(p.id);
        const tool = (name, title, fn) => { const t = el('button', 'icon-btn', icon(name, 16)); t.title = title; t.setAttribute('aria-label', title); t.onclick = fn; row.append(t); };
        row.append(load);
        tool('copy', 'Duplicate preset', () => duplicatePreset(p.id));
        if (!p.builtin) tool('trash', 'Delete preset', () => deletePreset(p.id));
        sec.append(row);
      }
      library.append(sec);
    };
    const f = state.presets.filter((p) => !q || p.name.toLowerCase().includes(q));
    mk('Yours', f.filter((p) => !p.builtin));
    mk('Ready-made', f.filter((p) => p.builtin));
  }

  search.addEventListener('input', () => { L.q = search.value; renderLibrary(); });
  subscribe('thumb', paintThumb);
  subscribe('favorites', renderLibrary);
  subscribe('presets', () => L.group === 'presets' && renderLibrary());
  renderRail();
  renderLibrary();
  return { refresh: renderLibrary };
}
void emit; void replaceStack;
