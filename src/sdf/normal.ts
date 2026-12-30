import { evaluateField, type CompiledPrimitive } from './field.ts';

const NORMAL_STEP = 0.012;
export const NORMAL_RADIUS = Math.sqrt(3) * NORMAL_STEP;

/** Same tetrahedral gradient for picking, physics and projection. Accept
 * plain coordinates so a worker doesn't have to load Three.js. Writes a
 * unit normal and returns the gradient magnitude in world space. */
export function fieldNormal(
  list: readonly CompiledPrimitive[], x: number, y: number, z: number,
  out: { x: number; y: number; z: number },
): number {
  const e = NORMAL_STEP;
  const d1 = evaluateField(list, x + e, y - e, z - e);
  const d2 = evaluateField(list, x - e, y - e, z + e);
  const d3 = evaluateField(list, x - e, y + e, z - e);
  const d4 = evaluateField(list, x + e, y + e, z + e);
  const nx = d1 - d2 - d3 + d4;
  const ny = -d1 - d2 + d3 + d4;
  const nz = -d1 + d2 - d3 + d4;
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-7) {
    out.x = out.z = 0;
    out.y = 1;
    return 0;
  }
  out.x = nx / len;
  out.y = ny / len;
  out.z = nz / len;
  return len / (4 * e);
}
