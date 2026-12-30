import { MathUtils, Matrix3, Matrix4, Quaternion, Vector3 } from 'three';
import type { ClonePreview } from '../../splats/splatRanges.ts';
import type { PlacedCloneInstance, Point3 } from '../../types.ts';
import type { AssemblySystem } from '../assemblySystem.ts';
import type { CloneSelection } from '../cloneGroups.ts';
import { readRotation, rotationQuaternion, type InstanceRotation } from '../instanceRotation.ts';
import { MAX_SCALE, MIN_SCALE } from './cloneTransform.ts';

export function selectionCenter(clones: readonly PlacedCloneInstance[]): Vector3 {
  const center = new Vector3();
  for (const { position: [x, y, z] } of clones) {
    center.x += x;
    center.y += y;
    center.z += z;
  }
  return center.divideScalar(clones.length || 1);
}

export interface Adjustment extends InstanceRotation {
  scale: number;
  position: Point3;
}

/** A fresh relative frame for a gesture or the precision sheet. Using the
 * mean of authored pivots makes the centre invariant under any group turn.
 * All members, their local axes and the gaps use the same similarity. */
export class SelectionTransform {
  readonly selection: CloneSelection;
  readonly center: Vector3;
  readonly original: PlacedCloneInstance;
  readonly preview: ClonePreview;
  readonly min: number;
  readonly max: number;
  private readonly members: PlacedCloneInstance[];
  private readonly linear = new Matrix3();
  private readonly matrix = new Matrix4();
  private readonly rotation = new Quaternion();
  private readonly offset = new Vector3();
  private factor = 1;
  private committed = false;

  constructor(assembly: AssemblySystem) {
    this.selection = assembly.selection;
    this.members = assembly.selectedClones;
    this.center = selectionCenter(this.members);
    // Give the same virtual trackball an identity frame, not a member's
    // existing orientation, scale or axis constraint.
    this.original = {
      ...this.members[0], position: this.center.toArray(), rotationX: 0, rotationY: 0, rotationZ: 0,
      scale: 1, scaleX: 1, scaleY: 1, scaleZ: 1,
    };
    let min = MIN_SCALE, max = MAX_SCALE;
    for (const { scale } of this.members) {
      min = Math.max(min, MIN_SCALE / scale);
      max = Math.min(max, MAX_SCALE / scale);
    }
    // Keep every member within the editor range without crushing the layout.
    this.min = Math.min(1, Math.ceil(min * 100 - 1e-8) / 100);
    this.max = Math.max(1, Math.floor(max * 100 + 1e-8) / 100);
    this.preview = { runs: assembly.selectedRuns(), delta: this.offset, linear: this.linear };
  }

  update(pose: Adjustment): number {
    this.factor = MathUtils.clamp(pose.scale, this.min, this.max);
    this.rotation.copy(rotationQuaternion(pose));
    this.linear.setFromMatrix4(this.matrix.makeRotationFromQuaternion(this.rotation)).multiplyScalar(this.factor);
    this.offset.copy(this.center).applyMatrix3(this.linear).negate();
    const [x, y, z] = pose.position;
    this.offset.x += x;
    this.offset.y += y;
    this.offset.z += z;
    return this.factor;
  }

  get changed(): boolean {
    return this.factor !== 1 || Math.abs(this.rotation.w) < 1 - 1e-12 || this.offset.lengthSq() > 1e-12;
  }

  commit(assembly: AssemblySystem, checkpoint: () => void): boolean {
    if (this.committed || !this.changed || this.selection !== assembly.selection) return false;
    checkpoint();
    this.committed = true;
    const position = new Vector3();
    for (const clone of this.members) {
      clone.position = position.fromArray(clone.position).applyMatrix3(this.linear).add(this.offset).toArray();
      if (this.factor !== 1) clone.scale *= this.factor;
      if (Math.abs(this.rotation.w) < 1 - 1e-12) {
        readRotation(rotationQuaternion(clone).premultiply(this.rotation), clone);
      }
    }
    return true;
  }
}
