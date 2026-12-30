import { Field, SPLAT_STRIDE, SURFACE_PROFILE } from '../splats/layout.ts';

/** Reproducible offset in a sampling interval, without periodic striping. */
export function jitter(i: number): number {
  let h = Math.imul(i + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Give a surface sample a circular footprint tangent to its normal. */
export function writePatch(data: Float32Array, p: number, x: number, y: number, z: number, radius: number): void {
  const length = Math.sqrt(x * x + y * y + z * z);
  const oriented = length > 1e-16;
  if (oriented) {
    x /= length;
    y /= length;
    z /= length;
  } else {
    x = y = 0;
    z = 1;
  }
  const horizontal = Math.abs(y) < .9;
  const norm = radius / Math.sqrt(z * z + (horizontal ? x * x : y * y));
  const ux = horizontal ? z * norm : 0;
  const uy = horizontal ? 0 : -z * norm;
  const uz = (horizontal ? -x : y) * norm;
  data[p + Field.ux] = ux;
  data[p + Field.uy] = uy;
  data[p + Field.uz] = uz;
  data[p + Field.vx] = y * uz - z * uy;
  data[p + Field.vy] = z * ux - x * uz;
  data[p + Field.vz] = x * uy - y * ux;
  data[p + Field.profile] = SURFACE_PROFILE;
  data[p + Field.thickness] = oriented ? .22 : 1;
  data[p + Field.roughness] = .82;
}
/** Fit a local plane through the sample and its neighbours. Choose the
 * best-conditioned 2D projection of the covariance matrix (largest minor).
 * Reject lines and volumetric clusters rather than inventing a surface. */
function fitNormal(data: Float32Array, p: number, nearby: Int32Array, n: number): boolean {
  let x = 0, y = 0, z = 0;
  let xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0;
  for (let i = 0; i < n; i++) {
    const q = nearby[i];
    const a = data[q] - data[p], b = data[q + 1] - data[p + 1], c = data[q + 2] - data[p + 2];
    x += a; y += b; z += c;
    xx += a * a; yy += b * b; zz += c * c;
    xy += a * b; xz += a * c; yz += b * c;
  }
  // The centre itself contributes one more sample at (0, 0, 0).
  const k = 1 / (n + 1);
  xx -= k * x * x; yy -= k * y * y; zz -= k * z * z;
  xy -= k * x * y; xz -= k * x * z; yz -= k * y * z;
  const dx = yy * zz - yz * yz, dy = xx * zz - xz * xz, dz = xx * yy - xy * xy;
  const trace = xx + yy + zz, best = Math.max(dx, dy, dz);
  if (best < trace * trace * .02 || best <= 0) return false;
  const a = xz * yz - xy * zz, b = xy * yz - xz * yy, c = xy * xz - yz * xx;
  const nx = best === dx ? dx : best === dy ? a : b;
  const ny = best === dx ? a : best === dy ? dy : c;
  const nz = best === dx ? b : best === dy ? c : dz;
  // Variance along this cofactor column, divided by total variance.
  const det = xx * dx + xy * a + xz * b;
  if (det * best > .04 * trace * (nx * nx + ny * ny + nz * nz)) return false;
  data[p + Field.ux] = nx / best;
  data[p + Field.uy] = ny / best;
  data[p + Field.uz] = nz / best;
  return true;
}

/** Point-only PLY files have no faces to sample. Use local density to size
 * the footprints. Bound work even for repeated or highly clustered points. */
export function shapePointCloud(data: Float32Array, span: number): void {
  const count = data.length / SPLAT_STRIDE;
  const typical = Math.max(.001, span / Math.sqrt(count));
  const cell = typical * 2.4;
  const nearby = new Int32Array(8), distances = new Float64Array(8);
  const buckets = new Int32Array(2 ** Math.ceil(Math.log2(count * 2))).fill(-1);
  const next = new Int32Array(count);
  function bucket(x: number, y: number, z: number): number {
    return (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (buckets.length - 1);
  }
  for (let i = 0; i < count; i++) {
    const p = i * SPLAT_STRIDE;
    const b = bucket(Math.floor(data[p] / cell), Math.floor(data[p + 1] / cell), Math.floor(data[p + 2] / cell));
    next[i] = buckets[b];
    buckets[b] = i;
  }
  for (let p = 0; p < data.length; p += SPLAT_STRIDE) {
    const x = data[p], y = data[p + 1], z = data[p + 2];
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
    let n = 0;
    distances.fill(Infinity);
    for (let a = cx - 1; a <= cx + 1; a++) for (let b = cy - 1; b <= cy + 1; b++) for (let c = cz - 1; c <= cz + 1; c++) {
      let inspected = 0;
      for (let i = buckets[bucket(a, b, c)]; i !== -1 && inspected++ < 64; i = next[i]) {
        const q = i * SPLAT_STRIDE;
        const d2 = (x - data[q]) ** 2 + (y - data[q + 1]) ** 2 + (z - data[q + 2]) ** 2;
        if (!d2 || d2 >= distances[7] || d2 > cell * cell) continue;
        // A hash collision must not count the same neighbour twice.
        if (Math.floor(data[q] / cell) !== a || Math.floor(data[q + 1] / cell) !== b || Math.floor(data[q + 2] / cell) !== c) continue;
        let j = Math.min(n, 7);
        while (j && distances[j - 1] > d2) {
          distances[j] = distances[j - 1];
          nearby[j] = nearby[j - 1];
          j--;
        }
        nearby[j] = q;
        distances[j] = d2;
        n = Math.min(n + 1, 8);
      }
    }
    // A large gap separates two clusters. Keep their footprints independent.
    for (let i = 2; i < n; i++) {
      if (distances[i] > 9 * distances[i - 1]) { n = i; break; }
    }
    let reliable = true;
    if (n >= 5 && !data[p + Field.ux] && !data[p + Field.uy] && !data[p + Field.uz]) {
      // At a crease, retry on the smaller patch before falling back to dots.
      reliable = fitNormal(data, p, nearby, n) || (n > 5 && fitNormal(data, p, nearby, 5));
    }
    // Estimate area per point from the disc occupied by the nearest samples.
    const spacing = n >= 5 ? Math.sqrt(Math.PI * distances[n - 1] / n)
      : n ? Math.sqrt(distances[Math.min(n, 2) - 1]) : typical;
    const radius = Math.min(Math.max(.001, span * .16), Math.max(typical * .08, spacing * 1.9));
    writePatch(data, p, data[p + Field.ux], data[p + Field.uy], data[p + Field.uz], reliable ? radius : radius * .62);
  }
}
