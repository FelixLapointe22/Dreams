import { Box3, Matrix4, Quaternion, Vector3, type Ray } from 'three';
import type { ObjectSource, PaintStroke, Point3, SculptPrimitive } from '../types.ts';
import type { SdfEngine } from '../sdf/sdfEngine.ts';
import { pickStroke } from '../splats/paintBounds.ts';

export type ObjectParts = Pick<ObjectSource, 'sculptEdits' | 'paintStrokes' | 'detailStrokes' | 'surfaceStrokes' | 'edges'>;

const labels = { sphere: 'Sphère', box: 'Cube', cylinder: 'Cylindre', torus: 'Anneau', capsule: 'Capsule', cone: 'Cône', pyramid: 'Pyramide' };
export const primitiveHalfSize = {
  sphere: [1, 1, 1], box: [.82, .82, .82], cylinder: [.82, .85, .82],
  cone: [.82, .85, .82], pyramid: [.82, .85, .82],
  torus: [1, .28, 1], capsule: [.58, 1.13, .58],
};

export function partBounds(parts: ObjectParts, includeCuts = false): Box3 {
  const bounds = new Box3(), part = new Box3(), delta = new Vector3();
  const q = new Quaternion(), matrix = new Matrix4();
  for (const p of parts.sculptEdits) {
    if (!includeCuts && p.op === 'sub') continue;
    delta.fromArray(p.scale).multiply(new Vector3().fromArray(primitiveHalfSize[p.type]));
    part.max.copy(delta);
    part.min.copy(delta).negate();
    if (p.type !== 'sphere' || delta.x !== delta.y || delta.y !== delta.z) {
      part.applyMatrix4(matrix.makeRotationFromQuaternion(q.fromArray(p.quaternion)));
    }
    bounds.union(part.translate(new Vector3(...p.position)));
  }
  for (const stroke of parts.paintStrokes) {
    for (const sample of stroke.samples) {
      const point = delta.fromArray(sample.position);
      part.min.copy(point).addScalar(-sample.radius);
      part.max.copy(point).addScalar(sample.radius);
      bounds.union(part);
    }
  }
  return bounds;
}

export function bottomCenter(parts: ObjectParts): Point3 {
  const box = partBounds(parts);
  if (box.isEmpty()) throw new Error('Choisissez au moins un volume ou un trait de peinture.');
  const center = box.getCenter(new Vector3());
  return [center.x, box.min.y, center.z];
}

/** Keep the selection's original ordering, especially subtractions after additions.
 * Rebase points only. Normals, tangents and quaternions are local directions. */
export function relativeTo(parts: ObjectParts, [x, y, z]: Point3): ObjectParts {
  const shift = ([a, b, c]: Point3): Point3 => [a - x, b - y, c - z];
  return {
    ...(parts.edges ? { edges: parts.edges } : {}),
    ...(parts.surfaceStrokes?.length ? { surfaceStrokes: parts.surfaceStrokes.map(stroke => ({
      ...stroke, samples: stroke.samples.map(sample => ({ ...sample, position: shift(sample.position) })),
    })) } : {}),
    ...(parts.detailStrokes?.length ? { detailStrokes: parts.detailStrokes.map(stroke => ({
      ...stroke, samples: stroke.samples.map(sample => ({ ...sample, position: shift(sample.position) })),
    })) } : {}),
    sculptEdits: parts.sculptEdits.map(p => ({ ...p, position: shift(p.position) })),
    paintStrokes: parts.paintStrokes.map(s => ({ ...s,
      ...(s.surfaceStrokes?.length ? { surfaceStrokes: s.surfaceStrokes.map(stroke => ({
        ...stroke, samples: stroke.samples.map(sample => ({ ...sample, position: shift(sample.position) })),
      })) } : {}),
      samples: s.samples.map(p => ({ ...p, position: shift(p.position) })),
    })),
  };
}

export interface ObjectPart extends ObjectParts {
  label: string;
  color: Point3;
  bounds: Box3;
}

/** One selection entry per gesture. Reference keys distinguish even legacy
 * projects with repeated ids. The scene is read-only until the group commits. */
export class PartSelection {
  readonly parts: ObjectPart[] = [];
  readonly selected = new Set<ObjectPart>();
  private readonly index = new Map<SculptPrimitive | PaintStroke, ObjectPart>();
  private readonly sdf: SdfEngine;
  private readonly strokes: PaintStroke[];

  constructor(sdf: SdfEngine, strokes: PaintStroke[]) {
    this.sdf = sdf;
    this.strokes = strokes;
    const gestures = new Map<string, ObjectPart>();
    const entry = (source: SculptPrimitive | PaintStroke, label: string, color: Point3) => {
      const { strokeId } = source;
      let part = strokeId ? gestures.get(strokeId) : undefined;
      if (!part) {
        part = { label, color, sculptEdits: [], paintStrokes: [], bounds: new Box3() };
        this.parts.push(part);
        if (strokeId) gestures.set(strokeId, part);
      }
      this.index.set(source, part);
      return part;
    };
    for (const p of sdf.getPrimitives()) {
      const label = (p.op === 'sub' ? 'Creux · ' : '') + labels[p.type];
      entry(p, label, p.color).sculptEdits.push(p);
    }
    for (const [i, stroke] of strokes.entries()) {
      if (!stroke.samples.length) continue;
      entry(stroke, 'Peinture ' + (i + 1), stroke.samples[0].color).paintStrokes.push(stroke);
    }
    let shapeNumber = 0;
    for (const part of this.parts) {
      const n = part.sculptEdits.length;
      if (n) part.label += ' ' + (++shapeNumber) + (n > 1 ? ' · continu' : '');
      part.bounds = partBounds(part, true);
    }
  }

  pick(ray: Ray): ObjectPart | undefined {
    const solid = this.sdf.raycast(ray.origin, ray.direction);
    const paint = pickStroke(ray, this.strokes, solid.hit ? solid.distance + .035 : 45);
    const element = paint?.stroke ?? (solid.hit ? this.sdf.primitiveAt(solid.point) : undefined);
    return element && this.index.get(element);
  }

  toggle(part: ObjectPart): void {
    if (!this.selected.delete(part)) this.selected.add(part);
  }

  contents(selected: boolean): ObjectParts {
    const include = (p: SculptPrimitive | PaintStroke) => this.selected.has(this.index.get(p)!) === selected;
    const sculptEdits = this.sdf.getPrimitives().filter(include);
    const ids = new Set(sculptEdits.map(primitive => primitive.id));
    const detailStrokes = this.sdf.detailStrokes.map(stroke => ({
      ...stroke, samples: stroke.samples.filter(sample => ids.has(sample.anchor)),
    })).filter(stroke => stroke.samples.length);
    const surfaceStrokes = this.sdf.surfaceStrokes.map(stroke => ({
      ...stroke, samples: stroke.samples.filter(sample => ids.has(sample.anchor)),
    })).filter(stroke => stroke.samples.length);
    return { sculptEdits, paintStrokes: this.strokes.filter(include),
      ...(this.sdf.edges ? { edges: this.sdf.edges } : {}), ...(surfaceStrokes.length ? { surfaceStrokes } : {}), ...(detailStrokes.length ? { detailStrokes } : {}) };
  }
}
