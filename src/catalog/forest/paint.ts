import { CatmullRomCurve3, Color, Vector3 } from 'three';
import type { ObjectSource, PaintStroke, Point3, SculptPrimitive, SplatProfileId } from '../../types.ts';
import { dot, turn } from '../marks.ts';
import type { SceneBuilder } from '../sceneBuilder.ts';

export const pigment = (hex: string): Point3 => new Color(hex).toArray() as Point3;
export function recipe(seed: number, secondary: SplatProfileId, mix = 0.24, impasto = 0.31) {
  return { seed, secondary, mix, impasto, size: 0.15, value: 0.09 };
}

// The geometry is generated once, then travels as native, editable brush
// strokes in a remix. Submillimetre precision keeps these documents compact.
function rounded(v: Point3): Point3 {
  return v.map(x => Math.round(x * 10000) / 10000 || 0) as Point3;
}

export function model(
  id: string,
  name: string,
  detail: number,
  sculptEdits: SculptPrimitive[],
  paintStrokes: PaintStroke[] = []
): ObjectSource {
  for (const stroke of paintStrokes)
    for (const p of stroke.samples) {
      p.position = rounded(p.position);
      p.normal = rounded(p.normal);
      p.tangent = rounded(p.tangent);
      p.radius = Math.round(p.radius * 10000) / 10000;
      p.opacity = Math.round(p.opacity * 1000) / 1000;
      p.color = rounded(p.color);
    }
  return { id: `object-foret-${id}`, name, sculptureDetail: detail, sculptEdits, paintStrokes };
}

// Split a long planting into small selectable beds, without changing the
// transform or the shared source of a single plant.
export function grove(b: SceneBuilder, id: string, name: string, members: string[]) {
  const count = Math.ceil(members.length / 16);
  if (count === 1) return b.group(id, name, ...members);
  const groups = [];
  for (let i = 0; i < count; i++) {
    const bed = members.slice(Math.round((i * members.length) / count), Math.round(((i + 1) * members.length) / count));
    groups.push(b.group(id + '-' + i, name + ' · ' + (i + 1), ...bed));
  }
  return b.group(id, name, ...groups);
}

export type Knot = [number, number, number, number];
type Random = () => number;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const shade = (palette: string[], value: number) => palette[Math.round(clamp(value) * (palette.length - 1))];

// Parallel transport avoids the seam you get if an upright trunk is swept
// with a fixed world-up basis. The last coordinate of a knot is its radius.
export function branch(ink: PaintStroke, knots: Knot[], palette: string[], rng: Random, sides = 10, twist = 0.45) {
  const curve = new CatmullRomCurve3(knots.map(([x, y, z]) => new Vector3(x, y, z)));
  const length = curve.getLength();
  const u = new Vector3(),
    v = new Vector3(),
    normal = new Vector3(),
    p = new Vector3();
  const phase = rng() * turn;
  for (let f = 0; ; ) {
    const t = curve.getUtoTmapping(f, 0);
    const j = Math.min(knots.length - 2, Math.floor(t * (knots.length - 1)));
    const r = knots[j][3] + (knots[j + 1][3] - knots[j][3]) * (t * (knots.length - 1) - j);
    const tangent = curve.getTangent(t),
      center = curve.getPoint(t);
    if (!f) u.set(Math.abs(tangent.x) < 0.8 ? 1 : 0, 0, Math.abs(tangent.x) < 0.8 ? 0 : 1);
    u.projectOnPlane(tangent).normalize();
    v.crossVectors(tangent, u).normalize();
    for (let k = 0; k < sides; k++) {
      const a = ((k + 0.14 * rng()) * turn) / sides + twist * f;
      normal.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
      const vein = Math.sin(5 * (a - twist * f) + 1.6 * Math.sin(f * 5 + phase) + phase);
      p.copy(center).addScaledVector(normal, r * (0.97 + 0.058 * vein));
      const light = 0.41 + 0.22 * normal.y - 0.13 * normal.x + 0.17 * vein + 0.24 * (rng() - 0.5) + 0.12 * f;
      dot(ink, p.toArray(), (r * (4.15 + rng() * 0.65)) / sides, shade(palette, light), normal.toArray(), tangent.toArray());
    }
    if (f >= 1) break;
    f = Math.min(1, f + Math.max(0.008, (5.6 * r * ink.anisotropy) / (sides * length)));
  }
}

// Small masses of overlapping leaves follow the ellipsoid surface. Darker
// strokes near the roots keep a readable silhouette under a moving lamp.
export function tuft(ink: PaintStroke, [x, y, z]: Point3, [w, h, d]: Point3, palette: string[], n: number, rng: Random) {
  const angle = rng() * turn;
  for (let i = 0; i < n; i++) {
    const ny = ((i + 0.5) / n) * 1.78 - 0.78,
      k = Math.sqrt(1 - ny * ny);
    const a = angle + i * 2.399963,
      nx = Math.cos(a) * k,
      nz = Math.sin(a) * k;
    const radius = (Math.max(w, d, h) * (2.21 + rng() * 0.74)) / Math.sqrt(n);
    const c = shade(palette, 0.28 + 0.56 * ny - 0.14 * nx + 0.28 * (rng() - 0.5));
    dot(
      ink,
      [x + w * nx, y + h * ny, z + d * nz],
      radius,
      c,
      [nx / w, ny / h, nz / d],
      [Math.sin(a) - 0.29 * nx, 0.36 * Math.sin(3 * a + angle), -Math.cos(a) - 0.29 * nz]
    );
  }
}
