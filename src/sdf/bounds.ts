export const BRICK_SIZE = 1.6;
export const MIN_SCULPT_RADIUS = .01;
export const MIN_SCULPT_AXIS = MIN_SCULPT_RADIUS * .2;
export const FINE_AXIS_THRESHOLD = .07;
export const MAX_FINE_ASPECT = 18;
export const EXTENT_MARGIN = .25;

export interface Bounds {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
}

/** Conservative world-space extent for any primitive orientation, including its blend band. */
export function primitiveExtent({ scale, blend }: { scale: readonly number[]; blend: number }): number {
  return Math.max(MIN_SCULPT_RADIUS, scale[0], scale[1], scale[2]) * 1.45 + blend + EXTENT_MARGIN;
}
