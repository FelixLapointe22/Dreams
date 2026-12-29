import { MathUtils, Plane, Vector3, type Ray } from 'three';
import type { PaintStroke, PlacedCloneInstance } from '../../types.ts';
import type { SdfSurface } from '../../sdf/surface.ts';
import type { SceneProject } from '../sceneProject.ts';
import { coatDab, effectsDab, newPaintStroke, paintDab, sculptDab } from './brushDabs.ts';
import { symmetryTransforms, type BrushPoint } from './brushGeometry.ts';
import { ColorMixer } from './colorMixer.ts';

type BrushGesture =
  | { kind: 'sculpt'; color: [number, number, number]; surface: SdfSurface }
  | { kind: 'paint'; stroke: PaintStroke; limit: number }
  | { kind: 'coat' | 'effects' };

type Gesture = BrushGesture
  | { kind: 'move'; target: PlacedCloneInstance }
  | { kind: 'stamp'; start: Vector3; limit: number; preview: PlacedCloneInstance[] };

function spacing(kind: BrushGesture['kind'], radius: number): number {
  switch (kind) {
    case 'sculpt': return Math.max(0.06, radius * 0.34);
    case 'paint': return Math.max(0.025, radius * 0.17);
    case 'coat': case 'effects': return Math.max(0.08, radius * 0.28);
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

  constructor(project: SceneProject, checkpoint: () => void) {
    this.project = project;
    this.checkpoint = checkpoint;
    this.mixer = new ColorMixer(project.brush);
  }

  get active(): boolean { return !!this.gesture; }
  get paintPreview() { return this.gesture?.kind === 'paint' ? this.gesture.stroke : null; }
  get clonePreview() { return this.gesture?.kind === 'stamp' ? this.gesture.preview : null; }

  get dragSurface(): SdfSurface | undefined {
    return this.gesture?.kind === 'sculpt' ? this.gesture.surface : undefined;
  }

  get dragPlane(): Plane | undefined {
    const kind = this.gesture?.kind;
    if (kind === 'move' || kind === 'stamp' || (kind === 'paint' && !this.project.guides.surfaceSnap)) {
      return this.plane;
    }
    return undefined;
  }

  begin(
    point: BrushPoint, ray: Ray, viewNormal: Vector3, vertical: boolean, pressure: number, remaining: number,
  ): 'edit' | 'selection' | 'overBudget' {
    const { brush, assembly } = this.project;
    const { mode, assembly: tool } = brush;
    if (mode === 'logic' || this.active) throw new Error('Geste incompatible avec le mode actif.');

    if (mode === 'assembly') {
      if (tool.subTool === 'select') {
        const target = assembly.pickClone(ray.origin, ray.direction);
        assembly.selectedCloneId = target?.id ?? null;
        if (!target) return 'selection';
        this.checkpoint();
        this.gesture = { kind: 'move', target };
        const normal = vertical ? viewNormal : new Vector3(0, 1, 0);
        this.plane.setFromNormalAndCoplanarPoint(normal, new Vector3(...target.position));
      } else {
        const cost = assembly.splatCost(tool.blueprintId);
        if (!cost || cost > remaining) return 'overBudget';
        this.checkpoint();
        const start = point.position.clone();
        const normal = new Vector3(viewNormal.x * 0.35, 0.92, viewNormal.z * 0.35).normalize();
        this.plane.setFromNormalAndCoplanarPoint(normal, start);
        this.gesture = { kind: 'stamp', start, limit: Math.floor(remaining / cost), preview: this.preview(start, start, 1) };
      }
      return 'edit';
    }

    if (mode === 'paint' && remaining < symmetryTransforms(this.project.guides, point.position).length) return 'overBudget';
    if (mode === 'sculpt' && brush.op === 'add' && !remaining) return 'overBudget';
    this.checkpoint();
    this.plane.setFromNormalAndCoplanarPoint(viewNormal, point.position);
    this.last.copy(point.position);
    const color = this.mixer.sample();
    switch (mode) {
      case 'sculpt':
        // Pick against the surface before the first dab, never against the
        // material just deposited or removed by this same gesture.
        this.gesture = { kind: mode, color, surface: this.project.sdf.beginStroke() };
        break;
      case 'paint': this.gesture = { kind: mode, stroke: newPaintStroke(brush), limit: remaining }; break;
      case 'coat': case 'effects': this.gesture = { kind: mode }; break;
    }
    this.dab(this.gesture, point, pressure);
    return 'edit';
  }

  private preview(start: Vector3, end: Vector3, count: number): PlacedCloneInstance[] {
    const { brush, assembly } = this.project;
    const tool = brush.assembly;
    return assembly.buildMultiClonePreview(
      tool.blueprintId, start, end, count, MathUtils.degToRad(tool.instanceRotationY),
      tool.instanceScale, tool.cloneArcHeight, tool.cloneScaleStep, tool.cloneSpinStep,
      brush.colorHex, tool.tintAmount,
    );
  }

  /** True means the renderer needs to refresh static geometry. */
  move(point: BrushPoint, pressure: number): boolean {
    const gesture = this.gesture;
    if (!gesture) return false;
    const { brush } = this.project;
    if (gesture.kind === 'move') {
      gesture.target.position = point.position.toArray();
      return true;
    }
    if (gesture.kind === 'stamp') {
      const count = gesture.start.distanceTo(point.position) < 0.25
        ? 1 : Math.min(gesture.limit, brush.assembly.multiCloneCount);
      gesture.preview = this.preview(gesture.start, point.position, count);
      return true;
    }
    if (gesture.kind === 'sculpt' && brush.application === 'stamp') return false;
    if (point.position.distanceTo(this.last) < spacing(gesture.kind, brush.radius)) return false;
    const changed = this.dab(gesture, point, pressure);
    this.last.copy(point.position);
    return changed;
  }

  private dab(gesture: BrushGesture, point: BrushPoint, pressure: number): boolean {
    const { project, mixer } = this;
    switch (gesture.kind) {
      case 'sculpt':
        sculptDab(project, point, pressure, project.brush.mixerSpin ? mixer.sample() : gesture.color);
        return true;
      case 'paint':
        return paintDab(project, point, pressure, gesture.stroke, point.position.clone().sub(this.last), mixer, gesture.limit);
      case 'coat': return coatDab(project, point, pressure, mixer.sample());
      case 'effects': return effectsDab(project, point, pressure);
    }
  }

  finish(): void {
    const gesture = this.gesture;
    this.gesture = null;
    if (gesture?.kind === 'stamp') this.project.assembly.addClones(gesture.preview);
    if (gesture?.kind === 'paint' && gesture.stroke.samples.length) this.project.paintStrokes.push(gesture.stroke);
  }
}
