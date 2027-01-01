import { Frustum, Matrix4, type Camera, type InstancedMesh } from 'three';
import { Field, RIBBON_DETAIL, SPLAT_STRIDE, SURFACE_PROFILE } from './layout.ts';
import { FloorOcclusion } from './occlusion.ts';
import type { SplatRange } from './splatRanges.ts';

// Neighbouring brush samples and imported faces often stay together.
// All copies of a model share the same local bounds, including decorations.
const BLOCK = 64;
// Below this size, indexing a whole editor layer can cost more than its draw.
export const EDIT_LAYER_MIN = 131_072;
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

// Paint is a path, not a surface. Only double the length of a dab when
// its neighbour lies along the tangent and their footprints overlap.
// Scattered marks or a sharp turn keep their original samples.
function ribbonBlocks(data: Float32Array): Uint8Array {
  const flags = new Uint8Array(Math.ceil(data.length / (BLOCK * SPLAT_STRIDE)));
  for (let block = 0; block < flags.length; block++) {
    const first = block * BLOCK * SPLAT_STRIDE;
    const end = Math.min(first + BLOCK * SPLAT_STRIDE, data.length);
    flags[block] = 1;
    for (let i = first; i + SPLAT_STRIDE < end; i += SPLAT_STRIDE) {
      const j = i + SPLAT_STRIDE, u = i + Field.ux, v = i + Field.vx;
      const dx = data[j] - data[i], dy = data[j + 1] - data[i + 1], dz = data[j + 2] - data[i + 2];
      const a = data[u], b = data[u + 1], c = data[u + 2];
      const length = a * a + b * b + c * c;
      const along = dx * a + dy * b + dz * c;
      const width = data[v] ** 2 + data[v + 1] ** 2 + data[v + 2] ** 2;
      if (!length || Math.abs(along) > length * 1.15 ||
          dx * dx + dy * dy + dz * dz - along * along / length > .25 * width) {
        flags[block] = 0;
        break;
      }
    }
  }
  return flags;
}

export interface EditDetail {
  focal: number;
  amount: number;
  protect: number;
  protectFrom?: number;
  fast?: boolean;
}

export class SplatBounds {
  readonly world = new Matrix4();
  readonly blocks: Float64Array;
  readonly count: number;
  stretch = 1;
  padding = .0001;

  // A large scan can span the whole view. Choose detail independently
  // for each 64-centre block, keeping a small hysteresis band for zoom.
  private levels?: Uint8Array;
  private readonly ribbon?: Uint8Array;
  readonly detailBySpan: number[] = [];

  private sampleLevel(local: Matrix4, index: number, scale: number, detail: EditDetail): number {
    const { blocks } = this;
    const levels = this.levels ??= new Uint8Array(blocks.length / STRIDE);
    const i = index / STRIDE;
    const m = local.elements;
    const reach = blocks[index + 4];
    const extent = blocks[index + 3];
    // Perspective clip W is forward depth. Keep the full volume touched
    // by the tip, including the nearest side of the largest mark.
    const center = m[3]*blocks[index] + m[7]*blocks[index+1] + m[11]*blocks[index+2] + m[15];
    const radius = (extent + reach) * scale;
    const near = center - radius;
    if (!(near > 0) || (near <= detail.protect && center + radius >= (detail.protectFrom ?? 0))) return levels[i] = 0;
    const spacing = Math.max(extent * .055, reach * .23) * scale * detail.focal / near;
    const previous = levels[i];
    const pixels = detail.fast ? .7 * spacing : spacing;
    if (this.ribbon) {
      return levels[i] = this.ribbon[i] && pixels < (previous ? 4.8 : 4) ? RIBBON_DETAIL : 0;
    }
    if (detail.fast && spacing < (previous === 3 ? 1.75 : 1.4)) return levels[i] = 3;
    if (pixels < (previous >= 2 ? 2.6 : 2.1)) return levels[i] = 2;
    return levels[i] = pixels < (previous ? 4.8 : 4) ? 1 : 0;
  }

  // Signed lengths of consecutive blocks. A stopped camera only
  // needs new plane tests for the instances that actually moved.
  private readonly view = new Matrix4();
  private readonly spans: number[] = [];
  private previousCount = -1;
  private previousStretch = 0;
  private previousPadding = 0;

  constructor(data: Float32Array, ribbon = false) {
    this.blocks = localBlocks(data);
    this.count = data.length / SPLAT_STRIDE;
    if (ribbon) this.ribbon = ribbonBlocks(data);
  }

  project(local: Matrix4, frustum: Frustum, count: number, occlusion?: FloorOcclusion, detail?: EditDetail): readonly number[] {
    const { blocks, spans, stretch, detailBySpan } = this;
    if (!detail && !occlusion && this.previousCount === count && this.previousStretch === stretch &&
        this.previousPadding === this.padding && this.view.equals(local)) return spans;
    // A floor can move while the object and camera remain still.
    this.previousCount = occlusion || detail ? -1 : count;
    const scale = occlusion || detail ? this.world.getMaxScaleOnAxis() : 1;
    this.previousStretch = stretch;
    this.previousPadding = this.padding;
    this.view.copy(local);
    const planes = frustum.setFromProjectionMatrix(local).planes;
    spans.length = detailBySpan.length = 0;
    for (let i = 0, start = 0; start < count; i += STRIDE, start += BLOCK) {
      const x = blocks[i], y = blocks[i + 1], z = blocks[i + 2];
      let length = Math.min(BLOCK, count - start);
      const level = detail && count >= 128 && length >= 16 ? this.sampleLevel(local, i, scale, detail) : 0;
      const spread = level === RIBBON_DETAIL ? 2 : level === 3 ? 2.45 : level === 2 ? 1.84 : level === 1 ? 1.36 : 1;
      const padding = (stretch * blocks[i + 4] + this.padding) * spread;
      const radius = blocks[i + 3] + padding;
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
      if (last >= 0 && (length < 0 ? spans[last] < 0 : spans[last] > 0 && detailBySpan[last] === level)) {
        spans[last] += length;
      } else {
        spans.push(length);
        detailBySpan.push(length > 0 ? level : 0);
      }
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

  collect(camera: Camera, ranges: readonly SplatRange[], floors?: InstancedMesh, detail?: EditDetail): readonly SplatRange[] {
    const occlusion = this.occlusion.update(camera, floors) ? this.occlusion : undefined;
    const out = this.output;
    out.length = 0;
    let used = 0;
    this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    for (const range of ranges) {
      if (!range.bounds || range.culled) { out.push(range); continue; }
      const view = this.local.multiplyMatrices(this.projection, range.bounds.world);
      const preview = range.muted || range.slot || range.translation || range.linear ? undefined : detail;
      let start = range.start, i = 0;
      // Keep culled intervals in the authored layout used to fit the depth
      // grid. A change in visibility must never re-order surviving dabs.
      for (const length of range.bounds.project(view, this.frustum, range.count, occlusion, preview)) {
        const span = this.spans[used++] ??= { start: 0, count: 0 };
        span.start = start;
        span.count = Math.abs(length);
        span.culled = length < 0;
        const level = range.bounds.detailBySpan[i++];
        span.detail = level && preview?.amount !== 1 ? -level : level;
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
