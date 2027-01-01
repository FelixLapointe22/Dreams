import { Vector3 } from 'three';
import type { PaintStroke, Point3 } from '../../types.ts';
import { dot, line, polar, randomSequence, stroke, turn, up } from '../marks.ts';
import { blade, palmLeaves, palmTrunk } from '../pyramid/oasis.ts';
import { lapis, piece, right, shape, type PyramidBuilder } from '../pyramid/kit.ts';
import { bundle, chisel, electrum, lacquer, stone, weather } from './finish.ts';
import { CENTER, halfWidth, LEDGE, TIER } from './terraces.ts';

/** One long dab: papyrus is too slender to be built from round ones. */
function strand(ink: PaintStroke, from: Point3, to: Point3, hex: string) {
  const v = new Vector3(...to).sub(new Vector3(...from)), side = new Vector3(v.z, 0, -v.x);
  if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
  const tangent = side.normalize(), normal = new Vector3().crossVectors(tangent, v).normalize();
  dot(ink, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2], v.length() * .42, hex, (normal.y * .6 + normal.z * .8 < 0 ? normal.negate() : normal).toArray(), tangent.toArray());
}

/** Papyrus: slim stems ending in a fan, with a few arching leaves below. */
function papyrus() {
  const rng = randomSequence(3141);
  const stems = stroke('Tiges', { anisotropy: .2, roughness: .6, glow: .06, effect: 1, effectAmount: .3 });
  const fans = stroke('Ombelles', { anisotropy: .16, roughness: .5, waxMetal: -.4, glow: .12, effect: 1, effectAmount: .36 });
  const leaves = stroke('Lames', { anisotropy: .4, roughness: .5, waxMetal: -.4, glow: .08, effect: 1, effectAmount: .3 });
  for (let i = 0; i < 17; i++) {
    const a = i * 2.39996, base = polar([0, 0, 0], .34 * Math.sqrt(rng()), a), h = .55 + .75 * rng(), lean = .05 + .2 * rng();
    const at = (t: number): Point3 => polar(base, lean * t * t, a, h * t);
    for (let j = 0; j < 9; j++) strand(stems, at(j / 9), at((j + 1.3) / 9), j < 3 ? '#2c6a45' : '#5b9148');
    const hub = at(1), n = 40;
    for (let j = 0; j < n; j++) {
      const q = j * 2.39996, r = .08 + .12 * rng(), lift = .1 - .7 * r + .05 * rng();
      const mid = polar(hub, r * .55, q, lift * .75 + .02), end = polar(hub, r, q, lift);
      const hex = ['#8fb94e', '#b9c95c', '#6aa04a'][j % 3];
      strand(fans, hub, mid, hex);
      strand(fans, mid, end, j % 4 ? hex : '#e0a54c');
    }
  }
  for (let i = 0; i < 34; i++) {
    const a = i * 2.39996 + 1, base = polar([0, 0, 0], .3 * Math.sqrt(rng()), a), h = .3 + .5 * rng(), reach = .12 + .34 * rng();
    const at = (t: number): Point3 => polar(base, reach * t * t, a, h * (t - .28 * t ** 3));
    for (let j = 0; j < 5; j++) strand(leaves, at(j / 5), at(Math.min(1, (j + 1.4) / 5)), greens[1 + (i + (j >> 1)) % 3]);
  }
  return piece('dusk-papyrus', 'Papyrus', 1, [], [stems, leaves, fans]);
}

const greens = ['#1f5b43', '#2f7d4d', '#5b9c4a', '#8fb94e', '#c2cf62'];

/** Comb one end of every blade so the tuft falls the same way as the wind. */
function combed(ink: PaintStroke, direction: Point3): PaintStroke {
  const last = ink.samples.length - 1, wind = new Vector3(...direction).normalize().toArray();
  return { ...ink, surfaceStrokes: [{
    id: 'peigne-' + ink.id, action: 'apply', hardness: .2, values: { comb: { alignment: .42, spread: 16 }, roughness: .42 },
    samples: Array.from({ length: 6 }, (_, i) => {
      const segment = Math.round(last * (i + .5) / 6), s = ink.samples[segment];
      return { anchor: ink.id, segment, position: s.position, normal: up, direction: wind, radius: 2.2, strength: .9 };
    }),
  }] };
}

/** Trailing stems over a stone lip. The leaves overlap from root to tip. */
function vines(id: string, seed: number, drop: number, bloom: string) {
  const rng = randomSequence(seed);
  const stems = stroke('Lianes', { profile: 7, roughness: .8 });
  const leaves = stroke('Feuillage', { profile: 8, anisotropy: 1.1, roughness: .56, waxMetal: -.3, effect: 1, effectAmount: .16,
    recipe: { secondary: 2, mix: .35, size: .2, value: .1, impasto: .2, seed } });
  const flowers = stroke('Fleurs', { profile: 1, roughness: .6, waxMetal: -.5, glow: .16, effect: 1, effectAmount: .12 });
  for (let i = 0; i < 26; i++) {
    const x = (i + rng()) / 13 - 1, length = drop * (.28 + .72 * rng() ** 1.3), sway = (rng() - .5) * .14;
    const at = (t: number): Point3 => [x + sway * t + .02 * Math.sin(9 * t + i), .1 * Math.sin(Math.min(1, t * 5) * Math.PI) - length * t, .06 + .12 * Math.min(1, t * 6)];
    line(stems, at(0), at(1), .012, '#4a5a32', [0, 0, 1], .007);
    const n = Math.ceil(length / .034);
    for (let j = 0; j < n; j++) {
      const t = j / n, p = at(t), s = j % 2 ? 1 : -1;
      dot(leaves, [p[0] + s * (.02 + .03 * rng()), p[1], p[2] + .02 * rng()], .05 - .022 * t, greens[Math.min(4, Math.floor(rng() * 3 + 2.2 * t))],
        [s * .5, .5, .8], [1, -.5 * s, 0]);
      if (rng() < .07) dot(flowers, [p[0], p[1], p[2] + .045], .034 + .02 * rng(), bloom, [0, .3, 1], right);
    }
  }
  return piece(id, 'Rideau de lianes', 1, [], [stems, leaves, flowers]);
}

function shrub(id: string, name: string, seed: number, bloom: string[]) {
  const rng = randomSequence(seed);
  const leaves = stroke('Feuilles', { profile: 2, anisotropy: .8, roughness: .55, waxMetal: -.34, effect: 1, effectAmount: .2 });
  const mass = stroke('Ombre du feuillage', { profile: 4, roughness: .9, recipe: { secondary: 9, mix: .4, size: .2, value: .1, impasto: 0, seed } });
  const petals = stroke('Corolles', { profile: 1, roughness: .5, waxMetal: -.6, glow: .22 });
  for (let i = 0; i < 620; i++) {
    const a = i * 2.39996, h = Math.sqrt(rng()), r = .42 * Math.sqrt(1 - h * h * .8);
    const p = polar([0, h * .52, 0], r, a), n: Point3 = [Math.cos(a) * r, .24 + h * .5, Math.sin(a) * r];
    if (i % 3 === 0) dot(mass, polar([0, h * .42, 0], r * .8, a), .12, '#173f35', n, right, .96);
    const tip = polar(p, .09 + .1 * rng(), a + .6 * (rng() - .5), .05 + .12 * rng());
    blade(leaves, p, tip, greens[Math.min(4, Math.floor(rng() * 2.2 + h * 2.7))]);
    if (rng() < .11) dot(petals, polar(p, .08, a, .06), .032 + .026 * rng(), bloom[i % bloom.length], n, right);
  }
  return piece(id, name, 1, [], [mass, combed(leaves, [.7, .7, .1]), petals]);
}

const planter = weather(piece('dusk-planter', 'Jardinière de calcaire', .62, [
  shape('Terre', 'box', [0, -.03, 0], [1.02, .15, .42], '#5d3a2b', { profile: 9, roughness: 1 }),
  shape('Muret', 'box', [0, .02, .43], [1.02, .16, .055], stone, { profile: 1, recipe: chisel(8) }),
  shape('Filet', 'box', [0, .185, .43], [1.025, .02, .075], '#ffc65a', electrum),
  shape('Émail', 'box', [0, .06, .487], [1.0, .035, .012], lapis, lacquer),
]), 'mousse', { color: [.2, .32, .12], roughness: .95 }, { mode: 'grooves', width: .07 });

/** Palms keep the authored crown. A denser skirt and a combed edge give it
 * the weight it needs against a low sun. */
function crownLeaves() {
  const model = palmLeaves();
  const [ribs, vanes, leaves, dates] = model.paintStrokes;
  const lit = combed({ ...leaves, waxMetal: -.45, roughness: .42, glow: .06, recipe: { secondary: 7, mix: .28, size: .14, value: .1, impasto: 0, seed: 19 } }, [.3, -.85, .3]);
  return { ...model, id: 'object-sun-dusk-palm' as const, name: 'Palmes au couchant',
    paintStrokes: [{ ...ribs, glow: .04 }, { ...vanes, glow: .04, waxMetal: -.5 }, lit, dates] };
}

export function gardens(b: PyramidBuilder) {
  const curtains = [vines('dusk-vines', 5, .92, '#ff7fa0'), vines('dusk-vines-long', 71, 1.4, '#ffd27d')];
  const bushes = [shrub('dusk-bush', 'Lauriers roses', 13, ['#ff6f91', '#ffc0b0']), shrub('dusk-bush-gold', 'Mimosas', 57, ['#ffcb4b', '#ff9b45'])];
  const leaves = crownLeaves(), trunk = palmTrunk(), reed = papyrus();
  const palm = (id: string, x: number, y: number, z: number, size: number, yaw: number) =>
    b.group('palmier-' + id, 'Dattier ' + id, b.place(trunk, id + '-tronc', [x, y, z], size, { rotationY: yaw }),
      b.place(leaves, id + '-palmes', [x + .31 * size * Math.cos(yaw), y + size * 2.31, z + .31 * size * Math.sin(yaw)], size, { rotationY: yaw }));
  const hanging = [1, 2].map(tier => {
    const half = halfWidth(tier * TIER - 1) - .62, y = tier * LEDGE;
    const sides = ['sud', 'est', 'nord', 'ouest'].map((side, f) => {
      const angle = Math.PI * f / 2, rng = randomSequence(40 * tier + f), n = tier === 1 ? 7 : 5;
      const beds: string[] = [], plants: string[] = [], fall: string[] = [], trees: string[] = [];
      const width = 2 * half / n;
      const spot = (x: number, d: number, h: number): Point3 =>
        [x * Math.cos(angle) + d * Math.sin(angle), y + h, CENTER + d * Math.cos(angle) - x * Math.sin(angle)];
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * width, id = `${side}-${tier}-${i}`;
        // Leave the stairs, the cascades and their basins clear on the south face.
        if (f === 0 && Math.abs(x) < (tier === 1 ? 6.4 : 5)) continue;
        beds.push(b.place(planter, 'jardiniere-' + id, spot(x, half - .55, .06), 1.5, { rotationY: -angle, scaleX: width / 2.04 / 1.5 }));
        for (let j = 0; j < 2; j++) plants.push(b.place(bushes[(i + j + f) % 2], `massif-${id}-${j}`,
          spot(x + (j - .5) * width * .52, half - .5, .22), 1.05 + .5 * rng(), { rotationY: rng() * turn }));
        fall.push(b.place(curtains[(i + tier) % 2], 'lianes-' + id, spot(x, half + .52, .16), 1.75 + .5 * rng(),
          { rotationY: -angle, scaleX: width / 4, castShadow: false }));
        if ((i + tier) % 2 === 0) trees.push(palm(id, ...spot(x + (rng() - .5), half - .75, .1), 1.02 + .3 * rng(), rng() * turn));
      }
      return b.group(`jardin-${side}-${tier}`, 'Jardin ' + side, b.group(`terre-${side}-${tier}`, 'Jardinières', ...beds),
        b.group(`massifs-${side}-${tier}`, 'Massifs fleuris', ...plants), b.group(`rideaux-${side}-${tier}`, 'Lianes', ...fall),
        ...trees);
    });
    return b.group('jardins-' + tier, tier === 1 ? 'Jardin des lauriers' : 'Jardin des mimosas', ...sides);
  });
  const grove = ([
    [-17.2, 26.4, 1.95, .4], [17.6, 25.1, 2.05, 2.6], [-19.6, 33.2, 2.2, 1.2], [18.4, 33.8, 1.9, 3.5],
    [-16.4, 41.4, 2.1, 5.2], [17.1, 42.2, 2.15, 3.9], [-24.7, 27.6, 1.75, 2.2], [25.2, 28.9, 1.85, .3],
    [-23.4, 12.4, 2.0, .9], [23.8, 13.6, 2.1, 2.4], [-27.6, 19.2, 1.6, 4.2], [28.4, 20.5, 1.7, 5.6],
    [-28.1, 38.2, 2.0, 3.1], [27.6, 39.6, 1.9, 1.5], [-12.6, 47.2, 1.65, .2], [13.6, 48.4, 1.7, 3.1],
  ] as const).map(([x, z, size, yaw], i) => palm('allee-' + i, x, -.05, z, size, yaw));
  const banks: string[] = [], undergrowth: string[] = [];
  const rng = randomSequence(2024);
  for (let i = 0; i < 38; i++) {
    const s = i % 2 ? 1 : -1, z = 15.8 + 26 * rng();
    banks.push(b.place(reed, 'roseau-' + i, [s * (9.42 + .5 * rng()), -.02, z], 1.25 + .8 * rng(), { rotationY: rng() * turn }));
  }
  for (let i = 0; i < 40; i++) {
    const s = i % 2 ? 1 : -1;
    undergrowth.push(b.place(bushes[i % 3 ? 0 : 1], 'buisson-' + i, [s * (15 + 13 * rng()), -.06, 20 + 26 * rng()], 1.2 + 1.3 * rng(), { rotationY: rng() * turn }));
  }
  return b.group('jardins', 'Jardins et palmeraie', ...hanging, b.group('palmeraie', 'Palmeraie', ...grove),
    bundle(b, 'roselieres', 'Roseaux', banks), bundle(b, 'sous-bois', 'Lauriers', undergrowth));
}
