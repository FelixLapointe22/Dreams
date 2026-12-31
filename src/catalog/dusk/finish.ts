import { Quaternion, Vector3 } from 'three';
import type { Patina, SurfaceSample, SurfaceStroke, TextureRecipe } from '../../quality.ts';
import type { PyramidBuilder } from '../pyramid/kit.ts';
import type { ObjectSource, Point3, SculptPrimitive } from '../../types.ts';

export const stone = '#e2a76c', pale = '#f0c58c', shade = '#b9764a', night = '#1c2747';
export const electrum = { roughness: .24, waxMetal: .72, glow: .1 };
export const lacquer = { roughness: .2, waxMetal: -.2, glow: .08 };

/** Chiselled limestone: dry strokes mixed into the gouache, with a raised edge. */
export const chisel = (seed: number, secondary: TextureRecipe['secondary'] = 9): TextureRecipe =>
  ({ secondary, mix: .34, size: .16, value: .1, impasto: .42, seed });

const axes = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const;

/** One wide contact per side of a solid is enough for the masks: the engine
 * already limits it to the same skin and to compatible normals. */
function contacts(p: SculptPrimitive, direction?: Point3): SurfaceSample[] {
  const q = new Quaternion(...p.quaternion);
  const [sx, sy, sz] = p.scale;
  const round = p.type === 'sphere' ? 1 : .82, tall = p.type === 'sphere' ? 1 : p.type === 'box' ? .82 : .85;
  const sloping = p.type === 'cone' || p.type === 'pyramid';
  const samples: SurfaceSample[] = [];
  for (const [x, y, z] of axes) {
    if (sloping && y > 0) continue;
    const half = sloping && !y ? .41 : 1;
    const position = new Vector3(x * sx * round * half, y * sy * tall, z * sz * round * half).applyQuaternion(q);
    const normal = sloping && !y
      ? new Vector3(x / (sx * .82), 1 / (sy * 1.7), z / (sz * .82)).applyQuaternion(q).normalize()
      : new Vector3(x, y, z).applyQuaternion(q);
    position.add(new Vector3(...p.position));
    samples.push({ anchor: p.id, position: position.toArray(), normal: normal.toArray(), radius: 2.2, strength: 1,
      ...(direction && { direction }) });
  }
  return samples;
}

type Mask = Pick<Patina, 'mode'> & Partial<Patina>;

/** Lay a patina over whole shapes: sand on ledges, soot in joints, worn edges. */
export function weather(source: ObjectSource, id: string, values: SurfaceStroke['values'], mask?: Mask,
  only?: (p: SculptPrimitive) => boolean, direction?: Point3): ObjectSource {
  const wind = direction && new Vector3(...direction).normalize().toArray();
  const samples = source.sculptEdits.filter(p => p.op === 'add' && (!only || only(p))).flatMap(p => contacts(p, wind));
  const stroke: SurfaceStroke = {
    id, action: 'apply', hardness: 1, values, samples,
    ...(mask && { mask: { width: .07, sensitivity: .7, slope: 52, invert: false, up: [0, 1, 0], ...mask } }),
  };
  return { ...source, surfaceStrokes: [...source.surfaceStrokes ?? [], stroke] };
}

export const crisp = (source: ObjectSource, strength = .62, angle = 38): ObjectSource =>
  ({ ...source, edges: { strength, angle } });

/** A private, polished trail on one copy. Its siblings keep their rough finish. */
export function polish(id: string, scale: Point3, anchor: string, points: Point3[], radius: number,
  values: SurfaceStroke['values'], hardness = .55): SurfaceStroke {
  return { id, action: 'apply', hardness, metric: scale, values,
    samples: points.map(position => ({ anchor, position, normal: [0, 1, 0], radius, strength: 1 })) };
}

/** Split a long run of copies into rows that stay readable in the object list. */
export function bundle(b: PyramidBuilder, id: string, name: string, items: string[]): string {
  const rows = Array.from({ length: Math.ceil(items.length / 10) }, (_, i) =>
    b.group(`${id}-lot-${i + 1}`, `${name} ${i + 1}`, ...items.slice(i * 10, i * 10 + 10)));
  return b.group(id, name, ...rows);
}
