// The edits the front page asks its live editor to make. Each one is a real effect stack, and `move` names the
// one slider that is dragged while you watch: [setting, from, to].
export const LOOKS = [
  { name: 'Halftone print', stack: [{ type: 'halftone-cmyk', params: { size: 10, spacing: 10 } }], move: ['size', 3, 10] },
  { name: 'Chrome type', stack: [{ type: 'tx-chrome', params: { text: 'GOOD DOG', size: 135, y: 0.13, spacing: 8 } }], move: ['size', 40, 135] },
  { name: 'Fluted glass', stack: [{ type: 'glass-fluted', params: { width: 40 } }], move: ['width', 8, 40] },
  { name: 'Window light', stack: [{ type: 'light-window', params: { angle: 28 } }], move: ['angle', -30, 28] },
  { name: 'ASCII art', stack: [{ type: 'ascii', params: { cell: 12 } }], move: ['cell', 34, 12] },
];
// for browsers without WebGPU, where the editor has fewer effects
export const SIMPLE_LOOKS = [
  { name: 'Halftone print', stack: [{ type: 'halftone-classic', params: { size: 10, spacing: 10 } }], move: ['size', 3, 10] },
  { name: 'Two colours', stack: [{ type: 'grad-duo' }] },
  { name: 'Pixels', stack: [{ type: 'dist-pixelate' }] },
];
