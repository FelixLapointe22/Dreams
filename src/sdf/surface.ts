import * as THREE from 'three';
import { evaluateField, type CompiledPrimitive, type SdfSampleResult } from './field.ts';
import { contactDistance } from './contact.ts';
import { fieldNormal, NORMAL_STEP } from './normal.ts';

export interface RaycastHit {
  hit: boolean;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  distance: number;
}

/** A stretched shape reports a conservative distance in units of its
 * shortest axis. Along the ray its field can change much more slowly.
 * A smooth union/cut blends derivatives, so their maximum is a safe bound. */
function raySlope(shapes: CompiledPrimitive[], dir: THREE.Vector3): number {
  const { x, y, z } = dir;
  let maximum = 0;
  for (const p of shapes) {
    if (p.sx === p.sy && p.sy === p.sz) return 1;
    const dx = (p.m00 * x + p.m01 * y + p.m02 * z) / p.sx;
    const dy = (p.m10 * x + p.m11 * y + p.m12 * z) / p.sy;
    const dz = (p.m20 * x + p.m21 * y + p.m22 * z) / p.sz;
    maximum = Math.max(maximum, (dx * dx + dy * dy + dz * dz) * p.minScale ** 2);
  }
  return maximum > 0 ? Math.sqrt(maximum) : 1;
}

/** Surface queries only. A stroke can retain the initial shape without duplicating
 * any splat buffers or resampling the scene. Compiled primitives are replaced on edit. */
export class SdfSurface {
  protected compiled: CompiledPrimitive[];

  constructor(compiled: CompiledPrimitive[] = []) {
    this.compiled = compiled;
  }

  snapshot(): SdfSurface {
    return new SdfSurface(this.compiled.slice());
  }

  readonly distanceAt = (x: number, y: number, z: number) => this.evaluateDistance(x, y, z);

  hasUniqueAnchor(id: string) {
    let found = false;
    for (const p of this.compiled) {
      if (p.anchor !== id) continue;
      if (found) return false;
      found = true;
    }
    return found;
  }

  anchorAt(point: THREE.Vector3): string | undefined {
    let id: string | undefined;
    evaluateField(this.compiled, point.x, point.y, point.z, undefined, {
      replace: p => { id = p.anchor; }, blend: (p, w) => { if (p.isSub ? w > .45 : w <= .5) id = p.anchor; },
    });
    return id;
  }

  public evaluateDistance(wx: number, wy: number, wz: number): number {
    return evaluateField(this.compiled, wx, wy, wz);
  }

  public contactDistance(x: number, y: number, z: number): number {
    return contactDistance(this.compiled, x, y, z);
  }

  public evaluateFull(wx: number, wy: number, wz: number, out: SdfSampleResult): SdfSampleResult {
    out.distance = evaluateField(this.compiled, wx, wy, wz, out);
    return out;
  }

  public evaluateNormal(wx: number, wy: number, wz: number, outNormal: THREE.Vector3): THREE.Vector3 {
    fieldNormal(this.compiled, wx, wy, wz, outNormal);
    return outNormal;
  }

  public raycast(origin: THREE.Vector3, direction: THREE.Vector3, maxDist = 45, tolerance = .008): RaycastHit {
    const result: RaycastHit = {
      hit: false,
      point: new THREE.Vector3(),
      normal: new THREE.Vector3(0, 1, 0),
      distance: 0,
    };
    if (this.compiled.length === 0) return result;

    let t = 0.05;
    let previous = 0;
    let nearby: CompiledPrimitive[] | undefined;
    for (let step = 0; step < 144; step++) {
      const px = origin.x + direction.x * t;
      const py = origin.y + direction.y * t;
      const pz = origin.z + direction.z * t;
      // Most rays finish in the first few steps. For slower rays use the
      // same bounded neighborhood as projection. Never step beyond it
      // using a slope computed from only the nearby shapes.
      const span = Math.max(previous * 8, tolerance * 2);
      if (step === 12) nearby = [];
      const d = nearby ? evaluateField(this.compiled, px, py, pz, undefined, undefined, nearby, span)
        : this.evaluateDistance(px, py, pz);
      if (d < tolerance) {
        const slope = fieldNormal(this.compiled, px, py, pz, result.normal, Math.min(NORMAL_STEP, tolerance * 2));
        if (d <= 0 || d < tolerance * Math.max(.01, slope)) {
          result.hit = true;
          result.distance = t;
          result.point.set(px, py, pz);
          return result;
        }
      }
      const safe = nearby ? Math.min(span, d / raySlope(nearby, direction)) : d;
      t += Math.max(d * .88, safe * .88);
      previous = d;
      if (t > maxDist) break;
    }
    return result;
  }
}
