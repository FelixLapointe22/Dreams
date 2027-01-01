import { Matrix3, Matrix4, Vector3 } from 'three';
import type { LogicGraph } from '../logic/logicTypes.ts';
import type { PlacedCloneInstance } from '../types.ts';
import { MOTION_SLOTS } from '../splats/layout.ts';
import { SplatBounds } from '../splats/visibility.ts';
import type { MotionRun, PlaybackRun } from '../splats/splatRanges.ts';
import { rotationMatrix } from './instanceRotation.ts';
import { localScale } from './instanceScale.ts';

function matrix(pose: PlacedCloneInstance, out: Matrix4, size: Vector3) {
  return rotationMatrix(pose, out).scale(localScale(pose, size)).setPosition(...pose.position);
}

function position(bounds: SplatBounds, pose: PlacedCloneInstance, size: Vector3) {
  matrix(pose, bounds.world, size);
  const smallest = Math.min(size.x, size.y, size.z);
  bounds.stretch = Math.max(size.x, size.y, size.z) / smallest;
  // The shader keeps a minimum axis length in world space.
  bounds.padding = .0001 / smallest;
}

/** Even one static block can be repeated across the whole scene.
 * Pigment and gloss leave the shared bounds intact. A private brush
 * profile or comb can extend the footprint beyond the original model. */
export function instanceBounds(pose: PlacedCloneInstance, count: number, data: Float32Array, size: Vector3, moving = false) {
  if (count < (moving ? 512 : 64) ||
      pose.surfaceStrokes?.some(({ values }) => values.profile !== undefined || values.comb)) return;
  const bounds = new SplatBounds(data);
  position(bounds, pose, size);
  return bounds;
}

/** Shared playback state for visible blocks and moving objects. The texture keeps the original world
 * pose. The CPU depth sort, visible pass and shadow pass share the same
 * relative transform. Collision queries still use the live physics poses. */
export class InstanceMotion {
  readonly ids = new Set<string>();
  readonly runs: PlaybackRun[] = [];
  private readonly movingBounds: { current: PlacedCloneInstance; bounds: SplatBounds }[] = [];
  private readonly size = new Vector3();
  private readonly entries: { current: PlacedCloneInstance; inverse: Matrix4; run: MotionRun }[] = [];

  constructor(clones: readonly PlacedCloneInstance[], animated: ReadonlyMap<string, PlacedCloneInstance>,
    graph: LogicGraph, source: (clone: PlacedCloneInstance) => { count: number; data: Float32Array } | undefined) {
    // Tint edits need a new material record. They and overflow movers
    // use the ordinary streaming path, without a limit on active animations.
    const tint = new Set<string>();
    for (const g of graph.gadgets) {
      if (g.kind === 'keyframe' && (g.pose.tintAmount !== undefined || g.pose.tintHex !== undefined)) tint.add(g.cloneId);
    }
    const candidates = [];
    let start = 0;
    for (const clone of clones) {
      const entry = source(clone);
      if (!entry?.count) continue;
      const current = animated.get(clone.id), { count, data } = entry;
      const bounds = instanceBounds(current ?? clone, count, data, this.size, !!current);
      if (current && bounds) this.movingBounds.push({ current, bounds });
      if (current && !tint.has(clone.id)) candidates.push({ clone, current, start, count, bounds });
      else if (bounds) this.runs.push({ start, count, bounds });
      start += count;
    }
    candidates.sort((a, b) => b.count - a.count);
    for (const { clone, current, start, count, bounds } of candidates) {
      if (this.entries.length >= MOTION_SLOTS) {
        if (bounds) this.runs.push({ start, count, bounds });
        continue;
      }
      this.ids.add(clone.id);
      const run = { start, count, bounds, slot: this.entries.length + 1, transform: new Matrix4(),
        linear: new Matrix3(), translation: new Vector3() };
      this.entries.push({ current, inverse: matrix(clone, new Matrix4(), this.size).invert(), run });
      this.runs.push(run);
    }
    this.runs.sort((a, b) => a.start - b.start);
  }

  update(): void {
    for (const { bounds, current } of this.movingBounds) position(bounds, current, this.size);
    for (const { current, inverse, run } of this.entries) {
      const { transform, linear, translation } = run;
      matrix(current, transform, this.size).multiply(inverse);
      linear.setFromMatrix4(transform);
      translation.setFromMatrixPosition(transform);
    }
  }
}
