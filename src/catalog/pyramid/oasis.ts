import { Vector3 } from 'three';
import { dot, line, polar, randomSequence, stroke, turn, up } from '../marks.ts';
import type { PaintStroke, Point3 } from '../../types.ts';
import { gold, piece, right, shape, type PyramidBuilder } from './kit.ts';

// The long axis of a Brins dab runs from its broad base to its tip.
// Give each leaflet its own tangent, even when seen from below.
export function blade(leaves: PaintStroke, base: Point3, tip: Point3, hex: string) {
  const a = new Vector3(...base), v = new Vector3(...tip).sub(a);
  const tangent = new Vector3(v.z, 0, -v.x).normalize();
  const normal = new Vector3().crossVectors(tangent, v).normalize();
  dot(leaves, a.addScaledVector(v, .5).toArray(), v.length() / 3.8, hex, normal.toArray(), tangent.toArray());
}

export function palmLeaves() {
  const ribs = stroke('Nervures', { anisotropy: 2, glow: .19, effect: 1, effectAmount: .24 });
  const leaves = stroke('Palmes', { profile: 2, anisotropy: .71, roughness: .59, glow: .22, effect: 1, effectAmount: .31 });
  const vanes = stroke('Folioles', { anisotropy: 1.83, roughness: .64, glow: .18, effect: 1, effectAmount: .32 });
  const dates = stroke('Régimes de dattes', { profile: 1, anisotropy: .77, glow: .34 });
  const rng = randomSequence(82);
  const shades = ['#13604e', '#157d59', '#3d9a52', '#80bf51', '#b0d749'];
  for (let j = 0; j < 17; j++) {
    const a = j * 2.399, cs = Math.cos(a), sn = Math.sin(a);
    const tier = j < 8 ? 0 : j < 14 ? 1 : 2;
    const length = (1.33 + .33 * rng()) * [1, .94, .68][tier];
    const arch = .87 + .24 * rng() + .54 * tier;
    const reach = (t: number): Point3 => {
      const r = t * length, h = arch * t - (1.58 - tier * .18) * t * t;
      return [cs * r, h, sn * r];
    };
    for (let i = 0; i < 24; i++) {
      const t = i / 24, [x, y, z] = reach(t);
      const slope = arch - (3.16 - tier * .36) * t;
      const n: Point3 = [-cs * slope, length, -sn * slope];
      const rib: Point3 = [cs * length, slope, sn * length];
      const spread = .047 + .038 * Math.sin(t * Math.PI);
      dot(ribs, [x, y, z], spread, shades[tier + 1], n, rib);
      dot(ribs, [x, y - .04, z], spread * .62, shades[tier], [-sn, 0, cs], rib);
      const span = (.105 + .217 * Math.sin(t * Math.PI)) * (.78 + rng() * .26);
      for (const s of [-1, 1]) {
        const v = s * span;
        const drop = .124 + rng() * .129, dx = .248 * cs - v * sn, dz = .248 * sn + v * cs;
        const shade = shades[tier + (i % 5 === 0 ? 2 : rng() < .31 ? 0 : 1)];
        blade(leaves, [x, y + .015, z], [x + dx, y - drop, z + dz], shade);
        // Overlap the edges so the palm still has volume edge-on, seen from the sand.
        const axis: Point3 = [dx, -drop, dz];
        const normal: Point3 = [sn * s * drop - cs * slope * .3, span * 1.4, -cs * s * drop - sn * slope * .3];
        for (const f of [.22, .53, .79]) {
          const droop = drop * f * (.54 + .46 * f);
          dot(vanes, [x + dx * f, y - droop, z + dz * f], .083 - .049 * f, shade, normal, axis);
        }
      }
    }
  }
  for (let i = 0; i < 76; i++) {
    const a = turn * (i % 4) / 4 + rng() * .49;
    dot(dates, polar([0, 0, 0], .163 + rng() * .095, a, -.286 * rng()), .078, i % 3 ? '#dc6227' : gold);
  }
  return piece('palm-leaves', 'Palmes et dattes', 1, [], [ribs, vanes, leaves, dates]);
}

export function palmTrunk() {
  const bark = stroke('Écailles', { anisotropy: 1.6 });
  for (let i = 0; i < 16; i++) {
    const h = i * .141, x = h * (h < 1.1 ? .225 : .051) + (h < 1.1 ? 0 : .193);
    for (let j = 0; j < 12; j++) {
      const a = turn * (j + (i % 2) * .5) / 12, cs = Math.cos(a), sn = Math.sin(a);
      dot(bark, [x + cs * .127, h - (j % 3) * .008, sn * .127], .044, i % 3 ? '#77432a' : '#c07637', [cs, -.23, sn], [sn, 0, -cs]);
    }
  }
  return piece('trunk', 'Tronc de dattier', .85, [
    shape('Base', 'cylinder', [.12, .514, 0], [.139, .628, .139], '#87472e', { rotate: [0, 0, -.222] }),
    shape('Tronc', 'cylinder', [.276, 1.64, 0], [.117, .607, .117], '#a35e33', { blend: .046, rotate: [0, 0, -.051] }),
    shape('Couronne', 'sphere', [.31, 2.25, 0], [.241, .31, .241], '#4f552e'),
  ], [bark]);
}

function rushes() {
  const greens = stroke('Roseaux', { profile: 2, anisotropy: .47, glow: .15, effect: 1, effectAmount: .74 });
  const seed = randomSequence(9287);
  for (let i = 0; i < 64; i++) {
    const a = i * 2.399;
    const base = polar([0, 0, 0], .476 * seed(), a);
    const tip = polar(base, .082 + seed() * .36, a, .24 + seed() * .63);
    blade(greens, base, tip, ['#277e53', '#a5c24b', '#4d9844', '#fdc14c'][i % 4]);
    if (i % 6 === 0) dot(greens, tip, .063, '#ed8d31');
  }
  return piece('rushes', 'Touffe de roseaux', 1, [], [greens]);
}

function pool() {
  const glitter = stroke('Reflets', { effect: 3, effectAmount: .36, anisotropy: 3.8, glow: .61, waxMetal: .24 });
  const rng = randomSequence(32);
  for (let i = 0; i < 340; i++) {
    const p = polar([0, .16, 0], 1.16 * Math.sqrt(rng()), turn * rng());
    dot(glitter, p, .009 + .03 * rng(), i % 4 === 0 ? '#e5fff9' : '#4ceddc', up, right, .78);
  }
  return piece('water', 'Eau de la source', .65, [
    shape('Bassin', 'cylinder', [0, 0, 0], [1.29, .133, 1.29], '#00899b', { waxMetal: .25, roughness: .32, glow: .38 }),
    shape('Rive', 'cylinder', [0, -.016, 0], [1.408, .123, 1.408], '#4be0b5', { glow: .24 }),
  ], [glitter]);
}

export function lotus() {
  const petals = stroke('Pétales', { glow: .32 });
  const leaves = stroke('Feuilles', { profile: 1, glow: .12 });
  for (let j = 0; j < 6; j++) {
    const base = polar([0, 0, 0], .293, j * turn / 6);
    dot(leaves, base, .24, '#2f9c65', up, right);
    if (j % 2) continue;
    for (let i = 0; i < 11; i++) {
      const end = polar(base, .153, turn * i / 11, i % 2 ? .09 : .15);
      line(petals, base, end, .062, i % 2 ? '#ffcebc' : '#fd7384', undefined, .032);
    }
    dot(petals, [base[0], .114, base[2]], .07, '#ffe268', up, right);
  }
  return piece('lotus', 'Lotus roses', 1, [], [leaves, petals]);
}

export function oasis(b: PyramidBuilder) {
  const leaves = palmLeaves(), trunk = palmTrunk(), reeds = rushes(), flowers = lotus();
  const palm = (id: string, name: string, x: number, z: number, size: number, yaw: number) =>
    b.group(id, name, b.place(trunk, id + '-tronc', [x, 0, z], size, { rotationY: yaw }),
      b.place(leaves, id + '-palmes', [x + .31 * size * Math.cos(yaw), size * 2.31, z + .31 * size * Math.sin(yaw)],
        size, { rotationY: yaw }));
  const water = b.group('bassin', 'Bassin aux lotus',
    b.place(pool(), 'source', [10.27, -.167, 21.64], 2.42, { scaleX: 1.42, scaleY: .76, castShadow: false }),
    ...[[7.49, 22.4], [8.4, 20.6], [10.59, 23.94], [12.51, 21.5]].map(([x, z], i) =>
      b.place(flowers, 'lotus-' + i, [x, .129, z], .92 + .16 * i, { rotationY: i, castShadow: false })));
  const bank = b.group('roseaux', 'Roseaux des rives',
    ...Array.from({ length: 17 }, (_, i) => {
      const a = i * turn / 17;
      return b.place(reeds, 'roseaux-' + i, [10.27 + 4.41 * Math.cos(a), .018, 21.64 + 3.16 * Math.sin(a)],
        .56 + .52 * Math.cos(a * 2.65) ** 2, { rotationY: i });
    }));
  b.group('oasis', 'Oasis', water, bank, b.group('dattiers', 'Palmeraie',
    palm('palmier-rive', 'Dattier de la rive', 7.27, 24.49, 2.59, -.47),
    palm('palmier-source', 'Dattier de la source', 12.63, 19.29, 2.13, 2.36),
    palm('palmier-est', 'Dattier incliné', 13.73, 23.56, 1.56, .76)));
  b.group('bosquet', 'Bosquet de l’ouest',
    palm('palmier-ouest', 'Grand dattier', -8.52, 29.43, 2.79, -.218),
    palm('palmier-ouest-petit', 'Jeune dattier', -9.83, 24.84, 1.56, -.8),
    ...[-7, -7.84, -8.52, -9.71, -10.3].map((x, i) =>
      b.place(reeds, 'herbe-' + i, [x, .026, i < 3 ? 29.428 : 25.3], 1.21, { rotationY: i })));
}
