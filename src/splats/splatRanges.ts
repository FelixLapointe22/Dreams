import type { Matrix3, Vector3 } from 'three';
import { AVATAR_SPLATS, SCENE_SPLATS, SPLAT_STRIDE } from '../types.ts';

export interface SplatRange {
  start: number;
  count: number;
  translation?: Vector3;
  linear?: Matrix3;
}

export interface ClonePreview {
  readonly delta: Vector3;
  /** Selection-space rotation and uniform scale. A plain drag needs no matrix. */
  readonly linear?: Matrix3;
  /** Contiguous selected runs relative to the beginning of the clone layer. */
  readonly runs: readonly SplatRange[];
}

/** Keep each layer in place until it runs into the next one. Redistribute
 * free slots only when a layer grows past its allocation. Physical padding
 * never counts against the scene budget or appears in an export. */
export class SplatRanges {
  readonly sculpt = { start: 0, count: 0 };
  readonly paint = { start: 0, count: 0 };
  readonly clones = { start: 0, count: 0 };
  readonly avatar = { start: 0, count: 0 };
  readonly drawOrder: SplatRange[] = [this.paint, this.clones, this.avatar];

  get sceneCount(): number { return this.sculpt.count + this.paint.count + this.clones.count; }

  place(capacity: number, sculpture: number, paint: number, clones: number): void {
    const { sculpt, paint: strokes, clones: objects, avatar } = this;
    const hadPaint = strokes.count > 0, hadClones = objects.count > 0;
    sculpt.count = Math.min(SCENE_SPLATS, sculpture);
    strokes.count = Math.min(SCENE_SPLATS - sculpt.count, paint);
    objects.count = Math.min(SCENE_SPLATS - sculpt.count - strokes.count, clones);
    avatar.start = capacity - AVATAR_SPLATS;
    avatar.count = 0;

    const spare = avatar.start - this.sceneCount;
    if (!strokes.count) strokes.start = sculpt.count;
    else if (!hadPaint || strokes.start < sculpt.count || strokes.start > sculpt.count + spare) {
      strokes.start = sculpt.count + Math.floor(spare / 3);
    }
    const head = strokes.start + strokes.count;
    const last = avatar.start - objects.count;
    if (!objects.count) objects.start = head;
    else if (!hadClones || objects.start < head || objects.start > last) {
      objects.start = Math.floor((head + last) / 2);
    }
  }

  setSculptRuns(runs: readonly SplatRange[]): void {
    this.drawOrder.length = 0;
    for (const run of runs) this.drawOrder.push(run);
    this.drawOrder.push(this.paint, this.clones, this.avatar);
  }

  /** Only split the clone layer for the draw. The atlas and export ranges
   * keep their authored layout until the pointer is released. */
  preview({ delta, linear, runs }: ClonePreview): SplatRange[] {
    const ranges = this.drawOrder.slice(0, -2);
    let cursor = this.clones.start;
    const end = cursor + this.clones.count;
    for (const run of runs) {
      const start = this.clones.start + run.start;
      if (start >= end) break;
      if (start > cursor) ranges.push({ start: cursor, count: start - cursor });
      const count = Math.min(run.count, end - start);
      ranges.push({ start, count, translation: delta, linear });
      cursor = start + count;
    }
    if (cursor < end) ranges.push({ start: cursor, count: end - cursor });
    ranges.push(this.avatar);
    return ranges;
  }

  get sculptLimit(): number {
    if (this.paint.count) return this.paint.start;
    if (this.clones.count) return this.clones.start;
    return this.avatar.start;
  }

  capture(data: Float32Array): Float32Array {
    const packed = new Float32Array(this.sceneCount * SPLAT_STRIDE);
    let cursor = 0;
    for (const range of this.drawOrder) {
      if (range === this.avatar) break;
      const { start, count } = range;
      packed.set(data.subarray(start * SPLAT_STRIDE, (start + count) * SPLAT_STRIDE), cursor);
      cursor += count * SPLAT_STRIDE;
    }
    return packed;
  }
}
