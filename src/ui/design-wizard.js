// "Start a design": 1) what are you making, 2) pick a style from live examples, then the canvas opens with
// the style's background and a layout guide. Built for people who have never used a design tool.
import { FORMATS, MOODS, STYLES, zonesFor } from '../design/styles.js';
import { drawExample } from '../design/draw.js';
import { icon } from './icons.js';

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let root = null;
const choice = { format: null, style: null, mood: 'all', q: '' };

/** Open the wizard. onCreate(format, style) builds the canvas; onPhoto() opens a photo instead. */
export function openDesignWizard({ onCreate, onPhoto, startAt = 'format' }) {
  close();
  root = el('div', 'wiz');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Start a design');
  document.body.append(root);
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  window.addEventListener('keydown', onKey);
  root.addEventListener('remove', () => window.removeEventListener('keydown', onKey));
  root._off = () => window.removeEventListener('keydown', onKey);

  const showFormats = () => {
    root.innerHTML = '';
    root.append(header(1));
    const body = el('div', 'wiz-body');
    body.append(el('h2', 'wiz-title', 'What are you making?'), el('p', 'wiz-sub', 'Pick a size. You can change everything later.'));
    const grid = el('div', 'wiz-formats');
    for (const f of FORMATS) {
      const b = el('button', 'wiz-format' + (choice.format?.id === f.id ? ' on' : ''));
      const k = 64 / Math.max(f.w, f.h);
      const shape = el('i');
      shape.style.width = `${Math.round(f.w * k)}px`; shape.style.height = `${Math.round(f.h * k)}px`;
      const box = el('span', 'shape'); box.append(shape);
      b.append(box, el('b', '', esc(f.name)), el('small', '', `${f.w} × ${f.h} · ${esc(f.hint)}`));
      b.onclick = () => { choice.format = f; showStyles(); };
      grid.append(b);
    }
    body.append(grid);
    const alt = el('div', 'wiz-alt');
    const photo = el('button', 'btn ghost', 'I just want to edit a photo');
    photo.onclick = () => { close(); onPhoto?.(); };
    alt.append(photo);
    body.append(alt);
    root.append(body);
  };

  const showStyles = () => {
    const f = choice.format || FORMATS[0];
    choice.format = f;
    root.innerHTML = '';
    root.append(header(2));
    const wrap = el('div', 'wiz-styles');
    const main = el('div', 'wiz-body');
    main.append(el('h2', 'wiz-title', 'Pick a style'), el('p', 'wiz-sub', `How should your ${esc(f.name.toLowerCase())} feel? Every example below is shown at your size.`));
    const bar = el('div', 'wiz-filter');
    const search = el('input'); search.type = 'search'; search.placeholder = 'Search styles, e.g. wedding, gaming, cafe'; search.value = choice.q;
    search.setAttribute('aria-label', 'Search styles');
    const chips = el('div', 'chips');
    for (const [id, label] of MOODS) {
      const c = el('button', 'chip' + (choice.mood === id ? ' on' : ''), esc(label));
      c.setAttribute('aria-pressed', String(choice.mood === id));
      c.onclick = () => { choice.mood = id; chips.querySelectorAll('.chip').forEach((x) => { x.classList.toggle('on', x === c); x.setAttribute('aria-pressed', String(x === c)); }); filter(); };
      chips.append(c);
    }
    bar.append(search, chips);
    main.append(bar);
    const grid = el('div', 'wiz-grid');
    const cards = new Map();
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting || en.target._drawn) continue;
        en.target._drawn = true;
        const s = en.target._style;
        const k = 300 / Math.max(f.w, f.h);
        drawExample(en.target.querySelector('canvas'), s, zonesFor(s, f.w, f.h), Math.round(f.w * k), Math.round(f.h * k));
      }
    }, { root: main, rootMargin: '300px' });
    for (const s of STYLES) {
      const card = el('button', 'wiz-card');
      card._style = s;
      const art = el('span', 'art'); art.append(el('canvas'));
      art.style.aspectRatio = `${f.w} / ${f.h}`;
      card.append(art, el('b', '', esc(s.name)), el('small', '', esc(s.good)));
      card.onclick = () => select(s);
      card.ondblclick = () => create(s);
      grid.append(card); cards.set(s.id, card); io.observe(card);
    }
    main.append(grid);
    const empty = el('p', 'wiz-sub none', 'No style matches. Try another word or pick "All".');
    main.append(empty);

    const side = el('aside', 'wiz-detail');
    const select = (s) => {
      choice.style = s;
      cards.forEach((c, id) => c.classList.toggle('on', id === s.id));
      side.innerHTML = '';
      const big = el('canvas', 'big');
      const k = 640 / Math.max(f.w, f.h);
      drawExample(big, s, zonesFor(s, f.w, f.h), Math.round(f.w * k), Math.round(f.h * k));
      const sw = el('div', 'sw');
      for (const c of s.palette) { const i = el('i'); i.style.background = c; i.title = c; sw.append(i); }
      const fxText = s.fx.length ? s.fx.map((x) => esc(x.label)).join(' · ') : 'None needed, it is clean as it is';
      side.append(
        big, el('h3', '', esc(s.name)), el('p', 'about', esc(s.about)),
        row('Good for', esc(s.good)), row('Colours', ''), sw,
        row('Type', `${esc(s.head.font)} for headlines, ${esc(s.body.font)} for details`),
        row('Background', esc(s.bgTip)),
        row('Finishing touches', fxText),
      );
      const go = el('button', 'btn primary big', 'Use this style');
      go.onclick = () => create(s);
      side.append(go);
      go.focus({ preventScroll: true });
    };
    const filter = () => {
      const q = choice.q.trim().toLowerCase();
      let n = 0;
      for (const s of STYLES) {
        const hay = `${s.name} ${s.about} ${s.good} ${s.moods.join(' ')}`.toLowerCase();
        const show = (choice.mood === 'all' || s.moods.includes(choice.mood)) && (!q || q.split(/\s+/).every((w) => hay.includes(w)));
        cards.get(s.id).hidden = !show;
        if (show) n++;
      }
      empty.hidden = n > 0;
    };
    search.oninput = () => { choice.q = search.value; filter(); };
    filter();
    side.append(el('p', 'wiz-sub', 'Click a style to see it bigger and read what it is good for.'));
    wrap.append(main, side);
    root.append(wrap);
    if (choice.style && cards.has(choice.style.id)) { select(choice.style); cards.get(choice.style.id).scrollIntoView({ block: 'center' }); }
  };

  const create = (s) => { close(); onCreate(choice.format, s); };
  const row = (k, v) => { const r = el('div', 'kv'); r.append(el('b', '', k), el('span', '', v)); return r; };

  function header(step) {
    const h = el('div', 'wiz-head');
    const steps = el('ol', 'wiz-steps');
    [['1', 'What are you making'], ['2', 'Pick a style'], ['3', 'Add your photos & words']].forEach(([n, t], i) => {
      const li = el('li', i + 1 === step ? 'on' : i + 1 < step ? 'done' : '', `<span>${n}</span>${t}`);
      if (i + 1 < step) { li.style.cursor = 'pointer'; li.onclick = showFormats; }
      steps.append(li);
    });
    const x = el('button', 'icon-btn', icon('close'));
    x.setAttribute('aria-label', 'Close'); x.title = 'Close (Esc)'; x.onclick = close;
    h.append(el('b', 'wiz-brand', 'Start a design'), steps, x);
    return h;
  }

  if (startAt === 'style' && choice.format) showStyles(); else showFormats();
}

/** Remember the format so "Change style" can jump straight to the styles. */
export const rememberFormat = (f) => { choice.format = f; };

function close() {
  if (!root) return;
  root._off?.();
  root.remove();
  root = null;
}
