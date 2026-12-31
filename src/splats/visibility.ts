import { Frustum, Matrix4, type Camera, type InstancedMesh } from 'three';
import { Field, SPLAT_STRIDE, SURFACE_PROFILE } from './layout.ts';
import { FloorOcclusion } from './occlusion.ts';
import type { SplatRange } from './splatRanges.ts';

// Neighbouring brush samples and imported faces often stay together.
// All copies of a model share the same local bounds, including decorations.
const BLOCK = 64;
// Centre, sphere radius, brush reach and three half-extents.
const STRIDE = 8;
const cache = new WeakMap<Float32Array, Float64Array>();

function localBlocks(data: Float32Array): Float64Array {
  const cached = cache.get(data);
  if (cached) return cached;
  const bounds = new Float64Array(STRIDE * Math.ceil(data.length / (BLOCK * SPLAT_STRIDE)));
  for (let start = 0, b = 0; start < data.length; start += BLOCK * SPLAT_STRIDE) {
    const end = Math.min(data.length, start + BLOCK * SPLAT_STRIDE);
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    let size2 = 0;
    for (let i = start; i < end; i += SPLAT_STRIDE) {
      const x = data[i], y = data[i + 1], z = data[i + 2];
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); z0 = Math.min(z0, z);
      x1 = Math.max(x1, x); y1 = Math.max(y1, y); z1 = Math.max(z1, z);
      const u = i + Field.ux, v = i + Field.vx;
      let extent2 = data[u] ** 2 + data[u + 1] ** 2 + data[u + 2] ** 2 +
        data[v] ** 2 + data[v + 1] ** 2 + data[v + 2] ** 2;
      // |U| + |V| <= sqrt(2 * (|U|² + |V|²)). The surface shader can
      // widen a tangent by at most its length times the thickness.
      // A camera-aligned point cloud (thickness >= .99) only rotates.
      const thickness = data[i + Field.thickness];
      const widen = data[i + Field.profile] === SURFACE_PROFILE && thickness < .99
        ? 1 + Math.max(0, thickness) : 1;
      extent2 *= 2 * widen * widen;
      const amount = data[i + Field.effectAmount];
      if (amount > .001) {
        // In the UI wind range (<= 2), wave moves a tip at most
        // 2.31 |V|, flow moves the centre at most 1.85 |V|, and
        // boil/throb add at most .42 |U|. Keep unbounded effects
        // such as evaporation (world-space drift) in full.
        const effect = data[i + Field.effect];
        if (amount > 1 || !(effect === 1 || effect === 2 || effect === 3 || effect === 5)) extent2 = Infinity;
        else extent2 *= effect === 1 || effect === 3 ? 8 : 3;
      }
      size2 = Math.max(size2, extent2);
    }
    bounds[b++] = (x0 + x1) / 2;
    bounds[b++] = (y0 + y1) / 2;
    bounds[b++] = (z0 + z1) / 2;
    bounds[b++] = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2;
    bounds[b++] = Math.sqrt(size2);
    bounds[b++] = (x1 - x0) / 2;
    bounds[b++] = (y1 - y0) / 2;
    bounds[b++] = (z1 - z0) / 2;
  }
  cache.set(data, bounds);
  return bounds;
}

export class SplatBounds {
  readonly world = new Matrix4();
  readonly blocks: Float64Array;
  stretch = 1;
  padding = .0001;

  // Signed lengths of consecutive blocks. A stopped camera only
  // needs new plane tests for the instances that actually moved.
  private readonly view = new Matrix4();
  private readonly spans: number[] = [];
  private previousCount = -1;
  private previousStretch = 0;
  private previousPadding = 0;

  constructor(data: Float32Array) { this.blocks = localBlocks(data); }

  project(local: Matrix4, frustum: Frustum, count: number, occlusion?: FloorOcclusion): readonly number[] {
    const { blocks, stretch, spans } = this;
    if (!occlusion && this.previousCount === count && this.previousStretch === stretch &&
        this.previousPadding === this.padding && this.view.equals(local)) return spans;
    // A floor can move while the object and camera remain still.
    this.previousCount = occlusion ? -1 : count;
    const scale = occlusion ? this.world.getMaxScaleOnAxis() : 1;
    this.previousStretch = stretch;
    this.previousPadding = this.padding;
    this.view.copy(local);
    const planes = frustum.setFromProjectionMatrix(local).planes;
    spans.length = 0;
    for (let i = 0, start = 0; start < count; i += STRIDE, start += BLOCK) {
      const x = blocks[i], y = blocks[i + 1], z = blocks[i + 2];
      const padding = stretch * blocks[i + 4] + this.padding;
      const radius = blocks[i + 3] + padding;
      let length = Math.min(BLOCK, count - start);
      for (let j = 0; j < 6; j++) {
        const plane = planes[j], n = plane.normal;
        const dist = n.x * x + n.y * y + n.z * z + plane.constant;
        // Only the planes beyond the centre need the projected box
        // extent. Flat or elongated rows fit much tighter than a sphere.
        if (dist < -padding && dist + padding + Math.abs(n.x) * blocks[i + 5] +
            Math.abs(n.y) * blocks[i + 6] + Math.abs(n.z) * blocks[i + 7] < 0) {
          length = -length;
          break;
        }
      }
      if (length > 0 && occlusion?.hides(this.world, x, y, z, radius * scale)) length = -length;
      const last = spans.length - 1;
      if (last >= 0 && (spans[last] < 0) === (length < 0)) spans[last] += length;
      else spans.push(length);
    }
    return spans;
  }
}

/** Visibility changes only the main draw. The source order, point total,
 * selection, collisions, shadows and saved data all keep the entire model. */
export class VisibleRanges {
  private readonly occlusion = new FloorOcclusion();
  private readonly projection = new Matrix4();
  private readonly local = new Matrix4();
  private readonly frustum = new Frustum();
  private readonly output: SplatRange[] = [];
  private readonly spans: SplatRange[] = [];

  collect(camera: Camera, ranges: readonly SplatRange[], floors?: InstancedMesh): readonly SplatRange[] {
    const occlusion = this.occlusion.update(camera, floors) ? this.occlusion : undefined;
    const out = this.output;
    out.length = 0;
    let used = 0;
    this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    for (const range of ranges) {
      if (!range.bounds || range.culled) { out.push(range); continue; }
      const view = this.local.multiplyMatrices(this.projection, range.bounds.world);
      let start = range.start;
      // Keep culled intervals in the authored layout used to fit the depth
      // grid. A change in visibility must never re-order surviving dabs.
      for (const length of range.bounds.project(view, this.frustum, range.count, occlusion)) {
        const span = this.spans[used++] ??= { start: 0, count: 0 };
        span.start = start;
        span.count = Math.abs(length);
        span.culled = length < 0;
        span.slot = range.slot;
        span.muted = range.muted;
        span.linear = range.linear;
        span.translation = range.translation;
        out.push(span);
        start += span.count;
      }
    }
    return out;
  }
}
