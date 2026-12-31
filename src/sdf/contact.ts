import { primitiveDistance, TYPE_TO_CODE, type CompiledPrimitive } from './field.ts';

// Ray marching needs a safe step. The capsule instead needs clearance in
// metres. Using the shortest axis of a stretched solid can make the lip of
// a distant tower feel like a floor directly under the player's feet.
function clearance(p: CompiledPrimitive, x: number, y: number, z: number): number {
  const d = primitiveDistance(p, x, y, z);
  const { sx, sy, sz, typeCode } = p;
  if (d <= 0 || (sx === sy && sx === sz)) return d;
  const dx = x - p.px, dy = y - p.py, dz = z - p.pz;
  const u = Math.abs(p.m00 * dx + p.m01 * dy + p.m02 * dz);
  const v = Math.abs(p.m10 * dx + p.m11 * dy + p.m12 * dz);
  const w = Math.abs(p.m20 * dx + p.m21 * dy + p.m22 * dz);

  // Bound the clearance by support planes of the actual oriented shape.
  // Keep the original zero set, including bevels and rounded corners.
  if (typeCode === TYPE_TO_CODE.sphere || typeCode === TYPE_TO_CODE.capsule) {
    const r = typeCode === TYPE_TO_CODE.sphere ? 1 : .58;
    const h = r === 1 ? v : Math.max(0, v - .55 * sy);
    const a = u / sx, b = h / sy, c = w / sz;
    const length = Math.sqrt(a * a + b * b + c * c);
    const gradient = Math.sqrt((a / sx) ** 2 + (b / sy) ** 2 + (c / sz) ** 2);
    return Math.max(u - r * sx, h - r * sy, w - r * sz, (length - r) * length / gradient);
  }
  const ring = typeCode === TYPE_TO_CODE.torus;
  const radius = ring ? 1 : .82;
  const height = ring ? .28 : typeCode === TYPE_TO_CODE.box ? .82 : .85;
  const ox = Math.max(0, u - radius * sx), oy = Math.max(0, v - height * sy), oz = Math.max(0, w - radius * sz);
  const box = Math.sqrt(ox * ox + oy * oy + oz * oz);
  if (typeCode === TYPE_TO_CODE.box || typeCode === TYPE_TO_CODE.pyramid) return Math.max(d, box);
  const radial = Math.sqrt((u / sx) ** 2 + (w / sz) ** 2);
  const side = Math.max(0, radial - radius) * Math.min(sx, sz);
  return Math.max(d, box, Math.sqrt(side * side + oy * oy));
}

/** Same ordered smooth unions and cuts as the sculpt field. Only gameplay
 * uses the corrected distances. Projection, ray hits and files stay exact. */
export function contactDistance(list: readonly CompiledPrimitive[], x: number, y: number, z: number): number {
  let distance = 1e5;
  for (const p of list) {
    const d = clearance(p, x, y, z);
    const a = p.isSub ? -distance : distance;
    const overlap = Math.max(0, p.blend - Math.abs(d - a));
    const smooth = Math.min(d, a) - .25 * overlap * overlap / p.blend;
    distance = p.isSub ? -smooth : smooth;
  }
  return distance;
}
