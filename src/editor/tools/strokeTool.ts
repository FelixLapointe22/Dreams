import { MathUtils, Plane, Vector3, type Quaternion, type Ray } from 'three';
import type { BrushSettings, DetailStroke, GridStep, PaintStroke, PlacedCloneInstance } from '../../types.ts';
import type { SdfSurface } from '../../sdf/surface.ts';
import type { SceneProject } from '../sceneProject.ts';
import type { ClonePreview } from '../../splats/splatRanges.ts';
import { coatDab, deepenDab, effectsDab, newPaintStroke, paintDab, sculptDab } from './brushDabs.ts';
import { brushOrientation, effectiveRadius, sculptRadius, symmetryTransforms, type BrushPoint } from './brushGeometry.ts';
import { ZoneGesture } from './zone.ts';
import { ColorMixer } from './colorMixer.ts';
import { SculptPath } from './sculptPath.ts';
import { SelectionMove, type MovePlane } from './selectionMove.ts';

type BrushGesture =
  | { kind: 'sculpt'; color: [number, number, number]; surface: SdfSurface; strokeId: string; path?: SculptPath; tip?: ReturnType<typeof sculptDab> }
  | { kind: 'paint'; stroke: PaintStroke; limit: number }
  | { kind: 'coat' | 'effects' };

type Placement =
  | { kind: 'imprint'; point: BrushPoint; pressure: number }
  | { kind: 'stamp'; start: Vector3; end: Vector3; snapStep?: GridStep; limit: number; requested: number; preview: PlacedCloneInstance[] };
interface Move {
  kind: 'move';
  target: PlacedCloneInstance;
  toggleOnTap: boolean;
  anchor: Vector3 | null;
  eye: Vector3;
  plane: MovePlane;
  viewNormal: Vector3;
  move?: SelectionMove;
  dragged: boolean;
  translation?: ClonePreview;
}
type Gesture = { kind: 'zone'; zone: ZoneGesture } | BrushGesture | Placement | Move | { kind: 'detail'; stroke: DetailStroke };

function copyPoint(point: BrushPoint): BrushPoint {
  return { position: point.position.clone(), normal: point.normal.clone(), onSurface: point.onSurface, snapStep: point.snapStep };
}

function spacing(kind: BrushGesture['kind'], brush: BrushSettings, pressure: number, onSurface: boolean): number {
  const { radius } = brush;
  const width = kind === 'sculpt' ? sculptRadius(brush, pressure, onSurface) : effectiveRadius(kind, radius, pressure);
  switch (kind) {
    case 'sculpt': return Math.min(width * .75, Math.max(.06, radius * .34));
    case 'paint': return Math.min(width * .75, Math.max(.025, radius * .17));
    case 'coat': case 'effects': return Math.min(width * .8, Math.max(.08, radius * .28));
  }
}

/** A pointer gesture has a single owner and contributes at most one undo entry. */
export class StrokeTool {
  readonly mixer: ColorMixer;
  private readonly project: SceneProject;
  private readonly checkpoint: () => void;
  private readonly plane = new Plane();
  private readonly last = new Vector3();
  private gesture: Gesture | null = null;
  private parked: 'second' | 'review' | null = null;
  private previousAim?: { gesture: Placement; stage: 'second' | 'review' };
  private edited = false;

  constructor(project: SceneProject, checkpoint: () => void) {
    this.project = project;
    this.checkpoint = checkpoint;
    this.mixer = new ColorMixer(project.brush);
  }

  get active(): boolean { return !!this.gesture; }
  get movingClones(): boolean { return this.gesture?.kind === 'move'; }
  get snappedPivot(): Vector3 | undefined {
    const move = this.gesture?.kind === 'move' && this.gesture.move;
    return move && move.snapped ? move.destination : undefined;
  }
  get translation(): ClonePreview | undefined {
    return this.gesture?.kind === 'move' ? this.gesture.translation : undefined;
  }
  get changed(): boolean { return this.edited; }
  get awaitingPlacement() { return this.parked; }
  get placement() {
    const g = this.gesture;
    return g?.kind === 'imprint' || g?.kind === 'stamp' ? g : null;
  }
  get anchor(): BrushPoint | null {
    const g = this.placement;
    if (!g) return null;
    if (g.kind === 'imprint') return g.point;
    return { position: g.end, normal: new Vector3(0, 1, 0), onSurface: false, snapStep: g.snapStep };
  }
  get detailStroke() { return this.gesture?.kind === 'detail' ? this.gesture.stroke : undefined; }
  get paintPreview() { return this.gesture?.kind === 'paint' ? this.gesture.stroke : null; }
  get clonePreview() { return this.gesture?.kind === 'stamp' ? this.gesture.preview : null; }

  get sculptPath(): SculptPath | undefined {
    return this.gesture?.kind === 'sculpt' ? this.gesture.path : undefined;
  }

  get dragSurface(): SdfSurface | undefined {
    return this.gesture?.kind === 'sculpt' ? this.gesture.surface : undefined;
  }

  get dragPlane(): Plane | undefined {
    const kind = this.gesture?.kind;
    if (kind === 'move' || (kind === 'stamp' && !this.project.guides.snapToGrid) ||
        (kind === 'paint' && !this.project.guides.surfaceSnap)) {
      return this.plane;
    }
    return undefined;
  }

  begin(
    point: BrushPoint, ray: Ray, viewNormal: Vector3, vertical: boolean, pressure: number, remaining: number,
    shift = false,
  ): 'edit' | 'selection' | 'overBudget' {
    const { brush, assembly } = this.project;
    const { mode, assembly: tool } = brush;
    this.edited = false;
    if (mode === 'logic' || this.active) throw new Error('Geste incompatible avec le mode actif.');

    if (mode === 'assembly') {
      if (tool.subTool === 'select') {
        const target = assembly.pickClone(ray.origin, ray.direction, undefined, true);
        const toggleOnTap = assembly.selection.multiple || shift;
        if (!toggleOnTap) assembly.selectedCloneId = target?.id ?? null;
        if (!target) return 'selection';
        const plane = vertical ? 'view' : this.project.interaction.dragPlane;
        const normal = plane === 'floor' ? new Vector3(0, 1, 0) : viewNormal;
        const position = new Vector3(...target.position);
        this.plane.setFromNormalAndCoplanarPoint(normal, position);
        this.gesture = {
          kind: 'move', target, toggleOnTap, dragged: false,
          plane, eye: ray.origin.clone(), viewNormal,
          anchor: ray.intersectPlane(this.plane, new Vector3()),
        };
      } else {
        const cost = assembly.splatCost(tool.blueprintId);
        if (!cost || cost > remaining) return 'overBudget';
        const start = point.position.clone();
        const normal = new Vector3(viewNormal.x * 0.35, 0.92, viewNormal.z * 0.35).normalize();
        this.plane.setFromNormalAndCoplanarPoint(normal, start);
        this.gesture = {
          kind: 'stamp', start, end: start, snapStep: point.snapStep, limit: Math.floor(remaining / cost),
          requested: 1, preview: this.preview(start, start, 1),
        };
      }
      return 'edit';
    }

    if (mode === 'sculpt' && brush.detailLevel !== undefined) {
      this.gesture = { kind: 'detail', stroke: { level: brush.detailLevel, samples: [] } };
      this.addDetail(this.gesture.stroke, point);
      return 'edit';
    }
    if (mode === 'paint' && remaining < symmetryTransforms(this.project.guides, point.position).length) return 'overBudget';
    if (mode === 'sculpt' && brush.op === 'add' && !remaining) return 'overBudget';
    if (mode === 'sculpt' && brush.application === 'stamp') {
      this.gesture = { kind: 'imprint', point: copyPoint(point), pressure };
      return 'edit';
    }
    if (mode === 'coat' && brush.zone.active) {
      const zone = new ZoneGesture(this.project, this.mixer.sample());
      this.checkpoint();
      this.gesture = { kind: 'zone', zone };
      this.edited = zone.move(point, pressure);
      return 'edit';
    }
    if (mode === 'coat' && !Object.values(brush.coatChannels).some(Boolean)) return 'selection';
    this.checkpoint();
    this.plane.setFromNormalAndCoplanarPoint(viewNormal, point.position);
    this.last.copy(point.position);
    const color = this.mixer.sample();
    switch (mode) {
      case 'sculpt':
        // Pick against the surface before the first dab, never against the
        // material just deposited or removed by this same gesture.
        this.gesture = { kind: mode, color, surface: this.project.sdf.beginStroke(), strokeId: MathUtils.generateUUID() };
        if (brush.form.followStroke || brush.form.scaleX !== 1 || brush.form.scaleY !== 1 || brush.form.scaleZ !== 1) {
          this.gesture.path = new SculptPath(brush, this.project.guides.surfaceSnap, point, pressure, this.deposit);
          return 'edit';
        }
        break;
      case 'paint': this.gesture = { kind: mode, stroke: newPaintStroke(brush), limit: remaining }; break;
      case 'coat': case 'effects': this.gesture = { kind: mode }; break;
    }
    this.edited = this.dab(this.gesture, point, pressure);
    return 'edit';
  }

  private preview(start: Vector3, end: Vector3, count: number): PlacedCloneInstance[] {
    const { brush, assembly } = this.project;
    const tool = brush.assembly;
    if (!count) return [];
    return assembly.buildMultiClonePreview(
      tool.blueprintId, start, end, count, MathUtils.degToRad(tool.instanceRotationY),
      tool.instanceScale, tool.cloneArcHeight, tool.cloneScaleStep, tool.cloneSpinStep,
      brush.colorHex, tool.tintAmount, MathUtils.degToRad(tool.instanceRotationX), MathUtils.degToRad(tool.instanceRotationZ),
      tool.instanceStretch,
    );
  }

  /** A parked preview is not part of the document. It survives orbit/zoom,
   * and re-aiming can be cancelled without losing the previous anchor. */
  park(secondPoint = false): void {
    if (!this.placement) return;
    this.previousAim = undefined;
    this.parked = secondPoint ? 'second' : 'review';
  }

  resume(point: BrushPoint, pressure: number): void {
    const g = this.placement;
    if (!g || !this.parked) return;
    this.previousAim = { gesture: g, stage: this.parked };
    this.parked = null;
    if (g.kind === 'imprint') {
      this.gesture = { ...g, point: copyPoint(point), pressure };
    } else {
      // Repositioning a single parked object moves the origin. A two-point
      // gesture and an existing series keep the first anchor fixed.
      const single = this.previousAim.stage === 'review' && g.requested === 1;
      this.gesture = { ...g, start: single ? point.position.clone() : g.start };
      this.move(point, pressure);
    }
  }

  aimImprint(point: BrushPoint, pressure: number): void {
    if (this.gesture?.kind !== 'imprint') return;
    this.gesture.point = copyPoint(point);
    this.gesture.pressure = pressure;
  }

  updatePlacement(remaining: number): void {
    const g = this.placement;
    if (g?.kind !== 'stamp') return;
    const cost = this.project.assembly.splatCost(this.project.brush.assembly.blueprintId);
    g.limit = cost ? Math.floor(remaining / cost) : 0;
    this.updateSeries(g);
  }

  private updateSeries(g: Extract<Placement, { kind: 'stamp' }>): void {
    const { start, end } = g;
    g.requested = start.distanceTo(end) < .25 ? 1 : this.project.brush.assembly.multiCloneCount;
    const count = Math.min(g.limit, g.requested);
    g.preview = this.preview(g.requested === 1 ? end : start, end, count);
  }

  /** No tangent or coloured samples are carried across a gap in the surface. */
  breakRibbon(): void {
    const g = this.gesture;
    if (g?.kind === 'zone') g.zone.break();
    if (g?.kind === 'sculpt') {
      g.path?.break(this.deposit);
      g.tip = undefined;
    }
    if (g?.kind !== 'paint' || !g.stroke.samples.length) return;
    const strokeId = g.stroke.strokeId ?? g.stroke.id;
    g.stroke.strokeId = strokeId;
    this.project.paintStrokes.push(g.stroke);
    g.limit -= g.stroke.samples.length;
    g.stroke = newPaintStroke(this.project.brush);
    g.stroke.strokeId = strokeId;
  }

  private moveClones(gesture: Move, point: Vector3): boolean {
    gesture.dragged = true;
    if (!gesture.anchor) return false;
    const { assembly } = this.project;
    let picked = false;
    if (!gesture.translation) {
      if (!assembly.selection.ids.has(gesture.target.id)) {
        // A drag outside the selection must not move it. Shift-drag in
        // single mode still picks an object and slides it in the view plane.
        if (assembly.selection.multiple) return false;
        assembly.selectedCloneId = gesture.target.id;
        picked = true;
      }
      gesture.move = new SelectionMove(this.project, gesture.eye, gesture.anchor, gesture.plane, gesture.viewNormal);
      gesture.translation = { runs: assembly.selectedRuns(), delta: gesture.move.delta };
    }
    // Keep all authored positions unchanged until release. Only the shared
    // delta changes during a drag, even when the selection fills the scene.
    gesture.move!.update(point);
    this.edited = gesture.translation.delta.lengthSq() > 0;
    return picked;
  }

  private addDetail(stroke: DetailStroke, point: BrushPoint): void {
    if (!point.onSurface || point.onClone) return;
    const { brush, guides, sdf } = this.project;
    const { radius } = brush;
    if (stroke.samples.length && this.last.distanceToSquared(point.position) < (radius * .28) ** 2) return;
    const orientation = brushOrientation('paint', true, point.normal);
    for (const { position, quaternion } of symmetryTransforms(guides, point.position, orientation)) {
      const anchor = sdf.primitiveAt(position, Math.min(.05, radius * .5))?.id;
      if (!anchor) continue;
      const normal = new Vector3(0, 0, 1).applyQuaternion(quaternion).normalize().toArray();
      stroke.samples.push({ position: position.toArray(), normal, radius, anchor });
    }
    this.last.copy(point.position);
  }

  /** True means the renderer needs to refresh static geometry. */
  move(point: BrushPoint, pressure: number, endpoint = false): boolean {
    const gesture = this.gesture;
    if (!gesture) return false;
    const { brush } = this.project;
    if (gesture.kind === 'zone') {
      const changed = gesture.zone.move(point, pressure);
      this.edited ||= changed;
      return changed;
    }
    if (gesture.kind === 'detail') {
      this.addDetail(gesture.stroke, point);
      return false;
    }
    if (gesture.kind === 'move') return this.moveClones(gesture, point.position);
    if (gesture.kind === 'stamp') {
      gesture.end = point.position.clone();
      gesture.snapStep = point.snapStep;
      this.updateSeries(gesture);
      return true;
    }
    if (gesture.kind === 'imprint') return false;
    if (gesture.kind === 'sculpt' && gesture.path) {
      gesture.path.move(point, pressure, this.deposit);
      return this.edited;
    }
    if (gesture.kind === 'paint' && !gesture.stroke.samples.length) this.last.copy(point.position);
    else if (point.position.distanceTo(this.last) < (endpoint ? 1e-7 : spacing(gesture.kind, brush, pressure, point.onSurface))) return false;
    const changed = this.dab(gesture, point, pressure);
    if (changed) this.edited = true;
    this.last.copy(point.position);
    return changed;
  }

  /** Pressure can change without a new pointer coordinate, including
   * while the other hand moves the palette slider. */
  press(pressure: number): void {
    const g = this.gesture;
    if (g?.kind !== 'sculpt') return;
    if (g.path && !g.path.press(pressure)) return;
    if (g.tip) g.tip = deepenDab(this.project, g.tip, pressure);
  }

  private readonly deposit = (point: BrushPoint, pressure: number, frame?: Quaternion): void => {
    const g = this.gesture;
    if (g?.kind !== 'sculpt') return;
    g.tip = sculptDab(this.project, point, pressure, this.project.brush.mixerSpin ? this.mixer.sample() : g.color, g.strokeId, frame);
    this.edited = true;
  };

  private dab(gesture: BrushGesture, point: BrushPoint, pressure: number): boolean {
    const { project, mixer } = this;
    switch (gesture.kind) {
      case 'sculpt':
        this.deposit(point, pressure);
        return true;
      case 'paint':
        return paintDab(project, point, pressure, gesture.stroke, point.position.clone().sub(this.last), mixer, gesture.limit);
      case 'coat': return coatDab(project, point, pressure, mixer.sample());
      case 'effects': return effectsDab(project, point, pressure);
    }
  }

  abort(): void {
    this.gesture = this.previousAim?.gesture ?? null;
    this.parked = this.previousAim?.stage ?? null;
    this.previousAim = undefined;
    this.edited = false;
  }

  finish(): void {
    this.sculptPath?.finish(this.deposit);
    const gesture = this.gesture;
    this.gesture = null;
    this.parked = null;
    this.previousAim = undefined;
    if (gesture?.kind === 'move') {
      const { assembly } = this.project;
      if (gesture.toggleOnTap && !gesture.dragged) assembly.toggleClone(gesture.target.id);
      if (gesture.translation && this.edited) {
        this.checkpoint();
        const { delta } = gesture.translation;
        for (const clone of assembly.getClones()) {
          if (!assembly.selection.ids.has(clone.id)) continue;
          const [x, y, z] = clone.position;
          clone.position = [x + delta.x, y + delta.y, z + delta.z];
        }
      }
    }
    if (gesture?.kind === 'stamp' && gesture.preview.length) {
      this.checkpoint();
      this.project.assembly.addClones(gesture.preview);
      if (this.project.interaction.selectAfterPlacement) {
        this.project.brush.assembly.subTool = 'select';
        this.project.interaction.selectAfterPlacement = false;
      }
      this.edited = true;
    }
    if (gesture?.kind === 'imprint') {
      this.checkpoint();
      sculptDab(this.project, gesture.point, gesture.pressure, this.mixer.sample());
      this.edited = true;
    }
    if (gesture?.kind === 'paint' && gesture.stroke.samples.length) this.project.paintStrokes.push(gesture.stroke);
  }
}
