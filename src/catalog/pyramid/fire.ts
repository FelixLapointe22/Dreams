import { dot, polar, randomSequence, stroke, turn, up } from '../marks.ts';
import type { Point3 } from '../../types.ts';
import { gilt, gold, lapis, piece, right, shape, turquoise, type PyramidBuilder } from './kit.ts';

const stand = piece('tripod', 'Pied de brasero', 1, [
  shape('Pied', 'cylinder', [0, .09, 0], [.29, .09, .29], lapis),
  shape('Bague basse', 'cylinder', [0, .18, 0], [.24, .04, .24], gold, gilt),
  shape('Tige', 'cylinder', [0, .45, 0], [.105, .272, .105], '#84472d', gilt),
  shape('Bague haute', 'cylinder', [0, .68, 0], [.174, .075, .174], turquoise),
  shape('Coupe', 'sphere', [0, .866, 0], [.38, .205, .38], '#b1632f', gilt),
  shape('Creux', 'sphere', [0, 1.016, 0], [.353, .215, .353], '#59262a', { cut: true }),
  shape('Lèvre', 'cylinder', [0, .919, 0], [.386, .04, .386], gold, gilt),
  shape('Braises', 'cylinder', [0, .972, 0], [.29, .036, .29], '#ff5006', { glow: 1.4 }),
]);

function burningCoals() {
  const rng = randomSequence(1682);
  const heart = stroke('Cœur incandescent', { glow: 2.2, effect: 5, effectAmount: .53 });
  const fire = stroke('Langues de feu', { glow: 1.75, profile: 0, anisotropy: .69, effect: 4, effectAmount: .82 });
  const sparks = stroke('Étincelles', { glow: 2.6, effect: 4, effectAmount: 1 });
  for (let i = 0; i < 92; i++) {
    const t = rng(), a = turn * rng(), radius = (.05 + .14 * rng()) * (1 - t);
    const pos = polar([.048 * Math.sin(t * 5), 0, 0], radius, a, t * .38);
    const n: Point3 = [Math.cos(a), .25, Math.sin(a)];
    const tangent: Point3 = [Math.sin(a), 0, -Math.cos(a)];
    dot(heart, pos, .146 - .09 * t, t < .45 ? '#ffed68' : '#ffb427', n, tangent);
    dot(fire, polar(pos, .049, a + .7), .134 - .068 * t, i % 3 ? '#ff7010' : '#ff2904', n, tangent);
    if (i % 3 === 0) dot(sparks, polar([0, .25, 0], .25 * rng(), a, t * .33), .012 + .016 * rng(),
      '#ffb722', i % 2 ? n : up, right);
  }
  return piece('flame', 'Flamme et étincelles', 1, [], [heart, fire, sparks]);
}

export const flame = burningCoals();

// Keep the emissive strokes separate from the shadow-casting bronze and
// put the actual point source just above the embers, never in the bowl.
export function brazier(b: PyramidBuilder, id: string, name: string, [x, y, z]: Point3, scale: number) {
  const base = y + scale;
  b.logic.gadgets.push({
    id: 'lueur-' + id, kind: 'light', type: 'point', position: [x, base + scale * .34, z],
    enabled: true, combine: 'overwrite', color: '#ff9146', intensity: scale > 1 ? 2.88 : 4.12, range: 5.2 * scale,
    yaw: 0, pitch: 0, angle: 90, softness: .5, pattern: 'plain', shadows: false, invert: false,
  });
  return b.group('brasero-' + id, name,
    b.place(stand, 'coupe-' + id, [x, y, z], scale),
    b.place(flame, 'flamme-' + id, [x, base, z], scale, { castShadow: false, rotationY: x * 1.3 }));
}
