import { Color, Vector3 } from 'three';
import type { ObjectSource, PaintStroke, Point3, SculptPrimitive } from '../../types.ts';
import { randomSequence, turn } from '../marks.ts';
import { piece, type PyramidBuilder } from '../pyramid/kit.ts';

export const rose = '#e8708f', ruby = '#b3123f', cream = '#ffeed3', ivory = '#fff6e6', sponge = '#f2bb62', crust = '#c67c34';
export const mint = '#7cc9b4', leaf = '#4f9a3c', gold = '#e9b04c';

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (t: number) => Math.max(0, Math.min(1, t));
export const smooth = (a: number, b: number, t: number) => { t = clamp((t - a) / (b - a)); return t * t * (3 - 2 * t); };

const hash = (x: number, y: number, z: number) => {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
/** Value noise in 0..1. */
export function noise(x: number, y: number, z = 0) {
  const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z);
  const ease = (t: number) => t * t * (3 - 2 * t), u = ease(x - a), v = ease(y - b), w = ease(z - c);
  const row = (j: number, k: number) => lerp(hash(a, b + j, c + k), hash(a + 1, b + j, c + k), u);
  return lerp(lerp(row(0, 0), row(1, 0), v), lerp(row(0, 1), row(1, 1), v), w);
}

/** Blend two pigments in 24 steps, so the palette stays small. */
const palette = new Map<string, Point3>();
export function tone(a: string, b = a, t = 0): Point3 {
  const k = Math.round(clamp(t) * 24), key = a + b + k;
  let color = palette.get(key);
  if (!color) palette.set(key, color = new Color(a).lerp(new Color(b), k / 24).toArray() as Point3);
  return color;
}

const short = (n: number) => Math.round(n * 1e4) / 1e4;
/** Rounded coordinates keep an exported project compact. */
export function dab(target: PaintStroke, p: Vector3 | Point3, radius: number, color: Point3, n: Vector3 | Point3, t?: Vector3 | Point3, opacity = 1) {
  const list = (v: Vector3 | Point3): Point3 => 'x' in v ? [short(v.x), short(v.y), short(v.z)] : [short(v[0]), short(v[1]), short(v[2])];
  target.samples.push({ position: list(p), normal: list(n), tangent: t ? list(t) : [.76, 0, -.65], radius: short(radius), color, opacity });
}

export interface Mark { p: Vector3; n: Vector3; t: Vector3; u: number; v: number; r: number; rng: () => number }
interface Sheet {
  u?: [number, number];
  v?: [number, number];
  step: number;
  /** Dab radius relative to the spacing. */
  size?: number;
  /** Stretch of the spacing along U, for strokes with the same anisotropy. */
  along?: number;
  seed?: number;
  /** The visible side points away from this place. */
  from: Point3 | ((p: Vector3, u: number, v: number) => Point3);
}

/** Cover any parametric surface with evenly spaced dabs that follow its real
 * slope. Each row is measured first, so poles and folds get the same density. */
export function skin(at: (u: number, v: number) => Point3, { u: [u0, u1] = [0, 1], v: [v0, v1] = [0, 1], step, size = 1.65, along = 1, seed = 1, from }: Sheet,
  paint: (m: Mark) => void) {
  const rng = randomSequence(seed), probe = new Vector3(), previous = new Vector3(), set = (q: Vector3, u: number, v: number) => q.fromArray(at(u, v));
  // Arc lengths, so stretched parts of a profile receive as many dabs as the rest.
  const climb = new Float64Array(49), around = new Float64Array(49);
  for (let j = 1; j <= 48; j++) {
    let most = 0;
    for (let i = 0; i < 7; i++) most = Math.max(most, set(probe, lerp(u0, u1, i / 7), lerp(v0, v1, j / 48)).distanceTo(set(previous, lerp(u0, u1, i / 7), lerp(v0, v1, (j - 1) / 48))));
    climb[j] = climb[j - 1] + most;
  }
  const locate = (path: Float64Array, t: number) => {
    const goal = clamp(t) * path[48];
    let k = 1;
    while (k < 48 && path[k] < goal) k++;
    return (k - 1 + (goal - path[k - 1]) / (path[k] - path[k - 1] || 1)) / 48;
  };
  const rows = Math.max(1, Math.ceil(climb[48] / step)), eu = (u1 - u0) * 1e-3, ev = (v1 - v0) * 1e-3;
  for (let j = 0; j < rows; j++) {
    const row = lerp(v0, v1, locate(climb, (j + .5) / rows));
    set(previous, u0, row);
    for (let i = 1; i <= 48; i++) {
      around[i] = around[i - 1] + set(probe, lerp(u0, u1, i / 48), row).distanceTo(previous);
      previous.copy(probe);
    }
    const n = Math.max(1, Math.ceil(around[48] / (step * along))), shift = rng();
    for (let i = 0; i < n; i++) {
      const u = lerp(u0, u1, locate(around, (i + .2 + .6 * ((shift + i * .618) % 1)) / n)), v = lerp(v0, v1, locate(climb, (j + .5 + .5 * (rng() - .5)) / rows));
      const p = new Vector3(), du = new Vector3(), dv = new Vector3(), back = new Vector3();
      set(p, u, v);
      set(du, u + eu, v).sub(set(back, u - eu, v));
      set(dv, u, v + ev).sub(set(back, u, v - ev));
      const normal = du.clone().cross(dv);
      if (normal.lengthSq() < 1e-16) normal.copy(p).sub(back.fromArray(typeof from === 'function' ? from(p, u, v) : from));
      normal.normalize();
      const [x, y, z] = typeof from === 'function' ? from(p, u, v) : from;
      if (normal.x * (p.x - x) + normal.y * (p.y - y) + normal.z * (p.z - z) < 0) normal.negate();
      if (du.lengthSq() < 1e-16) du.copy(dv);
      // The shader turns grazing dabs towards the screen axes. A tangent that
      // already points to the viewer's right keeps them from shrinking on the way.
      const right = new Vector3(normal.z + .3, 0, -normal.x);
      if (along === 1) du.copy(right.addScaledVector(normal, -right.dot(normal)));
      else if (du.dot(right) < 0) du.negate();
      paint({ p, n: normal, t: du.normalize(), u, v, r: step * size, rng });
    }
  }
}

/** A closed outline with round corners, measured in metres along its edge. */
export function outline(corners: [number, number][], radius: number) {
  const points: [number, number][] = [], n = corners.length;
  for (let i = 0; i < n; i++) {
    const [x, z] = corners[i], toward = ([a, b]: [number, number]): [number, number] => {
      const l = Math.hypot(a - x, b - z);
      return [x + (a - x) * radius / l, z + (b - z) * radius / l];
    };
    const a = toward(corners[(i + n - 1) % n]), b = toward(corners[(i + 1) % n]);
    for (let k = 0; k <= 8; k++) {
      const t = k / 8, s = 1 - t;
      points.push([s * s * a[0] + 2 * s * t * x + t * t * b[0], s * s * a[1] + 2 * s * t * z + t * t * b[1]]);
    }
  }
  const path = [0];
  for (let i = 1; i <= points.length; i++) path.push(path[i - 1] + Math.hypot(points[i % points.length][0] - points[i - 1][0], points[i % points.length][1] - points[i - 1][1]));
  const length = path[path.length - 1], cx = points.reduce((s, p) => s + p[0], 0) / points.length, cz = points.reduce((s, p) => s + p[1], 0) / points.length;
  const raw = (s: number): [number, number] => {
    s = ((s % length) + length) % length;
    let lo = 0, hi = path.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; path[m] <= s ? lo = m : hi = m; }
    const t = (s - path[lo]) / Math.max(1e-9, path[hi] - path[lo]), a = points[lo], b = points[hi % points.length];
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  };
  return {
    length, center: [cx, cz] as [number, number],
    /** Point pushed `out` metres away from the edge. */
    at(s: number, out = 0): [number, number] {
      const [x, z] = raw(s), a = raw(s - .04), b = raw(s + .04);
      let nx = b[1] - a[1], nz = a[0] - b[0];
      const l = Math.hypot(nx, nz) || 1, sign = nx * (x - cx) + nz * (z - cz) < 0 ? -1 : 1;
      nx *= sign / l; nz *= sign / l;
      return [x + nx * out, z + nz * out];
    },
    /** Signed distance to the edge, negative inside. */
    distance(x: number, z: number): number {
      let best = 9e9, inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [ax, az] = points[j], [bx, bz] = points[i], dx = bx - ax, dz = bz - az;
        const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
        best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
        if (az > z !== bz > z && x < ax + (z - az) / (bz - az) * dx) inside = !inside;
      }
      return inside ? -best : best;
    },
  };
}

/** Smooth path through control points, with arc length close to uniform. */
export function spline(points: Point3[]) {
  return (t: number): Point3 => {
    const k = clamp(t) * (points.length - 1), i = Math.min(points.length - 2, Math.floor(k)), f = k - i;
    const a = points[Math.max(0, i - 1)], b = points[i], c = points[i + 1], d = points[Math.min(points.length - 1, i + 2)];
    return [0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f)) as Point3;
  };
}

/** Spin a silhouette [radius, height] around the vertical axis. */
export function lathe(profile: Point3[] | [number, number][]) {
  const path = spline(profile.map(p => [p[0], p[1], 0] as Point3));
  return (u: number, v: number): Point3 => {
    const [r, y] = path(v);
    return [r * Math.cos(u * turn), y, r * Math.sin(u * turn)];
  };
}

/** Supports carry the player just below the painted skin. Small marks on a
 * coarse lattice keep them out of sight and inside a tiny budget. */
export function core(b: PyramidBuilder, id: string, name: string, shapes: SculptPrimitive[], position: Point3, scale = 3) {
  const grow = ([x, y, z]: Point3): Point3 => [x / scale, y / scale, z / scale];
  const source: ObjectSource = piece(id, name, .4, shapes.map(p => ({ ...p, position: grow(p.position), scale: grow(p.scale), blend: p.blend / scale, looseness: .2 })));
  return b.place(source, id, position, scale);
}

/** Nest long lists, so the object panel stays readable. */
export function bundle(b: PyramidBuilder, id: string, name: string, items: string[]): string {
  if (items.length <= 20) return b.group(id, name, ...items);
  const rows: string[] = [], size = Math.max(10, Math.ceil(items.length / 20));
  for (let i = 0; i < items.length;) {
    const end = items.length - i - size === 1 ? items.length : Math.min(items.length, i + size);
    rows.push(b.group(`${id}-lot-${rows.length + 1}`, `${name} ${rows.length + 1}`, ...items.slice(i, end)));
    i = end;
  }
  return b.group(id, name, ...rows);
}
