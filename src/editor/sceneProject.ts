import type { LogicGraph, Point3 } from '../logic/logicTypes.ts';
import type { ElementCatalogId, PaintStroke, PlacedCloneInstance, ScenePreset, SculptPrimitive } from '../types.ts';
import type { ScanAsset } from '../io/scanCollision.ts';
import { SCENE_APP, SCENE_VERSION, newGenealogy, type LoadedScene, type SceneDocument } from '../io/sceneFile.ts';
import { SdfEngine } from '../sdf/sdfEngine.ts';
import { AssemblySystem } from './assemblySystem.ts';
import { createAtmosphereSettings, createBrushSettings, createGuideSettings } from './editorSettings.ts';

const HISTORY_LIMIT = 40;

// Runtime signals, animated poses and the current checkpoint never enter a saved scene.
interface AuthoredLogic {
  readonly graph: LogicGraph;
  readonly authoredSpawn: Point3;
  readonly selectedId: string | null;
}

interface Snapshot {
  sculptEdits: SculptPrimitive[];
  paintStrokes: PaintStroke[];
  clones: PlacedCloneInstance[];
  logic: LogicGraph;
  selectedGadgetId: string | null;
  selectedCloneId: string | null;
  blueprintId: ElementCatalogId;
  scans: readonly ScanAsset[];
}

interface LogicHistory extends AuthoredLogic {
  load(graph: LogicGraph): void;
  select(id: string | null): void;
}

/** Authored data, local identity and undo lifetime. No canvas, storage or event listeners. */
export class SceneProject {
  readonly sdf = new SdfEngine();
  readonly assembly = new AssemblySystem();
  readonly brush = createBrushSettings();
  readonly guides = createGuideSettings();
  readonly atmosphere = createAtmosphereSettings();
  paintStrokes: PaintStroke[] = [];
  name = '';
  genealogy = newGenealogy();
  presetId: string | null = null;
  private description = '';
  private savedState = '';
  private readonly past: Snapshot[] = [];
  private readonly future: Snapshot[] = [];

  load(scene: ScenePreset | LoadedScene): void {
    this.name = scene.name;
    this.description = scene.description;
    if ('genealogy' in scene) {
      this.genealogy = structuredClone(scene.genealogy);
      this.presetId = null;
      this.assembly.setScans(scene.scans);
    } else {
      this.genealogy = newGenealogy([scene.id]);
      this.presetId = scene.id;
      this.assembly.setScans([]);
    }
    this.past.length = this.future.length = 0;
    this.brush.assembly.blueprintId = 'floating-pad';
    this.brush.sculptureDetail = scene.sculptureDetail;
    Object.assign(this.atmosphere, scene.atmosphere);
    this.sdf.setPrimitives(scene.sculptEdits, scene.sculptureDetail);
    this.paintStrokes = structuredClone(scene.paintStrokes);
    this.assembly.setClones(scene.clones ?? []);
    this.assembly.selectedCloneId = null;
  }

  /** Scans are immutable shared sources. Their collision grids are derived data. */
  document(logic: AuthoredLogic): SceneDocument {
    const clones = this.assembly.getClones();
    const scans = this.assembly.scans.map(({ id, name, sourceCount, data }) => ({ id, name, sourceCount, data }));
    const elements = [...new Set([...clones.map(c => c.blueprintId), ...scans.map(s => s.id)])];
    return {
      version: SCENE_VERSION, app: SCENE_APP,
      id: this.genealogy.id, name: this.name, description: this.description,
      genealogy: { ...this.genealogy, elements },
      logic: logic.graph, spawnPoint: logic.authoredSpawn,
      atmosphere: this.atmosphere, sculptureDetail: this.brush.sculptureDetail,
      sculptEdits: this.sdf.getPrimitives(), paintStrokes: this.paintStrokes, clones, scans,
    };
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
  }

  hasUnsavedChanges(logic: AuthoredLogic): boolean {
    return this.savedState !== this.editableState(logic);
  }

  get canUndo(): boolean { return this.past.length > 0; }
  get canRedo(): boolean { return this.future.length > 0; }

  private snapshot(logic: AuthoredLogic): Snapshot {
    return {
      // Geometry is append-only. Material tools replace the touched records,
      // so snapshots can share all unchanged primitives, strokes and samples.
      sculptEdits: this.sdf.getPrimitives().slice(),
      paintStrokes: this.paintStrokes.slice(),
      clones: structuredClone(this.assembly.getClones()),
      logic: structuredClone(logic.graph),
      selectedGadgetId: logic.selectedId,
      selectedCloneId: this.assembly.selectedCloneId,
      blueprintId: this.brush.assembly.blueprintId,
      scans: this.assembly.scans,
    };
  }

  checkpoint(logic: AuthoredLogic): void {
    this.past.push(this.snapshot(logic));
    if (this.past.length > HISTORY_LIMIT) this.past.shift();
    this.future.length = 0;
  }

  stepHistory(direction: 'undo' | 'redo', logic: LogicHistory): boolean {
    const source = direction === 'undo' ? this.past : this.future;
    const destination = direction === 'undo' ? this.future : this.past;
    const entry = source.pop();
    if (!entry) return false;
    destination.push(this.snapshot(logic));
    this.sdf.setPrimitives(entry.sculptEdits);
    this.paintStrokes = entry.paintStrokes;
    this.assembly.setScans(entry.scans);
    this.brush.assembly.blueprintId = entry.blueprintId;
    this.assembly.selectedCloneId = entry.selectedCloneId;
    this.assembly.setClones(entry.clones);
    logic.load(entry.logic);
    logic.select(entry.selectedGadgetId);
    return true;
  }
}
