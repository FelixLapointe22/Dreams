import { SPLAT_STRIDE, type Point3, type ScanSource } from '../types.ts';
import { Field, vectorLength } from '../splats/layout.ts';

const COLLISION_OPACITY = 0.35;
const N = 32;
const SIZE = N ** 3;
const neighbors: [number, number, number, number][] = [];
for (let z = -1; z <= 0; z++) {
  for (let y = -1; y <= 1; y++) {
    for (let x = -1; x <= 1; x++) {
      if (x + y * N + z * N * N < 0) neighbors.push([x, y, z, Math.hypot(x, y, z)]);
    }
  }
}

export interface CollisionGrid {
  origin: Point3;
  cell: number;
  distances: Float32Array;
}

export interface ScanAsset extends ScanSource {
  radius: number;
  grid: CollisionGrid | null;
}

/** Forward/backward 26-neighbour chamfer transform in voxel units. */
function distances(mask: Uint8Array, seed: number): Float32Array {
  const result = new Float32Array(SIZE);
  for (let i = 0; i < SIZE; i++) result[i] = mask[i] === seed ? 0 : N * 2;
  for (const dir of [1, -1]) {
    for (let i = dir === 1 ? 0 : SIZE - 1; i >= 0 && i < SIZE; i += dir) {
      if (!result[i]) continue;
      const x = i % N, y = Math.floor(i / N) % N, z = Math.floor(i / (N * N));
      for (const [dx, dy, dz, weight] of neighbors) {
        const a = x + dx * dir, b = y + dy * dir, c = z + dz * dir;
        if (a < 0 || b < 0 || c < 0 || a >= N || b >= N || c >= N) continue;
        const candidate = result[a + N * (b + c * N)] + weight;
        if (candidate < result[i]) result[i] = candidate;
      }
    }
  }
  return result;
}

export function buildScanAsset(source: ScanSource): ScanAsset {
  const { data } = source;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let radius = 0;
  for (let i = 0; i < data.length; i += SPLAT_STRIDE) {
    const extent = Math.max(vectorLength(data, i + Field.ux), vectorLength(data, i + Field.vx));
    radius = Math.max(radius, vectorLength(data, i + Field.x) + extent);
    if (data[i + Field.opacity] <= COLLISION_OPACITY) continue;
    for (let k = 0; k < 3; k++) {
      const r = Math.hypot(data[i + Field.ux + k], data[i + Field.vx + k]);
      min[k] = Math.min(min[k], data[i + Field.x + k] - r);
      max[k] = Math.max(max[k], data[i + Field.x + k] + r);
    }
  }
  if (!Number.isFinite(min[0])) return { ...source, radius, grid: null };
  const cell = Math.max(0.01, ...max.map((v, k) => v - min[k])) / (N - 4);
  const origin = min.map((v, k) => (max[k] + v - cell * (N - 1)) / 2) as Point3;
  const mask = new Uint8Array(SIZE);
  const voxel = (p: number, axis: number) => Math.max(0, Math.min(N - 1, Math.round((p - origin[axis]) / cell)));

  // Stamp the centre and larger tangent footprints. Bound work for outlier scales.
  for (let i = 0; i < data.length; i += SPLAT_STRIDE) {
    if (data[i + Field.opacity] <= COLLISION_OPACITY) continue;
    const nu = Math.min(4, Math.round(vectorLength(data, i + Field.ux) / cell));
    const nv = Math.min(4, Math.round(vectorLength(data, i + Field.vx) / cell));
    for (let a = -nu; a <= nu; a++) for (let b = -nv; b <= nv; b++) {
      const u = a / (nu || 1), v = b / (nv || 1);
      if (u * u + v * v > 1) continue;
      const x = voxel(data[i + Field.x] + u * data[i + Field.ux] + v * data[i + Field.vx], 0);
      const y = voxel(data[i + Field.y] + u * data[i + Field.uy] + v * data[i + Field.vy], 1);
      const z = voxel(data[i + Field.z] + u * data[i + Field.uz] + v * data[i + Field.vz], 2);
      mask[x + N * (y + N * z)] = 1;
    }
  }
  const outside = distances(mask, 1), inside = distances(mask, 0);
  for (let i = 0; i < SIZE; i++) {
    outside[i] = cell * (mask[i] ? 0.5 - inside[i] : outside[i] - 0.5);
  }
  return { ...source, radius, grid: { origin, cell, distances: outside } };
}

const clamp = (x: number) => Math.min(N - 1, Math.max(0, x));
const mix = (a: number, b: number, t: number) => a + t * (b - a);

export function sampleGrid(grid: CollisionGrid | null, x: number, y: number, z: number): number {
  if (!grid) return Infinity;
  const { origin, cell, distances: d } = grid;
  const gx = (x - origin[0]) / cell, gy = (y - origin[1]) / cell, gz = (z - origin[2]) / cell;
  const a = clamp(gx), b = clamp(gy), c = clamp(gz);
  const ix = Math.min(N-2, Math.floor(a)), iy = Math.min(N-2, Math.floor(b)), iz = Math.min(N-2, Math.floor(c));
  const tx = a - ix, ty = b - iy;
  const i = ix + N * (iy + N * iz);
  const plane = (j: number) => mix(mix(d[j], d[j+1], tx), mix(d[j+N], d[j+N+1], tx), ty);
  const value = mix(plane(i), plane(i + N * N), c - iz);
  // A clamped edge sample must not extend the solid indefinitely outside the grid.
  if (a === gx && b === gy && c === gz) return value;
  return Math.hypot(Math.max(0, value), cell * (gx - a), cell * (gy - b), cell * (gz - c));
}
