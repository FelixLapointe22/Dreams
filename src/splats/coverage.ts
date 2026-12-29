import type { Camera } from 'three';
import { Field, SPLAT_STRIDE } from './layout.ts';
import type { SplatRange } from './splatRanges.ts';

/** Estimate transparent overdraw in screen areas. Sample a few thousand
 * records independently of the depth sort. This changes only the resolution
 * budget, never the visible set. A single near-plane outlier is capped. */
export function screenCoverage(
  camera: Camera, data: Float32Array, ranges: readonly SplatRange[], count: number,
): number {
  const projection = camera.projectionMatrix.elements;
  const view = camera.matrixWorldInverse.elements;
  const fx = projection[0], fy = projection[5];
  const step = Math.floor(count / 4096) | 1;
  let area = 0;
  let index = 0;
  for (const { start, count: size } of ranges) {
    for (; index < size; index += step) {
      const i = (start + index) * SPLAT_STRIDE;
      const x = data[i], y = data[i + 1], z = data[i + 2];
      const depth = -(view[2] * x + view[6] * y + view[10] * z + view[14]);
      if (depth <= 0) continue;
      const u = i + Field.ux, v = i + Field.vx;
      const ru2 = data[u] ** 2 + data[u + 1] ** 2 + data[u + 2] ** 2;
      const rv2 = data[v] ** 2 + data[v + 1] ** 2 + data[v + 2] ** 2;
      const radius = Math.sqrt(ru2 + rv2);
      const dx = Math.abs(view[0] * x + view[4] * y + view[8] * z + view[12]);
      const dy = Math.abs(view[1] * x + view[5] * y + view[9] * z + view[13]);
      if (dx * fx > depth + radius * (1 + fx) || dy * fy > depth + radius * (1 + fy)) continue;
      area += Math.min(0.025, Math.sqrt(ru2 * rv2) * fx * fy / (depth * depth));
    }
    index -= size;
  }
  return area * step;
}
