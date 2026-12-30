import { Plane, Raycaster, Vector2, Vector3 } from 'three';
import type { EditorViewport } from './editorViewport.ts';

/** Project the centre of a pinch onto the plane through the initial hit.
 * The point remains under the fingers even when a distance limit is reached. */
export class TouchCamera {
  private readonly viewport: EditorViewport;
  private readonly ray = new Raycaster();
  private readonly plane = new Plane();
  private readonly anchor = new Vector3();
  private readonly point = new Vector3();
  private readonly ndc = new Vector2();
  private distance = 0;

  constructor(viewport: EditorViewport) {
    this.viewport = viewport;
  }

  private project(a: Vector2, b: Vector2): Vector3 {
    const { camera, renderer } = this.viewport;
    const rect = renderer.domElement.getBoundingClientRect();
    this.ndc.set((a.x + b.x - 2 * rect.left) / rect.width - 1, 1 - (a.y + b.y - 2 * rect.top) / rect.height);
    this.ray.setFromCamera(this.ndc, camera);
    this.ray.ray.intersectPlane(this.plane, this.point);
    return this.point;
  }

  begin(a: Vector2, b: Vector2): void {
    const { cursor, controls, camera, renderer } = this.viewport;
    this.viewport.stopOrbit();
    cursor.inside = false;
    this.viewport.syncPreview();
    // Pinching the view must not use the snapped location of the stamp.
    const ray = cursor.pointerRay((a.x + b.x) / 2, (a.y + b.y) / 2, renderer.domElement.getBoundingClientRect(), camera);
    const focus = cursor.solidHit(ray, camera.far) ?? controls.target;
    this.plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new Vector3()), focus);
    this.anchor.copy(this.project(a, b));
    this.distance = Math.max(1, a.distanceTo(b));
  }

  pinch(a: Vector2, b: Vector2): void {
    const { controls, camera } = this.viewport;
    const next = Math.max(1, a.distanceTo(b));
    controls.dollyIn(this.distance / next);
    controls.update();
    camera.updateMatrixWorld();
    const delta = this.project(a, b).sub(this.anchor);
    controls.target.sub(delta);
    camera.position.sub(delta);
    controls.update();
    camera.updateMatrixWorld();
    this.distance = next;
  }

  drag(dx: number, dy: number, pan: boolean): void {
    const { controls, renderer } = this.viewport;
    if (pan) controls.pan(dx, dy);
    else {
      const angle = 2 * Math.PI / renderer.domElement.clientHeight;
      controls.rotateLeft(dx * angle);
      controls.rotateUp(dy * angle);
    }
    controls.update();
  }
}
