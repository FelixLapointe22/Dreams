import type { Vector3 } from 'three';
import { turnedAway, type FacingFilter } from './facing.ts';
import type { SplatRange } from './splatRanges.ts';
import { SPLAT_STRIDE, PREVIEW_FLAG, INDEX_BITS, INDEX_MASK, MUTED_FLAG } from './layout.ts';
import { DepthGrid, depthBucket, SORT_BUCKETS } from './depthGrid.ts';

// Start, count, three projection coefficients, depth offset and flags.
const RUN_SIZE = 7;
// The preview tag uses all five bits. A nonzero field marks either an
// editor transform or one of the animation matrices.
const POSE_BITS = PREVIEW_FLAG;

/** Stable counting sort of instance IDs. Keep the three coordinates hot in
 * cache instead of walking the entire material record on every camera turn. */
export class DepthSorter {
  readonly order: Uint32Array;
  private readonly centers: Float32Array;
  private readonly buckets: Uint16Array;
  // A final bucket beyond the visible order holds rejected back faces.
  private readonly counts = new Uint32Array(SORT_BUCKETS + 1);
  private facing?: FacingFilter;

  setFacing(filter?: FacingFilter, eye?: Vector3): boolean {
    const moved = eye && filter?.move(eye);
    if (!moved && filter === this.facing) return false;
    this.facing = filter;
    this.staticKeyLength = 0;
    return true;
  }

  // Reuse the order of the scenery when the camera stops. Only allocate
  // on the first merge, with fixed IDs at the front and moving IDs after.
  private scratch?: Uint32Array;
  private readonly ends = new Uint32Array(SORT_BUCKETS);
  private staticKey = new Int32Array(16 * 3);
  private readonly axis = new Float64Array(3);
  private staticKeyLength = 0;
  private saved = false;
  private readonly grid = new DepthGrid();

  preparePlayback(end?: number): boolean {
    if (!this.grid.preparePlayback(end)) return false;
    this.staticKeyLength = 0;
    return true;
  }

  constructor(capacity: number, maxVisible = capacity) {
    this.order = new Uint32Array(maxVisible);
    this.centers = new Float32Array(capacity * 3);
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
    if (changed) {
      this.staticKeyLength = 0;
      this.grid.changed(first, count);
    }
    return changed;
  }

  // Keep the hot loops monomorphic. Optional fields on SplatRange change
  // at the first drag or animation. Reading those directly while sorting
  // caused a one-frame stall with large selections. Use doubles to keep
  // the same depth buckets as the unbatched matrix calculations.
  private runs = new Float64Array(RUN_SIZE * 16);

  /** Camera translation adds the same constant to every depth and cancels out. */
  sort(direction: Vector3, ranges: readonly SplatRange[]): number {
    const { x, y, z } = direction;
    if (ranges.length * RUN_SIZE > this.runs.length) {
      const capacity = 2 ** Math.ceil(Math.log2(ranges.length));
      this.runs = new Float64Array(RUN_SIZE * capacity);
      this.staticKey = new Int32Array(3 * capacity);
      this.staticKeyLength = 0;
    }
    if (this.grid.project(direction, ranges, this.centers)) this.staticKeyLength = 0;
    const { runs, staticKey, axis } = this;
    let used = 0, fixed = 0, moving = 0, end = 0, key = 0;
    let ordered = true;
    let same = this.staticKeyLength > 0 && axis[0] === x && axis[1] === y && axis[2] === z;
    axis[0] = x;
    axis[1] = y;
    axis[2] = z;
    for (const range of ranges) {
      if (range.floor || range.culled || !range.count) continue;
      const pose = range.slot ? range.slot << INDEX_BITS : range.translation ? PREVIEW_FLAG : 0;
      const size = range.count;
      const flag = range.muted ? pose | MUTED_FLAG : pose;
      // A numeric ID tie-break is valid only for disjoint ranges in
      // ascending order. Other layouts keep the full stable sort.
      if (range.start < end || (!pose && range.linear)) ordered = false;
      end = range.start + range.count;
      if (pose) moving += range.count;
      else {
        // Count static spans separately. An animation crossing a plane can
        // split its own range without affecting a single static record.
        fixed += size;
        if (same && (staticKey[key] !== range.start || staticKey[key + 1] !== size ||
            staticKey[key + 2] !== flag)) same = false;
        staticKey[key++] = range.start;
        staticKey[key++] = size;
        staticKey[key++] = flag;
      }
      runs[used++] = range.start;
      runs[used++] = size;
      // Dotting each original centre with Mᵀ·direction is equivalent to
      // transforming all selected splats, with one matrix product per run.
      const m = range.linear?.elements;
      runs[used++] = m ? m[0] * x + m[1] * y + m[2] * z : x;
      runs[used++] = m ? m[3] * x + m[4] * y + m[5] * z : y;
      runs[used++] = m ? m[6] * x + m[7] * y + m[8] * z : z;
      runs[used++] = range.translation?.dot(direction) ?? 0;
      runs[used++] = flag;
    }
    // For very large movers a full sort is cheaper.
    const eligible = ordered && fixed >= 65_536 && moving > 0 && moving <= fixed;
    if (eligible && same && key === this.staticKeyLength) {
      if (!this.saved) this.saveScenery();
      return this.scatter(used, true);
    }
    this.saved = false;
    this.staticKeyLength = eligible ? key : 0;
    return this.scatter(used, false);
  }

  private saveScenery(): void {
    // After scatter, counts is the exclusive end of each sorted bucket.
    const fixed = this.scratch ??= new Uint32Array(this.order.length);
    let n = 0, j = 0;
    for (let i = 0; i < SORT_BUCKETS; i++) {
      const end = this.counts[i];
      while (j < end) {
        const id = this.order[j++];
        if (!(id & POSE_BITS)) fixed[n++] = id;
      }
      this.ends[i] = n;
    }
    this.saved = true;
  }

  private scatter(used: number, merge: boolean): number {
    const { runs, centers, facing, buckets, counts } = this;
    const { origin, scale } = this.grid;
    counts.fill(0);
    const normals = facing?.planes;
    const eyeX = facing?.eye.x ?? 0, eyeY = facing?.eye.y ?? 0, eyeZ = facing?.eye.z ?? 0;
    let count = 0;
    for (let i = 0; i < used; i += RUN_SIZE) {
      const flag = runs[i + 6] | 0;
      if (merge && !(flag & POSE_BITS)) continue;
      const start = runs[i] | 0, size = runs[i + 1] | 0;
      const dx = runs[i + 2], dy = runs[i + 3], dz = runs[i + 4], shift = runs[i + 5];
      const end = (start + size) * 3;
      if (!normals || flag) {
        for (let off = start * 3; off < end; off += 3) {
          const depth = centers[off] * dx + centers[off + 1] * dy + centers[off + 2] * dz + shift;
          const bucket = depthBucket((origin - depth) * scale);
          buckets[count++] = bucket;
          counts[bucket]++;
        }
        continue;
      }
      for (let off = start * 3, id = start; off < end; off += 3, id++) {
        const x = centers[off], y = centers[off + 1], z = centers[off + 2];
        const depth = x * dx + y * dy + z * dz + shift;
        const normal = normals[id];
        const bucket = normal && turnedAway(normal, eyeX - x, eyeY - y, eyeZ - z)
          ? SORT_BUCKETS : depthBucket((origin - depth) * scale);
        buckets[count++] = bucket;
        counts[bucket]++;
      }
    }

    let running = merge ? this.ends[SORT_BUCKETS - 1] : 0;
    for (let i = 0; i < SORT_BUCKETS; i++) {
      const size = counts[i];
      counts[i] = running;
      running += size;
    }

    counts[SORT_BUCKETS] = running;

    // Prefix sums are the next free slot in each bucket. Iterate in authored
    // order so equal depths blend identically across edits and camera moves.
    const order = merge ? this.scratch! : this.order;
    let i = 0;
    for (let j = 0; j < used; j += RUN_SIZE) {
      const start = runs[j] | 0, end = start + (runs[j + 1] | 0), flag = runs[j + 6] | 0;
      if (merge && !(flag & POSE_BITS)) continue;
      for (let id = start; id < end; id++) {
        order[counts[buckets[i++]]++] = id | flag;
      }
    }
    return merge ? this.mergeScenery() : running;
  }

  private mergeScenery(): number {
    const { counts, order, ends } = this;
    const sorted = this.scratch!;
    let n = 0, f = 0, m = ends[SORT_BUCKETS - 1];
    for (let i = 0; i < SORT_BUCKETS; i++) {
      const end = ends[i];
      // Equal-depth points must blend in their original order, including
      // stationary points placed after the first moving object.
      while (m < counts[i]) {
        const next = sorted[m++], id = next & INDEX_MASK;
        while (f < end && (sorted[f] & INDEX_MASK) < id) order[n++] = sorted[f++];
        order[n++] = next;
      }
      while (f < end) order[n++] = sorted[f++];
    }
    return n;
  }
}
