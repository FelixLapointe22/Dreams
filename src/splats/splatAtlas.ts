import * as THREE from 'three';
import { MAX_SPLATS } from '../types.ts';
import type { SplatRange } from './splatRanges.ts';
import { DepthSorter } from './depthSorter.ts';
import { SPLAT_STRIDE, SPLATS_PER_ROW } from './layout.ts';

const ROW_FLOATS = SPLATS_PER_ROW * SPLAT_STRIDE;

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
  private fullUpload = true;
  private pending = 0;

  constructor(capacity: number, storage?: ArrayBufferLike) {
    const rows = Math.ceil(capacity / SPLATS_PER_ROW);
    this.data = storage ? new Float32Array(storage, 0, rows * ROW_FLOATS) : new Float32Array(rows * ROW_FLOATS);
    this.texture = new THREE.DataTexture(this.data, ROW_FLOATS / 4, rows, THREE.RGBAFormat, THREE.FloatType);
    this.texture.onUpdate = () => {
      this.fullUpload = false;
      this.pending = 0;
    };
    this.texture.needsUpdate = true;

    this.sorter = new DepthSorter(capacity, Math.min(capacity, MAX_SPLATS));
    this.indices = new THREE.InstancedBufferAttribute(this.sorter.order, 1);
    this.indices.setUsage(THREE.DynamicDrawUsage);
    const quad = new THREE.PlaneGeometry(2, 2);
    this.geometry.index = quad.index;
    this.geometry.setAttribute('position', quad.attributes.position);
    this.geometry.setAttribute('aIndex', this.indices);
    this.geometry.instanceCount = 0;
  }

  /** Call after writing a run, including moves. Three uploads an update range
   * as a single row of RGBA pixels, so round out to shared texels and split
   * across row boundaries. Keep all pending changes until the next draw. */
  changed(first: number, count: number): void {
    if (!count) return;
    if (this.sorter.updateCenters(this.data, first, count)) this.needsSort = true;
    if (this.fullUpload) return;
    const texture = this.texture;
    if (!this.pending) texture.needsUpdate = true;
    this.pending += count;
    if (this.pending * SPLAT_STRIDE > this.data.length / 2) {
      texture.clearUpdateRanges();
      this.fullUpload = true;
      return;
    }
    const end = Math.ceil((first + count) * SPLAT_STRIDE / 4) * 4;
    let start = Math.floor(first * SPLAT_STRIDE / 4) * 4;
    while (start < end) {
      const next = Math.min(end, start + ROW_FLOATS - start % ROW_FLOATS);
      texture.addUpdateRange(start, next - start);
      start = next;
    }
  }

  update(direction: THREE.Vector3, ranges: readonly SplatRange[]): boolean {
    let count = 0;
    for (let i = 0; i < ranges.length; i++) {
      const { start, count: size, translation, linear } = ranges[i];
      // A move parallel to the screen needs only the uniform update.
      const shift = translation?.dot(direction);
      const previous = this.ranges[i];
      if (!previous || previous.start !== start || previous.count !== size || previous.shift !== shift ||
          (linear ? !previous.linear?.equals(linear) : previous.linear)) {
        this.ranges[i] = { start, count: size, shift, linear: linear?.clone() };
        this.needsSort = true;
      }
      count += size;
    }
    this.ranges.length = ranges.length;
    if (!this.needsSort && count === this.geometry.instanceCount &&
        direction.distanceToSquared(this.direction) < 1e-10) return false;
    this.geometry.instanceCount = count;
    this.direction.copy(direction);
    this.needsSort = false;
    if (count) {
      this.sorter.sort(direction, ranges);
      this.indices.clearUpdateRanges();
      this.indices.addUpdateRange(0, count);
      this.indices.needsUpdate = true;
    }
    return true;
  }

  dispose(): void {
    this.texture.dispose();
    this.geometry.dispose();
  }
}
