import { Box3 } from 'three';
import type { PaintSample, PaintStroke } from '../types.ts';

const bounds = new WeakMap<PaintSample[], { box: Box3; length: number }>();

export function paintHitRadius(sample: PaintSample): number {
  return Math.max(0.18, sample.radius * 2.2);
}

/** Samples only append during a live stroke. Finished arrays can be shared
 * with history, and are replaced on edits. Cache outside the saved data. */
export function paintBounds({ samples }: PaintStroke): Box3 {
  let entry = bounds.get(samples);
  if (!entry || entry.length > samples.length) {
    entry = { box: new Box3(), length: 0 };
    bounds.set(samples, entry);
  }
  const { min, max } = entry.box;
  for (let i = entry.length; i < samples.length; i++) {
    const p = samples[i].position;
    const r = paintHitRadius(samples[i]);
    min.x = Math.min(min.x, p[0] - r);
    min.y = Math.min(min.y, p[1] - r);
    min.z = Math.min(min.z, p[2] - r);
    max.x = Math.max(max.x, p[0] + r);
    max.y = Math.max(max.y, p[1] + r);
    max.z = Math.max(max.z, p[2] + r);
  }
  entry.length = samples.length;
  return entry.box;
}
