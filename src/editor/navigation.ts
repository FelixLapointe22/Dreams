import { Plane, Vector3 } from 'three';
import type { DreamsEditorController } from './editorController.ts';
import type { SceneProject } from './sceneProject.ts';
import type { EditorViewport } from './viewport/editorViewport.ts';
import { FreeCamera } from './viewport/freeCamera.ts';

export type NavigationMode = 'spawn' | 'flight';

/** Two temporary tools share the scene camera. Neither moves a brush or
 * modifies an object. Only a confirmed start belongs to the project. */
export class EditorNavigation {
  private readonly editor: DreamsEditorController;
  private readonly project: SceneProject;
  private readonly view: EditorViewport;
  private readonly plane = new Plane();
  private readonly before = new Vector3();
  private hit = false;
  spawn?: Vector3;
  flight?: FreeCamera;
  placement: 'surface' | 'free' | 'view' = 'surface';
  onPoint?: (missed?: boolean) => void;

  constructor(editor: DreamsEditorController, project: SceneProject, view: EditorViewport) {
    this.editor = editor;
    this.project = project;
    this.view = view;
  }

  get active(): boolean { return !!this.spawn || !!this.flight; }

  get available(): boolean {
    const { logic, canManageFiles } = this.editor;
    return canManageFiles && !logic.engine && !logic.placing && !logic.wiring && !logic.choosingSource &&
      !logic.overlaps.length;
  }

  start(mode: NavigationMode): void {
    if (!this.available) return;
    const { view } = this;
    view.stopOrbit();
    view.cursor.inside = false;
    view.syncPreview();
    if (mode === 'spawn') {
      this.placement = 'surface';
      this.spawn = new Vector3(...this.project.spawnPoint);
    } else {
      this.flight = new FreeCamera(view.camera);
      view.controls.enabled = false;
    }
    this.syncMode();
  }

  finish(commit = false): void {
    if (!this.active || this.editor.drawing) return;
    if (commit && this.spawn) this.project.setSpawnPoint(this.spawn.toArray(), this.editor.logic);
    if (this.flight) {
      this.flight.release();
      this.view.finishFlight();
    }
    this.spawn = this.flight = undefined;
    this.syncMode();
  }

  private syncMode(): void {
    this.view.overlays.root.visible = this.editor.logic.root.visible = !this.active;
    this.editor.refreshUi();
    // Only the assembly tool may have highlighted geometry to remove or restore.
    if (this.editor.brush.mode === 'assembly') this.editor.syncAllStaticSplats();
    else this.editor.syncPuppet();
    this.view.renderer.domElement.focus({ preventScroll: true });
  }

  center(): void {
    if (this.spawn) this.view.frameSpawn(this.spawn);
    else if (this.flight) {
      this.flight.release();
      this.view.resetCamera();
    }
    this.view.renderer.domElement.focus({ preventScroll: true });
  }

  beginAim(): void {
    if (!this.spawn) return;
    this.before.copy(this.spawn);
    this.hit = false;
    const { camera } = this.view;
    const normal = camera.getWorldDirection(new Vector3());
    this.plane.setFromNormalAndCoplanarPoint(normal, this.spawn);
    // The old point may be behind the camera after a flight.
    if (this.plane.distanceToPoint(camera.position) >= -camera.near) {
      this.plane.setFromNormalAndCoplanarPoint(normal, this.view.controls.target);
    }
  }

  aim(x: number, y: number): void {
    const { camera, cursor, renderer } = this.view;
    const ray = cursor.pointerRay(x, y, renderer.domElement.getBoundingClientRect(), camera);
    const hit = this.placement === 'surface' ? cursor.solidHit(ray, camera.far) : ray.intersectPlane(this.plane, new Vector3());
    if (!hit || !this.spawn) return;
    this.hit = true;
    this.spawn.copy(hit);
    this.updatePoint();
  }

  endAim(cancel: boolean): void {
    if (cancel && this.spawn) {
      this.spawn.copy(this.before);
      this.updatePoint();
    } else if (!this.hit) this.onPoint?.(true);
  }

  private updatePoint(): void {
    this.editor.syncPuppet();
    this.onPoint?.();
  }
}
