// Right sidebar: dynamic controls generated from the selected effect's parameter schema.
import { state, subscribe, selected, emit } from '../state.js';
import { EFFECT_MAP, resolveParams, defaultParams } from '../effect-registry.js';
import { setParam, resetParam, resetEffect, randomizeEffect, addEffect, setField, setClip, isElement, moveEffect, duplicateEffect, removeEffect } from '../effect-manager.js';
import { BLEND_MODES } from '../effects/helpers.js';
import { icon } from './icons.js';
import { history } from '../history.js';
import { getAsset, addAsset, layerName, sizeFor, cropOf, isCropped } from '../layers.js';
import { startCrop } from './crop-tool.js';
import { loadFile } from '../image-loader.js';
import { colorRangePanel } from './color-range.js';
import { samplesOf } from '../effects/select.js';
import { openTextureLab } from './texture-lab.js';
import { colorPicker } from './color-picker.js';
import { gradientEditor } from './gradient-editor.js';
import { fonts, WEB_SAFE, addFontFile, loadSystemFonts, removeFont } from '../text/fonts.js';
import { texturePicker } from './texture-picker.js';
import { toast, currentImage } from '../app.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const fmt = (v, step) => (step < 1 ? (+v).toFixed(step < 0.1 ? 2 : 1) : String(Math.round(v)));

// Settings that matter most stay visible; the rest sit under "More settings".
const TEXT_EXTRA = ['weight', 'italic', 'uppercase', 'thicken', 'spacing', 'lineHeight', 'align', 'x', 'y', 'rotation', 'warpScale', 'seed'];
const MAIN = {
  image: ['asset', 'size', 'rotation', 'corner', 'flipX', 'flipY'],
  'lab-bevel': ['texture', 'tile', 'size', 'depth', 'fill', 'color', 'drop'],
  'lab-emboss': ['texture', 'tile', 'depth', 'strength', 'angle'],
  'lab-overlay': ['texture', 'tile', 'amount', 'mix'],
  'lab-displace': ['texture', 'tile', 'distance'],
  'lab-wear': ['texture', 'tile', 'coverage', 'amount', 'paper'],
  'color-range': ['select', 'samples', 'localized', 'range', 'fuzz', 'invert', 'preview', 'output', 'fill', 'toTexture'],
};
const isMain = (def, p, i) => ((MAIN[def.id] || def.main) ? (MAIN[def.id] || def.main).includes(p.key)
  : def.text ? !TEXT_EXTRA.includes(p.key)
    : def.params.length <= 7 || i < 6);

// Hide settings that do nothing with the current choices.
const WHEN = {
  'color-range': {
    samples: (v) => +v.select === 0, localized: (v) => +v.select === 0, range: (v) => +v.select === 0 && v.localized,
    fuzz: (v) => [0, 7, 8, 9, 10].includes(+v.select), fill: (v) => +v.output === 2,
  },
};
let moreOpen = false;

export function initEffectControls(root) {
  function build() {
    root.innerHTML = '';
    const fx = selected();
    if (!fx) {
      root.append(el('div', 'ctl-empty', '<h3>Settings</h3>Pick an effect on the left. Its settings show up here.'));
      return;
    }
    const def = EFFECT_MAP[fx.type];
    const defaults = defaultParams(def);
    const v = resolveParams(def, fx.params);

    const at = state.stack.indexOf(fx);
    const head = el('div', 'ctl-head', '<h3></h3>');
    head.firstChild.textContent = layerName(fx, def);
    const acts = el('div', 'ctl-actions');
    const act = (name, title, fn, cls = '', off = false) => {
      const b = el('button', 'icon-btn ' + cls, icon(name)); b.title = title; b.setAttribute('aria-label', title); b.onclick = fn; b.disabled = off; acts.append(b);
    };
    act('left', 'Move earlier', () => moveEffect(fx.id, at - 1), '', at === 0);
    act('right', 'Move later', () => moveEffect(fx.id, at + 1), '', at === state.stack.length - 1);
    act('copy', 'Duplicate (Ctrl+D)', () => duplicateEffect(fx.id));
    if (!def.image) act('shuffle', 'Surprise me: random settings', () => randomizeEffect(fx.id));
    act('reset', 'Reset settings', () => resetEffect(fx.id));
    act('trash', 'Remove effect (Delete)', () => removeEffect(fx.id), 'danger');
    head.append(acts);
    root.append(head);

    const body = el('div', 'ctl-body');
    const choice = (label, title) => {
      const row = el('div', 'row-p inline'), sel = el('select');
      sel.title = title; sel.setAttribute('aria-label', label);
      row.append(el('label', '', label), sel); body.append(row);
      return sel;
    };
    // where it applies: the whole image, or only one element earlier in the stack
    const to = choice('Apply to', 'Whole image, or only one text layer, lace design or colour selection before this effect');
    to.append(new Option('Whole image', ''));
    const elements = state.stack.slice(0, at).map((f, n) => ({ f, n })).filter((x) => isElement(x.f.type));
    for (const { f, n } of elements) to.append(new Option(`Only ${layerName(f, EFFECT_MAP[f.type])} (${n + 1})`, f.id));
    if (fx.clip && !elements.some((x) => x.f.id === fx.clip)) to.append(new Option('Move the element before this', fx.clip));
    to.value = fx.clip || '';
    to.onchange = () => setClip(fx.id, to.value);
    const bl = choice('Blend', 'How this effect mixes with what is below it');
    for (const [val, name] of BLEND_MODES) bl.append(new Option(name, val));
    bl.value = fx.blend;
    bl.onchange = () => setField(fx.id, 'blend', +bl.value, true);

    const more = el('details', 'more', `<summary>More settings ${icon('right', 16)}</summary>`);
    more.open = moreOpen;
    more.addEventListener('toggle', () => { if (more.isConnected) moreOpen = more.open; });
    const when = WHEN[def.id] || def.when;
    const refresh = () => { if (when) { const y = root.scrollTop; build(); root.scrollTop = y; } };
    def.params.forEach((p, index) => {
      if (p.type === 'hidden' || (when?.[p.key] && !when[p.key](v))) return;
      const row = el('div', 'row-p');
      const lab = el('label', '', p.label);
      row.append(lab);
      const mark = () => row.classList.toggle('mod', !same(fx.params[p.key] ?? p.def, defaults[p.key]));
      const rst = el('button', 'rst', icon('reset', 14));
      rst.title = 'Reset ' + p.label.toLowerCase(); rst.setAttribute('aria-label', rst.title);
      rst.onclick = () => resetParam(fx.id, p.key);
      lab.append(rst);

      if (p.type === 'range') {
        const rv = el('div', 'rv');
        const num = el('input', 'num');
        num.type = 'number'; num.min = p.min; num.max = p.max; num.step = p.step;
        const unit = el('span', 'unit', p.unit || '');
        const rng = el('input');
        rng.type = 'range'; rng.dataset.key = p.key; rng.min = p.min; rng.max = p.max; rng.step = p.step;
        rng.value = num.value = v[p.key];
        num.value = fmt(v[p.key], p.step);
        rng.addEventListener('input', () => { num.value = fmt(rng.value, p.step); setParam(fx.id, p.key, +rng.value, false); mark(); });
        rng.addEventListener('change', () => setParam(fx.id, p.key, +rng.value, true));
        num.addEventListener('input', () => { const n = parseFloat(num.value); if (!isNaN(n)) { rng.value = n; setParam(fx.id, p.key, n, false); mark(); } });
        num.addEventListener('change', () => {
          let n = parseFloat(num.value);
          if (isNaN(n)) n = p.def;
          n = Math.min(p.max, Math.max(p.min, n));
          rng.value = n; num.value = fmt(n, p.step);
          setParam(fx.id, p.key, n, true); mark();
        });
        num.setAttribute('aria-label', p.label + ' value'); rng.setAttribute('aria-label', p.label);
        rv.append(num, unit);
        row.append(rv, rng);
      } else if (p.type === 'color') {
        row.classList.add('inline');
        const cp = colorPicker(v[p.key], (c) => { setParam(fx.id, p.key, c, false); mark(); }, (c) => setParam(fx.id, p.key, c, true));
        row.append(cp);
        if (p.eyedropper && window.EyeDropper) {
          const pick = el('button', 'btn pick', 'Pick'); pick.title = 'Pick a colour from anywhere on screen';
          pick.onclick = async () => {
            try {
              const { sRGBHex } = await new window.EyeDropper().open();
              const n = +p.key.replace('color', '');
              if (n > +(fx.params.count ?? 1)) setParam(fx.id, 'count', n, false);
              setParam(fx.id, p.key, sRGBHex, true); build();
            } catch { /* cancelled */ }
          };
          row.append(pick);
        }
      } else if (p.type === 'select') {
        row.classList.add('inline');
        const sel = el('select');
        for (const [val, name] of p.options) sel.append(new Option(name, String(val)));
        const cur = p.options.find((o) => String(o[0]) === String(v[p.key]));
        sel.value = String(cur ? cur[0] : p.options[0][0]);
        sel.onchange = () => {
          const o = p.options.find((x) => String(x[0]) === sel.value);
          setParam(fx.id, p.key, o[0], true); mark(); refresh();
        };
        row.append(sel);
      } else if (p.type === 'toggle') {
        const sw = el('label', 'switch');
        const cb = el('input'); cb.type = 'checkbox'; cb.checked = !!v[p.key];
        cb.onchange = () => { setParam(fx.id, p.key, cb.checked, true); mark(); };
        cb.setAttribute('aria-label', p.label);
        sw.append(cb, el('i'));
        row.append(sw);
      } else if (p.type === 'text') {
        row.style.display = 'block';
        const ta = el('textarea');
        ta.rows = 3; ta.value = v[p.key]; ta.spellcheck = false;
        ta.addEventListener('input', () => { setParam(fx.id, p.key, ta.value, false); mark(); });
        ta.addEventListener('change', () => setParam(fx.id, p.key, ta.value, true));
        row.append(ta);
      } else if (p.type === 'font') {
        row.style.display = 'block';
        const sel = el('select');
        const group = (label, list) => {
          if (!list.length) return;
          const og = el('optgroup'); og.label = label;
          list.forEach((n) => og.append(new Option(n, n)));
          sel.append(og);
        };
        group('Your fonts', fonts.uploaded);
        group('Installed fonts (' + fonts.system.length + ')', fonts.system);
        group('Common', WEB_SAFE);
        if (![...sel.options].some((o) => o.value === v[p.key])) sel.insertBefore(new Option(v[p.key], v[p.key]), sel.firstChild);
        sel.value = v[p.key];
        sel.onchange = () => { setParam(fx.id, p.key, sel.value, true); mark(); };
        const bar = el('div', 'font-bar');
        const file = el('input'); file.type = 'file'; file.multiple = true; file.hidden = true;
        file.accept = '.ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2';
        const bAdd = el('button', 'btn', 'Add font file…'); bAdd.title = 'TTF, OTF, WOFF or WOFF2 — also works by dropping font files onto the window';
        bAdd.onclick = () => file.click();
        file.onchange = async () => {
          let last;
          for (const f of file.files) { try { last = await addFontFile(f); } catch (e) { toast(e.message, true); } }
          if (last) { setParam(fx.id, p.key, last, true); emit('fonts'); toast('Added font: ' + last); }
        };
        const bSys = el('button', 'btn', fonts.systemLoaded ? 'Refresh installed' : 'Load installed fonts');
        bSys.title = 'List the fonts installed on this computer (the browser asks for permission)';
        bSys.onclick = async () => {
          try { const n = await loadSystemFonts(); toast(n + ' installed font families available'); }
          catch (e) { toast(e.message || String(e), true); }
        };
        bar.append(bAdd, bSys);
        if (fonts.uploaded.includes(v[p.key])) {
          const bDel = el('button', 'btn ghost', 'Remove'); bDel.title = 'Remove this uploaded font';
          bDel.onclick = async () => { const nm = v[p.key]; setParam(fx.id, p.key, p.def, true); await removeFont(nm); };
          bar.append(bDel);
        }
        row.append(sel, bar, file);
      } else if (p.type === 'crsamples') {
        row.style.display = 'block';
        row.append(colorRangePanel(fx, v));
      } else if (p.type === 'asset') {
        const pic = getAsset(v.asset);
        row.style.display = 'block';
        lab.textContent = pic ? (isCropped(v) ? `${Math.round(cropOf(pic, v).sw)} × ${Math.round(cropOf(pic, v).sh)} px (cropped from ${pic.w} × ${pic.h})` : `${pic.w} × ${pic.h} px`) : 'This picture is no longer loaded';
        const bar = el('div', 'font-bar');
        const btn = (label, title, fn) => { const b = el('button', 'btn', label); b.title = title; b.onclick = fn; bar.append(b); };
        const put = (o) => { for (const [k, val] of Object.entries(o)) setParam(fx.id, k, val, false); history.commit(); emit('structure'); };
        if (pic && state.image) {
          const { w, h } = state.image;
          const c = cropOf(pic, v), shown = { w: c.sw, h: c.sh }; // the cropped part is what has to fit
          btn('Fit', 'Show the whole picture inside the canvas', () => put({ x: 0.5, y: 0.5, rotation: 0, frame: 0, size: sizeFor(shown, w, h) }));
          btn('Fill', 'Cover the whole canvas', () => put({ x: 0.5, y: 0.5, rotation: 0, frame: 0, size: sizeFor(shown, w, h, 1, true) }));
          btn('Centre', 'Move to the middle', () => put({ x: 0.5, y: 0.5 }));
        }
        const file = el('input'); file.type = 'file'; file.accept = 'image/png,image/jpeg,image/webp'; file.hidden = true;
        btn('Swap', 'Use another picture in the same place', () => file.click());
        if (pic && state.image) {
          btn(isCropped(v) ? 'Edit crop' : 'Crop', 'Cut away the edges of this picture (C). Nothing is thrown away', () => startCrop(fx));
          if (isCropped(v)) btn('Uncrop', 'Show the whole picture again', () => {
            const c = cropOf(pic, v), k = pic.w / c.sw; // keep the same scale
            put({ cl: 0, ct: 0, cr: 0, cb: 0, frame: 0, size: v.size * k });
          });
        }
        file.onchange = async () => {
          const f = file.files[0];
          if (!f) return;
          try { put({ asset: (await addAsset(await loadFile(f))).id }); } catch (e) { toast('Could not open ' + f.name, true); }
        };
        row.append(bar, file);
        if (pic) {
          // guided cut-out: a Color Range that works on this picture only and deletes what is not picked
          const own = state.stack.find((s) => s.type === 'color-range' && s.clip === fx.id);
          const cut = el('button', 'btn primary wide', own ? 'Edit the cut-out' : 'Cut out by colour');
          cut.title = 'Keep only some colours of this picture (for example the lace) and let the image underneath show through';
          cut.onclick = () => {
            if (own) { setField(own.id, 'enabled', true, false); state.selectedId = own.id; emit('structure'); return; }
            addEffect('color-range', { output: 1 });
            setClip(state.selectedId, fx.id);
            history.commit();
            emit('structure');
          };
          row.append(cut);
        }
      } else if (p.type === 'maketexture') {
        row.style.display = 'block';
        lab.textContent = p.label;
        const b = el('button', 'btn ghost', 'Save selection as a texture…');
        b.title = 'Optional: save this colour selection to your textures. The canvas is not changed';
        b.onclick = () => {
          const img = currentImage();
          if (!img) return toast('Load an image first.', true);
          const cur = resolveParams(def, fx.params);
          const tone = { 7: 1, 8: 2, 9: 3 }[+cur.select] || 0;
          const colors = samplesOf(cur).map((s) => s.c).slice(0, 3);
          if (!tone && !colors.length) return toast('Pick a colour on the picture first.', true);
          openTextureLab({
            modal: document.getElementById('modal'), toast, bitmap: img, name: 'Colour range design', mode: 'color',
            preset: { colors: colors.length ? colors : ['#ffffff'], fuzz: cur.fuzz, select: tone, invert: cur.invert },
            onSave: () => toast('Saved to your textures. Use it in any Texture effect.'),
          });
        };
        row.append(b);
      } else if (p.type === 'texture') {
        row.style.display = 'block';
        row.append(texturePicker(v[p.key], (id, auto) => {
          // a texture with remembered settings brings them along when it suits this effect
          if (auto?.effect === fx.type) for (const [k, val] of Object.entries(auto.params)) setParam(fx.id, k, val, false);
          setParam(fx.id, p.key, id, true); build();
        }, { toast, currentImage, mode: p.extract }));
      } else if (p.type === 'gradient') {
        row.style.display = 'block';
        const ge = gradientEditor(v[p.key], (s) => { setParam(fx.id, p.key, s, false); mark(); }, (s) => setParam(fx.id, p.key, s, true));
        row.append(ge);
      }
      if (!['maketexture', 'asset', 'crsamples'].includes(p.type)) mark();
      (isMain(def, p, index) ? body : more).append(row);
    });
    if (more.children.length > 1) body.append(more);
    root.append(body);
  }

  subscribe('structure', build);
  subscribe('textures', build);
  subscribe('fonts', () => { build(); emit('params'); });
  build();
}
