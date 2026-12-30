import { Vector3 } from 'three';
import type { PaintStroke, Point3, SculptPrimitive } from '../types.ts';
import { compilePrimitive } from '../sdf/field.ts';
import { SdfSurface } from '../sdf/surface.ts';
import { dot, offset, polar, randomSequence, stroke, turn, up } from './marks.ts';

type Biome = 'garden' | 'spring' | 'summit';
const biomes = {
  garden: {
    radius: 2.49, seed: 43, foliage: ['#154841', '#267a46', '#66b642', '#cae84d'],
    petals: ['#fff7d2', '#ffce28', '#ff8e31', '#fff2b8'],
  },
  spring: {
    radius: 1.78, seed: 91, foliage: ['#123245', '#116866', '#27ab84', '#a5ed8e'],
    petals: ['#9cfdff', '#fff6a0', '#f5baff', '#71edff'],
  },
  summit: {
    radius: 1.7, seed: 62, foliage: ['#664341', '#aa6126', '#e19823', '#ffe68b'],
    petals: ['#ffe398', '#ee542b', '#ff9241', '#fff2d3'],
  },
};

// Only intersect the terrain. Trees, gates and other objects must not pick up a lawn.
function groundUnder(terrain: SculptPrimitive[]) {
  const ground = new SdfSurface(terrain.map(compilePrimitive));
  const down = new Vector3(0, -1, 0);
  return {
    top(x: number, z: number): Point3 | undefined {
      const hit = ground.raycast(new Vector3(x, 1.6, z), down, 2.4);
      return hit.hit && hit.point.y > 0.1 ? hit.point.toArray() : undefined;
    },
    edge(y: number, angle: number): Point3 | undefined {
      const dir = new Vector3(-Math.cos(angle), 0, -Math.sin(angle));
      const hit = ground.raycast(new Vector3(-4 * dir.x, y, -4 * dir.z), dir, 3.7);
      return hit.hit ? hit.point.toArray() : undefined;
    },
  };
}

function daisy(petals: PaintStroke, hearts: PaintStroke, p: Point3, size: number, tint: string, angle: number) {
  // A tilted corolla reads both from the opening view and down among the grass.
  const face: Point3 = [0.44, 0.68, 0.59];
  for (let i = 0; i < 5; i++) {
    const a = angle + turn * i / 5;
    const u = Math.cos(a), v = Math.sin(a);
    const stem: Point3 = [0.8 * u - 0.4 * v, 0.73 * v, -0.6 * u - 0.54 * v];
    dot(petals, offset(p, size * stem[0], size * stem[1], size * stem[2]), size, tint, face, stem);
  }
  dot(hearts, offset(p, 0.004, 0.008, 0.006), size * 0.86, '#ffab16', face);
}

export function meadow(terrain: SculptPrimitive[], biome: Biome): PaintStroke[] {
  const { radius, seed, foliage, petals } = biomes[biome];
  const random = randomSequence(seed);
  const land = groundUnder(terrain);
  const moss = stroke('moss', { profile: 4, ruffle: 0.24, waxMetal: -0.24 });
  const shade = stroke('ground-shade', { roughness: 1 });
  const grass = stroke('meadow', { profile: 2, anisotropy: 0.29, effect: 1, effectAmount: 0.38 });
  const leaves = stroke('leaf-clumps', { profile: 1, anisotropy: 0.45, ruffle: 0.12, waxMetal: -0.5 });
  const flowers = stroke('flowers', { profile: 1, anisotropy: 1.08, glow: 0.32, effect: 1, effectAmount: 0.2 });
  const hearts = stroke('flower-centres', { glow: 0.75 });
  const ivy = stroke('vines', { profile: 4, ruffle: 0.19, effect: 1, effectAmount: 0.22 });
  const stems = stroke('tendrils', { profile: 0 });
  const lights = stroke('pollen', { glow: 1.1, effect: 4, effectAmount: 0.45 });
  const stones = stroke('stepping-stones', { profile: 1, anisotropy: 1.36, roughness: 0.84, glow: 0.16 });
  const openWater = (x: number, z: number) => biome === 'spring' && z > 0.05 && x > -0.2 && x < 1.02;

  // Uneven clumps, with a falloff in height towards the play area.
  for (let i = 0; i < 99; i++) {
    const angle = i * 2.39996, r = radius * (0.6 + 0.385 * Math.sqrt(random()));
    const x = Math.cos(angle) * r, z = Math.sin(angle) * r;
    const p = land.top(x, z);
    if (!p || openWater(x, z)) continue;
    const tall = 0.7 + random() * 0.65;
    dot(shade, offset(p, 0, 0.018, 0), 0.26, foliage[0], up, undefined, 0.62);
    for (let j = 0; j < 5; j++) {
      dot(moss, polar(p, j * 0.037, angle + j * 2.4, 0.021 + random() * 0.025),
        0.058 + random() * 0.105, foliage[j % 3], up);
    }
    for (let j = 0; j < 11; j++) {
      const a = random() * turn, dx = Math.cos(a), dz = Math.sin(a);
      const h = tall * (0.034 + random() * 0.04);
      const base = polar(p, 0.025 + random() * 0.105, a);
      const n: Point3 = [dx, -0.13 - random() * 0.47, dz];
      const tangent: Point3 = [dz, 0, -dx];
      dot(grass, offset(base, 0, h * 1.27, 0), h, foliage[1 + j % 3], n, tangent);
      if (j < 4) dot(leaves, polar(base, h * 0.67, a, h), h * 1.2, foliage[1 + (i + j) % 3], [dx, -0.8, dz], tangent);
    }
    if (i % 4 !== 0) {
      for (let j = 0; j < 2; j++) {
        const base = polar(p, j * 0.112, angle);
        const h = (0.14 + random() * 0.13) * tall;
        const bend = 0.052 * Math.sin(i * 1.2);
        const tip = offset(base, bend, h, -bend);
        dot(grass, offset(base, bend / 2, h / 2, -bend / 2), h * 0.31, foliage[2],
          [0.65, 0, 0.65], [1, -2 * bend / h, -1]);
        if (!j) daisy(flowers, hearts, tip, 0.027 + random() * 0.018, petals[Math.floor(i / 3) % petals.length], angle);
        else dot(hearts, tip, 0.048, petals[Math.floor(i / 3) % petals.length]);
      }
    }
    if (i % 3 === 0) dot(lights, offset(p, 0, random() * 0.66, 0), 0.021 + random() * 0.023, '#ffe891');
  }

  // Fringe and trailing foliage follow the cliff, including the lip of the grotto.
  for (let i = 0; i < 67; i++) {
    const a = (i + random() * 0.72) / 67 * turn;
    const lip = land.top(Math.cos(a) * radius * 0.945, Math.sin(a) * radius * 0.945);
    if (!lip || openWater(lip[0], lip[2])) continue;
    const length = 5 + Math.floor(15 * random() ** 2);
    const lean = (random() - 0.5) * 0.18;
    let last = lip;
    for (let j = 0; j < length; j++) {
      const t = j / length, angle = a + t * lean + 0.02 * Math.sin(j * 0.8);
      const y = lip[1] - j * 0.07;
      const at = land.edge(y, angle);
      if (!at || openWater(at[0], at[2])) break;
      const p = polar(at, 0.02 + t * 0.052, angle);
      const n: Point3 = [Math.cos(angle), 0.35, Math.sin(angle)];
      const middle: Point3 = [(last[0] + p[0]) / 2, (last[1] + y) / 2, (last[2] + p[2]) / 2];
      dot(stems, middle, 0.04, foliage[0], n);
      const size = 0.129 - t * 0.09;
      dot(ivy, p, size, foliage[j % 4 === 0 ? 2 : 1], n);
      const q = polar(p, size * 0.77, angle + (j % 2 ? 1.18 : -1.18), 0.014);
      dot(ivy, q, size * 0.62, foliage[(i + j) % 5 ? 2 : 3], n);
      last = p;
    }
  }

  const paths = {
    garden: [[1.24, 1.34], [0.97, 1.07], [0.81, 0.8], [0.56, 0.47], [0.18, 0.35], [-0.01, 0.09],
      [-0.38, -0.14], [-0.63, -0.48], [-0.73, -0.83], [-0.98, -1.09]],
    spring: [[-0.29, 0.91], [-0.55, 0.72], [-0.75, 0.38], [-0.8, 0.08], [-0.94, -0.25]],
    summit: [[0, 0.79], [0.06, 0.47], [-0.06, 0.17], [-0.12, -0.16], [0, -0.46], [0, -0.71]],
  };
  for (const [x, z] of paths[biome]) {
    const p = land.top(x, z);
    if (!p) continue;
    const tangent: Point3 = [1, 0, -random()];
    const size = 0.111 + random() * 0.036;
    dot(shade, offset(p, 0, 0.012, 0), size * 1.92, foliage[0], up, tangent, 0.73);
    dot(stones, offset(p, 0, 0.025, 0), size * 1.07, '#726052', up, tangent);
    dot(stones, offset(p, -0.012, 0.042, -0.024), size, biome === 'spring' ? '#85abbb' : '#cab78d', up, tangent);
    dot(stones, offset(p, -0.035, 0.047, -0.035), size * 0.6, '#fff5c4', up, tangent, 0.36);
  }

  return [moss, shade, grass, leaves, flowers, hearts, ivy, stems, lights, stones];
}
