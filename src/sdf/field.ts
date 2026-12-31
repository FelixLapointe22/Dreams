import type { PrimitiveType, SculptPrimitive, SplatEffectId, SplatProfileId } from '../types.ts';
import { type Bounds, FINE_AXIS_THRESHOLD, MIN_SCULPT_AXIS, MIN_SCULPT_RADIUS, primitiveExtent } from './bounds.ts';

export const TYPE_TO_CODE = {
  sphere: 0,
  box: 1,
  cylinder: 2,
  capsule: 3,
  torus: 4,
  cone: 5,
  pyramid: 6,
} as const satisfies Record<PrimitiveType, number>;

const EMPTY_DISTANCE = 1e5;
const MIN_UNION_WEIGHT = 0.001;
const MIN_CUT_DEPTH = 0.02;

interface Material {
  recipe?: SculptPrimitive['recipe'];
  anchor?: string;
  r: number;
  g: number;
  b: number;
  profile: SplatProfileId;
  looseness: number;
  ruffle: number;
  roughness: number;
  waxMetal: number;
  glow: number;
  effect: SplatEffectId;
  effectAmount: number;
  hueCycle: number;
}

export interface SdfSampleResult extends Material {
  distance: number;
}

// Store the inverse rotation and scalar fields once per edit, outside the sampling loop.
export interface CompiledPrimitive extends Material, Bounds {
  typeCode: (typeof TYPE_TO_CODE)[PrimitiveType];
  isSub: boolean;
  px: number;
  py: number;
  pz: number;
  roundSphere: boolean;
  unrotated: boolean;
  m00: number;
  m01: number;
  m02: number;
  m10: number;
  m11: number;
  m12: number;
  m20: number;
  m21: number;
  m22: number;
  sx: number;
  sy: number;
  sz: number;
  minScale: number;
  fineStep: number;
  blend: number;
}

export function compilePrimitive(p: SculptPrimitive): CompiledPrimitive {
  // Normalized inverse quaternion, expanded directly into the three rows
  // below. Keep this hot path independent of the renderer in the worker.
  const [qx, qy, qz, qw] = p.quaternion;
  const length = Math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw);
  const inv = length ? 1 / length : 0;
  const x = -qx * inv, y = -qy * inv, z = -qz * inv, w = length ? qw * inv : 1;

  // Thin axes on authored non-uniform scenery retain their old tolerance.
  const uniform = p.scale[0] === p.scale[1] && p.scale[1] === p.scale[2];
  const floor = p.fineAxes ? MIN_SCULPT_AXIS : uniform ? MIN_SCULPT_RADIUS : .04;
  const sx = Math.max(floor, p.scale[0]);
  const sy = Math.max(floor, p.scale[1]);
  const sz = Math.max(floor, p.scale[2]);
  const minScale = Math.min(sx, sy, sz);
  const maxAxis = primitiveExtent(p);
  // Pressure changes depth, not the requested sampling density across the
  // footprint. Bound the step by the full thickness so a very light stroke
  // still gets local subdivision, without refining the entire nearby wall.
  const samplingAxis = Math.min(sx, p.tipHeight ?? sy, sz);
  const fineStep = minScale < FINE_AXIS_THRESHOLD && (uniform || p.fineAxes)
    ? Math.min(samplingAxis * (p.type === 'torus' ? .36 : .72), 2 * sy) : 0;

  return {
    anchor: p.id, recipe: p.recipe,
    typeCode: TYPE_TO_CODE[p.type],
    isSub: p.op === 'sub',
    px: p.position[0],
    py: p.position[1],
    pz: p.position[2],
    roundSphere: p.type === 'sphere' && sx === sy && sy === sz,
    unrotated: x === 0 && y === 0 && z === 0,
    m00: 1 - 2 * (y * y + z * z),
    m01: 2 * (x * y - w * z),
    m02: 2 * (x * z + w * y),
    m10: 2 * (x * y + w * z),
    m11: 1 - 2 * (x * x + z * z),
    m12: 2 * (y * z - w * x),
    m20: 2 * (x * z - w * y),
    m21: 2 * (y * z + w * x),
    m22: 1 - 2 * (x * x + y * y),
    sx,
    sy,
    sz,
    minScale,
    // Below the old minimum brush size, resolve the whole tip. On a torus
    // the tube is much thinner than the outer radius.
    fineStep,
    blend: Math.max(p.fineAxes ? Math.min(.005, minScale * .1) : .005, p.blend),
    r: p.color[0],
    g: p.color[1],
    b: p.color[2],
    profile: p.profile,
    looseness: p.looseness,
    ruffle: p.ruffle,
    roughness: p.roughness,
    waxMetal: p.waxMetal ?? 0,
    glow: p.glow,
    effect: p.effect ?? 0,
    effectAmount: p.effectAmount ?? 0,
    hueCycle: p.hueCycle ?? 0,
    minX: p.position[0] - maxAxis,
    minY: p.position[1] - maxAxis,
    minZ: p.position[2] - maxAxis,
    maxX: p.position[0] + maxAxis,
    maxY: p.position[1] + maxAxis,
    maxZ: p.position[2] + maxAxis,
  };
}

/** Convert a field-space band to a conservative world-space width. The
 * pyramid uses max(|x|, |z|), so its corners can extend along both axes. */
export function fieldStretch(p: CompiledPrimitive): number {
  const aspect = Math.max(p.sx, p.sy, p.sz) / p.minScale;
  return p.typeCode === TYPE_TO_CODE.pyramid ? aspect * Math.SQRT2 : aspect;
}

export function primitiveDistance(c: CompiledPrimitive, wx: number, wy: number, wz: number): number {
  const dx = wx - c.px;
  const dy = wy - c.py;
  const dz = wz - c.pz;

  // Brush spheres use uniform scales. Rotation and a round trip through
  // normalized coordinates are unnecessary for this very common case.
  if (c.roundSphere) {
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - c.sx;
  }

  // A stretched tip can still be aligned with the world axes.
  let lx = dx, ly = dy, lz = dz;
  if (!c.unrotated) {
    lx = c.m00 * dx + c.m01 * dy + c.m02 * dz;
    ly = c.m10 * dx + c.m11 * dy + c.m12 * dz;
    lz = c.m20 * dx + c.m21 * dy + c.m22 * dz;
  }
  lx /= c.sx;
  ly /= c.sy;
  lz /= c.sz;

  let dLocal = 0;
  switch (c.typeCode) {
    case TYPE_TO_CODE.sphere: {
      dLocal = Math.sqrt(lx * lx + ly * ly + lz * lz) - 1.0;
      break;
    }
    case TYPE_TO_CODE.box: {
      const round = 0.14;
      const qx = Math.abs(lx) - (0.82 - round);
      const qy = Math.abs(ly) - (0.82 - round);
      const qz = Math.abs(lz) - (0.82 - round);
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
      const outDist = Math.sqrt(ox * ox + oy * oy + oz * oz);
      const inDist = Math.min(Math.max(qx, Math.max(qy, qz)), 0);
      dLocal = outDist + inDist - round;
      break;
    }
    case TYPE_TO_CODE.cylinder: {
      const round = 0.08;
      const dr = Math.sqrt(lx * lx + lz * lz) - (0.82 - round);
      const dh = Math.abs(ly) - (0.85 - round);
      const or = Math.max(dr, 0), oh = Math.max(dh, 0);
      const outDist = Math.sqrt(or * or + oh * oh);
      const inDist = Math.min(Math.max(dr, dh), 0);
      dLocal = outDist + inDist - round;
      break;
    }
    case TYPE_TO_CODE.cone:
    case TYPE_TO_CODE.pyramid: {
      // Distance to the base and the nearest point of the sloping edge in
      // a half-section. The square radius gives four planar, axis-aligned
      // faces and a conservative step outside the corners of the pyramid.
      const r = c.typeCode === TYPE_TO_CODE.cone ? Math.sqrt(lx * lx + lz * lz) : Math.max(Math.abs(lx), Math.abs(lz));
      const h = .85 - ly;
      const t = Math.max(0, Math.min(1, (r * .82 + h * 1.7) / (.82 ** 2 + 1.7 ** 2)));
      const side = (r - t * .82) ** 2 + (h - t * 1.7) ** 2;
      const base = Math.max(0, r - .82) ** 2 + (ly + .85) ** 2;
      const sign = ly >= -.85 && r * 1.7 <= h * .82 ? -1 : 1;
      dLocal = sign * Math.sqrt(Math.min(side, base));
      break;
    }
    case TYPE_TO_CODE.capsule: {
      const dy = ly - Math.max(-0.55, Math.min(0.55, ly));
      dLocal = Math.sqrt(lx * lx + dy * dy + lz * lz) - 0.58;
      break;
    }
    case TYPE_TO_CODE.torus: {
      const qxz = Math.sqrt(lx * lx + lz * lz) - 0.72;
      dLocal = Math.sqrt(qxz * qxz + ly * ly) - 0.28;
      break;
    }
  }
  return dLocal * c.minScale;
}

/** Kept in sync with the material contract even for a purely subtractive field. */
export function createSample(): SdfSampleResult {
  return {
    distance: EMPTY_DISTANCE, r: 0.8, g: 0.75, b: 0.7, profile: 0, looseness: 1, ruffle: 0.1,
    roughness: 0.65, waxMetal: 0, glow: 0, effect: 0, effectAmount: 0, hueCycle: 0,
  };
}

const DEFAULT_MATERIAL = createSample();

function copyMaterial(out: Material, src: Material): void {
  out.r = src.r;
  out.g = src.g;
  out.b = src.b;
  out.profile = src.profile;
  out.anchor = src.anchor;
  out.recipe = src.recipe;
  out.looseness = src.looseness;
  out.ruffle = src.ruffle;
  out.roughness = src.roughness;
  out.waxMetal = src.waxMetal;
  out.glow = src.glow;
  out.effect = src.effect;
  out.effectAmount = src.effectAmount;
  out.hueCycle = src.hueCycle;
}

function blendFinish(out: Material, src: Material, keep: number, weight: number): void {
  out.r = out.r * keep + src.r * weight;
  out.g = out.g * keep + src.g * weight;
  out.b = out.b * keep + src.b * weight;
  out.roughness = out.roughness * keep + src.roughness * weight;
  out.waxMetal = out.waxMetal * keep + src.waxMetal * weight;
  out.glow = out.glow * keep + src.glow * weight;
}

function blendUnion(out: Material, src: Material, keep: number): void {
  const weight = 1 - keep;
  if (weight <= MIN_UNION_WEIGHT) return;
  blendFinish(out, src, keep, weight);
  out.looseness = out.looseness * keep + src.looseness * weight;
  out.ruffle = out.ruffle * keep + src.ruffle * weight;
  out.effectAmount = out.effectAmount * keep + src.effectAmount * weight;
  out.hueCycle = out.hueCycle * keep + src.hueCycle * weight;
  if (weight >= 0.5) {
    out.profile = src.profile;
    out.anchor = src.anchor;
    out.recipe = src.recipe;
    out.effect = src.effect;
  }
}

function blendCut(out: Material, src: Material, depth: number): void {
  if (depth <= MIN_CUT_DEPTH) return;
  const tint = Math.min(0.88, depth * 0.92);
  blendFinish(out, src, 1 - tint, tint);
  if (depth > 0.45) {
    out.profile = src.profile;
    out.anchor = src.anchor;
    out.recipe = src.recipe;
    out.effect = src.effect;
    out.effectAmount = src.effectAmount;
    out.hueCycle = src.hueCycle;
  }
}

/** A change of paint keeps the CSG operation order and its geometric weights.
 * Each point starts with one solid, followed by zero or more (index, weight) pairs.
 * The map restores scene indices even when every sample uses a different
 * subset of the tile. Indices stay valid until the next geometry edit. */
export class MaterialWeights {
  private readonly offsets = [0];
  private readonly values: number[] = [];
  readonly sources = new Set<number>();
  private readonly indices: ReadonlyMap<CompiledPrimitive, number>;

  constructor(indices: ReadonlyMap<CompiledPrimitive, number>) { this.indices = indices; }

  replace(p: CompiledPrimitive): void {
    this.values.length = this.offsets[this.offsets.length - 1];
    this.values.push(this.indices.get(p)!);
  }

  blend(p: CompiledPrimitive, factor: number): void {
    this.values.push(this.indices.get(p)!, factor);
  }

  finishPoint(): void {
    const begin = this.offsets[this.offsets.length - 1];
    this.sources.add(this.values[begin]);
    for (let i = begin + 1; i < this.values.length; i += 2) this.sources.add(this.values[i]);
    this.offsets.push(this.values.length);
  }

  pack(): PackedWeights {
    return { offsets: new Uint32Array(this.offsets), values: new Float64Array(this.values), sources: this.sources };
  }
}

export interface PackedWeights {
  offsets: Uint32Array<ArrayBuffer>;
  values: Float64Array<ArrayBuffer>;
  sources: Set<number>;
}

export function sampleMaterial(
  { offsets, values }: PackedWeights, point: number, primitives: readonly CompiledPrimitive[], out: Material,
): void {
  const start = offsets[point];
  copyMaterial(out, primitives[values[start]]);
  for (let i = start + 1; i < offsets[point + 1]; i += 2) {
    const source = primitives[values[i]];
    if (source.isSub) blendCut(out, source, values[i + 1]);
    else blendUnion(out, source, values[i + 1]);
  }
}

/** A long row of tiny overlapping spheres hands off from one dominant
 * sphere to the next. Their distances change together. Bound the difference
 * of squared distances on the whole ball (an affine function), then divide
 * by an upper bound on their sum. This avoids retaining a long, distant
 * prefix for every sample while keeping the same smooth minimum. */
function replacesSphere(a: CompiledPrimitive, b: CompiledPrimitive, previous: number, next: number, radius: number): boolean {
  if (!a.roundSphere || !b.roundSphere || a.isSub || b.isSub || a.sx !== b.sx) return false;
  const sum = previous + next + 2 * a.sx;
  const span = Math.sqrt((a.px - b.px) ** 2 + (a.py - b.py) ** 2 + (a.pz - b.pz) ** 2);
  return (previous - next) * sum - 2 * radius * span > b.blend * (sum + 2 * radius);
}

/**
 * Physics, picking, normals and surface sampling must agree on the same CSG field.
 * Only surface sampling supplies a material destination. The hot path allocates nothing.
 */
export function evaluateField(
  list: readonly CompiledPrimitive[], x: number, y: number, z: number,
  material?: Material, weights?: Pick<MaterialWeights, 'replace' | 'blend'>, nearby?: CompiledPrimitive[], radius = 0,
  prunePrefix = false,
): number {
  let distance = EMPTY_DISTANCE;
  let prefix = 0, drop = 0, floor = 0;
  if (nearby) nearby.length = 0;
  if (material && list[0]?.isSub) copyMaterial(material, DEFAULT_MATERIAL);
  for (let i = 0; i < list.length; i++) {
    const primitive = list[i];
    const d = primitiveDistance(primitive, x, y, z);
    const k = primitive.blend;
    if (nearby) {
      // Each operand can change by at most radius. Outside the blend band
      // plus twice that margin this operation has zero influence throughout
      // the neighborhood, or a new solid completely replaces the prefix.
      const delta = primitive.isSub ? d + distance : d - distance;
      const margin = k + 2 * radius;
      if (delta >= margin) continue;
      if (!primitive.isSub && (delta < -margin || (nearby.length === 1 && delta < -k &&
        replacesSphere(nearby[0], primitive, distance, d, radius)))) {
        nearby.length = 0;
        prefix = drop = 0;
      }
      if (prunePrefix && nearby.length >= 8 && !primitive.isSub) {
        // While a prefix still contributes, a cut cannot lower its value
        // and each smooth union can lower it by at most its blend width.
        // A deeper solid must have replaced that prefix across this ball.
        if (!prefix || floor < distance) {
          prefix = nearby.length;
          floor = distance;
        }
        floor -= k;
        if (d < floor - 2 * radius - 1e-9) {
          drop = prefix;
          prefix = 0;
        }
      }
      nearby.push(primitive);
    }
    if (distance > 9e4) {
      if (primitive.isSub) continue;
      distance = d;
      if (material) copyMaterial(material, primitive);
      weights?.replace(primitive);
    } else if (primitive.isSub) {
      if (distance + d >= k) continue;
      const h = Math.max(0, Math.min(1, 0.5 - (0.5 * (distance + d)) / k));
      distance = distance * (1 - h) + -d * h + k * h * (1 - h);
      if (material) blendCut(material, primitive, h);
      if (weights && h > MIN_CUT_DEPTH) weights.blend(primitive, h);
    } else {
      if (d - distance >= k) continue;
      const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (d - distance)) / k));
      distance = d * (1 - h) + distance * h - k * h * (1 - h);
      if (material) blendUnion(material, primitive, h);
      if (weights) {
        if (h === 0) weights.replace(primitive);
        else if (1 - h > MIN_UNION_WEIGHT) weights.blend(primitive, h);
      }
    }
  }
  if (nearby && drop) {
    nearby.copyWithin(0, drop);
    nearby.length -= drop;
  }
  return distance;
}
