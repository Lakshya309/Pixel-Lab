import { startDemo } from './demo.js';
import { GROUPS } from './groups.js';

const $ = (id) => document.getElementById(id);
const BASE = import.meta.env.BASE_URL;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
requestAnimationFrame(() => document.documentElement.classList.add('go'));
startDemo();

// ---- what it does: one picture, five jobs -----------------------------------
const wipe = $('wipe');
let job = 0, shown = 0, hand, raf = 0;

function show(i) {
  const [id, name, src] = GROUPS[job].items[i];
  wipe.querySelector('.before').src = `${BASE}covers/photos/${src}.webp`;
  const after = wipe.querySelector('.after');
  after.src = `${BASE}covers/${id}-lg.webp`;
  after.alt = `${name} applied to a photo`;
  $('wipe-name').textContent = name;
  wipe.href = $('wipe-link').href = `app.html?effect=${id}`;
  wipe.setAttribute('aria-label', `Open ${name} in the editor`);
  [...$('tiles').querySelectorAll('button')].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
  if (!calm) shown = 0;
  move();
}
function choose(n) {
  job = n;
  [...$('picks').children].forEach((d, k) => { d.classList.toggle('on', k === n); d.querySelector('button').setAttribute('aria-expanded', String(k === n)); });
  $('tiles').replaceChildren(...GROUPS[n].items.map(([id, name], i) => {
    const li = document.createElement('li');
    li.innerHTML = `<button type="button" aria-label="Show ${name}" title="${name}"><img src="${BASE}covers/${id}.webp" alt="" /></button>`;
    li.firstChild.onclick = () => show(i);
    return li;
  }));
  show(0);
}
GROUPS.forEach((g, n) => {
  const d = document.createElement('div');
  d.innerHTML = `<h2><button type="button">${g.title}</button></h2><div class="fold"><p>${g.text}</p></div>`;
  d.querySelector('button').onclick = () => choose(n);
  $('picks').append(d);
});
choose(0);

// the effect wipes across as the picture comes up the screen; pointing at it moves the edge by hand
function step() {
  raf = 0;
  const r = wipe.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) return;
  const target = hand ?? (calm ? 100 : clamp((innerHeight * 0.9 - r.top) / (innerHeight * 0.55)) * 100);
  const d = target - shown;
  shown = calm || Math.abs(d) < 0.1 ? target : shown + d * 0.13;
  wipe.style.setProperty('--w', shown.toFixed(2) + '%');
  if (shown !== target) move();
}
function move() { raf ||= requestAnimationFrame(step); }
wipe.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; const r = wipe.getBoundingClientRect(); hand = clamp((e.clientX - r.left) / r.width) * 100; move(); });
wipe.addEventListener('pointerleave', () => { hand = undefined; move(); });
addEventListener('scroll', move, { passive: true });
addEventListener('resize', move);

// The two lists below are built as soon as the browser is idle, not on approach, so links into the page land in the right place.
const idle = (fn) => (window.requestIdleCallback || setTimeout)(fn, { timeout: 1500 });

// ---- every effect ------------------------------------------------------------
idle(async () => {
  const { EFFECTS, CATEGORIES } = await import('../effect-registry.js');
  const rows = 4;
  let cat = 'all', open = false;
  const cards = EFFECTS.map((e) => {
    const li = document.createElement('li');
    li.innerHTML = `<a href="app.html?effect=${e.id}"><img src="${BASE}covers/${e.id}.webp" alt="" loading="lazy" width="416" height="312" /><span>${e.name}</span></a>`;
    return { e, li };
  });
  $('covers').replaceChildren(...cards.map((c) => c.li));
  const draw = () => {
    const cols = getComputedStyle($('covers')).gridTemplateColumns.split(' ').length;
    const list = cards.filter((c) => cat === 'all' || c.e.category === cat);
    const max = open ? Infinity : cols * rows;
    cards.forEach((c) => { c.li.hidden = true; });
    list.slice(0, max).forEach((c) => { c.li.hidden = false; });
    $('more').hidden = list.length <= max;
    $('more').textContent = `Show all ${list.length}`;
    [...$('cats').children].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === cat)));
  };
  for (const { id, name } of [{ id: 'all', name: 'All' }, ...CATEGORIES]) {
    const n = id === 'all' ? EFFECTS.length : EFFECTS.filter((e) => e.category === id).length;
    if (!n) continue;
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.cat = id; b.innerHTML = `${name} <small>${n}</small>`;
    b.onclick = () => { cat = id; draw(); };
    $('cats').append(b);
  }
  $('more').onclick = () => { open = true; draw(); };
  addEventListener('resize', draw);
  draw();
});

// ---- designs: drawn by the editor's own style code ----------------------------
idle(async () => {
  const [{ STYLES, STYLE_MAP, FORMAT_MAP, zonesFor }, { drawExample }] = await Promise.all([import('../design/styles.js'), import('../design/draw.js')]);
  $('style-count').textContent = STYLES.length;
  const f = FORMAT_MAP.poster, k = 0.42;
  const picks = [['synthwave', 'rider'], ['swiss', 'stairs'], ['neobrutal', 'icecream'], ['deco', 'dancer'], ['editorial', 'bust'], ['riso', 'rooster'], ['bauhaus', 'zebra'], ['japandi', 'armchair']];
  for (const [id, photo] of picks) {
    const s = STYLE_MAP[id], li = document.createElement('li');
    li.innerHTML = `<a href="app.html?design=${id}"><canvas></canvas><span>${s.name}</span></a>`;
    $('posters').append(li);
    const img = new Image();
    img.src = `${BASE}covers/photos/${photo}.webp`;
    img.decode().catch(() => null).finally(() => drawExample(li.querySelector('canvas'), s, zonesFor(s, f.w, f.h), Math.round(f.w * k), Math.round(f.h * k), img.naturalWidth ? img : null));
  }
});
