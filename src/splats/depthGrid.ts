import { Vector3 } from 'three';
import type { SplatRange } from './splatRanges.ts';

// Cache the bounds of untouched sections while the user sculpts.
// A block often covers the end of one brick and the beginning of the
// next. Keep the prefix and the section after a gap independently.
const BLOCK = 512;
const BOX_SIZE = 8; // First, end, min XYZ and max XYZ.
const STRIDE = BOX_SIZE * 2;

const MAIN_BINS = 8192;
// Leave another quarter of the scene on either side for nearby motion.
const LINEAR = MAIN_BINS + 2 * 2048;
const EXTRA = 8192;
export const SORT_BUCKETS = LINEAR + EXTRA * 2;

// Do not clamp every point beyond the original bounds into one bin.
// Logarithmic tails preserve order over long excursions and keep the
// entire histogram, including the rejected bucket, addressable by Uint16.
function outside(distance: number): number {
  return Math.min(EXTRA - 1, Math.floor(512 * Math.log2(1 + distance / 512)));
}

export function depthBucket(offset: number): number {
  const t = offset + LINEAR * .5;
  if (t < 0) return EXTRA - 1 - outside(-t);
  if (t >= LINEAR) return EXTRA + LINEAR + outside(t - LINEAR);
  return EXTRA + (t | 0);
}

function measure(centers: Float32Array, first: number, last: number, boxes: Float64Array, b: number): void {
  let ax = Infinity, ay = Infinity, az = Infinity;
  let bx = -Infinity, by = -Infinity, bz = -Infinity;
  for (let i = 3 * first; i < 3 * last; i += 3) {
    const x = centers[i], y = centers[i + 1], z = centers[i + 2];
    ax = Math.min(ax, x); ay = Math.min(ay, y); az = Math.min(az, z);
    bx = Math.max(bx, x); by = Math.max(by, y); bz = Math.max(bz, z);
  }
  boxes[b] = first; boxes[b + 1] = last;
  boxes[b + 2] = ax; boxes[b + 3] = ay; boxes[b + 4] = az;
  boxes[b + 5] = bx; boxes[b + 6] = by; boxes[b + 7] = bz;
}

/** Quantize against the authored scene. If the front or back of a moving
 * object sets the interval each frame, even stationary dabs change ties
 * and their transparent edges shimmer under a perfectly still camera. */
export class DepthGrid {
  origin = 0;
  scale = 1;
  private readonly center = new Vector3();
  private readonly size = new Vector3();
  private readonly spans: number[] = [];
  private fitted = false;
  private blocks?: Float64Array;
  private playbackEnd?: number;

  /** Freeze on the first draw, after resolving opaque floors and before
   * the dynamic tail. Re-entering play starts a fresh snapshot. */
  preparePlayback(end?: number): boolean {
    if (end === undefined && this.playbackEnd === undefined) return false;
    this.playbackEnd = end;
    this.blocks = undefined;
    this.fitted = false;
    return true;
  }

  changed(first: number, count: number): void {
    // Streamed CPU poses and particles must not resize a running grid.
    if (this.playbackEnd !== undefined) return;
    this.fitted = false;
    this.blocks?.fill(0, STRIDE * Math.floor(first / BLOCK), STRIDE * Math.ceil((first + count) / BLOCK));
  }

  project(direction: Vector3, ranges: readonly SplatRange[], centers: Float32Array): boolean {
    let refit = false;
    if (!this.fitted || this.playbackEnd === undefined) {
      refit = this.layoutChanged(ranges) || !this.fitted;
      if (refit) this.fit(centers);
    }
    const { x, y, z } = direction, { size } = this;
    const span = Math.abs(x * size.x) + Math.abs(y * size.y) + Math.abs(z * size.z);
    this.origin = direction.dot(this.center);
    this.scale = MAIN_BINS / Math.max(.25, span);
    return refit;
  }

  // Include culled centres. Culling and selections can split a run, but
  // only a change to the occupied intervals (including gaps) needs a fit.
  private layoutChanged(ranges: readonly SplatRange[]): boolean {
    const { spans } = this, limit = this.playbackEnd ?? Infinity;
    let changed = false, n = 0;
    for (let i = 0; i < ranges.length; i++) {
      const { start, count, floor } = ranges[i];
      if (floor || !count || start >= limit) continue;
      let end = start + count;
      while (i + 1 < ranges.length && ranges[i + 1].start === end && !ranges[i + 1].floor) {
        end += ranges[++i].count;
      }
      end = Math.min(end, limit);
      if (spans[n] !== start || spans[n + 1] !== end) changed = true;
      spans[n++] = start;
      spans[n++] = end;
    }
    if (n !== spans.length) changed = true;
    spans.length = n;
    return changed;
  }

  private fit(centers: Float32Array): void {
    const { spans } = this;
    const capacity = centers.length / 3;
    // Play fits just once. A single pair of boxes suffices there.
    const step = this.playbackEnd === undefined ? BLOCK : Math.max(1, capacity);
    const boxes = this.blocks ??= new Float64Array(STRIDE * Math.ceil(capacity / step));
    let x0 = Infinity, y0 = Infinity, z0 = Infinity;
    let x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let j = 0; j < spans.length; j += 2) {
      const end = spans[j + 1];
      for (let first = spans[j]; first < end;) {
        const block = Math.floor(first / step);
        const b = STRIDE * block + (first % step ? BOX_SIZE : 0);
        const last = Math.min((block + 1) * step, end);
        // Require the same endpoints, including partial blocks next to a
        // gap or a deleted point. No stale padding contributes to a fit.
        if (boxes[b] !== first || boxes[b + 1] !== last) {
          measure(centers, first, last, boxes, b);
        }
        x0 = Math.min(x0, boxes[b + 2]); y0 = Math.min(y0, boxes[b + 3]); z0 = Math.min(z0, boxes[b + 4]);
        x1 = Math.max(x1, boxes[b + 5]); y1 = Math.max(y1, boxes[b + 6]); z1 = Math.max(z1, boxes[b + 7]);
        first = last;
      }
    }
    if (spans.length) {
      this.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      this.size.set(x1 - x0, y1 - y0, z1 - z0);
    } else {
      this.center.setScalar(0);
      this.size.setScalar(0);
    }
    this.fitted = true;
  }
}
