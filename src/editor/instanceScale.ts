import { Vector3 } from 'three';
import type { LocalScale } from '../types.ts';

type Size = LocalScale & { scale: number };

/** The global handle preserves the local proportions of each copy. */
export function localScale(pose: Size, out = new Vector3()): Vector3 {
  return out.set(pose.scaleX ?? 1, pose.scaleY ?? 1, pose.scaleZ ?? 1).multiplyScalar(pose.scale);
}

export function sameScale(a: Size, b: Size): boolean {
  return a.scale === b.scale && (a.scaleX ?? 1) === (b.scaleX ?? 1) &&
    (a.scaleY ?? 1) === (b.scaleY ?? 1) && (a.scaleZ ?? 1) === (b.scaleZ ?? 1);
}
