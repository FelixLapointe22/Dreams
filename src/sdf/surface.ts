import * as THREE from 'three';
import { evaluateField, type CompiledPrimitive, type SdfSampleResult } from './field.ts';
import { contactDistance } from './contact.ts';
import { RayField } from './rayField.ts';
import { fieldNormal, NORMAL_STEP } from './normal.ts';

// Testing every shape is as fast as finding the local ones below this.
const FEW_SHAPES = 24;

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
  private rays?: { field: RayField; list: CompiledPrimitive[]; length: number };

  constructor(compiled: CompiledPrimitive[] = []) {
    this.compiled = compiled;
  }

  snapshot(): SdfSurface {
    const surface = new SdfSurface(this.compiled.slice());
    const field = this.localField();
    if (field) surface.rays = { field, list: surface.compiled, length: surface.compiled.length };
    return surface;
  }

  /** Call after replacing geometry in place. A new list or a different
   * length is noticed without it, and a new material keeps every distance. */
  protected reshaped(): void { this.rays = undefined; }

  private localField(): RayField | undefined {
    const { compiled, rays } = this;
    return rays?.list === compiled && rays.length === compiled.length ? rays.field : undefined;
  }

  private rayField(): RayField | undefined {
    const { compiled } = this;
    if (compiled.length < FEW_SHAPES) return;
    const current = this.localField();
    if (current) return current;
    const field = new RayField(compiled.slice());
    this.rays = { field, list: compiled, length: compiled.length };
    return field;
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
    const field = this.rayField();
    const exit = field?.exit(origin, direction) ?? Infinity;
    if (exit < t) return result;
    const end = Math.min(maxDist, exit);
    for (let step = 0; step < 144; step++) {
      const px = origin.x + direction.x * t;
      const py = origin.y + direction.y * t;
      const pz = origin.z + direction.z * t;
      // Most rays finish in the first few steps. For slower rays use the
      // same bounded neighborhood as projection. Never step beyond it
      // using a slope computed from only the nearby shapes.
      const span = Math.max(previous * 8, tolerance * 2);
      if (step === 12) nearby = [];
      const shapes = field?.around(px, py, pz, nearby ? span : previous * .25) ?? this.compiled;
      const d = nearby ? evaluateField(shapes, px, py, pz, undefined, undefined, nearby, span)
        : evaluateField(shapes, px, py, pz);
      if (d < tolerance) {
        const slope = fieldNormal(shapes, px, py, pz, result.normal, Math.min(NORMAL_STEP, tolerance * 2));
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
      if (t > end) break;
    }
    return result;
  }
}
