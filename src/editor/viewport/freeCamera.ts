import { Euler, MathUtils, Vector2, Vector3, type PerspectiveCamera } from 'three';

const FLIGHT_KEYS = new Set([
  'KeyW', 'KeyZ', 'KeyA', 'KeyQ', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight',
  'KeyE', 'Space', 'KeyC', 'ShiftLeft', 'ShiftRight',
]);

/** Free movement follows the lens, except for ascent and descent along world Y.
 * Keep the horizon level and never orbit a remote target during a turn. */
export class FreeCamera {
  readonly stick = new Vector2();
  /** Gamepad: sideways, up and forward. Separate from the on-screen stick. */
  readonly pad = new Vector3();
  ascending = false;
  descending = false;
  private readonly camera: PerspectiveCamera;
  private readonly keys = new Set<string>();
  private readonly angles = new Euler(0, 0, 0, 'YXZ');
  private readonly motion = new Vector3();
  private readonly forward = new Vector3();

  constructor(camera: PerspectiveCamera) {
    this.camera = camera;
  }

  keyDown(code: string): boolean {
    if (!FLIGHT_KEYS.has(code)) return false;
    this.keys.add(code);
    return true;
  }

  keyUp(code: string): void { this.keys.delete(code); }

  release(): void {
    this.keys.clear();
    this.stick.set(0, 0);
    this.pad.set(0, 0, 0);
    this.ascending = this.descending = false;
  }

  turn(dx: number, dy: number): void {
    const angles = this.angles.setFromQuaternion(this.camera.quaternion, 'YXZ');
    const limit = Math.PI / 2 - .01;
    angles.y -= dx * .004;
    angles.x = MathUtils.clamp(angles.x - dy * .004, -limit, limit);
    angles.z = 0;
    this.camera.quaternion.setFromEuler(angles);
    this.camera.updateMatrixWorld();
  }

  advance(distance: number): void {
    this.camera.position.addScaledVector(this.camera.getWorldDirection(this.forward), distance);
    this.camera.updateMatrixWorld();
  }

  update(dt: number): void {
    const { keys, stick, pad, motion, camera } = this;
    if (!keys.size && !stick.lengthSq() && !pad.lengthSq() && !this.ascending && !this.descending) return;
    const x = stick.x + pad.x + Number(keys.has('KeyD') || keys.has('ArrowRight'))
      - Number(keys.has('KeyA') || keys.has('KeyQ') || keys.has('ArrowLeft'));
    const z = stick.y + pad.z + Number(keys.has('KeyW') || keys.has('KeyZ') || keys.has('ArrowUp'))
      - Number(keys.has('KeyS') || keys.has('ArrowDown'));
    const y = pad.y + Number(this.ascending || keys.has('KeyE') || keys.has('Space'))
      - Number(this.descending || keys.has('KeyC'));
    motion.set(x, 0, -z).applyQuaternion(camera.quaternion);
    motion.y += y;
    const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 12 : 4;
    camera.position.addScaledVector(motion.clampLength(0, 1), speed * Math.min(dt, .05));
    camera.updateMatrixWorld();
  }
}
