import { Euler, Matrix4, Quaternion } from 'three';
import type { PlacedCloneInstance } from '../types.ts';

export type InstanceRotation = Pick<PlacedCloneInstance, 'rotationX' | 'rotationY' | 'rotationZ'>;
const angles = new Euler();

/** Keep the original positive Y direction (+X toward +Z). Apply pitch
 * and roll in local space so animated yaw still turns about world up. */
export function rotationMatrix(pose: InstanceRotation, out = new Matrix4()): Matrix4 {
  if (!pose.rotationX && !pose.rotationZ) return out.makeRotationY(-pose.rotationY);
  return out.makeRotationFromEuler(angles.set(pose.rotationX ?? 0, -pose.rotationY, pose.rotationZ ?? 0, 'YXZ'));
}

export function rotationQuaternion(pose: InstanceRotation): Quaternion {
  return new Quaternion().setFromEuler(angles.set(pose.rotationX ?? 0, -pose.rotationY, pose.rotationZ ?? 0, 'YXZ'));
}

const basis = new Matrix4();

/** Inverse of rotationQuaternion. Keep the closest equivalent YXZ angles
 * so a vertical drag through 90° does not flip the other two readouts. */
export function readRotation(q: Quaternion, pose: InstanceRotation, snap = false): void {
  const m = basis.makeRotationFromQuaternion(q).elements;
  const cosX = Math.hypot(m[1], m[5]);
  let x = Math.atan2(-m[9], cosX), y: number, z: number;
  if (cosX < 1e-8) {
    // At a pole only the combination of Y and Z is observable.
    z = pose.rotationZ ?? 0;
    y = Math.atan2(m[2], m[0]) - Math.sign(x) * z;
  } else {
    y = -Math.atan2(m[8], m[10]);
    z = Math.atan2(m[1], m[5]);
    // Compare the two solutions by their distances on the unit circles.
    if (cosX * Math.cos(pose.rotationX ?? 0) + Math.cos(y - pose.rotationY) + Math.cos(z - (pose.rotationZ ?? 0)) < 0) {
      x = Math.PI - x;
      y += Math.PI;
      z += Math.PI;
    }
  }
  const step = Math.PI / 12;
  const angle = (a: number) => {
    const wrapped = Math.atan2(Math.sin(a), Math.cos(a));
    return snap ? Math.round(wrapped / step) * step : wrapped;
  };
  pose.rotationX = angle(x);
  pose.rotationY = angle(y);
  pose.rotationZ = angle(z);
}

export function sameRotation(a: InstanceRotation, b: InstanceRotation): boolean {
  return a.rotationY === b.rotationY && (a.rotationX ?? 0) === (b.rotationX ?? 0) &&
    (a.rotationZ ?? 0) === (b.rotationZ ?? 0);
}
