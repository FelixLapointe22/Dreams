import * as THREE from 'three';
import { SPLAT_STRIDE, type SplatBufferChunk, type SplatProfileId } from '../types.ts';
import { Field } from '../splats/layout.ts';
import { createSample, sampleMaterial, type CompiledPrimitive } from './field.ts';
import type { Projection } from './brickSampler.ts';

interface Footprint {
  width: number;
  height: number;
  thickness: number;
  opacity: number;
}

const FOOTPRINTS: Record<SplatProfileId, Footprint> = {
  0: { width: 1.38, height: 1.38, thickness: 0.48, opacity: 0.96 },
  1: { width: 1.32, height: 0.96, thickness: 0.34, opacity: 0.98 },
  2: { width: 0.56, height: 2.15, thickness: 0.28, opacity: 0.96 },
  3: { width: 0.92, height: 0.92, thickness: 0.25, opacity: 0.99 },
  4: { width: 1.35, height: 1.25, thickness: 0.4, opacity: 0.96 },
};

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

export class SurfaceBrick implements SplatBufferChunk {
  #revision = 0;
  get revision(): number { return this.#revision; }
  count = 0;
  readonly data: Float32Array;
  private readonly projection: Projection;

  constructor(projection: Projection, primitives: readonly CompiledPrimitive[]) {
    this.projection = projection;
    this.data = new Float32Array(projection.samples.length / POINT_STRIDE * SPLAT_STRIDE);
    this.shade(primitives);
  }

  get sources(): ReadonlySet<number> { return this.projection.weights.sources; }

  shade(primitives: readonly CompiledPrimitive[]): void {
    const { samples, cellStep, levels, weights } = this.projection;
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
        if (h3 > keepProb) continue;
      }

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
      const baseRadius = step * 1.12 * sampleOut.looseness;
      const { width, height, thickness, opacity } = FOOTPRINTS[sampleOut.profile];
      const rx = baseRadius * width;
      const ry = baseRadius * height;

      const shadeJitter = 1.0 + (h2 - 0.5) * 0.08;
      const cr = Math.min(1, Math.max(0, sampleOut.r * shadeJitter));
      const cg = Math.min(1, Math.max(0, sampleOut.g * shadeJitter));
      const cb = Math.min(1, Math.max(0, sampleOut.b * shadeJitter));

      const offset = count++ * SPLAT_STRIDE;
      data[offset + Field.x] = px;
      data[offset + Field.y] = py;
      data[offset + Field.z] = pz;
      data[offset + Field.opacity] = opacity;
      data[offset + Field.ux] = tux * rx;
      data[offset + Field.uy] = tuy * rx;
      data[offset + Field.uz] = tuz * rx;
      data[offset + Field.profile] = sampleOut.profile;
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
      data[offset + Field.red] = cr;
      data[offset + Field.green] = cg;
      data[offset + Field.blue] = cb;
      data[offset + Field.roughness] = sampleOut.roughness;
      data[offset + Field.glow] = sampleOut.glow;
      data[offset + Field.thickness] = thickness;
      data[offset + Field.waxMetal] = sampleOut.waxMetal;
      data[offset + Field.hueCycle] = sampleOut.hueCycle;
      data[offset + Field.effect] = sampleOut.effect;
      data[offset + Field.effectAmount] = sampleOut.effectAmount;
    }
    if (count < this.count) data.fill(0, count * SPLAT_STRIDE, this.count * SPLAT_STRIDE);
    this.count = count;
    this.#revision++;
  }
}
