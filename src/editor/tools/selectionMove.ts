import { Ray, Vector3 } from 'three';
import type { SceneProject } from '../sceneProject.ts';
import type { InteractionSettings } from '../interactionSettings.ts';
import { gridCoordinate, snapContact, snapFloor, supportAt } from './placementGrid.ts';
import { selectionCenter } from './selectionTransform.ts';

export type MovePlane = InteractionSettings['dragPlane'];

/** Frozen on the first intentional motion. Only one world-space translation
 * is sent to the renderer and ultimately applied to the whole selection. */
export class SelectionMove {
  readonly pivot: Vector3;
  readonly destination: Vector3;
  readonly delta = new Vector3();
  snapped = false;
  private readonly eye: Vector3;
  private readonly anchor: Vector3;
  private readonly plane: MovePlane;
  private readonly viewNormal: Vector3;
  private readonly offset = new Vector3();
  private readonly raw = new Vector3();
  private readonly contact = new Vector3();
  private readonly project: SceneProject;
  private readonly ids: ReadonlySet<string>;
  private contactAxis?: Vector3;
  private clearance = 0;

  constructor(project: SceneProject, eye: Vector3, anchor: Vector3, plane: MovePlane, viewNormal: Vector3) {
    this.project = project;
    this.ids = project.assembly.selection.ids;
    this.pivot = selectionCenter(project.assembly.selectedClones);
    this.destination = this.pivot.clone();
    this.eye = eye;
    this.anchor = anchor;
    this.viewNormal = viewNormal;
    this.plane = plane;
    if (plane === 'surface') {
      const initial = this.support(this.pivot);
      if (initial) {
        this.contactAxis = initial.normal;
        // An arched bridge's pivot sits above the contact plane. Retain
        // this signed separation rather than burying both ends on a slope.
        this.clearance = this.pivot.clone().sub(initial.position).dot(initial.normal);
        this.contact.copy(this.pivot).addScaledVector(initial.normal, -this.clearance);
        this.rebase(this.pivot);
      }
    }
  }

  private support(target: Vector3) {
    const ray = new Ray(this.eye, target.clone().sub(this.eye).normalize());
    return supportAt(this.project, ray, 160, this.ids);
  }

  /** The grab lies in a plane through the pivot, not on the terrain. Map the
   * last contact back to that plane before continuing without the magnet. */
  private rebase(raw: Vector3): void {
    const { offset, eye, viewNormal } = this;
    offset.subVectors(this.contact, eye);
    const depth = offset.dot(viewNormal);
    if (Math.abs(depth) < .001) { offset.set(0, 0, 0); return; }
    offset.multiplyScalar((this.pivot.dot(viewNormal) - eye.dot(viewNormal)) / depth).add(eye).sub(raw);
  }

  update(point: Vector3): void {
    const { snapToGrid, gridStep } = this.project.guides;
    const { destination, pivot, raw, plane } = this;
    // Turning the magnet off while dragging rebases the grab on the previous
    // preview. Even a pointerup without another pointermove keeps that pose.
    if (this.snapped && !snapToGrid) {
      if (plane === 'surface') this.rebase(raw);
      else this.offset.subVectors(destination, raw);
    }
    this.snapped = false;
    raw.subVectors(point, this.anchor).add(pivot);
    if (plane === 'height') raw.set(pivot.x, raw.y, pivot.z);
    else if (plane === 'floor') raw.y = pivot.y;
    if (plane === 'surface') {
      const hit = this.support(raw.clone().add(this.offset));
      if (!hit) return; // Keep the last good contact over a gap.
      const axis = this.contactAxis && this.contactAxis.dot(hit.normal) > .9 ? this.contactAxis : undefined;
      if (snapToGrid) this.snapped = snapContact(hit, hit.distance, gridStep, axis);
      this.contact.copy(hit.position);
      destination.copy(hit.position).addScaledVector(hit.normal, this.clearance);
    } else {
      destination.copy(raw).add(this.offset);
      if (snapToGrid && plane === 'floor') {
        snapFloor(destination, gridStep);
        this.snapped = true;
      } else if (snapToGrid) {
        // In the view plane, move up the screen by just enough to reach the
        // Y tick. A height-only drag never changes either horizontal axis.
        const up = new Vector3(0, 1, 0);
        if (plane === 'view') up.projectOnPlane(this.viewNormal);
        if (up.y > .001) {
          destination.addScaledVector(up, (gridCoordinate(destination.y, gridStep) - destination.y) / up.y);
          this.snapped = true;
        }
      }
    }
    this.delta.subVectors(destination, pivot);
    if (this.delta.lengthSq() < 1e-12) this.delta.set(0, 0, 0);
  }
}
