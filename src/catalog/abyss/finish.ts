import { Quaternion, Vector3 } from 'three';
import type { Patina, SurfaceSample, SurfaceStroke, TextureRecipe } from '../../quality.ts';
import type { ObjectSource, PaintStroke, Point3, SculptPrimitive } from '../../types.ts';
import { dot, randomSequence, stroke, turn } from '../marks.ts';
import { shape, type PyramidBuilder } from '../pyramid/kit.ts';

export const steel = '#3b4d70', hull = '#2c3b5a', deep = '#1b2640', bronze = '#a95f33', copper = '#d08a4c';
export const amber = '#ffb04a', cyan = '#3fd3e6', rust = '#8a4524', verdigris = '#4f9c8c', hazard = '#f2b632';

const brushed = (seed: number, value = .08): TextureRecipe =>
  ({ secondary: 9, mix: .26, size: .14, value, impasto: .26, seed });
export const plate = { roughness: .5, waxMetal: .3, recipe: brushed(12) };
export const dark = { roughness: .62, waxMetal: .16, recipe: brushed(37, .06) };
export const brass = { roughness: .34, waxMetal: .58, recipe: brushed(58, .1) };
export const polished = { roughness: .2, waxMetal: .78 };
export const wood = { roughness: .7, profile: 7 as const, recipe: { mix: 0, size: .12, value: .1, impasto: .3, seed: 8 } };

type Options = NonNullable<Parameters<typeof shape>[5]>;

/** A cylinder laid between two points. Pipes, legs and cables share it. */
export function rod(id: string, from: Point3, to: Point3, radius: number, hex: string, options: Options = {}, fine = false): SculptPrimitive {
  const a = new Vector3(...from), v = new Vector3(...to).sub(a), length = v.length();
  const quaternion = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), v.normalize()).toArray() as [number, number, number, number];
  const middle = new Vector3(...from).add(new Vector3(...to)).multiplyScalar(.5).toArray() as Point3;
  const tube = shape(id, 'cylinder', middle, [radius, length / 2, radius], hex, { ...options, quaternion });
  // Thin rails need smaller samples than the plates around them.
  return fine ? { ...tube, fineAxes: true } : tube;
}

/** A flat ring facing Z. List it before the plates it must not cut. */
export function hoop(id: string, [x, y, z]: Point3, outer: number, inner: number, half: number, hex: string, options: Options = {}, reach = .06): SculptPrimitive[] {
  const turned = { ...options, rotate: [Math.PI / 2, 0, 0] as Point3 };
  return [shape(id, 'cylinder', [x, y, z], [outer, half, outer], hex, turned),
    shape(id + ' vide', 'cylinder', [x, y, z], [inner, half + reach, inner], hex, { ...turned, cut: true })];
}

/** Round elbows and a bolted collar on each end of every straight run. */
export function pipe(id: string, points: Point3[], radius: number, hex = bronze, options: Options = brass): SculptPrimitive[] {
  const shapes: SculptPrimitive[] = [];
  for (let i = 1; i < points.length; i++) {
    const from = new Vector3(...points[i - 1]), to = new Vector3(...points[i]), dir = to.clone().sub(from).normalize();
    shapes.push(rod(`${id} ${i}`, points[i - 1], points[i], radius, hex, options));
    for (const [k, end, sign] of [[0, from, 1], [1, to, -1]] as const) {
      const c = end.clone().addScaledVector(dir, sign * radius * 1.9);
      shapes.push(rod(`${id} collier ${i}-${k}`, c.clone().addScaledVector(dir, -radius * .32).toArray() as Point3,
        c.clone().addScaledVector(dir, radius * .32).toArray() as Point3, radius * 1.34, copper, options));
    }
    if (i < points.length - 1) shapes.push(shape(`${id} coude ${i}`, 'sphere', points[i], [radius * 1.12, radius * 1.12, radius * 1.12], hex,
      { ...options, blend: radius * .3 }));
  }
  return shapes;
}

/** Dome-headed rivets: one bright dab on a slightly larger, darker one. */
export function rivet(heads: PaintStroke, p: Point3, normal: Point3, radius: number, hex = copper) {
  const [x, y, z] = p, [a, b, c] = normal;
  dot(heads, [x + a * .002, y + b * .002, z + c * .002], radius * 1.45, '#141a2b', normal, undefined, .8);
  dot(heads, [x + a * radius * .5, y + b * radius * .5, z + c * radius * .5], radius, hex, normal);
}

const axes = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const;

/** One wide contact per side is enough: the engine keeps it on the same skin. */
function contacts(p: SculptPrimitive): SurfaceSample[] {
  const q = new Quaternion(...p.quaternion), [sx, sy, sz] = p.scale;
  const side = p.type === 'sphere' ? 1 : .82, tall = p.type === 'sphere' ? 1 : p.type === 'box' ? .82 : .85;
  const samples: SurfaceSample[] = [];
  const add = (at: Vector3, normal: Vector3) => samples.push({ anchor: p.id, radius: 2.2, strength: 1,
    normal: normal.applyQuaternion(q).normalize().toArray(), position: at.applyQuaternion(q).add(new Vector3(...p.position)).toArray() });
  if (p.type === 'cylinder' && sx > 2.2) {
    // A contact reaches 2.2 m, so walk around the rim of a large disc.
    for (let i = 0; i < 12; i++) {
      const c = Math.cos(i * turn / 12), d = Math.sin(i * turn / 12);
      add(new Vector3(c * sx * .82, 0, d * sz * .82), new Vector3(c, 0, d));
      for (const s of [-1, 1]) add(new Vector3(c * sx * .72, s * sy * .85, d * sz * .72), new Vector3(0, s, 0));
    }
    return samples;
  }
  for (const [x, y, z] of axes) {
    const spread = !x && sx > 2.5 ? [-.6, 0, .6] : [0];
    for (const u of spread) add(new Vector3((x * side + u) * sx, y * sy * tall, z * sz * side), new Vector3(x, y, z));
  }
  return samples;
}

/** Wear whole shapes at once: bright ridges, verdigris and rust in the joints. */
export function weather(source: ObjectSource, id: string, values: SurfaceStroke['values'],
  mask: Pick<Patina, 'mode'> & Partial<Patina>, only?: (p: SculptPrimitive) => boolean): ObjectSource {
  const samples = source.sculptEdits.filter(p => p.op === 'add' && p.type !== 'torus' && (!only || only(p))).flatMap(contacts);
  return { ...source, surfaceStrokes: [...source.surfaceStrokes ?? [], {
    id, action: 'apply', hardness: 1, values, samples,
    mask: { width: .06, sensitivity: .7, slope: 50, invert: false, up: [0, 1, 0], ...mask },
  }] };
}
const rgb = (r: number, g: number, b: number): Point3 => [r, g, b];
export const worn = (source: ObjectSource, only?: (p: SculptPrimitive) => boolean) => weather(weather(source,
  'joints-oxydes', { color: rgb(.05, .2, .17), roughness: .9 }, { mode: 'grooves', width: .05 }, only),
  'aretes-polies', { color: rgb(.72, .36, .15), roughness: .22 }, { mode: 'ridges', width: .035, sensitivity: .8 }, only);
export const crisp = (source: ObjectSource, strength = .6, angle = 38): ObjectSource => ({ ...source, edges: { strength, angle } });

/** Sampling is fixed in local space. Model hero pieces larger, then place them
 * smaller, and their gauges, bolts and edges stay sharp up close. */
export function refine(source: ObjectSource, k: number): ObjectSource {
  const grow = ([x, y, z]: Point3): Point3 => [x * k, y * k, z * k];
  return { ...source,
    sculptEdits: source.sculptEdits.map(p => ({ ...p, position: grow(p.position), scale: grow(p.scale), blend: p.blend * k })),
    paintStrokes: source.paintStrokes.map(s => ({ ...s, samples: s.samples.map(d => ({ ...d, position: grow(d.position), radius: d.radius * k })) })) };
}

/** Large dark dabs inside a wide plate close the last pinholes cheaply. */
export function backing(width: number, height: number, hex: string, at: (u: number, v: number) => Point3, normal: Point3, inside = (_x: number, _y: number) => true) {
  const fill = stroke('Doublure', { roughness: .9 }), step = .17;
  const nx = Math.ceil(width / step), ny = Math.ceil(height / step);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const u = ((i + .5) / nx - .5) * width, v = ((j + .5) / ny - .5) * height;
    if (inside(u, v)) for (const s of [-1, 1]) dot(fill, at(u, v), .2, hex, [normal[0] * s, normal[1] * s, normal[2] * s]);
  }
  return fill;
}

/** Curved cells of light, denser where neighbouring ripples focus. */
export function lightNet(target: PaintStroke, width: number, depth: number, cell: number, step: number, size: number, place: (x: number, z: number) => Point3, seed: number) {
  const rng = randomSequence(seed), points = new Map<string, [number, number]>();
  const center = (i: number, j: number) => {
    const key = i + ',' + j;
    let p = points.get(key);
    if (!p) points.set(key, p = [(i + .12 + .76 * rng()) * cell, (j + .12 + .76 * rng()) * cell]);
    return p;
  };
  for (let x = -width / 2; x < width / 2; x += step) for (let z = -depth / 2; z < depth / 2; z += step) {
    const u = x + cell * .16 * Math.sin(z * 4.1 / cell), v = z + cell * .16 * Math.sin(x * 3.7 / cell + 1), a = Math.floor(u / cell), c = Math.floor(v / cell);
    let first = 9e9, second = 9e9;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const p = center(a + i, c + j), d = Math.hypot(p[0] - u, p[1] - v) / cell;
      if (d < first) { second = first; first = d; } else if (d < second) second = d;
    }
    const edge = (second - first) / .13, fade = 1 - (2 * x / width) ** 2 - (2 * z / depth) ** 2;
    if (edge < 1 && fade > 0) dot(target, place(x + step * (rng() - .5) * .6, z + step * (rng() - .5) * .6), size * (1.25 - .5 * edge), edge < .3 ? '#d9fff2' : '#5fdde0',
      [0, 1, 0], undefined, .42 * Math.sqrt(fade) * (1.1 - edge));
  }
}

/** Split long runs into rows that stay readable in the object list. */
export function bundle(b: PyramidBuilder, id: string, name: string, items: string[]): string {
  if (items.length <= 20) return b.group(id, name, ...items);
  const size = Math.max(10, Math.ceil(items.length / 20)), rows: string[] = [];
  for (let i = 0; i < items.length; i += size) {
    // Never leave a lone object in the last row.
    const end = items.length - i - size === 1 ? i + size + 1 : i + size;
    rows.push(b.group(`${id}-lot-${rows.length + 1}`, `${name} ${rows.length + 1}`, ...items.slice(i, end)));
    if (end > i + size) break;
  }
  return b.group(id, name, ...rows);
}

/** Loose dabs over a rectangle: scuffs, stains and damp patches. */
export function scuffs(target: PaintStroke, seed: number, count: number, colors: string[], radius: number,
  at: (u: number, v: number) => [Point3, Point3, Point3?], opacity = .35) {
  const rng = randomSequence(seed);
  for (let i = 0; i < count; i++) {
    const [p, n, t] = at(rng() * 2 - 1, rng() * 2 - 1);
    dot(target, p, radius * (.4 + rng()), colors[i % colors.length], n, t, opacity * (.5 + .5 * rng()));
  }
}
export { turn };
