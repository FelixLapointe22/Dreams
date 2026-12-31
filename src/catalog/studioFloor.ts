import type { Ray } from 'three';
import { Field, SPLAT_STRIDE, SURFACE_PROFILE } from '../splats/layout.ts';
import type { ElementBlueprint } from '../types.ts';

// The pivot is the centre of the top face, at y=0 on the modelling grid.
export const FLOOR_RADIUS = 16, FLOOR_HEIGHT = .22;
const R = FLOOR_RADIUS, H = FLOOR_HEIGHT;
export const STUDIO_FLOOR = {
  id: 'studio-floor', name: 'Disque de sol', subtitle: 'Sol gris pâle · Ø 32 m',
  boundingRadius: Math.hypot(R, H), primitives: [],
} satisfies ElementBlueprint;

export function floorDistance(x: number, y: number, z: number): number {
  const edge = Math.sqrt(x * x + z * z) - R, plane = Math.abs(y + H * .5) - H * .5;
  return edge <= 0 || plane <= 0 ? Math.max(edge, plane) : Math.hypot(edge, plane);
}

/** Exact local ray / finite cylinder intersection. A broad sphere would
 * capture empty sky and obscure picks on smaller objects near the floor. */
export function floorHit({ origin: p, direction: d }: Ray): number {
  let near = -Infinity, far = Infinity;
  if (Math.abs(d.y) > 1e-9) {
    const top = -p.y / d.y, bottom = (-H - p.y) / d.y;
    near = Math.min(top, bottom);
    far = Math.max(top, bottom);
  } else if (p.y > 0 || p.y < -H) return Infinity;
  const a = d.x * d.x + d.z * d.z, c = p.x * p.x + p.z * p.z - R * R;
  if (a > 1e-15) {
    const b = p.x * d.x + p.z * d.z, det = b * b - a * c;
    if (det < 0) return Infinity;
    const h = Math.sqrt(det);
    near = Math.max(near, (-b - h) / a);
    far = Math.min(far, (-b + h) / a);
  } else if (c > 0) return Infinity;
  return far >= Math.max(0, near) ? (near >= 0 ? near : far) : Infinity;
}

// The same 2,048 patches serve shadows, bounds and flat PLY/SPLAT exports.
// The main pass draws the exact disc so large patches cannot obscure the
// feet or erase small brush marks according to camera angle.
export function floorSplats(): Float32Array {
  const records: number[] = [];
  function patch(x: number, y: number, z: number, ux: number, uy: number, uz: number,
    vx: number, vy: number, vz: number): void {
    const p = records.length;
    records.length += SPLAT_STRIDE;
    records.fill(0, p);
    records[p] = x; records[p + 1] = y; records[p + 2] = z;
    records[p + Field.ux] = ux; records[p + Field.uy] = uy; records[p + Field.uz] = uz;
    records[p + Field.vx] = vx; records[p + Field.vy] = vy; records[p + Field.vz] = vz;
    records[p + Field.red] = .565; records[p + Field.green] = .675; records[p + Field.blue] = .79;
    records[p + Field.thickness] = .001;
    records[p + Field.profile] = SURFACE_PROFILE;
    records[p + Field.opacity] = 1;
    records[p + Field.roughness] = .95;
  }
  for (const [y, n, side] of [[0, 21, 1], [-H, 12, -1]]) {
    const step = R / (n + .5);
    patch(0, y, 0, step * 1.5, 0, 0, 0, 0, -side * step * 1.5);
    for (let ring = 1; ring <= n; ring++) {
      for (let i = 0; i < ring * 6; i++) {
        const angle = (i + (ring % 2) * .5) * Math.PI / (3 * ring);
        const x = Math.cos(angle), z = Math.sin(angle);
        const r = ring * step, w = 1.53 * step, l = (ring === n ? .74 : 1.53) * step;
        patch(r * x, y, r * z, -w * z, 0, w * x, side * l * x, 0, side * l * z);
      }
    }
  }
  for (let i = 0; i < 192; i++) {
    const a = Math.PI * i / 96, x = Math.cos(a), z = Math.sin(a);
    patch(R * x, -H * .5, R * z, .76 * z, 0, -.76 * x, 0, H * .7, 0);
  }
  return Float32Array.from(records);
}
