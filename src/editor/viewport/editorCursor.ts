import { Plane, Ray, Raycaster, Vector2, Vector3, type Camera } from 'three';
import { pickRibbon, type ZoneHit } from '../tools/zone.ts';
import { paintBounds, paintHitRadius } from '../../splats/paintBounds.ts';
import type { GridStep } from '../../types.ts';
import type { SceneProject } from '../sceneProject.ts';
import type { BrushPoint } from '../tools/brushGeometry.ts';
import { snapContact, snapFloor, supportAt } from '../tools/placementGrid.ts';
import type { StrokeTool } from '../tools/strokeTool.ts';

export type CursorDrag = Pick<StrokeTool, 'dragPlane' | 'dragSurface'>;

const MAX_PICK_DISTANCE = 42;
const UP = new Vector3(0, 1, 0);

/** Project a pointer into the scene. Tools and the preview read the same hit point. */
export class EditorCursor implements BrushPoint {
  readonly position = new Vector3(0, 0.75, 0);
  readonly normal = UP.clone();
  readonly raycaster = new Raycaster();
  effectClock = 0;
  inside = false;
  onSurface = false;
  onClone = false;
  zoneHit?: ZoneHit;
  snapStep?: GridStep;
  private readonly ndc = new Vector2();
  private readonly ground = new Plane(UP.clone());
  private readonly project: SceneProject;

  constructor(project: SceneProject) {
    this.project = project;
  }

  pointerRay(x: number, y: number, rect: DOMRect, camera: Camera): Ray {
    this.ndc.set(((x - rect.left) / rect.width) * 2 - 1, 1 - ((y - rect.top) / rect.height) * 2);
    this.raycaster.setFromCamera(this.ndc, camera);
    return this.raycaster.ray;
  }

  /** Solid scenery only. Independent of the brush, guides and painting plane. */
  solidHit(ray: Ray, distance: number): Vector3 | null {
    const surface = this.project.sdf.raycast(ray.origin, ray.direction, distance);
    const object = this.project.assembly.raycastClones(ray, surface.hit ? surface.distance : distance);
    return object ?? (surface.hit ? surface.point : null);
  }

  update(
    x: number, y: number, rect: DOMRect, camera: Camera, target: Vector3, drag?: CursorDrag, placingScan = false,
  ): void {
    const ray = this.pointerRay(x, y, rect, camera);
    const { brush, guides: { surfaceSnap, snapToGrid, gridStep }, sdf, assembly } = this.project;
    const { mode } = brush;
    const stamp = mode === 'assembly' && brush.assembly.subTool === 'stamp';
    const detail = mode === 'sculpt' && brush.detailLevel !== undefined;
    const align = !detail && !placingScan && snapToGrid && (stamp || (mode === 'sculpt' && brush.application === 'stamp'));

    this.onSurface = this.onClone = false;
    this.snapStep = undefined;
    this.zoneHit = undefined;
    if (drag?.dragPlane) {
      // Beyond the horizon, hold the last position on this plane. Picking
      // the scenery instead would teleport a horizontal drag onto the sky.
      // Air paint stays in its initial view plane. Resetting the normal
      // to world up after the first dab turns the rest of the stroke
      // edge-on, or away from the camera when looking slightly upward.
      if (ray.intersectPlane(drag.dragPlane, this.position)) {
        this.normal.copy(mode === 'paint' ? drag.dragPlane.normal : UP);
      }
      return;
    }

    // Keep the contact error below the radius of a fine incision.
    const { form, radius } = brush;
    const thin = mode === 'sculpt' ? Math.min(1, form.scaleX, form.scaleY, form.scaleZ) : 1;
    const tolerance = mode === 'assembly' || mode === 'logic' ? .008 : Math.min(.008, radius * thin * .08);
    const alignedPlacement = align && stamp;
    const surface = alignedPlacement || mode === 'coat' && brush.zone.active ? null :
      (drag?.dragSurface ?? sdf).raycast(ray.origin, ray.direction, MAX_PICK_DISTANCE, tolerance);
    if (mode === 'coat' && brush.zone.active) {
      const solid = sdf.raycast(ray.origin, ray.direction, MAX_PICK_DISTANCE, Math.min(.001, tolerance));
      const object = assembly.surfaceContact(ray, solid.hit ? solid.distance : MAX_PICK_DISTANCE, tolerance);
      const ribbon = brush.zone.target !== 'solid' && pickRibbon(ray, this.project.paintStrokes,
        object?.distance ?? (solid.hit ? solid.distance + .001 : MAX_PICK_DISTANCE),
        this.effectClock,this.project.atmosphere.windStrength);
      if (ribbon) {
        this.onSurface = true;
        this.position.copy(ribbon.position);
        this.normal.copy(ribbon.normal);
        this.zoneHit = { paint: ribbon.paint, segment: ribbon.segment, blocked: brush.zone.mask !== 'all',
          label: brush.zone.mask !== 'all' ? 'Trait peint · choisissez le masque Partout' : 'Trait peint ' + (ribbon.paint + 1) };
      } else if (brush.zone.target !== 'paint' && (object || solid.hit)) {
        this.onSurface = true;
        this.onClone = !!object;
        this.position.copy(object?.position ?? solid.point);
        this.normal.copy(object?.normal ?? solid.normal);
        this.zoneHit = object ?? { label: 'Sculpture' };
      } else this.zoneHit = { label: brush.zone.target === 'paint' ? 'Aucun trait ici' : 'Visez une surface', blocked: true };
      return;
    }
    if (mode === 'sculpt' && !detail && surfaceSnap) {
      const floor = assembly.floorContact(ray, surface?.hit ? surface.distance : MAX_PICK_DISTANCE);
      if (floor) {
        this.onSurface = this.onClone = true;
        this.position.copy(floor.position);
        this.normal.copy(floor.normal);
        if (align && snapContact(this, floor.distance, gridStep, this.normal)) this.snapStep = gridStep;
        return;
      }
    }
    if (alignedPlacement && surfaceSnap) {
      const support = supportAt(this.project, ray, MAX_PICK_DISTANCE);
      if (support) {
        if (snapContact(support, support.distance, gridStep)) this.snapStep = gridStep;
        this.onSurface = true;
        this.onClone = support.clone;
        this.position.copy(support.position);
        this.normal.copy(support.normal);
        return;
      }
    }
    if (detail || (placingScan || mode === 'logic' || mode === 'paint' || mode === 'coat') && surfaceSnap) {
      const hit = assembly.raycastClones(ray, surface?.hit ? surface.distance : MAX_PICK_DISTANCE);
      if (hit) {
        this.onSurface = this.onClone = true;
        this.position.copy(hit);
        this.normal.copy(UP);
        return;
      }
    }

    const editingMaterial = mode === 'coat' || mode === 'effects';
    if (surface?.hit && (surfaceSnap || mode === 'sculpt' || editingMaterial)) {
      this.onSurface = true;
      this.position.copy(surface.point);
      this.normal.copy(surface.normal);
      if (align) {
        if (surfaceSnap) {
          if (snapContact(this, (x, y, z) => sdf.evaluateDistance(x, y, z), gridStep)) this.snapStep = gridStep;
        } else {
          snapFloor(this.position, gridStep);
          this.snapStep = gridStep;
        }
      }
      return;
    }

    // On an empty model the first gesture follows the screen through the
    // turntable, instead of shooting away towards the horizon.
    if ((mode === 'paint' && !surfaceSnap || mode === 'sculpt' && this.project.objectDraft) && !placingScan) {
      const facing = camera.getWorldDirection(new Vector3()).negate();
      const plane = new Plane().setFromNormalAndCoplanarPoint(facing, target);
      if (ray.intersectPlane(plane, this.position)) {
        if (align) this.snapPlane(plane);
        this.normal.copy(mode === 'paint' ? facing : UP);
      }
      return;
    }
    const paint = editingMaterial ? this.pickPaint(ray) : null;
    this.onSurface = !!paint;
    const floor = paint ?? ray.intersectPlane(this.ground, new Vector3());
    if (floor && (paint || floor.distanceTo(target) < 18)) {
      this.position.copy(floor);
      this.normal.copy(UP);
      if (align) {
        this.position.y = 0;
        snapFloor(this.position, gridStep);
        this.snapStep = gridStep;
      }
      return;
    }

    const facing = camera.getWorldDirection(new Vector3()).negate();
    const fallback = new Plane().setFromNormalAndCoplanarPoint(facing, target);
    if (ray.intersectPlane(fallback, this.position)) {
      this.normal.copy(facing);
      if (align) this.snapPlane(fallback);
    }
  }

  private snapPlane(plane: Plane): void {
    const { normal: n, constant } = plane;
    const { gridStep } = this.project.guides;
    if (snapContact(this, (x, y, z) => n.x * x + n.y * y + n.z * z + constant, gridStep, n)) this.snapStep = gridStep;
  }

  /** File-picker imports land on the nearest surface below the orbit target. */
  scanAnchor({ x, z }: Vector3): Vector3 {
    const ray = new Ray(new Vector3(x, 12, z), new Vector3(0, -1, 0));
    return this.solidHit(ray, 24) ?? new Vector3(x, 0, z);
  }

  private pickPaint(ray: Ray): Vector3 | null {
    const { origin, direction } = ray;
    let nearest = Infinity;
    let hit: Vector3 | null = null;
    const delta = new Vector3();
    for (const stroke of this.project.paintStrokes) {
      if (!ray.intersectsBox(paintBounds(stroke))) continue;
      for (const sample of stroke.samples) {
        delta.fromArray(sample.position).sub(origin);
        const distance = delta.dot(direction);
        if (distance < 0.1 || distance > nearest) continue;
        const radius = paintHitRadius(sample);
        if (delta.lengthSq() - distance * distance <= radius * radius) {
          nearest = distance;
          hit = new Vector3(...sample.position);
        }
      }
    }
    return hit;
  }
}
