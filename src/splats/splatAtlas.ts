import * as THREE from 'three';
import { drawnCount, type SplatRange } from './splatRanges.ts';
import { FacingFilter } from './facing.ts';
import { DepthSorter } from './depthSorter.ts';
import { atlasRowSize, SPLAT_STRIDE } from './layout.ts';

/** The packed CPU records back the texture directly. The only instanced
 * attribute is the index of a record, so camera motion uploads 4 bytes/splat. */
export class SplatAtlas {
  readonly data: Float32Array;
  readonly texture: THREE.DataTexture;
  readonly geometry = new THREE.InstancedBufferGeometry();
  private readonly sorter: DepthSorter;
  private readonly indices: THREE.InstancedBufferAttribute;
  private readonly direction = new THREE.Vector3();
  private readonly ranges: (SplatRange & { shift?: number })[] = [];
  private needsSort = true;
  private submitted = 0;
  private appendStart = -1;
  private facing?: FacingFilter;
  private fullUpload = true;
  private pending = 0;
  private stream?: THREE.DataTexture;
  private readonly rowFloats: number;
  private readonly rowStart = new THREE.Vector2();

  constructor(capacity: number, storage?: ArrayBufferLike) {
    const row = atlasRowSize(capacity);
    const rows = Math.ceil(capacity / row);
    this.rowFloats = row * SPLAT_STRIDE;
    this.data = storage ? new Float32Array(storage, 0, rows * this.rowFloats) : new Float32Array(rows * this.rowFloats);
    this.texture = new THREE.DataTexture(this.data, this.rowFloats / 4, rows, THREE.RGBAFormat, THREE.FloatType);
    this.texture.onUpdate = () => {
      this.fullUpload = false;
      this.pending = 0;
    };
    this.texture.needsUpdate = true;

    this.sorter = new DepthSorter(capacity);
    this.indices = new THREE.InstancedBufferAttribute(this.sorter.order, 1);
    this.indices.setUsage(THREE.DynamicDrawUsage);
    const quad = new THREE.PlaneGeometry(2, 2);
    this.geometry.index = quad.index;
    this.geometry.setAttribute('position', quad.attributes.position);
    this.geometry.setAttribute('aIndex', this.indices);
    this.geometry.instanceCount = 0;
  }

  preparePlayback(ranges?: readonly SplatRange[], end = this.sorter.order.length): void {
    if (!this.sorter.preparePlayback(ranges ? end : undefined)) return;
    const capacity = this.sorter.order.length;
    this.facing = ranges && capacity >= 131_072 ? FacingFilter.build(this.data, capacity, ranges) : undefined;
    this.sorter.setFacing();
    this.needsSort = true;
  }

  /** Call after writing a run, including moves. Three uploads an update range
   * as a single row of RGBA pixels, so round out to shared texels and split
   * across row boundaries. Keep all pending changes until the next draw. */
  restoreContext() {
    // Partial row uploads only make sense once the new texture exists.
    this.fullUpload = true;
    this.pending = 0;
    this.texture.clearUpdateRanges();
    this.texture.needsUpdate = true;
    this.indices.needsUpdate = true;
  }

  changed(first: number, count: number, append = false): void {
    if (!count) return;
    this.appendStart = append && !this.needsSort && !this.facing ? first : -1;
    if (this.facing) {
      // Streamed poses no longer share the baked normal. Particle slots
      // already contain zero, so they need no separate filter invalidation.
      const planes = this.facing.planes;
      for (let id = first; id < first + count; ++id) {
        if (planes[id]) {
          planes.fill(0, id, first + count);
          this.sorter.setFacing();
          this.needsSort = true;
          break;
        }
      }
    }
    if (this.sorter.updateCenters(this.data, first, count)) this.needsSort = true;
    if (this.fullUpload) return;
    const texture = this.texture;
    if (!this.pending && !this.stream) texture.needsUpdate = true;
    this.pending += count;
    if (this.pending * SPLAT_STRIDE > this.data.length / 2) {
      texture.clearUpdateRanges();
      if (this.stream) texture.needsUpdate = true;
      this.fullUpload = true;
      return;
    }
    const end = Math.ceil((first + count) * SPLAT_STRIDE / 4) * 4;
    let start = Math.floor(first * SPLAT_STRIDE / 4) * 4;
    while (start < end) {
      const next = Math.min(end, start + this.rowFloats - start % this.rowFloats);
      texture.addUpdateRange(start, next - start);
      start = next;
    }
  }

  /** WebKit pays for each texSubImage2D call and the backing view sent
   * across processes. After the initial allocation, stream nearby dirty
   * rows together using just their subarray. The CPU atlas stays canonical
   * for a context restore, and isolated edits retain texel precision. */
  upload(renderer: THREE.WebGLRenderer): void {
    const source = this.stream ??= new THREE.DataTexture(null, 1, 1, THREE.RGBAFormat, THREE.FloatType);
    if (this.fullUpload || !this.pending) return;
    const ranges = this.texture.updateRanges;
    ranges.sort((a, b) => a.start - b.start);
    for (let i = 0; i < ranges.length;) {
      let { start, count } = ranges[i++];
      let end = start + count;
      // Crossing one clean row costs 22 KiB, cheaper than a second WebGL call.
      while (i < ranges.length && ranges[i].start < (Math.ceil(end / this.rowFloats) + 2) * this.rowFloats) {
        const next = ranges[i++];
        end = Math.max(end, next.start + next.count);
      }
      const y = Math.floor(start / this.rowFloats);
      const rows = Math.ceil(end / this.rowFloats) - y;
      if (rows > 1) {
        start = y * this.rowFloats;
        end = (y + rows) * this.rowFloats;
      }
      source.image.data = this.data.subarray(start, end);
      source.image.width = (end - start) / (4 * rows);
      source.image.height = rows;
      this.rowStart.set((start % this.rowFloats) / 4, y);
      renderer.copyTextureToTexture(source, this.texture, null, this.rowStart);
    }
    this.texture.clearUpdateRanges();
    this.pending = 0;
  }

  update(direction: THREE.Vector3, ranges: readonly SplatRange[], eye?: THREE.Vector3): boolean {
    // The visible spans can change without the camera turning.
    if (this.sorter.setFacing(eye ? this.facing : undefined, eye) || this.ranges.length !== ranges.length) {
      this.needsSort = true;
    }
    // The follow camera eases into place over many frames. Keep the
    // existing angular tolerance when only the moving objects need sorting.
    const turned = direction.distanceToSquared(this.direction) >= 1e-10;
    if (turned) this.direction.copy(direction);
    const startAt = this.appendStart;
    this.appendStart = -1;
    let inserting = startAt >= 0 && !turned && this.ranges.length === ranges.length;
    let count = 0, extra = 0;
    for (let i = 0; i < ranges.length; i++) {
      const { start, count: size, translation, linear, slot, culled, muted, detail } = ranges[i];
      // A move parallel to the screen needs only the uniform update.
      const shift = translation?.dot(this.direction);
      const previous = this.ranges[i];
      if (!previous || previous.start !== start || previous.count !== size ||
          previous.detail !== detail || previous.slot !== slot || previous.culled !== culled || previous.muted !== muted || previous.shift !== shift ||
          (linear ? !previous.linear?.equals(linear) : previous.linear)) {
        if (inserting && previous && !extra && previous.start === start && start + previous.count === startAt &&
            size > previous.count && !detail && !slot && !translation && !linear && !muted && !culled) {
          extra = size - previous.count;
        } else inserting = false;
        const saved = previous ?? (this.ranges[i] = { start, count: size });
        saved.start = start;
        saved.count = size;
        saved.shift = shift;
        saved.detail = detail;
        saved.slot = slot;
        saved.culled = culled;
        saved.muted = muted;
        saved.linear = linear ? saved.linear?.copy(linear) ?? linear.clone() : undefined;
        this.needsSort = true;
      }
      if (!culled) count += drawnCount(size, detail);
    }
    this.ranges.length = ranges.length;
    if (!this.needsSort && !turned && count === this.submitted) return false;
    const offset = inserting && extra && this.geometry.instanceCount > 0 && count === this.geometry.instanceCount + extra
      ? this.sorter.insert(this.direction, ranges, startAt, extra) : undefined;
    this.submitted = count;
    this.needsSort = false;
    const drawn = this.geometry.instanceCount = !count || offset !== undefined ? count : this.sorter.sort(this.direction, ranges);
    if (drawn) {
      // Preserve a pending full upload if several edits precede one render.
      const first = this.indices.updateRanges.length ? 0 : offset ?? 0;
      this.indices.clearUpdateRanges();
      this.indices.addUpdateRange(first, drawn - first);
      this.indices.needsUpdate = true;
    }
    return true;
  }

  dispose(): void {
    this.stream?.dispose();
    this.texture.dispose();
    this.geometry.dispose();
  }
}
