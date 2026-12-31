import { Quaternion, Vector3, type Ray } from 'three';
import type { GridStep } from '../../types.ts';
import type { SceneProject } from '../sceneProject.ts';
import type { BrushPoint } from './brushGeometry.ts';

const UP = new Vector3(0, 1, 0);
const X = new Vector3(1, 0, 0);
const Z = new Vector3(0, 0, 1);

export function gridLabel(step: GridStep): string {
  return (step === 1 ? '1' : step.toFixed(2).replace('.', ',')) + ' m';
}

export function gridCoordinate(value: number, step: GridStep): number {
  // Round half cells away from zero on both sides of the origin.
  const cells = Math.round(Math.abs(value) / step + 1e-10);
  return cells ? Math.sign(value) * cells * Math.round(step * 100) / 100 : 0;
}

export function snapFloor(point: Vector3, step: GridStep): void {
  point.x = gridCoordinate(point.x, step);
  point.z = gridCoordinate(point.z, step);
}

type Distance = (x: number, y: number, z: number) => number;
interface Contact extends BrushPoint {
  distance: Distance;
  clone: boolean;
}

function gradient({ x, y, z }: Vector3, d: Distance): Vector3 {
  const h = .001;
  return new Vector3(
    d(x + h, y, z) - d(x - h, y, z),
    d(x, y + h, z) - d(x, y - h, z),
    d(x, y, z + h) - d(x, y, z - h),
  ).normalize();
}

/** Pick only solid supports. A moving selection must never hit its own old pose. */
export function supportAt(
  { sdf, assembly }: Pick<SceneProject, 'sdf' | 'assembly'>, ray: Ray, limit: number, exclude?: ReadonlySet<string>,
): Contact | null {
  const hit = sdf.raycast(ray.origin, ray.direction, limit, .001);
  const point = assembly.raycastClones(ray, hit.hit ? hit.distance : limit, exclude);
  if (!point && !hit.hit) return null;
  const position = point ?? hit.point;
  const distance: Distance = point
    ? (x, y, z) => assembly.evaluateClonesDistance(x, y, z, undefined, undefined, exclude)
    : (x, y, z) => sdf.evaluateDistance(x, y, z);
  const normal = point ? gradient(point, distance) : hit.normal;
  // Ray marching stops slightly above a solid. Remove this tolerance along
  // the original ray, or a bridge will gain/lose height on each new drag.
  const incidence = -normal.dot(ray.direction);
  if (incidence > .05) {
    const correction = distance(position.x, position.y, position.z) / incidence;
    if (Math.abs(correction) < .08) position.addScaledVector(ray.direction, correction);
  }
  return { position, normal, onSurface: true, distance, clone: !!point };
}

/** Use a stable tangent for each neighbourhood. Rebuilding it at the exact
 * cursor position would make every point of a sphere centred at (0,0,0)
 * appear to be the origin of its own grid. */
function cellNormal(point: BrushPoint, distance: Distance, step: GridStep): Vector3 {
  const cell = point.position.clone();
  snapFloor(cell, step);
  cell.y = gridCoordinate(cell.y, step);
  const normal = gradient(cell, distance);
  return normal.dot(point.normal) > .92 ? normal : point.normal;
}

/** Rotate the world lattice onto the tangent plane, then recover the contact
 * along the normal. A missing cell (cliff, hole, back face) keeps the actual
 * hit, without advertising a snap or jumping onto another sheet. */
export function snapContact(
  point: BrushPoint, distance: Distance, step: GridStep, axis = cellNormal(point, distance, step),
): boolean {
  if (axis.lengthSq() < .99) return false;
  const turn = new Quaternion().setFromUnitVectors(UP, axis);
  const candidate = point.position.clone();
  for (const basis of [X, Z]) {
    const tangent = basis.clone().applyQuaternion(turn);
    const coord = point.position.dot(tangent);
    candidate.addScaledVector(tangent, gridCoordinate(coord, step) - coord);
  }
  let shift = 0;
  for (let i = 0; i < 8; i++) {
    const d = distance(candidate.x, candidate.y, candidate.z);
    if (!Number.isFinite(d) || Math.abs(shift - d) > step * .55 + .01) return false;
    if (Math.abs(d) < .0001) {
      const normal = gradient(candidate, distance);
      if (normal.dot(axis) < .55) return false;
      point.position.copy(candidate);
      point.normal.copy(normal);
      return true;
    }
    shift -= d;
    candidate.addScaledVector(axis, -d);
  }
  return false;
}
