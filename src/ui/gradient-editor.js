// Gradient stop editor: draggable stops on a preview bar, click the bar to add, 2-8 stops,
// numeric position + colour for the selected stop.
import { colorPicker } from './color-picker.js';
import { hex2rgb, rgb2hex } from '../effects/helpers.js';

const MIN = 2, MAX = 8;

const css = (stops) => `linear-gradient(90deg, ${[...stops].sort((a, b) => a.pos - b.pos).map((s) => `${s.color} ${(s.pos * 100).toFixed(1)}%`).join(', ')})`;

function sampleAt(stops, t) {
  const st = [...stops].sort((a, b) => a.pos - b.pos);
  if (t <= st[0].pos) return st[0].color;
  for (let i = 0; i < st.length - 1; i++) {
    if (t <= st[i + 1].pos) {
      const k = (t - st[i].pos) / Math.max(1e-5, st[i + 1].pos - st[i].pos);
      const a = hex2rgb(st[i].color), b = hex2rgb(st[i + 1].color);
      return rgb2hex(...a.map((c, j) => c + (b[j] - c) * k));
    }
  }
  return st[st.length - 1].color;
}

/** onInput(stops) live while dragging, onCommit(stops) when finished. `stops` is mutated copy-on-write. */
export function gradientEditor(initial, onInput, onCommit) {
  let stops = structuredClone(initial);
  let sel = 0;
  const root = document.createElement('div');
  root.className = 'grad';
  const bar = document.createElement('div');
  bar.className = 'grad-bar';
  const edit = document.createElement('div');
  edit.className = 'grad-edit';
  root.append(bar, edit);

  const emitLive = () => onInput(structuredClone(stops));
  const emitFinal = () => onCommit(structuredClone(stops));

  function draw() {
    bar.style.background = css(stops);
    bar.innerHTML = '';
    stops.forEach((s, i) => {
      const h = document.createElement('div');
      h.className = 'grad-stop' + (i === sel ? ' sel' : '');
      h.style.left = s.pos * 100 + '%';
      h.style.setProperty('--c', s.color);
      h.innerHTML = '<b></b>';
      h.title = `Stop ${i + 1} · drag to move`;
      h.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        sel = i;
        h.setPointerCapture(e.pointerId);
        const rect = bar.getBoundingClientRect();
        let moved = false;
        const move = (ev) => {
          moved = true;
          s.pos = Math.min(1, Math.max(0, +(((ev.clientX - rect.left) / rect.width)).toFixed(3)));
          h.style.left = s.pos * 100 + '%';
          bar.style.background = css(stops);
          posInput.value = s.pos.toFixed(2);
          emitLive();
        };
        const up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); if (moved) emitFinal(); drawEdit(); draw(); };
        h.addEventListener('pointermove', move);
        h.addEventListener('pointerup', up);
        drawEdit();
        bar.querySelectorAll('.grad-stop').forEach((n, k) => n.classList.toggle('sel', k === i));
      });
      bar.appendChild(h);
    });
  }

  let posInput;
  function drawEdit() {
    edit.innerHTML = '';
    const s = stops[sel];
    const cp = colorPicker(s.color, (v) => { s.color = v; draw(); emitLive(); }, () => emitFinal());
    posInput = document.createElement('input');
    posInput.type = 'number'; posInput.className = 'num'; posInput.min = 0; posInput.max = 1; posInput.step = 0.01;
    posInput.value = s.pos.toFixed(2);
    posInput.title = 'Stop position (0-1)';
    posInput.addEventListener('change', () => {
      s.pos = Math.min(1, Math.max(0, parseFloat(posInput.value) || 0));
      draw(); emitLive(); emitFinal();
    });
    const del = document.createElement('button');
    del.className = 'btn ghost'; del.textContent = '−'; del.title = 'Remove stop (min 2)';
    del.disabled = stops.length <= MIN;
    del.addEventListener('click', () => { stops.splice(sel, 1); sel = Math.max(0, sel - 1); draw(); drawEdit(); emitLive(); emitFinal(); });
    const add = document.createElement('button');
    add.className = 'btn ghost'; add.textContent = '+'; add.title = 'Add stop (max 8)';
    add.disabled = stops.length >= MAX;
    add.addEventListener('click', () => {
      const sorted = [...stops].sort((a, b) => a.pos - b.pos);
      // insert in the widest gap
      let bi = 0, bg = -1;
      for (let i = 0; i < sorted.length - 1; i++) { const g = sorted[i + 1].pos - sorted[i].pos; if (g > bg) { bg = g; bi = i; } }
      const pos = +((sorted[bi].pos + sorted[bi + 1].pos) / 2).toFixed(3);
      stops.push({ pos, color: sampleAt(stops, pos) });
      sel = stops.length - 1;
      draw(); drawEdit(); emitLive(); emitFinal();
    });
    edit.append(cp, posInput, del, add);
  }

  bar.addEventListener('pointerdown', (e) => {
    if (e.target !== bar || stops.length >= MAX) return;
    const rect = bar.getBoundingClientRect();
    const pos = +Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)).toFixed(3);
    stops.push({ pos, color: sampleAt(stops, pos) });
    sel = stops.length - 1;
    draw(); drawEdit(); emitLive(); emitFinal();
  });

  draw();
  drawEdit();
  return root;
}
