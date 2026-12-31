import type { PlacedCloneInstance, Point3 } from '../../types.ts';
import { chamber, coins, offerings } from '../pyramid/chamber.ts';
import { gallery } from '../pyramid/gallery.ts';
import type { PyramidBuilder } from '../pyramid/kit.ts';
import { portal } from '../pyramid/portal.ts';
import { polish } from './finish.ts';

/** Keep the authored gallery, door and chamber. Polish individual slabs, light
 * them again and let one shaft of sun fall on the funerary mask. */
export function sanctuary(b: PyramidBuilder): string[] {
  const halls = [portal(b), gallery(b), chamber(b)];
  // Six lamps are available for the whole valley. The other fires glow.
  const extinguished = new Set(['lueur-royal-ouest', 'lueur-royal-est', 'lueur-entree', 'ciel-etoile']);
  b.logic.gadgets = b.logic.gadgets.filter(g => !extinguished.has(g.id));
  const lamp = { kind: 'light', enabled: true, combine: 'overwrite', yaw: 0, pitch: 0, angle: 90, softness: .5,
    pattern: 'plain', shadows: false, invert: false } as const;
  b.logic.gadgets.push(
    { ...lamp, id: 'lueur-sanctuaire', type: 'point', position: [0, 1.75, -3.1], color: '#ff9a4d', intensity: 4.6, range: 9.5 },
    { ...lamp, id: 'lueur-parvis-ouest', type: 'point', position: [-3.75, 2.6, 16.1], color: '#ff8f42', intensity: 5.2, range: 9,
      link: { cloneId: 'flamme-porte-o', offset: [0, .45, .1] } },
    { ...lamp, id: 'lueur-parvis-est', type: 'point', position: [3.75, 2.6, 16.1], color: '#ff8f42', intensity: 5.2, range: 9,
      link: { cloneId: 'flamme-porte-e', offset: [0, .45, .1] } },
    { ...lamp, id: 'rayon-sacre', type: 'spot', position: [.35, 5.2, -.5], color: '#ffd9a0', intensity: 6, range: 11,
      yaw: 0, pitch: -42, angle: 34, softness: .22, pattern: 'window', shadows: true, shadowSoftness: .25 },
  );
  const glossy = (id: string, intensity: number, scale: Point3, points: Point3[], anchor: string, color: Point3) => {
    const c = b.clones.find(clone => clone.id === id) as PlacedCloneInstance;
    c.reflections = true;
    c.reflectionIntensity = intensity;
    c.surfaceStrokes = [polish('lustre-' + id, scale, anchor, points, 2.2, { roughness: .07, color }, .8)];
  };
  const grid = (d: number, y: number): Point3[] => [-d, d].flatMap(x => [-d, d].map(z => [x, y, z] as Point3));
  for (const s of [-1, 1]) for (const n of [-1, 1]) glossy(`sol-${s}-${n}`, 1, [2.64, 2.64, 2.64], grid(.5, .121), 'Basalte', [.05, .03, .06]);
  for (let i = 0; i < 4; i++) glossy('dalle-' + i, .85, [2, 2, 2], grid(.5, .16), 'Grès', [.2, .07, .06]);
  const heap = coins(), urn = offerings(), hoard: string[] = [];
  for (const [i, [x, z, k]] of ([[-4.35, -5.9, 1.25], [4.35, -5.9, 1.3], [-4.6, -.2, .9], [4.55, -.1, .95], [-2.2, -6.2, .8], [2.3, -6.1, .85]] as const).entries()) {
    hoard.push(b.place(heap, 'butin-' + i, [x, .063, z], k, { castShadow: false, rotationY: i }));
    if (i < 4) hoard.push(b.place(urn, 'jarre-' + i, [x * .86, .063, z + .55], .8 + .3 * (i % 2), { rotationY: i * 1.7 }));
  }
  return [...halls, b.group('butin', 'Butin du couchant', ...hoard)];
}
