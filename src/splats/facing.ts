import { Vector3 } from 'three';
import { Field, SPLAT_STRIDE, SURFACE_PROFILE } from './layout.ts';
import type { SplatRange } from './splatRanges.ts';

/** Conservative front-face test for the static part of a large play scene.
 * The shader turns nearly edge-on marks towards the eye. In the projected
 * basis the determinant is proportional to f + b * trace + b², where f is
 * (Û × V̂) · view, |trace| <= 2 and b = .82 * grazing / (1 - grazing).
 * For thickness <= .5 and f < -.4, 2b + b² < .35. Even at the shader's
 * maximum thickness (.85), f < -.5 is safe. Leave the rest to rasterization.
 */
export class FacingFilter {
  readonly planes: Int32Array;
  readonly eye = new Vector3(Infinity, Infinity, Infinity);

  private constructor(capacity: number) { this.planes = new Int32Array(capacity); }

  static build(data: Float32Array, capacity: number, ranges: readonly SplatRange[]): FacingFilter | undefined {
    // Skip imported surfaces (two-sided), small scenes and animated marks.
    // Estimate the potential saving before allocating four bytes per point.
    let samples = 0;
    for (const r of ranges) {
      if (r.slot || r.culled || r.floor) continue;
      for (let id = r.start; id < r.start + r.count; id += 64) {
        const k = id * SPLAT_STRIDE;
        if (data[k + Field.profile] !== SURFACE_PROFILE && !data[k + Field.effectAmount]) samples++;
      }
    }
    if (samples < 2048) return;
    const filter = new FacingFilter(capacity);
    for (const r of ranges) {
      if (r.slot || r.culled || r.floor) continue;
      const end = r.start + r.count;
      for (let id = r.start; id < end; id++) {
        const k = id * SPLAT_STRIDE;
        if (data[k + Field.profile] === SURFACE_PROFILE || data[k + Field.effectAmount]) continue;
        const x = data[k + Field.ux], y = data[k + Field.uy], z = data[k + Field.uz];
        const u = data[k + Field.vx], v = data[k + Field.vy], w = data[k + Field.vz];
        const a = x*x + y*y + z*z, b = u*u + v*v + w*w;
        if (a < 1e-9 || b < 1e-9) continue;
        // Cross product of the two unit axes, without re-normalising.
        // The two scales put the cutoffs at 49.6 and 49.5 respectively.
        const scale = (data[k + Field.thickness] <= .5 ? 124 : 99) / Math.sqrt(a * b);
        filter.planes[id] = (Math.round((y*w - z*v) * scale) & 255) |
          ((Math.round((z*u - x*w) * scale) & 255) << 8) |
          ((Math.round((x*v - y*u) * scale) & 255) << 16);
      }
    }
    return filter;
  }

  move(eye: Vector3): boolean {
    if (eye.distanceToSquared(this.eye) <= .0001) return false;
    this.eye.copy(eye);
    return true;
  }
}

// The rounding error of the three signed bytes is below sqrt(3)/2.
// Compare to 51 and add a margin of 2 for eye movement up to 1 cm.
// The squared test avoids an extra square root for every visible point.
export function turnedAway(q: number, x: number, y: number, z: number): boolean {
  const d = (q << 24 >> 24) * x + (q << 16 >> 24) * y + (q << 8 >> 24) * z + 2;
  return d < 0 && d*d > 51*51 * (x*x + y*y + z*z);
}
