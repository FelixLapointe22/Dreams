export const BRICK_SIZE = 1.6;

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
  return Math.max(0.04, scale[0], scale[1], scale[2]) * 1.45 + blend + 0.25;
}
