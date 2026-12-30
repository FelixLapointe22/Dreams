import type { PaintStroke, Point3 } from '../types.ts';
import { dot, line, offset, polar, randomSequence, stroke, turn, up, upright } from './marks.ts';

export function gardenLife(): PaintStroke[] {
  const caps = stroke('toadstools', { profile: 1, roughness: 0.82, glow: 0.12 });
  const freckles = stroke('freckles', { glow: 0.28 });
  const wings = stroke('butterflies', { profile: 1, anisotropy: 0.64, glow: 0.42, effect: 1, effectAmount: 0.68 });
  const random = randomSequence(728);
  for (const [x, z, size] of [[-0.31, 1.58, 0.17], [-0.19, 1.42, 0.11], [-0.53, 1.87, 0.115],
    [1.49, -0.33, 0.141], [1.62, -0.18, 0.092], [-1.42, 0.16, 0.122]]) {
    const stem: Point3 = [x, 0.48, z];
    const p = offset(stem, 0.026, 1.65 * size, 0);
    line(caps, stem, p, size * 0.36, '#ffdfaa', undefined, size * 0.24);
    for (let j = 0; j < 64; j++) {
      const a = j * 2.39996, r = Math.sqrt(random());
      const tip = polar(p, size * r, a, (0.75 - 0.72 * r * r) * size);
      const normal: Point3 = [r * Math.cos(a), 0.83, r * Math.sin(a)];
      dot(caps, tip, size * 0.276, r > 0.81 ? '#ca3032' : '#fa5031', normal);
      if (j % 6 === 0) dot(freckles, offset(tip, 0, size * 0.14, 0), size * 0.18, '#fff3c3', normal);
    }
  }
  for (const [x, y, z, size, tilt] of [[0.15, 1.31, 1.76, 1.12, 0.32], [1.64, 1.46, -0.56, 1, -0.22],
    [-1.73, 1.14, 1.25, 0.73, 0.08], [1.22, 1.29, -0.75, 0.61, 0.45]]) {
    const { point, normal } = upright([x, y, z], 0.82 + tilt);
    for (const sign of [-1, 1]) {
      const tangent: Point3 = [sign, -sign * tilt - 0.56, -sign];
      const top = point(sign * size * 0.076, (0.058 + tilt * sign * 0.07) * size, 0.004);
      const bottom = point(sign * size * 0.043, -size * 0.041, 0.004);
      dot(wings, top, size * 0.106, '#181c54', normal, tangent);
      dot(wings, bottom, size * 0.059, '#173574', normal, tangent);
      dot(wings, offset(top, 0.018, 0, 0.018), size * 0.083, '#25d8ff', normal, tangent);
      dot(wings, offset(bottom, 0.018, 0, 0.018), size * 0.046, '#4fa7ff', normal, tangent);
      dot(freckles, point(sign * size * 0.088, size * 0.091, 0.046), size * 0.021, '#e3fff1');
    }
    dot(wings, point(0, 0, 0.03), size * 0.029, '#1d183f', normal);
  }
  // A few fallen blossoms carry the cherry colour down to the path.
  for (let i = 0; i < 67; i++) {
    const p = polar([-1.15, 0.54, 0.69], random() * 0.95, random() * turn);
    dot(freckles, p, 0.017 + random() * 0.028, i % 3 ? '#ff7c7d' : '#ffd1a0', up);
  }
  return [caps, freckles, wings];
}

export function skyTrail(platforms: Point3[]): PaintStroke {
  const lights = stroke('path', { glow: 1.2, effect: 5, effectAmount: 0.68 });
  let previous: Point3 = [0, 0.52, -0.8];
  for (const next of platforms) {
    const [x, y, z] = previous;
    for (let j = 1; j <= 15; j++) {
      const t = j / 16;
      const jump = 0.56 * Math.sin(Math.PI * t);
      dot(lights, [x + (next[0] - x) * t, y + (next[1] - y) * t + 0.28 + jump, z + (next[2] - z) * t],
        j === 8 ? 0.095 : 0.043, '#ffdf68');
    }
    previous = next;
  }
  return lights;
}
