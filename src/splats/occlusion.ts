import { Matrix4, Vector3, type Camera, type InstancedMesh } from 'three';
import { FLOOR_HEIGHT, FLOOR_RADIUS } from '../catalog/studioFloor.ts';

// Stay inside the inscribed circle of the 192-sided mesh, including a rim
// for pixel coverage and rounding. Ordinary brush dabs are NOT opaque.
const INNER_RADIUS = FLOOR_RADIUS * .98;

class Disc {
  readonly inverse = new Matrix4();
  readonly eye = new Vector3();
  side = 1;
  height = 0;
  vertical = 0;
  spread = 0;

  set(mesh: InstancedMesh, index: number, camera: Camera, nearRadius: number): boolean {
    mesh.getMatrixAt(index, this.inverse);
    const m = this.inverse.invert().elements;
    const eye = this.eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(this.inverse);
    this.side = eye.y >= 0 ? 1 : -1;
    this.height = this.side > 0 ? eye.y : -FLOOR_HEIGHT - eye.y;
    // Expand the sphere independently along and across the disc normal,
    // including non-uniform scaling and rotation of the floor.
    this.vertical = Math.hypot(m[1], m[5], m[9]);
    const radial = Math.hypot(m[0], m[4], m[8], m[2], m[6], m[10]);
    this.spread = this.height * radial + (INNER_RADIUS + Math.hypot(eye.x, eye.z)) * this.vertical;
    // The eye can enter the slab or its near plane can cut the front cap.
    return this.height > (nearRadius + .002) * this.vertical;
  }

  covers(x: number, y: number, z: number, radius: number): boolean {
    const m = this.inverse.elements;
    const py = m[1] * x + m[5] * y + m[9] * z + m[13];
    const behind = this.side > 0 ? -py : py + FLOOR_HEIGHT;
    if (behind <= radius * this.vertical) return false;
    // The ray through the centre hits the cap at
    // (height * centre.xz + behind * eye.xz) / (height + behind).
    // Bound both numerator and denominator over the whole sphere.
    const limit = INNER_RADIUS * (this.height + behind) - radius * this.spread;
    if (limit <= 0) return false;
    const dx = this.height * (m[0] * x + m[4] * y + m[8] * z + m[12]) + behind * this.eye.x;
    const dz = this.height * (m[2] * x + m[6] * y + m[10] * z + m[14]) + behind * this.eye.z;
    return dx * dx + dz * dz < limit * limit;
  }
}

/** Use the very matrices submitted to the opaque pass. No depth readback
 * or previous-frame visibility, even if a floor is being animated. */
export class FloorOcclusion {
  private readonly discs: Disc[] = [];
  private readonly point = new Vector3();
  private count = 0;

  update(camera: Camera, floors?: InstancedMesh): boolean {
    this.count = 0;
    const p = camera.projectionMatrix.elements;
    if (!floors || p[11] !== -1) return false;
    const near = p[14] / (p[10] - 1);
    const nearRadius = near * Math.hypot(1, (1 + Math.abs(p[8])) / p[0], (1 + Math.abs(p[9])) / p[5]);
    for (let i = 0; i < floors.count; i++) {
      const disc = this.discs[this.count] ??= new Disc();
      if (disc.set(floors, i, camera, nearRadius)) this.count++;
    }
    return this.count > 0;
  }

  hides(world: Matrix4, x: number, y: number, z: number, radius: number): boolean {
    const p = this.point.set(x, y, z).applyMatrix4(world);
    for (let i = 0; i < this.count; i++) {
      if (this.discs[i].covers(p.x, p.y, p.z, radius + .005)) return true;
    }
    return false;
  }
}
