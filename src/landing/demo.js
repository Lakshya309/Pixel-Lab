// The editor on the front page is the real one, in a frame. This file asks it to make a few edits by dragging its own
// sliders, until the visitor touches it.
import { LOOKS, SIMPLE_LOOKS } from './looks.js';
import { giveHandoff } from '../handoff.js';
import { createLettering } from './lettering.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

let run = 0; // each edit gets a number; a newer one stops the older

export function startDemo() {
  const frame = document.createElement('iframe');
  frame.title = 'Pixel Lab editor';
  frame.allow = 'fullscreen; clipboard-read; clipboard-write';
  frame.src = 'app.html?embed' + (new URLSearchParams(location.search).get('engine') === 'canvas' ? '&engine=canvas' : ''); // ?engine=canvas shows the version without WebGPU
  let letters = () => {}, lab = null, looks = [], now = 0, touched = false, edited = false, queued = null, own = null;

  const say = (t) => { $('note').textContent = t; $('note').hidden = !t; };

  async function play(i) {
    const me = ++run, look = looks[i], doc = frame.contentDocument;
    now = i;
    [...$('names').children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    lab.fx.replaceStack(look.stack);
    const type = look.stack[0].type;
    if (!look.move || calm) { letters(type, 1); return true; }
    const [key, from, to] = look.move;
    const at = (x) => {
      const slider = doc.querySelector(`#controls input[type="range"][data-key="${key}"]`);
      if (!slider) return false;
      slider.value = x;
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      letters(type, (x - from) / (to - from));
      return true;
    };
    at(from);
    await wait(350);
    const t0 = performance.now();
    return new Promise((done) => {
      const step = (time) => {
        if (me !== run) return done(false);
        const t = Math.min(1, Math.max(0, (time - t0) / 1500));
        if (!at(from + (to - from) * ease(t))) return done(false);
        t < 1 ? requestAnimationFrame(step) : done(true);
      };
      requestAnimationFrame(step);
    });
  }

  // each edit once, then back to the first one, and it stays there
  async function tour() {
    for (const i of [...looks.keys(), 0]) {
      while (document.hidden || !onScreen) await wait(400);
      if (touched || !await play(i)) return;
      await wait(2100);
      if (touched) return;
    }
  }
  let onScreen = true;
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }, { threshold: 0.3 }).observe($('frame'));

  const stop = () => {
    if (touched) return;
    touched = true; run++;
  };

  async function open(file) {
    if (!lab) { queued = file; return say('Opening your photo…'); }
    if (!/^image\//.test(file.type)) return say('That file is not a picture. Try a JPG, PNG or WebP.');
    stop(); run++;
    say('');
    own = file;
    await lab.openFiles([file], { replace: true });
    if (!edited) play(looks[now].stack[0].type.startsWith('tx-') ? 0 : now); // our demo word does not belong on their photo
    if (matchMedia('(max-width: 760px)').matches) $('try').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
  }

  addEventListener('message', async (e) => {
    if (e.source !== frame.contentWindow || e.origin !== location.origin || e.data !== 'pixellab-ready') return;
    lab = frame.contentWindow.__pixellab;
    looks = lab.engine.kind === 'webgpu' ? LOOKS : SIMPLE_LOOKS;
    looks.forEach((l, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = l.name; b.setAttribute('aria-pressed', 'false');
      b.onclick = () => { stop(); play(i); };
      $('names').append(b);
    });
    for (const type of ['pointerdown', 'keydown']) frame.contentWindow.addEventListener(type, () => {
      stop();
      edited = true;
      [...$('names').children].forEach((b) => b.setAttribute('aria-pressed', 'false'));
    }, { capture: true });
    $('try').classList.add('live');
    letters = await createLettering($('line'), lab, frame).catch(() => () => {});
    // the visitor's own hand on that slider moves the headline too
    frame.contentDocument.addEventListener('input', (ev) => {
      const { move, stack } = looks[now], el = ev.target;
      if (!ev.isTrusted || !move || el.dataset?.key !== move[0] || lab.state.stack.at(-1)?.type !== stack[0].type) return;
      letters(stack[0].type, Math.min(1.6, Math.max(0, (el.value - move[1]) / (move[2] - move[1]))));
    });
    if (queued) open(queued); else if (calm) play(0); else wait(500).then(tour);
  });
  $('frame').append(frame);

  // a photo dropped anywhere on the page, or picked with the button, opens in the editor above
  $('pick').onclick = () => $('file').click();
  $('file').onchange = (e) => { if (e.target.files[0]) open(e.target.files[0]); e.target.value = ''; };
  const files = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  addEventListener('dragover', (e) => { if (files(e)) { e.preventDefault(); $('try').classList.add('over'); } });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('try').classList.remove('over'); });
  addEventListener('drop', (e) => { if (!files(e)) return; e.preventDefault(); $('try').classList.remove('over'); if (e.dataTransfer.files[0]) open(e.dataTransfer.files[0]); });

  // on a phone the frame shows only the picture and its settings, so this opens the whole editor with the same photo and effect
  const carry = async () => {
    const fx = lab?.state.stack.at(-1), q = new URLSearchParams();
    if (fx) {
      q.set('effect', fx.type);
      for (const [k, v] of Object.entries(fx.params)) if (['number', 'string'].includes(typeof v) && v !== '') q.set(k, v);
      if (own) { await giveHandoff(own); q.set('own', ''); }
    }
    location.href = 'app.html?' + q;
  };
  $('carry').onclick = carry;

  // the same editor with the work still in it, filling the screen; where the browser refuses or never answers, the full editor opens instead
  $('full').onclick = async () => {
    stop();
    try { await Promise.race([frame.requestFullscreen(), wait(1500)]); } catch { /* refused */ }
    if (document.fullscreenElement !== frame) carry();
  };
  document.addEventListener('fullscreenchange', () => frame.contentDocument.documentElement.classList.toggle('embed', document.fullscreenElement !== frame));
}
