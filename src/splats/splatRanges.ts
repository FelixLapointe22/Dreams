import { Matrix4, type Matrix3, type Vector3 } from 'three';
import type { SplatBounds } from './visibility.ts';
import { detailShift, MOTION_SLOTS } from './layout.ts';
import { AVATAR_SPLATS, SPLAT_STRIDE, type PlacedCloneInstance } from '../types.ts';

export interface SplatRange {
  start: number;
  count: number;
  translation?: Vector3;
  linear?: Matrix3;
  slot?: number;
  bounds?: SplatBounds;
  /** A negative detail code also draws the fading neighbours. */
  detail?: number;
  culled?: boolean;
  muted?: boolean;
  floor?: PlacedCloneInstance;
}

export function drawnCount(count: number, level = 0): number {
  return level > 0 ? ((count & ~7) >> detailShift(level)) + (count & 7) : count;
}

export type PlaybackRun = MotionRun | (SplatRange & { slot?: undefined });

export interface MotionRun extends SplatRange {
  readonly slot: number;
  readonly linear: Matrix3;
  readonly translation: Vector3;
  readonly transform: Matrix4;
}

export interface ClonePreview {
  readonly delta: Vector3;
  /** Selection-space rotation and uniform scale. A plain drag needs no matrix. */
  readonly linear?: Matrix3;
  /** Contiguous selected runs relative to the beginning of the clone layer. */
  readonly runs: readonly SplatRange[];
}

/** Keep each layer in place until it runs into the next one. Redistribute
 * free slots on resize or when a layer outgrows its allocation. Physical padding
 * never counts against the scene budget or appears in an export. */
export class SplatRanges {
  readonly sculpt = { start: 0, count: 0 };
  readonly paint: SplatRange = { start: 0, count: 0 };
  readonly clones = { start: 0, count: 0 };
  readonly avatar = { start: 0, count: 0 };
  readonly drawOrder: SplatRange[] = [this.paint, this.clones, this.avatar];

  readonly matrices = Array.from({ length: MOTION_SLOTS }, () => new Matrix4());
  private moving?: SplatRange[];
  get posed(): readonly SplatRange[] { return this.moving ?? this.drawOrder; }

  get sceneCount(): number { return this.sculpt.count + this.paint.count + this.clones.count; }

  place(capacity: number, sculpture: number, paint: number, clones: number): void {
    const { sculpt, paint: strokes, clones: objects, avatar } = this;
    // A resize already copies every layer. Share the new free space now,
    // so a small stroke cannot immediately relocate the entire backdrop.
    const resized = avatar.start !== capacity - AVATAR_SPLATS;
    const hadPaint = !resized && strokes.count > 0, hadClones = !resized && objects.count > 0;
    sculpt.count = sculpture;
    strokes.count = paint;
    objects.count = clones;
    avatar.start = capacity - AVATAR_SPLATS;
    if (this.sceneCount > avatar.start) throw new RangeError('Atlas de points insuffisant.');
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

  /** Until a first stroke reserves its own span, sculpture padding may
   * occupy the nominal paint start. Never grow into an adjacent layer. */
  canGrowPaint(count: number): boolean {
    const { paint, clones, avatar, drawOrder } = this;
    if (count < paint.count || paint.start + count > (clones.count ? clones.start : avatar.start)) return false;
    if (paint.count) return true;
    const last = drawOrder[drawOrder.indexOf(paint) - 1];
    return !last || last.start + last.count <= paint.start;
  }

  setMotion(runs?: readonly PlaybackRun[]): void {
    this.moving = undefined;
    if (!runs?.length) return;
    for (const run of runs) if (run.slot !== undefined) this.matrices[run.slot - 1] = run.transform;
    this.moving = this.split(runs);
  }

  /** Only split the clone layer for the draw. The atlas and export ranges
   * keep their authored layout until the pointer is released. */
  preview({ delta, linear, runs }: ClonePreview): SplatRange[] {
    return this.split(runs, delta, linear);
  }

  private split(runs: readonly SplatRange[], delta?: Vector3, linear?: Matrix3): SplatRange[] {
    const ranges = this.drawOrder.slice(0, -2);
    let cursor = this.clones.start;
    const end = cursor + this.clones.count;
    for (const run of runs) {
      const start = this.clones.start + run.start;
      if (start >= end) break;
      if (start > cursor) ranges.push({ start: cursor, count: start - cursor });
      const count = Math.min(run.count, end - start);
      ranges.push({ start, count, translation: delta ?? run.translation, linear: linear ?? run.linear, slot: run.slot, bounds: run.bounds });
      cursor = start + count;
    }
    if (cursor < end) ranges.push({ start: cursor, count: end - cursor });
    ranges.push(this.avatar);
    return ranges;
  }

  /** Display-only overrides are disjoint spans of the clone layer. A
   * selection preview or a playback transform may cross several of them. */
  decorate(ranges: readonly SplatRange[], marks: readonly SplatRange[], group: boolean): readonly SplatRange[] {
    if (!group && !marks.length) return ranges;
    const out: SplatRange[] = [];
    let i = 0;
    for (const run of ranges) {
      if (run === this.avatar || !run.count) { out.push(run); continue; }
      if (run.start < this.clones.start) {
        out.push(group ? { ...run, muted: true } : run);
        continue;
      }
      let cursor = run.start;
      const end = cursor + run.count;
      while (i < marks.length && cursor < end) {
        const mark = marks[i];
        const start = this.clones.start + mark.start, limit = start + mark.count;
        if (start >= end) break;
        if (limit <= cursor) { i++; continue; }
        if (start > cursor) out.push({ ...run, start: cursor, count: start - cursor });
        cursor = Math.max(cursor, start);
        // Baked bounds only describe the complete stationary instance.
        const intact = !run.translation && !run.linear && cursor === start && limit <= end;
        out.push({ ...run, start: cursor, count: Math.min(limit, end) - cursor, muted: mark.muted,
          bounds: intact && mark.bounds ? mark.bounds : run.bounds, floor: mark.floor, culled: !!mark.floor });
        cursor = limit;
      }
      if (cursor < end) out.push(cursor === run.start ? run : { ...run, start: cursor, count: end - cursor });
    }
    return out;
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
