import type { PaintStroke, Point3 } from '../types.ts';
import { dot, line, offset, polar, randomSequence, stroke, turn } from './marks.ts';

type Crown = [number, number, number, number];
const cherry: Crown[] = [
  [-1.04, 0.02, 0.32, 0.63], [-0.59, 0.39, -0.23, 0.83], [0.18, 0.22, -0.5, 0.79],
  [0.52, -0.06, 0.23, 0.59], [-0.28, 0.76, 0.05, 0.68], [-0.24, 0.01, 0.71, 0.7],
  [-0.74, 0.35, 0.69, 0.47], [0.15, 0.43, 0.43, 0.43],
];
const willow: Crown[] = [
  [-1.02, -0.1, 0.48, 0.75], [-0.62, 0.22, -0.45, 0.88], [0.26, 0.1, -0.76, 0.85],
  [0.85, -0.21, -0.09, 0.7], [-0.06, 0.47, 0.08, 0.87], [-0.12, -0.09, 0.83, 0.81],
  [-0.78, 0.19, 0.64, 0.61],
];

/** The large masses and trunk are sculpted. The finer, windblown layers are separate editable strokes. */
export function tree(origin: Point3, kind: 'cherry' | 'willow'): PaintStroke[] {
  const trailing = kind === 'willow';
  const random = randomSequence(trailing ? 570 : 57);
  const palette = trailing
    ? ['#102e41', '#0c535e', '#15756b', '#119f7c', '#58c585', '#b6e986']
    : ['#72143c', '#aa1b44', '#d92d4a', '#fb5157', '#ff806d', '#ffb28b'];
  const bark = stroke('boughs', { profile: 0, ruffle: 0.19, waxMetal: -0.23 });
  const leaves = stroke('foliage', { profile: 4, ruffle: 0.21, glow: 0.075, effect: 1, effectAmount: 0.24 });
  const buds = stroke(trailing ? 'catkins' : 'blossoms', {
    profile: 1, ruffle: 0.31, glow: 0.19, effect: 1, effectAmount: 0.33,
  });
  const tips = stroke(trailing ? 'fronds' : 'petals', {
    profile: 1, anisotropy: 0.44, glow: 0.17, effect: 1, effectAmount: 0.42,
  });
  const base = trailing ? offset(origin, -0.23, -1.8, 0) : offset(origin, 0, -1.59, 0);
  for (let i = 0; i < 9; i++) {
    const a = turn * i / 9;
    line(bark, polar(base, 0.12, a, 0.38), polar(base, 0.36 + 0.26 * random(), a, -0.055),
      0.11, i % 3 === 0 ? '#783c33' : '#56243a', undefined, 0.042);
  }
  for (const [dx, dy, dz, size] of trailing ? willow : cherry) {
    const center = offset(origin, dx, dy, dz);
    const fork = offset(origin, dx * 0.66, -0.58 + dy * 0.45, dz * 0.64);
    line(bark, offset(origin, -0.04, -0.91, 0), fork, 0.135, '#592338', undefined, 0.081);
    line(bark, fork, center, 0.094, '#763a38', undefined, 0.041);
    line(bark, offset(fork, 0.039, 0.07, 0.06), offset(center, 0.1, 0, 0.08), 0.037, '#aa5540');
    const count = Math.round(size * 315);
    for (let j = 0; j < count; j++) {
      const a = j * 2.39996, h = random() * 2 - 1;
      const r = Math.sqrt(1 - h * h) * (0.77 + 0.27 * random());
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const p = offset(center, x * size, h * size * 0.59, z * size);
      const n: Point3 = [x + 0.38, h + 0.54, z + 0.35];
      const tone = Math.max(0, Math.min(5, Math.floor((h + 1) * 2.35 - x * 0.46 + random())));
      dot(leaves, p, 0.103 + random() * 0.087, palette[tone], n);
      if (j % 3 === 0) {
        const tint = trailing ? '#a6e882' : (j % 9 === 0 ? '#fff5cc' : '#ffb99a');
        const q = offset(p, x * 0.12, h * 0.083, z * 0.12);
        dot(buds, q, 0.04 + random() * 0.035, palette[Math.min(5, tone + 1)]);
        if (h > -0.5) dot(buds, offset(q, 0.028, 0.028, 0.034), 0.021 + random() * 0.018, tint);
      }
    }
    if (trailing) {
      // Fan the fronds outwards before drooping. Each leaflet joins its neighbour along the stem.
      for (let j = 0; j < 15; j++) {
        const a = (j + random() * 0.5) * turn / 15;
        const length = 6 + Math.floor(15 * random());
        const nx = Math.cos(a), nz = Math.sin(a);
        for (let k = 0; k < length; k++) {
          const t = k / length;
          const bend = 0.25 * Math.sin(t * 2.4) + 0.06 * Math.sin(k * 0.41);
          const p = polar(center, size * (0.87 + bend), a, 0.12 - k * 0.066);
          const tone = Math.floor(1 + 3.25 * t + random());
          dot(tips, p, 0.118 - t * 0.046, palette[tone], [nx, 0.23, nz], [nz, k % 2 ? 0.26 : -0.26, -nx]);
        }
      }
    } else {
      for (let j = 0; j < 14; j++) {
        const fall = random();
        const p = offset(center, random() - 0.45 - fall * 0.7, -fall * 1.58, random() + fall * 0.36);
        dot(tips, p, 0.026 + 0.029 * random(), j % 4 ? '#ff625b' : '#ffd3a2', undefined, [1, random() * 2 - 1, -0.55]);
      }
    }
  }
  return [bark, leaves, buds, tips];
}
