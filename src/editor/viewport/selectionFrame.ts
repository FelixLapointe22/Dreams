import { Vector3, type Box3, type PerspectiveCamera } from 'three';

/** Fit all eight corners in the usable centre of the viewport at the current
 * angle. The projection already includes portrait zoom and aspect ratio. */
export function selectionFrame(bounds: Box3, camera: PerspectiveCamera, minimum: number) {
  const target = bounds.getCenter(new Vector3());
  const half = bounds.getSize(new Vector3()).multiplyScalar(.5);
  const inverse = camera.quaternion.clone().invert();
  const projection = camera.projectionMatrix.elements;
  const corner = new Vector3();
  let distance = minimum;
  for (let i = 0; i < 8; i++) {
    corner.set(i & 1 ? half.x : -half.x, i & 2 ? half.y : -half.y, i & 4 ? half.z : -half.z);
    corner.applyQuaternion(inverse);
    distance = Math.max(distance, corner.z + Math.max(
      camera.near * 2, Math.abs(corner.x) * projection[0] / .72, Math.abs(corner.y) * projection[5] / .57,
    ));
  }
  const position = camera.getWorldDirection(new Vector3()).multiplyScalar(-distance).add(target);
  return { target, position, distance, far: distance + half.length() + 1 };
}
