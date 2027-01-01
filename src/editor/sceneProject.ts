import { restingLights } from './lightLink.ts';
import type { SceneVisuals, SurfaceEdits } from '../quality.ts';
import { InteractionSettings } from './interactionSettings.ts';
import type { LogicGraph, Point3 } from '../logic/logicTypes.ts';
import type {
  AssemblyToolSettings, AtmosphereSettings, DetailStroke, CloneGroup, CsgOp, ElementCatalogId, ObjectSource, PaintStroke,
  PlacedCloneInstance, ScenePreset, SculptPrimitive,
} from '../types.ts';
import type { ScanAsset } from '../io/scanCollision.ts';
import { SCENE_APP, SCENE_VERSION, versioned, newGenealogy, type LoadedScene, type SceneDocument } from '../io/sceneFile.ts';
import { SdfEngine } from '../sdf/sdfEngine.ts';
import type { ProjectionQueue } from '../sdf/projectionQueue.ts';
import { createDraft, prepareObject, type ObjectDraft, type ObjectRequest } from './objectDraft.ts';
import { geometryCount, type PreparedObjects } from './objectGeometry.ts';
import { AssemblySystem } from './assemblySystem.ts';
import { insertMembers, type CloneSelection } from './cloneGroups.ts';
import { createAtmosphereSettings, createBrushSettings, createGuideSettings } from './editorSettings.ts';

const HISTORY_LIMIT = 40;

// Runtime signals, animated poses and the current checkpoint never enter a saved scene.
interface AuthoredLogic {
  readonly graph: LogicGraph;
  readonly selectedId: string | null;
}

interface Snapshot extends SurfaceEdits {
  visuals: SceneVisuals;
  revision: number;
  atmosphere: AtmosphereSettings;
  spawnPoint: Point3;
  detail: number;
  detailStrokes: readonly DetailStroke[];
  sculptEdits: SculptPrimitive[];
  paintStrokes: PaintStroke[];
  clones: PlacedCloneInstance[];
  logic: LogicGraph;
  selectedGadgetId: string | null;
  cloneSelection: CloneSelection;
  groups: readonly CloneGroup[];
  blueprintId: ElementCatalogId;
  scans: readonly ScanAsset[];
  objects: readonly ObjectSource[];
}

interface LogicHistory extends AuthoredLogic {
  load(graph: LogicGraph): void;
  select(id: string | null): void;
}

/** Authored data, local identity and undo lifetime. No canvas, storage or event listeners. */
export class SceneProject {
  readonly interaction = new InteractionSettings();
  private surface = new SdfEngine();
  private queue?: ProjectionQueue;
  get sdf() { return this.surface; }
  readonly assembly = new AssemblySystem();
  readonly brush = createBrushSettings();
  readonly guides = createGuideSettings();
  visuals: SceneVisuals = {};
  readonly atmosphere = createAtmosphereSettings();
  private restoreAtmosphere(sky?: Partial<AtmosphereSettings>): void {
    // A legacy document (or undo entry) may omit these optional fields.
    delete this.atmosphere.shadowSoftness;
    delete this.atmosphere.ambient;
    delete this.atmosphere.sunShadows;
    Object.assign(this.atmosphere, createAtmosphereSettings(), sky);
  }

  spawnPoint: Point3 = [0, 1, .8];
  initialView?: ScenePreset['view'];
  paintStrokes: PaintStroke[] = [];
  name = '';
  genealogy = newGenealogy();
  presetId: string | null = null;
  private description = '';
  private savedState = '';
  // An O(1) signal for the toolbar. Compare the complete document only
  // when replacing it, never while drawing or operating the camera.
  private sequence = 0;
  private revision = 0;
  private savedRevision = 0;
  get currentRevision(): number { return this.revision; }
  get dirty(): boolean { return this.revision !== this.savedRevision; }
  private past: Snapshot[] = [];
  private future: Snapshot[] = [];
  private transaction?: { before?: Snapshot };
  private studio?: {
    draft: ObjectDraft;
    budget: { fixed: number; copies: number };
    before: Snapshot;
    sdf: SdfEngine;
    past: Snapshot[];
    future: Snapshot[];
    op: CsgOp;
    action: AssemblyToolSettings['subTool'];
  };

  get objectDraft(): ObjectDraft | undefined { return this.studio?.draft; }
  get objectBudget() { return this.studio?.budget; }

  useProjectionQueue(queue: ProjectionQueue): void {
    this.queue = queue;
    this.sdf.useProjectionQueue(queue);
  }

  private focus(surface: SdfEngine): void {
    this.queue?.reset();
    this.surface = surface;
    if (this.queue) surface.useProjectionQueue(this.queue);
  }

  /** Park the scene intact. Draft gestures have a separate undo/redo lifetime. */
  beginObject(request: ObjectRequest, logic: AuthoredLogic): void {
    if (this.studio || this.transaction || this.sdf.pending) throw new Error('Terminez le geste en cours.');
    const draft = createDraft(this.assembly, this.sdf, this.brush.sculptureDetail, request);
    const targets = new Set(draft.targets);
    const fixed = this.assembly.getClones().reduce((n, clone) => targets.has(clone.id) ? n :
      n + this.assembly.splatCost(clone.blueprintId, clone.decorated),
      geometryCount(draft.remainder?.surface ?? this.sdf, draft.remainder?.paintStrokes ?? this.paintStrokes));
    this.studio = {
      budget: { fixed: !targets.size && draft.kind === 'library' ? 0 : fixed, copies: Math.max(1, targets.size) },
      before: this.snapshot(logic), sdf: this.sdf, draft,
      past: this.past, future: this.future, op: this.brush.op, action: this.brush.assembly.subTool,
    };
    this.past = [];
    this.future = [];
    this.focus(new SdfEngine());
    this.sdf.setPrimitives(draft.sculptEdits, draft.detail, draft.detailStrokes, draft);
    this.paintStrokes = draft.paintStrokes.slice();
    this.assembly.setClones([]);
    this.brush.sculptureDetail = draft.detail;
    this.brush.mode = 'sculpt';
    this.brush.detailLevel = undefined;
    this.brush.op = 'add';
  }

  /** Library writes can fail. Prepare the immutable edition first and keep
   * the draft (including its undo stack) open until storage has succeeded. */
  prepareObject(variant = false) {
    if (!this.studio || this.transaction) throw new Error('Terminez le geste en cours.');
    const { before, sdf, draft } = this.studio;
    return prepareObject(this.assembly, { ...before, sdf }, draft, this.sdf,
      this.paintStrokes, this.brush.sculptureDetail, variant);
  }

  finishObject(apply: boolean | ReturnType<typeof prepareObject>) {
    if (!this.studio || this.transaction) throw new Error('Terminez le geste en cours.');
    const { before, sdf, draft, past, future, op, action } = this.studio;
    const result = typeof apply === 'boolean' ? apply ? this.prepareObject() : undefined : apply;
    const change = result?.change;
    this.past = past;
    this.future = future;
    this.studio = undefined;
    this.revision = before.revision;
    if (change) {
      this.remember(before);
      this.assembly.setObjects(change.objects, result.compiled);
    } else if (result?.previous && this.assembly.objects.includes(result.previous)) {
      // A model can be ready for placement without being part of the document.
      this.assembly.setObjects(this.assembly.objects.map(m => m === result.previous ? result.compiled.source : m),
        result.compiled);
    }
    this.focus(change?.surface ?? sdf);
    this.paintStrokes = change?.strokes ?? before.paintStrokes;
    const groups = change?.selected ? insertMembers(before.groups, before.cloneSelection.scope, [change.selected]) : before.groups;
    this.assembly.setClones(change?.clones ?? before.clones, before.cloneSelection, groups);
    if (change?.selected) this.assembly.selectedCloneId = change.selected;
    this.restoreAtmosphere(before.atmosphere);
    this.brush.sculptureDetail = before.detail;
    this.brush.detailLevel = undefined;
    this.brush.mode = 'assembly';
    this.brush.op = op;
    this.brush.assembly.subTool = change && draft.kind !== 'library' ? 'select' : action;
    const armed = result && (draft.kind !== 'library' || before.blueprintId === result.previous?.id &&
      this.assembly.object(result.compiled.source.id));
    this.brush.assembly.blueprintId = armed ? result.compiled.source.id : before.blueprintId;
    return result;
  }

  load(scene: (ScenePreset & { importedScans?: readonly ScanAsset[] }) | LoadedScene, projected?: PreparedObjects): void {
    if (this.studio) throw new Error('Terminez votre objet avant d’ouvrir une scène.');
    this.assembly.setObjects(scene.objects ?? [], undefined, projected);
    this.name = scene.name;
    this.initialView = scene.view;
    this.visuals = structuredClone(scene.visuals ?? {});
    this.description = scene.description;
    if ('genealogy' in scene) {
      this.genealogy = structuredClone(scene.genealogy);
      this.presetId = null;
      this.assembly.setScans(scene.scans);
    } else {
      this.genealogy = newGenealogy([scene.id]);
      this.presetId = scene.id;
      this.assembly.setScans(scene.importedScans ?? []);
    }
    this.transaction = undefined;
    this.revision = ++this.sequence;
    this.past.length = this.future.length = 0;
    this.brush.assembly.blueprintId = 'floating-pad';
    this.brush.assembly.subTool = 'select';
    this.interaction.selectAfterPlacement = false;
    this.brush.detailLevel = undefined;
    this.brush.sculptureDetail = scene.sculptureDetail;
    this.spawnPoint = [...(scene.spawnPoint ?? [0, 1, .8])];
    this.restoreAtmosphere(scene.atmosphere);
    this.sdf.setPrimitives(scene.sculptEdits, scene.sculptureDetail, scene.detailStrokes, scene);
    this.paintStrokes = structuredClone(scene.paintStrokes);
    this.assembly.setClones(scene.clones ?? [], undefined, scene.groups);
  }

  /** Scans are immutable shared sources. Their collision grids are derived data. */
  document(logic: AuthoredLogic): SceneDocument {
    if (this.studio) throw new Error('Terminez votre objet avant d’enregistrer la scène.');
    const clones = this.assembly.getClones();
    const scans = this.assembly.scans.map(({ grid, radius, ...source }) => source);
    const elements = [...new Set([...clones.map(c => c.blueprintId), ...scans.map(s => s.id)])];
    const objects = this.assembly.objects.filter(source => elements.includes(source.id));
    return versioned({
      version: SCENE_VERSION, app: SCENE_APP,
      id: this.genealogy.id, name: this.name, description: this.description,
      genealogy: { ...this.genealogy, elements },
      ...(this.initialView ? { view: this.initialView } : {}),
      ...this.sdf.surfaceEdits,
      ...(Object.keys(this.visuals).length ? { visuals: this.visuals } : {}),
      logic: restingLights(logic.graph, clones), spawnPoint: [...this.spawnPoint],
      atmosphere: this.atmosphere, sculptureDetail: this.brush.sculptureDetail,
      sculptEdits: this.sdf.getPrimitives(), paintStrokes: this.paintStrokes, clones, scans,
      ...(this.sdf.detailStrokes.length ? { detailStrokes: this.sdf.detailStrokes } : {}),
      ...(objects.length ? { objects } : {}),
      ...(this.assembly.groups.records.length ? { groups: this.assembly.groups.records } : {}),
    });
  }

  private editableState(logic: AuthoredLogic): string {
    const scene = this.document(logic);
    return JSON.stringify({ ...scene, scans: scene.scans.map(scan => scan.id) });
  }

  markSaved(logic: AuthoredLogic, saved?: Pick<SceneDocument, 'name' | 'genealogy'>): void {
    if (saved) {
      this.name = saved.name;
      this.genealogy = saved.genealogy;
      this.presetId = null;
    }
    this.savedState = this.editableState(logic);
    this.savedRevision = this.revision;
  }

  forgetSavedCopy(): void {
    this.savedState = '';
    this.savedRevision = -1;
  }

  hasUnsavedChanges(logic: AuthoredLogic): boolean {
    return !!this.studio || this.savedState !== this.editableState(logic);
  }

  get canUndo(): boolean { return this.past.length > 0; }
  get canRedo(): boolean { return this.future.length > 0; }

  /** The project owns the initial start. Checkpoints only move the live puppet. */
  setSpawnPoint(point: Point3, logic: AuthoredLogic): void {
    if (this.studio || !point.every(Number.isFinite) || point.every((v, i) => v === this.spawnPoint[i])) return;
    this.checkpoint(logic);
    this.spawnPoint = [...point];
  }

  private snapshot(logic: AuthoredLogic): Snapshot {
    return {
      revision: this.revision, visuals: structuredClone(this.visuals), ...this.sdf.surfaceEdits,
      atmosphere: { ...this.atmosphere },
      spawnPoint: [...this.spawnPoint],
      detail: this.brush.sculptureDetail,
      detailStrokes: this.sdf.detailStrokes,
      // Geometry is append-only. Material tools replace the touched records,
      // so snapshots can share all unchanged primitives, strokes and samples.
      sculptEdits: this.sdf.getPrimitives().slice(),
      paintStrokes: this.paintStrokes.slice(),
      clones: structuredClone(this.assembly.getClones()),
      logic: structuredClone(logic.graph),
      selectedGadgetId: logic.selectedId,
      cloneSelection: this.assembly.selection,
      groups: this.assembly.groups.records,
      blueprintId: this.brush.assembly.blueprintId,
      scans: this.assembly.scans,
      objects: this.assembly.objects,
    };
  }

  /** A second finger or a system interruption can cancel a gesture after it
   * has already drawn. Keep the undo AND redo lists intact until release. */
  beginGesture(): void {
    this.transaction = {};
  }

  endGesture(status: 'commit' | 'empty' | 'cancel', logic: LogicHistory): boolean {
    const before = this.transaction?.before;
    this.transaction = undefined;
    if (!before || status === 'empty') return false;
    if (status === 'commit') this.remember(before);
    else this.restore(before, logic);
    return true;
  }

  checkpoint(logic: AuthoredLogic): void {
    if (this.transaction) this.transaction.before ??= this.snapshot(logic);
    else this.remember(this.snapshot(logic));
  }

  private remember(snapshot: Snapshot): void {
    this.revision = ++this.sequence;
    this.past.push(snapshot);
    if (this.past.length > HISTORY_LIMIT) this.past.shift();
    this.future.length = 0;
  }

  stepHistory(direction: 'undo' | 'redo', logic: LogicHistory): boolean {
    const source = direction === 'undo' ? this.past : this.future;
    const destination = direction === 'undo' ? this.future : this.past;
    const entry = source.pop();
    if (!entry) return false;
    destination.push(this.snapshot(logic));
    this.restore(entry, logic);
    return true;
  }

  private restore(entry: Snapshot, logic: LogicHistory): void {
    this.revision = entry.revision;
    this.visuals = entry.visuals;
    this.restoreAtmosphere(entry.atmosphere);
    this.spawnPoint = entry.spawnPoint;
    this.brush.sculptureDetail = entry.detail;
    this.sdf.setPrimitives(entry.sculptEdits, entry.detail, entry.detailStrokes, entry);
    this.paintStrokes = entry.paintStrokes;
    this.assembly.setScans(entry.scans);
    this.assembly.setObjects(entry.objects);
    this.brush.assembly.blueprintId = entry.blueprintId;
    this.assembly.setClones(entry.clones, entry.cloneSelection, entry.groups);
    logic.load(entry.logic);
    logic.select(entry.selectedGadgetId);
  }
}
