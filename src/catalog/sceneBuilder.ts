import { Color, Euler, Quaternion } from 'three';
import type { LogicGraph } from '../logic/logicTypes.ts';
import type { CloneGroup, ElementBlueprint, ObjectSource, PlacedCloneInstance, Point3, PrimitiveType } from '../types.ts';
import { scenePrimitive } from './primitives.ts';

export const front: Point3 = [0, 0, 1],
  right: Point3 = [1, 0, 0];

// Half extents in the object's own frame. Model space stays small enough
// for normal sculpting tools even when a piece is repeated across the valley.
type Options = Parameters<typeof scenePrimitive>[6] & { cut?: boolean; rotate?: Point3 };
export function shape(id: string, type: PrimitiveType, position: Point3, size: Point3, hex: string, options: Options = {}) {
  const { cut, rotate, ...finish } = options;
  const [x, y, z] = size;
  if (type === 'box') size = [x / 0.82, y / 0.82, z / 0.82];
  if (type === 'cylinder' || type === 'cone' || type === 'pyramid') size = [x / 0.82, y / 0.85, z / 0.82];
  if (rotate) finish.quaternion = new Quaternion().setFromEuler(new Euler(...rotate, 'YXZ')).toArray();
  return scenePrimitive(id, type, cut ? 'sub' : 'add', position, size, new Color(hex).toArray() as Point3, {
    blend: 0.012,
    ruffle: 0,
    roughness: 0.84,
    ...finish,
  });
}

type Placement = Partial<Omit<PlacedCloneInstance, 'id' | 'position' | 'blueprintId' | 'scale'>>;

/** Only builds ordinary editor records. A shared source is stored once,
 * with independent poses, tints and history for its linked instances. */
export class SceneBuilder {
  readonly objects = new Map<string, ObjectSource>();
  readonly clones: PlacedCloneInstance[] = [];
  readonly groups: CloneGroup[] = [];
  readonly logic: LogicGraph = { gadgets: [], wires: [] };

  place(model: ObjectSource | ElementBlueprint, id: string, position: Point3, scale = 1, pose: Placement = {}) {
    if ('sculptEdits' in model) this.objects.set(model.id, model);
    this.clones.push({
      id,
      blueprintId: model.id,
      position,
      scale,
      rotationY: 0,
      tintAmount: 0,
      tintHex: '#ffffff',
      ...pose,
    });
    return id;
  }

  group(id: string, name: string, ...members: string[]) {
    this.groups.push({ id, name, members });
    return id;
  }

  wire(from: string, to: string, output: 'signal' | 'all' = 'signal') {
    this.logic.wires.push({ from, to, input: 'power', output, weight: 1 });
  }
}
