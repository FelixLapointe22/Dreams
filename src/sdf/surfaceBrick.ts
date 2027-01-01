import * as THREE from 'three';
import { SPLAT_STRIDE, type SplatBufferChunk } from '../types.ts';
import { Field } from '../splats/layout.ts';
import { createSample, sampleMaterial, type CompiledPrimitive, type SdfSampleResult } from './field.ts';
import type { Projection } from './brickSampler.ts';

import { footprints, grain, profileAt, resolveMaterial, varyPigment } from '../splats/surfaceMaterial.ts';
import type { SurfaceStroke } from '../quality.ts';

// Keep projected points even when a sparse style hides them. A denser style can
// bring them back without ray marching, estimating normals or allocating a new buffer.
const POINT_STRIDE = 9;

/** Mean curvature of an ellipsoid at this normal. For the ubiquitous
 * spherical tip this is simply 1/r. The gradient is in object space. */
function curvature(p: CompiledPrimitive, n: THREE.Vector3): number {
  if (p.sx === p.sy && p.sy === p.sz) return 1 / p.sx;
  const x = (p.m00 * n.x + p.m01 * n.y + p.m02 * n.z) ** 2;
  const y = (p.m10 * n.x + p.m11 * n.y + p.m12 * n.z) ** 2;
  const z = (p.m20 * n.x + p.m21 * n.y + p.m22 * n.z) ** 2;
  const a = p.sx ** 2, b = p.sy ** 2, c = p.sz ** 2;
  return .5 * Math.sqrt(a * x + b * y + c * z) * ((1 - x) / a + (1 - y) / b + (1 - z) / c);
}

function writeFinish(data: Float32Array, offset: number, sample: SdfSampleResult, noise: number) {
  const jitter = 1 + (noise - .5) * .08;
  data[offset + Field.red] = Math.min(1, Math.max(0, sample.r * jitter));
  data[offset + Field.green] = Math.min(1, Math.max(0, sample.g * jitter));
  data[offset + Field.blue] = Math.min(1, Math.max(0, sample.b * jitter));
  data[offset + Field.roughness] = sample.roughness;
  data[offset + Field.glow] = sample.glow;
  data[offset + Field.waxMetal] = sample.waxMetal;
}

export class SurfaceBrick implements SplatBufferChunk {
  #revision = 0;
  get revision(): number { return this.#revision; }
  count = 0;
  readonly data: Float32Array;
  readonly zones?: Uint8Array;
  private readonly projection: Projection;

  constructor(projection: Projection, primitives: readonly CompiledPrimitive[],
    strokes?: readonly SurfaceStroke[], distance?: (x: number, y: number, z: number) => number) {
    this.projection = projection;
    if (projection.zones) this.zones = new Uint8Array(projection.zones.length);
    this.data = new Float32Array(projection.samples.length / POINT_STRIDE * SPLAT_STRIDE);
    this.shade(primitives, strokes, distance);
  }

  get samples() { return this.projection.samples; }

  get sources(): ReadonlySet<number> { return this.projection.weights.sources; }

  /** A plain coat on a matte surface preserves positions, tangents and
   * coverage. Sparse styles and local masks need the complete shading path.
   * Crossing into a polished finish can alter the normal and reflection seed. */
  private recoat(primitives: readonly CompiledPrimitive[]): boolean {
    const { samples, weights } = this.projection;
    if (this.count * POINT_STRIDE !== samples.length) return false;
    const { data } = this;
    const sample = createSample();
    let changed = false;
    for (let i = 0; i < this.count; ++i) {
      const offset = i * SPLAT_STRIDE, at = i * POINT_STRIDE;
      sampleMaterial(weights, i, primitives, sample);
      if (data[offset + Field.roughness] <= .5 || sample.roughness < .5) return false;
      const r = data[offset + Field.red], g = data[offset + Field.green], b = data[offset + Field.blue];
      const roughness = data[offset + Field.roughness], glow = data[offset + Field.glow], wax = data[offset + Field.waxMetal];
      writeFinish(data, offset, sample, samples[at + 7]);
      if (sample.recipe?.value) varyPigment(data, offset, sample.recipe, (samples[at + 6] * 4294967296) >>> 0);
      changed ||= r !== data[offset + Field.red] || g !== data[offset + Field.green] || b !== data[offset + Field.blue]
        || roughness !== data[offset + Field.roughness] || glow !== data[offset + Field.glow] || wax !== data[offset + Field.waxMetal];
    }
    if (changed) this.#revision++;
    return true;
  }

  shade(primitives: readonly CompiledPrimitive[], strokes?: readonly SurfaceStroke[],
    distance?: (x: number, y: number, z: number) => number, finishOnly = false): void {
    if (finishOnly && !strokes?.length && this.recoat(primitives)) return;
    const { samples, cellStep, levels, weights, limits } = this.projection;
    const data = this.data;
    const nVec = new THREE.Vector3();
    const uVec = new THREE.Vector3();
    const vVec = new THREE.Vector3();
    const upRef = new THREE.Vector3(0, 1, 0);
    const altRef = new THREE.Vector3(1, 0, 0);
    const sampleOut = createSample();
    let count = 0;
    for (let i = 0; i < samples.length; i += POINT_STRIDE) {
      const px = samples[i], py = samples[i + 1], pz = samples[i + 2];
      nVec.fromArray(samples, i + 3);
      const h1 = samples[i + 6], h2 = samples[i + 7], h3 = samples[i + 8];
      sampleMaterial(weights, i / POINT_STRIDE, primitives, sampleOut);

      if (sampleOut.looseness > 1.12) {
        const keepProb = Math.max(0.22, 1.0 / Math.pow(sampleOut.looseness, 1.35));
        const shoulder = limits && limits[4 * (i / POINT_STRIDE) + 3] > cellStep * .6;
        if (h3 > keepProb + (shoulder ? .05 : 0)) continue;
      }

      const recipe = sampleOut.recipe, key = (h1 * 4294967296) >>> 0;
      if (recipe) sampleOut.profile = profileAt(sampleOut.profile, recipe, key);
      const ref = Math.abs(nVec.y) < 0.92 ? upRef : altRef;
      uVec.crossVectors(ref, nVec).normalize();
      vVec.crossVectors(nVec, uVec).normalize();

      // Keep Flow (effect === 3) and Streaky (profile === 2) aligned along natural slope/up axis.
      const keepDirectional = sampleOut.profile === 2 || sampleOut.effect === 3;
      const spinAngle = keepDirectional
        ? (h1 - 0.5) * 0.38
        : h1 * Math.PI * 2.0;
      const cosA = Math.cos(spinAngle);
      const sinA = Math.sin(spinAngle);

      const tux = uVec.x * cosA + vVec.x * sinA;
      const tuy = uVec.y * cosA + vVec.y * sinA;
      const tuz = uVec.z * cosA + vVec.z * sinA;

      let tvx = -uVec.x * sinA + vVec.x * cosA;
      let tvy = -uVec.y * sinA + vVec.y * cosA;
      let tvz = -uVec.z * sinA + vVec.z * cosA;

      const polish = sampleOut.profile === 0 ? Math.min(1, Math.max(0, 1 - sampleOut.roughness * 2)) : 0;
      const ruffleAmt = sampleOut.ruffle * (h2 - 0.35) * 0.85 * (1 - polish * (1 - sampleOut.ruffle));
      if (Math.abs(ruffleAmt) > 0.005) {
        tvx = tvx + nVec.x * ruffleAmt;
        tvy = tvy + nVec.y * ruffleAmt;
        tvz = tvz + nVec.z * ruffleAmt;
        const invLen = 1 / Math.max(1e-5, Math.hypot(tvx, tvy, tvz));
        tvx *= invLen;
        tvy *= invLen;
        tvz *= invLen;
      }

      const step = levels ? cellStep / (1 << levels[i / POINT_STRIDE]) : cellStep;
      const baseRadius = step * 1.12 * sampleOut.looseness *
        (recipe?.size ? 1 + recipe.size * (2 * grain(key, recipe.seed, 1) - 1) : 1);
      const { width, height, thickness, opacity } = footprints[sampleOut.profile];
      const rx = baseRadius * width;
      const ry = baseRadius * height;

      if (this.zones) this.zones[count] = this.projection.zones![i / POINT_STRIDE];
      const offset = count++ * SPLAT_STRIDE;
      data[offset + Field.x] = px;
      data[offset + Field.y] = py;
      data[offset + Field.z] = pz;
      data[offset + Field.opacity] = opacity;
      data[offset + Field.ux] = tux * rx;
      data[offset + Field.uy] = tuy * rx;
      data[offset + Field.uz] = tuz * rx;
      data[offset + Field.profile] = sampleOut.profile + (recipe?.impasto ?? 0) * .25;
      data[offset + Field.vx] = tvx * ry;
      data[offset + Field.vy] = tvy * ry;
      data[offset + Field.vz] = tvz * ry;
      // An unanimated, smooth round dab does not sample its noise seed.
      // Use a negative value for the normal change across the patch. This
      // keeps a sharp reflection continuous across the curved surface.
      let seed = h1;
      if (polish > 0 && !sampleOut.effect && !sampleOut.hueCycle) {
        const first = weights.offsets[i / POINT_STRIDE];
        const source = primitives[weights.values[first]];
        if (source.typeCode === 0 && !source.isSub) {
          const isolated = first + 1 === weights.offsets[i / POINT_STRIDE + 1];
          seed = -Math.min(.4, rx * curvature(source, nVec)) * Math.min(1, polish * 1.4) * (isolated ? 1 : .45);
        }
      }
      data[offset + Field.seed] = seed;
      writeFinish(data, offset, sampleOut, h2);
      data[offset + Field.thickness] = thickness;
      data[offset + Field.hueCycle] = sampleOut.hueCycle;
      data[offset + Field.effect] = sampleOut.effect;
      data[offset + Field.effectAmount] = sampleOut.effectAmount;
      if (recipe?.value) varyPigment(data, offset, recipe, key);
      if (strokes?.length) resolveMaterial(data, offset, sampleOut.anchor!, nVec, strokes, key, distance);
      if (limits) constrainFootprint(data, offset, limits, 4 * (i / POINT_STRIDE), cellStep / 2);
    }
    if (count < this.count) data.fill(0, count * SPLAT_STRIDE, this.count * SPLAT_STRIDE);
    this.count = count;
    this.#revision++;
  }
}

// Scale only the cross-edge component. Preserve length along the contour.
function constrainFootprint(data: Float32Array, i: number, limits: Float32Array, j: number, limitsStep: number) {
  const radius = limits[j+3];
  if (!radius) return;
  const x = limits[j], y = limits[j+1], z = limits[j+2];
  const a = i + Field.ux, b = i + Field.vx;
  const u = x*data[a] + y*data[a+1] + z*data[a+2];
  const v = x*data[b] + y*data[b+1] + z*data[b+2];
  const length = Math.hypot(u, v);
  // Keep overlap on the shoulder of the strip where the small and large
  // sampling lattices meet. Fade the correction to zero away from the fold.
  const shoulder = Math.max(0, 1 - Math.abs(radius / limitsStep - 1.85) / .76);
  const overlap = 1 + .19 * shoulder;
  if (length * overlap <= radius && !shoulder) return;
  // Recover some of the area along the edge to bridge the fine strip.
  const along = overlap;
  const k = Math.min(radius / Math.max(length, 1e-10), along) - along;
  for (let d = 0; d < 3; d++) {
    data[a+d] = along*data[a+d] + u*k*limits[j+d];
    data[b+d] = along*data[b+d] + v*k*limits[j+d];
  }
}
