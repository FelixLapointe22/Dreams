import { Quaternion, Vector3 } from 'three';
import { MIN_SCULPT_RADIUS } from '../../sdf/bounds.ts';
import { rotationQuaternion } from '../instanceRotation.ts';
import type { BrushSettings, EditorMode, GridStep, GuideSettings } from '../../types.ts';

export const MIN_RADIUS = MIN_SCULPT_RADIUS;
export const DEFAULT_RADIUS = .46;
export const MAX_RADIUS = 2.2;

export interface BrushPoint {
  position: Vector3;
  normal: Vector3;
  /** Captured with a parked stamp, even if the next placement uses another step. */
  snapStep?: GridStep;
}

/** Shared by the live footprint and the dab committed to the document. */
export function effectiveRadius(mode: EditorMode, radius: number, pressure: number): number {
  if (mode === 'sculpt') return Math.max(MIN_RADIUS, radius * (.4 + .6 * pressure));
  if (mode === 'paint') return .34 * Math.max(MIN_RADIUS, radius * (.35 + .65 * pressure));
  return Math.max(MIN_RADIUS, radius * (.5 + .5 * pressure));
}

export function brushOrientation(mode: EditorMode, snap: boolean, normal: Vector3): Quaternion {
  const q = new Quaternion();
  if (mode === 'sculpt' && snap) q.setFromUnitVectors(new Vector3(0, 1, 0), normal);
  if (mode === 'paint') q.setFromUnitVectors(new Vector3(0, 0, 1), normal);
  return q;
}

/** A point, its local frame and the Pencil radius are evaluated once by
 * the same code for the cursor, a parked stamp and the resulting edits. */
export function sculptPose(
  brush: BrushSettings, guides: GuideSettings, point: BrushPoint, pressure: number, frame?: Quaternion,
) {
  const { form } = brush;
  const radius = effectiveRadius('sculpt', brush.radius, pressure);
  const scale = new Vector3(form.scaleX, form.scaleY, form.scaleZ).multiplyScalar(radius);
  const rotation = frame?.clone() ?? brushOrientation('sculpt', guides.surfaceSnap, point.normal);
  if (form.rotationX || form.rotationY || form.rotationZ) rotation.multiply(rotationQuaternion(form));
  return { scale, radius, copies: symmetryTransforms(guides, point.position, rotation) };
}

/** The tool and its preview use the same reflection followed by radial copies. */
export function symmetryTransforms(guides: GuideSettings, pos: Vector3, quat = new Quaternion()) {
  const baseList: Array<{ position: Vector3; quaternion: Quaternion }> = [
    { position: pos.clone(), quaternion: quat.clone() },
  ];

  if (guides.mirrorX) {
    const mirroredPos = new Vector3(-pos.x, pos.y, pos.z);
    const mirroredQuat = new Quaternion(-quat.x, quat.y, quat.z, -quat.w).normalize();
    baseList.push({ position: mirroredPos, quaternion: mirroredQuat });
  }

  if (!guides.kaleidoscope) {
    return baseList;
  }

  const result: Array<{ position: Vector3; quaternion: Quaternion }> = [];
  const count = Math.max(2, guides.kaleidoscopeCount);
  const upAxis = new Vector3(0, 1, 0);

  for (let k = 0; k < count; k++) {
    const angle = (k / count) * Math.PI * 2;
    const rotQ = new Quaternion().setFromAxisAngle(upAxis, angle);
    for (const item of baseList) {
      result.push({
        position: item.position.clone().applyQuaternion(rotQ),
        quaternion: rotQ.clone().multiply(item.quaternion).normalize(),
      });
    }
  }
  return result;
}
