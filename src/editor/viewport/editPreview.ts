import { Quaternion, Vector3, type PerspectiveCamera, type Plane } from 'three';
import type { EditQuality } from '../interactionSettings.ts';
import { EDIT_LAYER_MIN, type EditDetail } from '../../splats/visibility.ts';

/** Temporarily trade background detail for input latency. Track movement
 * as well as pointer gestures so wheels, touch, keyboard and flight agree. */
export class EditPreview implements EditDetail {
  private readonly eye = new Vector3();
  private readonly rotation = new Quaternion();
  private lens = 0;
  private last?: number;
  private until = 0;
  private slow = 0;
  private drawing = false;
  amount = 0;
  focal = 0;
  protect = 0;
  protectFrom = 0;
  fast = false;

  update(camera: PerspectiveCamera, height: number, count: number, now: number, quality: EditQuality, tip?: Vector3,
    manipulating = false, airPlane?: Plane) {
    const dt = this.last === undefined ? 0 : Math.max(0, now - this.last);
    const focal = height * .5 * camera.projectionMatrix.elements[5];
    const moving = this.last !== undefined && (this.eye.distanceToSquared(camera.position) > 1e-8 ||
      1 - Math.abs(this.rotation.dot(camera.quaternion)) > 1e-9 || Math.abs(this.lens - focal) > .01);
    this.last = now;
    this.eye.copy(camera.position);
    this.rotation.copy(camera.quaternion);
    this.lens = focal;
    const fast = quality === 'fast';
    if (quality === 'full' || count < (fast ? EDIT_LAYER_MIN : 200_000) || !height) {
      this.last = undefined;
      this.amount = this.slow = this.until = 0;
      this.drawing = false;
      return;
    }

    if (dt > 0 && dt < 200) this.slow = Math.max(0, Math.min(6, this.slow + (dt > 22 ? 1 : -1)));
    // A tap should draw immediately. Wait for the next frame before
    // spending time switching the background to a different density.
    if (tip && !this.drawing && !moving && !this.amount) {
      this.protect = this.protectFrom = 0;
      this.drawing = true;
      return;
    }
    if ((moving || tip || manipulating) && (fast || this.amount || count >= 800_000 || this.slow >= 3)) {
      this.until = now + 140;
      this.protectFrom = 0;
      if (tip && airPlane) {
        // A freehand stroke lies on a fixed plane facing the lens. Protect
        // the entire plane, including other marks, without forcing all the
        // foreground to full density when drawing far into the scene.
        const depth = Math.abs(airPlane.distanceToPoint(camera.position));
        this.protectFrom = Math.max(0, depth - 1);
        this.protect = depth + 1;
      } else if (tip) {
        // Follow the deepest surface touched so far. A small hand movement
        // must not switch it back to a coarser level during the stroke.
        const depth = Math.ceil(camera.position.distanceTo(tip) + 1);
        this.protect = this.drawing ? Math.max(this.protect, depth) : depth;
      } else this.protect = 0;
      this.fast = fast;
      this.focal = focal;
    }
    this.drawing = !!tip;
    const delta = Math.min(50, dt);
    this.amount = now < this.until ? Math.min(1, this.amount + delta / 76) : Math.max(0, this.amount - delta / 160);
    return this.amount ? this : undefined;
  }
}
