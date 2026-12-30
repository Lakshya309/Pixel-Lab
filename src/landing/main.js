import { createHero } from './hero-gl.js';
import { GROUPS } from './groups.js';
import { giveHandoff } from '../handoff.js';

const $ = (id) => document.getElementById(id);
const BASE = import.meta.env.BASE_URL;
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x) => 1 - (1 - x) ** 3;
root.classList.add('js');

// ---- hero ----------------------------------------------------------------
// Left to right across the photo: [shader effect, editor effect, name]
const STRIPS = [
  [0, 'glass-wavy', 'Wavy Glass'], [1, 'dither-bayer', 'Dither'], [2, 'halftone-classic', 'Halftone'], [3, 'ascii', 'ASCII Art'],
  [4, 'grad-tri', 'Gradient Map'], [5, 'glass-fluted', 'Fluted Glass'], [6, 'halftone-line', 'Line Halftone'], [7, 'dist-mosaic', 'Mosaic'],
  [8, 'halftone-cmyk', 'CMYK'], [9, 'glitch-vhs', 'Glitch'], [10, 'glass-blocks', 'Glass Blocks'], [11, 'tex-riso', 'Risograph'],
];
const canvas = $('gl'), nav = $('strips'), hero = $('hero'), pin = hero.querySelector('.pin');
const narrow = matchMedia('(max-width: 760px)');
let strips = [], links = [], weights = [], own = false, hovered = -1;
const pointer = [innerWidth / 2, 0];

const href = (id) => `app.html?effect=${id}${own ? '&own' : ''}`;
function layStrips() {
  strips = narrow.matches ? STRIPS.filter((_, i) => i % 2) : STRIPS; // 6 strips on a phone
  weights = strips.map(() => 1);
  hovered = -1;
  $('h-n').textContent = narrow.matches ? 'six' : 'twelve';
  nav.innerHTML = '';
  links = strips.map(([, id, name], i) => {
    const a = document.createElement('a');
    a.href = href(id);
    a.setAttribute('aria-label', `Open ${name} in the editor`);
    a.innerHTML = `<span>${name}</span>`;
    const on = () => { hovered = i; wake(); }, off = () => { if (hovered === i) hovered = -1; wake(); };
    a.addEventListener('pointerenter', on); a.addEventListener('pointerleave', off);
    a.addEventListener('focus', on); a.addEventListener('blur', off);
    nav.append(a);
    return a;
  });
}
layStrips();
narrow.addEventListener('change', () => { layStrips(); wake(); });

const gl = createHero(canvas, 12);
if (!gl) canvas.hidden = true;

let started = 0, raf = 0, visible = true;
const heroProgress = () => clamp(scrollY / Math.max(1, hero.offsetHeight - innerHeight));

function frame(now) {
  raf = 0;
  const n = strips.length, p = heroProgress();
  let moving = false;
  // the strip you point at opens up, the others give way
  const goal = strips.map((_, i) => (hovered < 0 ? 1 : i === hovered ? 2.6 : 1));
  weights = weights.map((w, i) => { const d = goal[i] - w; if (Math.abs(d) > 0.002) moving = true; return calm ? goal[i] : w + d * 0.14; });
  const sum = weights.reduce((a, b) => a + b, 0);
  nav.style.gridTemplateColumns = weights.map((w) => `minmax(0, ${w.toFixed(3)}fr)`).join(' ');
  const edges = [0]; let x = 0;
  for (const w of weights) { x += (w / sum) * canvas.clientWidth; edges.push(x); }
  // on: one after another at load. off: one after another as you scroll, from the tail to the nose
  const age = calm ? 99 : (now - started) / 1000 - 0.35;
  const on = strips.map((_, i) => {
    const up = ease(clamp((age - i * 0.09) / 0.75));
    const down = clamp((p - 0.08 - ((n - 1 - i) / n) * 0.55) / 0.12);
    links[i].classList.toggle('off', down > 0.6);
    return up * (1 - down);
  });
  nav.classList.toggle('done', p > 0.7);
  gl?.draw({ edges, on, effects: strips.map((s) => s[0]), time: calm ? 0 : now / 1000, pointer });

  const out = clamp((p - 0.42) / 0.16), back = clamp((p - 0.68) / 0.14);
  const A = $('copy-on'), B = $('copy-off');
  A.style.opacity = 1 - out; A.style.transform = `translateY(${-out * 40}px)`; A.style.visibility = out >= 1 ? 'hidden' : '';
  B.style.opacity = back; B.style.transform = `translateY(${(1 - back) * 40}px)`; B.style.visibility = back > 0 ? 'visible' : 'hidden';
  B.setAttribute('aria-hidden', String(back === 0));
  if (visible && (!calm || moving)) wake();
}
function wake() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); }
new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(pin);
document.addEventListener('visibilitychange', wake);
addEventListener('resize', wake);
pin.addEventListener('pointermove', (e) => { pointer[0] = e.clientX; pointer[1] = e.clientY; wake(); });

const photo = hero.querySelector('.hero-photo');
const ready = () => {
  gl?.setPhoto(photo, photo.naturalWidth, photo.naturalHeight, [narrow.matches ? 0.22 : 0.5, 0.4]);
  started = performance.now();
  root.classList.add('go');
  wake();
};
photo.complete && photo.naturalWidth ? ready() : photo.addEventListener('load', ready, { once: true });
photo.addEventListener('error', () => root.classList.add('go'), { once: true });

// your own photo, in all twelve strips
async function useOwn(file) {
  if (!file || !/^image\/(png|jpe?g|webp)$/.test(file.type)) return;
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { return; }
  const k = Math.min(1, 2048 / Math.max(bmp.width, bmp.height));
  const small = k < 1 ? await createImageBitmap(bmp, { resizeWidth: Math.round(bmp.width * k), resizeHeight: Math.round(bmp.height * k), resizeQuality: 'high' }) : bmp;
  gl?.setPhoto(small, small.width, small.height, [0.5, 0.4]);
  URL.revokeObjectURL(photo.src);
  photo.src = URL.createObjectURL(file);
  photo.alt = 'Your photo';
  $('h-a').textContent = 'Your photo is wearing';
  $('own').textContent = 'Try another photo';
  try { await giveHandoff(file); own = true; links.forEach((a, i) => (a.href = href(strips[i][1]))); } catch (e) { console.warn('Could not keep the photo for the editor', e); }
  scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
  started = performance.now();
  wake();
}
$('own').onclick = () => $('file').click();
$('file').onchange = (e) => { useOwn(e.target.files[0]); e.target.value = ''; };
const note = $('drop-note');
addEventListener('dragover', (e) => { e.preventDefault(); note.hidden = !e.dataTransfer?.types.includes('Files'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) note.hidden = true; });
addEventListener('drop', (e) => { e.preventDefault(); note.hidden = true; useOwn(e.dataTransfer?.files[0]); });

// ---- jobs ------------------------------------------------------------------
const jobs = GROUPS.map((g) => {
  const sec = document.createElement('section');
  sec.className = 'grid job';
  sec.innerHTML = `<div class="left"><h2>${g.title}</h2><p class="words">${g.text}</p></div>
    <figure><a class="wipe"><img class="before" alt="" loading="lazy" /><img class="after" alt="" loading="lazy" /><i></i></a>
    <figcaption><b></b><a class="link">Use this effect</a></figcaption></figure>
    <ul class="tiles">${g.items.map(([id, name], i) => `<li style="--i:${i}"><button type="button" aria-label="Show ${name}" title="${name}"><img src="${BASE}covers/${id}.webp" alt="" loading="lazy" /></button></li>`).join('')}</ul>`;
  const q = (s) => sec.querySelector(s), buttons = [...sec.querySelectorAll('.tiles button')];
  const job = { sec, wipe: q('.wipe'), shown: 0, target: 0 };
  const show = (i, sweep = true) => {
    const [id, name, src] = g.items[i];
    q('.before').src = `${BASE}covers/photos/${src}.webp`;
    q('.after').src = `${BASE}covers/${id}-lg.webp`;
    q('.after').alt = `${name} applied to a photo`;
    q('b').textContent = name;
    q('.wipe').href = q('figcaption .link').href = `app.html?effect=${id}`;
    q('.wipe').setAttribute('aria-label', `Open ${name} in the editor`);
    buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    if (sweep && !calm) { job.shown = 0; move(); }
  };
  buttons.forEach((b, i) => (b.onclick = () => show(i)));
  show(0, false);
  $('jobs').append(sec);
  return job;
});

// the effect wipes across the photo as the section comes up the screen; pointing at it moves the edge by hand
let jraf = 0;
function moveJobs() {
  jraf = 0;
  let again = false;
  for (const j of jobs) {
    const r = j.wipe.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) continue;
    const auto = clamp((innerHeight * 0.88 - r.top) / (innerHeight * 0.62)) * 100;
    j.target = j.hand ?? (calm ? 100 : auto);
    const d = j.target - j.shown;
    j.shown = calm || Math.abs(d) < 0.1 ? j.target : j.shown + d * 0.16;
    if (j.shown !== j.target) again = true;
    j.wipe.style.setProperty('--w', j.shown.toFixed(2) + '%');
  }
  if (again) move();
}
function move() { jraf ||= requestAnimationFrame(moveJobs); }
for (const j of jobs) {
  j.wipe.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; const r = j.wipe.getBoundingClientRect(); j.hand = clamp((e.clientX - r.left) / r.width) * 100; move(); });
  j.wipe.addEventListener('pointerleave', () => { j.hand = undefined; move(); });
}
addEventListener('scroll', () => { wake(); move(); }, { passive: true });
addEventListener('resize', move);
move();
const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { threshold: 0.2 });
jobs.forEach((j) => seen.observe(j.sec));
