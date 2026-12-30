import type { Vector3 } from 'three';
import type { SplatRange } from './splatRanges.ts';
import { SPLAT_STRIDE, PREVIEW_FLAG } from './layout.ts';

const SORT_BUCKETS = 4096;

/** Stable counting sort of instance IDs. Keep the three coordinates hot in
 * cache instead of walking the entire material record on every camera turn. */
export class DepthSorter {
  readonly order: Uint32Array;
  private readonly centers: Float32Array;
  private readonly depths: Float64Array;
  private readonly buckets: Uint16Array;
  private readonly counts = new Uint32Array(SORT_BUCKETS);

  constructor(capacity: number, maxVisible = capacity) {
    this.order = new Uint32Array(maxVisible);
    this.centers = new Float32Array(capacity * 3);
    this.depths = new Float64Array(capacity);
    this.buckets = new Uint16Array(capacity);
  }

  /** Material-only edits need a texture update but no new depth order. */
  updateCenters(data: Float32Array, first: number, count: number): boolean {
    const centers = this.centers;
    let changed = false;
    const end = (first + count) * SPLAT_STRIDE;
    for (let i = first * SPLAT_STRIDE, j = first * 3; i < end; i += SPLAT_STRIDE, j += 3) {
      const x = data[i], y = data[i + 1], z = data[i + 2];
      if (x !== centers[j] || y !== centers[j + 1] || z !== centers[j + 2]) {
        centers[j] = x;
        centers[j + 1] = y;
        centers[j + 2] = z;
        changed = true;
      }
    }
    return changed;
  }

  /** Camera translation adds the same constant to every depth and cancels out. */
  sort(direction: Vector3, ranges: readonly SplatRange[]): void {
    const { x, y, z } = direction;
    const { depths, centers, buckets, counts, order } = this;
    let min = Infinity;
    let max = -Infinity;
    let count = 0;
    for (const range of ranges) {
      const shift = range.translation?.dot(direction) ?? 0;
      // Dotting each original centre with Mᵀ·direction is equivalent to
      // transforming all selected splats, with one matrix product per run.
      const m = range.linear?.elements;
      const dx = m ? m[0] * x + m[1] * y + m[2] * z : x;
      const dy = m ? m[3] * x + m[4] * y + m[5] * z : y;
      const dz = m ? m[6] * x + m[7] * y + m[8] * z : z;
      const end = (range.start + range.count) * 3;
      for (let off = range.start * 3; off < end; off += 3) {
        const depth = centers[off] * dx + centers[off + 1] * dy + centers[off + 2] * dz + shift;
        depths[count++] = depth;
        if (depth < min) min = depth;
        if (depth > max) max = depth;
      }
    }

    const scale = (SORT_BUCKETS - 1) / Math.max(1e-4, max - min);
    counts.fill(0);
    for (let i = 0; i < count; i++) {
      const bucket = ((max - depths[i]) * scale) | 0;
      buckets[i] = bucket;
      counts[bucket]++;
    }

    let running = 0;
    for (let i = 0; i < SORT_BUCKETS; i++) {
      const size = counts[i];
      counts[i] = running;
      running += size;
    }

    // Prefix sums are the next free slot in each bucket. Iterate in authored
    // order so equal depths blend identically across edits and camera moves.
    let i = 0;
    for (const range of ranges) {
      const flag = range.translation ? PREVIEW_FLAG : 0;
      const end = range.start + range.count;
      for (let id = range.start; id < end; id++) {
        order[counts[buckets[i++]]++] = id | flag;
      }
    }
  }
}
