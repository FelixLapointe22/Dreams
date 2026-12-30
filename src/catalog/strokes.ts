import type { PaintStroke, Point3 } from '../types.ts';
import { dot, polar, randomSequence, stroke, turn } from './marks.ts';

export function makeCampfireFlames(bowl: Point3): PaintStroke {
  const flames = stroke('preset-flames', { anisotropy: 0.55, roughness: 0.27, glow: 1.2, effect: 4, effectAmount: 0.79 });
  const random = randomSequence(102);
  for (let i = 0; i < 165; i++) {
    const a = i * 2.39996;
    const r = random() * 0.253;
    const p = polar(bowl, r, a, 0.38 * (1 - r / 0.26) * random() - 0.154);
    dot(flames, p, 0.051 + 0.13 * random(), r > 0.14 ? '#098ffc' : '#77ffff',
      [Math.cos(a), 0.12, Math.sin(a)], [Math.sin(a), 0.24, -Math.cos(a)]);
  }
  return flames;
}

export function makeChromaticSpirits(center: Point3): PaintStroke {
  const sparks = stroke('preset-spirits', { glow: 1.09, effect: 2, effectAmount: 0.61, hueCycle: 0.24 });
  for (let i = 0; i < 88; i++) {
    const a = i / 88 * turn;
    const p = polar(center, 1.93, a, Math.sin(a * 3) * 0.22);
    dot(sparks, p, i % 7 ? 0.014 : 0.039, '#b9faff');
  }
  return sparks;
}
