import type { Camera } from 'three';
import { Field, SPLAT_STRIDE } from './layout.ts';
import type { SplatRange } from './splatRanges.ts';

function axisSquared(data: Float32Array, p: number, m?: readonly number[]): number {
  const x = data[p], y = data[p + 1], z = data[p + 2];
  if (!m) return x * x + y * y + z * z;
  return (m[0]*x + m[3]*y + m[6]*z) ** 2 +
    (m[1]*x + m[4]*y + m[7]*z) ** 2 + (m[2]*x + m[5]*y + m[8]*z) ** 2;
}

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
  for (const { start, count: size, translation, linear, culled } of ranges) {
    if (culled) continue;
    const dx0 = translation?.x ?? 0, dy0 = translation?.y ?? 0, dz0 = translation?.z ?? 0;
    const m = linear?.elements;
    for (; index < size; index += step) {
      const i = (start + index) * SPLAT_STRIDE;
      const a = data[i], b = data[i + 1], c = data[i + 2];
      const x = (m ? m[0] * a + m[3] * b + m[6] * c : a) + dx0;
      const y = (m ? m[1] * a + m[4] * b + m[7] * c : b) + dy0;
      const z = (m ? m[2] * a + m[5] * b + m[8] * c : c) + dz0;
      const depth = -(view[2] * x + view[6] * y + view[10] * z + view[14]);
      if (depth <= 0) continue;
      const u = i + Field.ux, v = i + Field.vx;
      const ru2 = axisSquared(data, u, m), rv2 = axisSquared(data, v, m);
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
