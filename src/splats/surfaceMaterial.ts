import { MathUtils, Vector3 } from 'three';
import type { Patina, SurfaceSample, SurfaceStroke, TextureRecipe } from '../quality.ts';
import type { PaintSample, Point3, SplatProfileId } from '../types.ts';
import { Field } from './layout.ts';

/** Stable independent random streams. Never use the atlas offset or draw order. */
export function grain(index: number, seed: number, stream = 0): number {
  let x = index ^ Math.imul(seed, 0x9e3779b1) ^ Math.imul(stream, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function profileAt(profile: SplatProfileId, recipe: TextureRecipe | undefined, key: number) {
  return recipe?.secondary !== undefined && grain(key, recipe.seed) < recipe.mix ? recipe.secondary : profile;
}

export const footprints = {
  0: { width: 1.38, height: 1.38, thickness: .48, opacity: .96 },
  1: { width: 1.32, height: .96, thickness: .34, opacity: .98 },
  2: { width: .56, height: 2.15, thickness: .28, opacity: .96 },
  3: { width: .92, height: .92, thickness: .25, opacity: .99 },
  4: { width: 1.35, height: 1.25, thickness: .4, opacity: .96 },
  6: { width: .93, height: 1.61, thickness: .27, opacity: .98 },
  7: { width: .78, height: 1.97, thickness: .28, opacity: .98 },
  8: { width: 1.12, height: 1.52, thickness: .35, opacity: .98 },
  9: { width: 1.05, height: 1.45, thickness: .31, opacity: .98 },
};
export function ribbonHeight(id: number) { return id === 2 || id === 7 ? 1.95 : id >= 6 ? 1.45 : 1; }

type Distance = (x: number, y: number, z: number) => number;
const unit: Point3 = [1, 1, 1];
const smooth = MathUtils.smoothstep;
const mix = MathUtils.lerp;
const p = new Vector3(), normal = new Vector3(), tangent = new Vector3(), bitangent = new Vector3();
const probe = new Vector3(), scale = new Vector3(), worldNormal = new Vector3();

// Cache only geometry, never the resulting colour or the current threshold.
const relief = new WeakMap<Distance, Map<string, number>>();
export function patinaWeight(mask: Patina, position: Vector3, n: Vector3, metric: Point3, distance: Distance) {
  scale.fromArray(metric);
  worldNormal.copy(n).divide(scale).normalize();
  let weight: number;
  if (mask.mode === 'top') {
    const angle = Math.acos(MathUtils.clamp(worldNormal.dot(probe.fromArray(mask.up)), -1, 1)) * 180 / Math.PI;
    weight = angle <= 1e-5 ? 1 : 1 - smooth(angle, Math.max(0, mask.slope - 5), mask.slope);
  } else {
    let cache = relief.get(distance);
    if (!cache) relief.set(distance, cache = new Map());
    const { x, y, z } = position;
    const key = [x, y, z, n.x, n.y, n.z, ...metric, mask.width].join('/');
    let signed = cache.get(key);
    if (signed === undefined) {
      tangent.set(0, 1, 0);
      if (Math.abs(worldNormal.y) > .9) tangent.set(1, 0, 0);
      tangent.cross(worldNormal).normalize();
      bitangent.crossVectors(worldNormal, tangent);
      const center = distance(x, y, z);
      const r = mask.width * .75;
      const delta = probe.copy(worldNormal).multiplyScalar(.001).divide(scale);
      const slope = Math.max(.001, (distance(x + delta.x, y + delta.y, z + delta.z) - center) * 1000);
      signed = 0;
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4;
        probe.copy(tangent).multiplyScalar(r * Math.cos(a)).addScaledVector(bitangent, r * Math.sin(a)).divide(scale);
        signed += (distance(x + probe.x, y + probe.y, z + probe.z) - center) / (8 * r * slope);
      }
      if (cache.size >= 65536) cache.clear();
      cache.set(key, signed);
    }
    weight = smooth(mask.mode === 'ridges' ? signed : -signed, .001, .005 + .21 * (1 - mask.sensitivity));
  }
  return mask.invert ? 1 - weight : weight;
}

function radial(stroke: SurfaceStroke, s: SurfaceSample, d: number) {
  if (d > s.radius) return 0;
  return s.strength * (stroke.hardness === 1 ? 1 : 1 - smooth(d, s.radius * stroke.hardness, s.radius));
}

/** Accumulated distance along the stroke protects the other arm of a U. */
const paths = new WeakMap<PaintSample[], Float64Array>();
export function paintPath(points: PaintSample[]) {
  let path = paths.get(points);
  if (path?.length === points.length) return path;
  path = new Float64Array(points.length);
  const a = new Vector3(), b = new Vector3();
  for (let i = 1; i < points.length; i++) {
    path[i] = path[i - 1] + a.fromArray(points[i].position).distanceTo(b.fromArray(points[i - 1].position));
  }
  paths.set(points, path);
  return path;
}

export function surfaceWeight(stroke: SurfaceStroke, s: SurfaceSample, point: Vector3, n: Vector3,
  anchor: string, path?: Float64Array, index = 0) {
  if (s.anchor !== anchor) return 0;
  if (path && s.segment !== undefined) {
    const a = Math.floor(s.segment), b = Math.ceil(s.segment), t = s.segment - a;
    const d = Math.abs(path[index] - mix(path[a], path[b], t));
    if (d > s.radius && a !== b && path[b] - path[a] > 2 * s.radius && (index === a || index === b))
      return s.strength * (index === a ? 1 - t : t);
    return radial(stroke, s, d);
  }
  const m = stroke.metric ?? unit;
  const dx = point.x - s.position[0], dy = point.y - s.position[1], dz = point.z - s.position[2];
  const d2 = (dx * m[0]) ** 2 + (dy * m[1]) ** 2 + (dz * m[2]) ** 2;
  if (d2 > s.radius ** 2) return 0;
  const [x, y, z] = s.normal;
  const dot = x * n.x + y * n.y + z * n.z;
  if (dot < .08) return 0;
  // A displaced parallel cut is not the old skin. On a curved surface
  // allow the sagitta implied by the angle between the two normals.
  const depth = Math.abs(dx * x + dy * y + dz * z);
  if (depth > .004 + Math.sqrt((dx * dx + dy * dy + dz * dz) * Math.max(0, 1 - dot))) return 0;
  return radial(stroke, s, Math.sqrt(d2));
}

const u = new Vector3(), v = new Vector3(), goal = new Vector3(), cross = new Vector3();
const channels = ['roughness', 'waxMetal', 'glow'] as const;

function orient(axis: Vector3, n: Vector3, dir: Point3, weight: number, spread: number) {
  goal.fromArray(dir).projectOnPlane(n);
  if (goal.lengthSq() < 1e-10) return;
  goal.normalize().applyAxisAngle(n, spread);
  if (goal.dot(axis) < 0) goal.negate();
  const angle = Math.atan2(cross.crossVectors(axis, goal).dot(n), axis.dot(goal));
  u.applyAxisAngle(n, angle * weight);
  v.applyAxisAngle(n, angle * weight);
}

/** Resolve one immutable layer in its local space, immediately before packing.
 * The fractional part of the transient profile carries impasto (0..0.25).
 * Profile 5 and all 22 fields of stored scan records stay untouched. */
export function resolveMaterial(data: Float32Array, i: number, anchor: string, n: Vector3,
  strokes: readonly SurfaceStroke[], key: number, distance?: Distance, path?: Float64Array, index = 0) {
  p.fromArray(data, i);
  const color = i + Field.red, style = i + Field.profile;
  const red = data[color], green = data[color + 1], blue = data[color + 2];
  const base = [data[i + Field.roughness], data[i + Field.waxMetal], data[i + Field.glow]];
  const profile = data[style];
  u.fromArray(data, i + Field.ux);
  v.fromArray(data, i + Field.vx);
  const width = u.length(), height = v.length();
  let changedAxes = false;
  let variation: TextureRecipe | undefined;
  // Profiles may swap the long axis. Resolve the comb on the final footprint.
  let combs: { dir?: Point3, weight: number, spread: number }[] | undefined;
  for (const stroke of strokes) {
    let w = 0, sample: SurfaceSample | undefined;
    for (const s of stroke.samples) {
      const amount = surfaceWeight(stroke, s, p, n, anchor, path, index);
      if (amount > w) { w = amount; sample = s; }
    }
    if (!sample) continue;
    if (stroke.mask && distance) w *= patinaWeight(stroke.mask, p, n, stroke.metric ?? unit, distance);
    if (w <= 0) continue;
    const values = stroke.values, erase = stroke.action === 'erase';
    if (values.color) {
      data[color] = mix(data[color], erase ? red : values.color[0], w);
      data[color + 1] = mix(data[color + 1], erase ? green : values.color[1], w);
      data[color + 2] = mix(data[color + 2], erase ? blue : values.color[2], w);
    }
    for (let k = 0; k < channels.length; k++) {
      const channel = channels[k], target = values[channel];
      if (target !== undefined) data[i + Field[channel]] = mix(data[i + Field[channel]], erase ? base[k] : target, w);
    }
    if (values.profile !== undefined && grain(key, 0, 4) < w) {
      const recipe = erase ? undefined : values.recipe;
      const next = erase ? profile : profileAt(values.profile, recipe, key) + (recipe?.impasto ?? 0) * .25;
      const a = Math.round(profile) as SplatProfileId, b = Math.round(next) as SplatProfileId;
      const size = 1 + (recipe?.size ?? 0) * (grain(key, recipe?.seed ?? 0, 1) * 2 - 1);
      u.setLength(width * size * (path ? 1 : footprints[b].width / footprints[a].width));
      v.setLength(height * size * (path ? ribbonHeight(b) / ribbonHeight(a) : footprints[b].height / footprints[a].height));
      data[style] = next;
      variation = recipe;
      data[i+Field.thickness] = path ? (b === 0 ? .55 : .32) : footprints[b].thickness;
      if (!path) data[i+Field.opacity] = footprints[b].opacity;
      changedAxes = true;
    }
    if (values.comb && (erase || sample.direction)) {
      (combs ??= []).push({
        dir: erase ? undefined : sample.direction,
        weight: w * (erase ? 1 : values.comb.alignment),
        spread: erase ? 0 : (grain(key, 0, 3) * 2 - 1) * values.comb.spread * Math.PI / 180,
      });
    }
  }
  if (combs) {
    const longU = u.lengthSq() >= v.lengthSq();
    for (const { dir, weight, spread } of combs) {
      const target = dir ?? goal.fromArray(data, i + (longU ? Field.ux : Field.vx)).toArray();
      orient(longU ? u : v, n, target, weight, spread);
    }
    changedAxes = true;
  }
  if (variation?.value) varyPigment(data,i,variation,key);
  if (changedAxes) {
    u.toArray(data, i + Field.ux);
    v.toArray(data, i + Field.vx);
  }
}

export function varyPigment(data: Float32Array, i: number, recipe: TextureRecipe, key: number) {
  const amount = 1 + recipe.value * (grain(key, recipe.seed, 2) * 2 - 1);
  for (let k = 0; k < 3; k++) data[i + Field.red + k] = Math.min(1, data[i + Field.red + k] * amount);
}

export function geometricNormal(data: Float32Array, offset: number) {
  return normal.crossVectors(u.fromArray(data, offset + Field.ux), v.fromArray(data, offset + Field.vx)).normalize();
}
