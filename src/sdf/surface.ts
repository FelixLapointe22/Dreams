import * as THREE from 'three';
import { evaluateField, type CompiledPrimitive, type SdfSampleResult } from './field.ts';
import { fieldNormal, NORMAL_STEP } from './normal.ts';

export interface RaycastHit {
  hit: boolean;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  distance: number;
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

  public evaluateDistance(wx: number, wy: number, wz: number): number {
    return evaluateField(this.compiled, wx, wy, wz);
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
    for (let step = 0; step < 84; step++) {
      const px = origin.x + direction.x * t;
      const py = origin.y + direction.y * t;
      const pz = origin.z + direction.z * t;
      const d = this.evaluateDistance(px, py, pz);
      if (d < tolerance) {
        result.hit = true;
        result.distance = t;
        result.point.set(px, py, pz);
        fieldNormal(this.compiled, px, py, pz, result.normal, Math.min(NORMAL_STEP, tolerance * 2));
        return result;
      }
      t += Math.max(tolerance * 1.875, d * 0.88);
      if (t > maxDist) break;
    }
    return result;
  }
}
