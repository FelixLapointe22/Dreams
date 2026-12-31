import { Quaternion, Vector3 } from 'three';
import { FINE_AXIS_THRESHOLD, MAX_FINE_ASPECT, MIN_SCULPT_AXIS, MIN_SCULPT_RADIUS } from '../../sdf/bounds.ts';
import { rotationQuaternion } from '../instanceRotation.ts';
import type { BrushSettings, EditorMode, GridStep, GuideSettings } from '../../types.ts';

export const MIN_RADIUS = MIN_SCULPT_RADIUS;
export const DEFAULT_RADIUS = .46;
export const MAX_RADIUS = 2.2;

export interface BrushPoint {
  position: Vector3;
  normal: Vector3;
  /** True only for material under the pointer, never a construction plane. */
  onSurface: boolean;
  onClone?: boolean;
  zoneHit?: import('./zone.ts').ZoneHit;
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

/** A surface supports relief at constant width. In empty space the entire
 * tip changes size, preserving the chosen proportions, even for ribbons. */
export function sculptRadius(brush: BrushSettings, pressure: number, onSurface: boolean): number {
  return effectiveRadius('sculpt', brush.radius, onSurface ? 1 : brush.sculptPressure * pressure);
}

export function sculptSize(brush: BrushSettings, pressure: number, onSurface: boolean) {
  const { form, sculptPressure } = brush;
  const radius = sculptRadius(brush, pressure, onSurface);
  const scale = new Vector3(form.scaleX, form.scaleY, form.scaleZ).multiplyScalar(radius);
  if (!onSurface) return { scale, radius };
  // Local Y follows the surface before tilt and twist. Keep a very flat
  // tip within the bounds of the fine sampling grid after a JSON round trip.
  const fineLimit = Math.max(scale.x, scale.z) / (MAX_FINE_ASPECT - .5);
  const floor = Math.max(MIN_SCULPT_AXIS, Math.min(FINE_AXIS_THRESHOLD, fineLimit));
  scale.y = Math.min(scale.y, Math.max(floor, scale.y * sculptPressure * pressure));
  return { scale, radius };
}

/** The cursor, parked stamp, handles and authored geometry share this pose. */
export function sculptPose(
  brush: BrushSettings, guides: GuideSettings, point: BrushPoint, pressure: number, frame?: Quaternion,
) {
  const { form } = brush;
  const { scale, radius } = sculptSize(brush, pressure, point.onSurface);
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
