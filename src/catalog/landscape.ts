import { Color } from 'three';
import type { PaintStroke, Point3 } from '../types.ts';

// Keep the scenery editable and reproducible. Each generator owns its seed so
// adding flowers in one scene won't change a saved or reloaded neighbouring scene.
function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function stroke(id: string, options: Partial<Omit<PaintStroke, 'samples' | 'id'>> = {}): PaintStroke {
  return { id, samples: [], profile: 0, roughness: 0.88, ruffle: 0, anisotropy: 1, looseness: 1, glow: 0, ...options };
}

function dot(
  target: PaintStroke, position: Point3, radius: number, tint: string,
  normal: Point3 = [0.62, 0.46, 0.7], tangent: Point3 = [0.76, 0, -0.65], opacity = 1,
): void {
  const { r, g, b } = new Color(tint);
  target.samples.push({ position, normal, tangent, radius, color: [r, g, b], opacity });
}

const turn = Math.PI * 2;
const up: Point3 = [0, 1, 0];

/** A low meadow around the edge leaves the centre free to play and paint. */
export function meadow(radius: number, height: number, blossoms: string[], overhang = 0): PaintStroke[] {
  const random = randomSequence(43);
  const grasses = stroke('meadow', { profile: 2, anisotropy: 0.38, effect: 1, effectAmount: 0.46 });
  const flowers = stroke('flowers', { profile: 4, glow: 0.24, effect: 1, effectAmount: 0.24 });
  const moss = stroke('moss', { profile: 4, ruffle: 0.2 });
  const vines = stroke('vines', { profile: 4, effect: 1, effectAmount: 0.28 });
  const lights = stroke('pollen', { glow: 1.2, effect: 4, effectAmount: 0.52 });

  for (let i = 0; i < 66; i++) {
    const angle = i * 2.39996;
    const distance = radius * (0.63 + 0.34 * random());
    const x = Math.cos(angle) * distance, z = Math.sin(angle) * distance;
    const y = height + random() * 0.04;
    dot(moss, [x, y, z], 0.12 + random() * 0.19, i % 3 ? '#378544' : '#90bb44', up);
    for (let j = 0; j < 8; j++) {
      const rotation = random() * turn;
      const scale = 0.045 + random() * 0.057;
      const dx = x + Math.cos(rotation) * 0.14, dz = z + Math.sin(rotation) * 0.14;
      const normal: Point3 = [Math.sin(rotation), 0.28, Math.cos(rotation)];
      const tangent: Point3 = [Math.cos(rotation), random() - 0.5, -Math.sin(rotation)];
      dot(grasses, [dx, y + scale, dz], scale, j % 3 ? '#87cd47' : '#29a480', normal, tangent);
      if (i % 3 && j < 3) {
        dot(flowers, [dx, y + scale * 2.4, dz], 0.038 + random() * 0.032, blossoms[i % blossoms.length]);
      }
    }
    if (i % 2) {
      dot(lights, [x, y + random() * 0.68, z], 0.015 + random() * 0.033, '#ffdb69');
      const length = 5 + Math.floor(random() * 17);
      for (let j = 0; j < length; j++) {
        const t = j / length;
        const r = radius + 0.065 + overhang * Math.min(1, j / 6) + 0.07 * Math.sin(t * 2.5);
        const a = angle + Math.sin(j * 2) * 0.024;
        dot(vines, [Math.cos(a) * r, height - j * 0.062, Math.sin(a) * r], 0.17 - t * 0.119,
          j % 4 === 0 ? '#7cc742' : t < 0.55 ? '#21895b' : '#41b582', [Math.cos(a), 0.4, Math.sin(a)]);
      }
    }
  }
  return [moss, grasses, flowers, vines, lights];
}

/** Overlapping boughs, with lighter petals on the upper surface of each crown. */
export function floweringTree([x, y, z]: Point3, palette: string[]): PaintStroke[] {
  const random = randomSequence(57);
  const wood = stroke('boughs', { profile: 1, ruffle: 0.1 });
  const leaves = stroke('blossoms', { profile: 4, ruffle: 0.24, glow: 0.12, effect: 1, effectAmount: 0.36 });
  const petals = stroke('petals', { profile: 1, anisotropy: 0.54, glow: 0.26, effect: 1, effectAmount: 0.56 });
  const crowns = [
    [-0.93, 0.03, 0.25, 0.65], [-0.54, 0.41, -0.15, 0.84], [0.32, 0.2, -0.43, 0.94],
    [0.58, -0.15, 0.18, 0.6], [-0.12, 0.78, 0.06, 0.68], [-0.2, -0.04, 0.65, 0.58],
  ];
  for (const [dx, dy, dz, size] of crowns) {
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      dot(wood, [x + t * dx, y - 0.98 + t * (1 + dy) - 0.15 * Math.sin(t * 3), z + t * dz],
        0.15 - 0.09 * t, '#692738');
    }
    for (let i = 0; i < 134; i++) {
      const a = i * 2.39996, h = random() * 2 - 1;
      const r = Math.sqrt(1 - h * h) * (0.77 + 0.29 * random());
      const normal: Point3 = [Math.cos(a) * r, h, Math.sin(a) * r];
      const p: Point3 = [x + dx + normal[0] * size, y + dy + h * size * 0.57, z + dz + normal[2] * size];
      const tone = Math.max(0, Math.min(palette.length - 1, Math.floor((h + 1) * 1.65 + random())));
      dot(leaves, p, 0.13 + random() * 0.145, palette[tone], normal);
      if (i % 3 === 0) {
        dot(petals, [p[0] + normal[0] * 0.13, p[1] + 0.05, p[2] + normal[2] * 0.13],
          0.03 + random() * 0.045, palette[palette.length - 1], normal, [Math.cos(a), 1, Math.sin(a)]);
      }
    }
    for (let j = 0; j < 12; j++) {
      dot(petals, [x + dx + random() - 0.4, y + dy - random() * 1.34, z + dz + random()],
        0.035, palette[2], undefined, [1, random() - 0.5, -0.55]);
    }
  }
  return [wood, leaves, petals];
}

/** Gilded inlay follows the local plane of the portal, including its rotation. */
export function archInlay([x, y, z]: Point3, radius: number, yaw: number, tint: string): PaintStroke[] {
  const rim = stroke('inlay', { glow: 0.95 });
  const runes = stroke('sun-rays', { profile: 3, glow: 0.72, anisotropy: 0.45 });
  const nx = Math.sin(yaw), nz = Math.cos(yaw);
  const normal: Point3 = [nx, 0, nz];
  function point(angle: number, r: number, depth: number): Point3 {
    const dx = r * Math.cos(angle);
    return [x + radius * (dx * nz + depth * nx), y + radius * r * Math.sin(angle),
      z + radius * (-dx * nx + depth * nz)];
  }
  for (let i = 0; i < 220; i++) {
    const a = (i / 219 * 1.14 - 0.07) * Math.PI;
    dot(rim, point(a, 0.69, 0.33), 0.031 * radius, tint, normal);
    dot(rim, point(a, 0.89, 0.29), 0.019 * radius, tint, normal);
    if (i % 6 === 0) {
      const tangent: Point3 = [nz * Math.sin(a), -Math.cos(a), -nx * Math.sin(a)];
      dot(runes, point(a, 0.8, 0.34), (i % 18 ? 0.034 : 0.071) * radius, tint, normal, tangent);
    }
  }
  return [rim, runes];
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

export function moonDial(): PaintStroke {
  const stars = stroke('moon-dial', { glow: 1.25 });
  for (let i = 0; i < 240; i++) {
    const a = i * turn / 240;
    const x = Math.cos(a), z = Math.sin(a);
    dot(stars, [x * 1.72, 0.38, z * 1.72], 0.045, '#78dcff', up);
    if (i % 5 === 0) dot(stars, [x * 1.58, 0.38, z * 1.58], i % 20 ? 0.043 : 0.095, '#ffc891', up);
    if (i % 10 === 0) {
      const length = i % 30 === 0 ? 13 : 6;
      for (let j = 0; j < length; j++) {
        dot(stars, [x * 1.98, 0.27 - j * 0.064, z * 1.98], j === length - 1 ? 0.083 : 0.026,
          '#76e8ff', [x, 0.1, z]);
      }
    }
  }
  return stars;
}
