import { Box3, Plane, Vector3 } from 'three';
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
  private framedClones?: ReadonlySet<string>;
  private framedScope?: string;
  private framedParts?: Set<string>;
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

  private get orbiting(): boolean {
    const { objects, puppet, logic, drawing, pendingPlacement } = this.editor;
    return !this.active && !puppet.isPossessed && !logic.engine && !drawing && !pendingPlacement &&
      !objects.busy && !objects.draft;
  }

  get canFrame(): boolean {
    const { objects, brush, assembly } = this.editor;
    return this.orbiting && (objects.selection ? objects.selection.selected.size > 0 :
      brush.mode === 'assembly' && brush.assembly.subTool === 'select' && (assembly.selection.ids.size > 0 || !!assembly.groups.scope));
  }

  get canReturn(): boolean { return this.orbiting && this.view.canReturn; }

  /** Offer framing again as soon as the selection changes. The two
   * separate actions remain available in Settings and on the keyboard. */
  get quickReturn(): boolean {
    if (!this.canReturn || !this.canFrame) return this.canReturn;
    const { objects, assembly } = this.editor;
    if (objects.selection) {
      const { selected } = objects.selection;
      if (this.framedParts?.size !== selected.size) return false;
      for (const part of selected) if (!this.framedParts.has(part.label)) return false;
    } else {
      const { ids } = assembly.selection;
      if (!ids.size && assembly.groups.scope?.id !== this.framedScope) return false;
      if (ids === this.framedClones) return true;
      if (this.framedClones?.size !== ids.size) return false;
      for (const id of ids) if (!this.framedClones.has(id)) return false;
    }
    return true;
  }

  focus(previous = false): void {
    if (previous) {
      if (!this.canReturn) return;
      this.view.returnToView();
    } else {
      if (!this.canFrame) return;
      const { objects, assembly } = this.editor;
      const bounds = objects.selection ? new Box3() : assembly.selectionBounds();
      if (objects.selection) for (const part of objects.selection.selected) bounds.union(part.bounds);
      // The clone selection is immutable. Store only the labels of the
      // workshop parts so a closed project can release its paint samples.
      this.framedClones = objects.selection ? undefined : assembly.selection.ids;
      this.framedScope = assembly.groups.scope?.id;
      this.framedParts = objects.selection ? new Set(Array.from(objects.selection.selected, p => p.label)) : undefined;
      this.view.frameSelection(bounds);
    }
    this.editor.refreshUi();
    this.view.renderer.domElement.focus({ preventScroll: true });
  }

  get available(): boolean {
    const { logic, canManageFiles } = this.editor;
    return canManageFiles && !logic.engine && !logic.aiming && !logic.placing && !logic.wiring && !logic.choosingSource &&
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
