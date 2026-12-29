// ASCII art effect: a glyph atlas is rasterised locally and looked up per cell on the GPU.
// The atlas has one extra pixel row holding each glyph's ink in its four quarters, so the shader can pick the
// character whose *shape* best matches the picture (sharper edges than brightness alone).
import { R, C, SEL, TOG, pack } from './helpers.js';

export const RAMPS = {
  classic: ' .:-=+*#%@',
  detailed: " .'`^\",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  blocks: ' ░▒▓█',
  binary: ' 01',
  dots: ' .·•●',
  letters: ' ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  katakana: ' ｦｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ',
  shapes: ' ·∙∘○◌◍◎●◆■',
  braille: ' ⣿', // drawn as dots by the shader
};
const SORTED = new Set(['classic', 'detailed', 'blocks', 'binary', 'dots', 'braille']); // already light → dense
const EDGE = ['|', '/', '-', '\\'];
const FONT = '"Cascadia Mono", Consolas, "Courier New", "MS Gothic", "Segoe UI Symbol", monospace';

/** Cell size in output pixels (kept fractional so preview and export have the same column count). */
const cellSize = (v, s) => { const h = Math.max(3, v.cell * s); return [h * 0.6, h]; };

const rampChars = (v) => {
  if (v.ramp !== 'custom') return [...RAMPS[v.ramp] || RAMPS.classic];
  const chars = [...new Set([...String(v.chars || '').replace(/[\r\n]/g, '')])].slice(0, 80);
  return chars.length > 1 ? chars : [...RAMPS.classic];
};

/** Order characters from lightest to densest ink. */
const byDensity = (chars) => {
  const c = new OffscreenCanvas(24, 32);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.font = `28px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
  const ink = (ch) => {
    g.clearRect(0, 0, 24, 32); g.fillText(ch, 12, 16);
    return g.getImageData(0, 0, 24, 32).data.reduce((a, x, i) => (i % 4 === 3 ? a + x : a), 0);
  };
  return chars.map((ch) => [ch, ink(ch)]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
};
const orderedChars = (v) => { const c = rampChars(v); return SORTED.has(v.ramp) ? c : byDensity(c); };

function atlas(v, s) {
  const [, ch] = cellSize(v, s);
  const chars = orderedChars(v);
  const all = [...chars, ...EDGE];
  const gh = Math.min(96, Math.max(6, Math.round(ch)));
  const gw = Math.max(4, Math.round(gh * 0.6));
  const key = `ascii2|${gw}x${gh}|${v.bold ? 1 : 0}|${all.join('')}`;
  return {
    key,
    make: () => {
      const c = new OffscreenCanvas(gw * all.length, gh + 1);
      const g = c.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `${v.bold ? 700 : 400} ${gh}px ${FONT}`;
      all.forEach((t, i) => {
        g.save(); g.beginPath(); g.rect(i * gw, 0, gw, gh); g.clip();
        g.fillText(t, i * gw + gw / 2, gh / 2 + gh * 0.04);
        g.restore();
      });
      // ink in each quarter of each glyph, scaled so the densest quarter is 1
      const img = g.getImageData(0, 0, c.width, gh).data;
      const quarters = all.map((_, i) => {
        const q = [0, 0, 0, 0];
        for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
          q[(y >= gh / 2 ? 2 : 0) + (x >= gw / 2 ? 1 : 0)] += img[(y * c.width + i * gw + x) * 4];
        }
        return q.map((n) => n / (255 * (gw / 2) * (gh / 2)));
      });
      const means = quarters.map((q) => (q[0] + q[1] + q[2] + q[3]) / 4);
      const top = Math.max(1e-3, ...quarters.slice(0, chars.length).flat());
      const topMean = Math.max(1e-3, ...means.slice(0, chars.length));
      const row = g.createImageData(c.width, 1);
      const b8 = (x) => Math.round(Math.min(1, Math.max(0, x)) * 255);
      quarters.forEach((q, i) => {
        const a = (i * gw) * 4, b = (i * gw + 1) * 4;
        row.data.set([b8(q[0] / top), b8(q[1] / top), b8(q[2] / top), 255], a);
        row.data.set([b8(q[3] / top), b8(means[i] / topMean), 0, 255], b); // the mean is scaled like a brightness ramp
      });
      g.putImageData(row, 0, gh);
      return c;
    },
  };
}

export default [{
  id: 'ascii', name: 'ASCII Art', category: 'ascii', shader: 'ascii', mode: 0, passes: 1,
  thumb: { cell: 20 },
  params: [
    R('cell', 'Character size', 4, 60, 11, 1, { unit: 'px' }),
    SEL('ramp', 'Character set', [['classic', 'Classic'], ['detailed', 'Detailed'], ['braille', 'Braille dots (finest)'], ['blocks', 'Blocks'], ['letters', 'Letters'], ['katakana', 'Katakana (matrix)'], ['shapes', 'Shapes'], ['binary', 'Binary 0 1'], ['dots', 'Dots'], ['custom', 'Custom']], 'detailed'),
    { key: 'chars', label: 'Custom characters', type: 'text', def: 'PIXELAB' },
    SEL('colorMode', 'Colour', [[0, 'Image colours'], [1, 'Two colours (terminal)'], [3, 'Gradient ink'], [4, 'Matrix rain'], [2, 'Cut out of colour']], 0),
    C('ink', 'Ink colour', '#39ff88'),
    C('ink2', 'Dark ink colour', '#1b2cff'),
    C('bg', 'Background', '#060807'),
    TOG('match', 'Match shapes (sharper detail)', true),
    TOG('dither', 'Smooth tones', true),
    R('edges', 'Edge lines', 0, 1, 0.5, 0.01),
    R('contrast', 'Contrast', 0.3, 3, 1.3, 0.01),
    R('brightness', 'Brightness', -0.5, 0.5, 0.04, 0.01),
    R('saturation', 'Colour boost', 0, 2.5, 1.5, 0.01),
    R('glow', 'Glow', 0, 1, 0.45, 0.01),
    R('crt', 'CRT screen', 0, 1, 0, 0.01),
    R('wash', 'Colour wash behind', 0, 1, 0.22, 0.01),
    R('behind', 'Show photo behind', 0, 1, 0, 0.01),
    TOG('transparent', 'Transparent background', false),
    TOG('bold', 'Bold', true),
    TOG('invert', 'Invert', false),
  ],
  main: ['cell', 'ramp', 'chars', 'colorMode', 'ink', 'ink2', 'bg', 'match', 'edges', 'contrast', 'glow', 'crt'],
  when: {
    chars: (v) => v.ramp === 'custom',
    ink: (v) => [1, 3].includes(+v.colorMode),
    ink2: (v) => +v.colorMode === 3,
    match: (v) => v.ramp !== 'braille',
    edges: (v) => v.ramp !== 'braille',
  },
  aux: atlas,
  u: (v, s) => pack(
    [...cellSize(v, s), orderedChars(v).length, +v.colorMode, v.contrast, v.brightness, v.invert ? 1 : 0, v.behind, v.edges, v.saturation, v.glow, v.wash,
      v.match ? 1 : 0, v.dither ? 1 : 0, v.crt, v.transparent ? 1 : 0, v.ramp === 'braille' ? 1 : 0],
    [v.ink, v.bg, v.ink2],
  ),
}];
