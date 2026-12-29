import { R, pack } from './helpers.js';

// p: 0 depth px, 1 angle, 2 strength, 3 contrast, 4 colour mix, 5 frequency, 6 elevation
const u = (v, s) => pack([v.depth * s, v.angle, v.strength, v.contrast, v.colorMix ?? 0, (v.frequency ?? 8) * s, v.elevation ?? 0.45]);

const depth = (d) => R('depth', 'Depth', 0.5, 10, d, 0.1, { unit: 'px' });
const angle = (label = 'Light direction') => R('angle', label, 0, 360, 135, 1, { unit: '°' });
const strength = (d) => R('strength', 'Strength', 0, 4, d, 0.05);
const contrast = () => R('contrast', 'Contrast', 0.3, 3, 1, 0.01);
const keep = (d = 0) => R('colorMix', 'Keep colour', 0, 1, d, 0.01);

const E = (id, name, mode, params) => ({ id, name, category: 'relief', shader: 'emboss', mode, passes: 1, params, u });

export default [
  E('emboss-classic', 'Classic Emboss', 0, [depth(1.2), angle(), strength(1.4), contrast(), keep()]),
  E('emboss-dir', 'Directional Emboss', 1, [depth(1.8), angle('Angle'), strength(1.6), contrast(), keep(0.25)]),
  E('emboss-bevel', 'Bevel and Relief', 2, [
    depth(1.5), angle(), strength(1.2), R('elevation', 'Light elevation', 0.05, 0.95, 0.45, 0.01), contrast(), keep(0.2),
  ]),
  E('emboss-edge', 'Edge Relief', 3, [depth(1.2), angle(), strength(1.5), contrast(), keep(0.1)]),
  E('emboss-engrave', 'Engraving', 4, [
    depth(1.2), angle('Line angle'), strength(1.0), R('frequency', 'Line spacing', 2, 30, 7, 0.5, { unit: 'px' }),
    R('contrast', 'Contrast', 0.3, 3, 1.3, 0.01), keep(),
  ]),
  E('emboss-contour', 'Contour Detection', 5, [
    depth(1.5), angle(), R('strength', 'Line weight', 0.1, 4, 1, 0.05), R('frequency', 'Contour levels', 2, 40, 12, 1),
    contrast(), keep(),
  ]),
];
