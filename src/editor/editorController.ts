import * as THREE from 'three';
import { ProjectionQueue } from '../sdf/projectionQueue.ts';
import { HybridSplatRenderer } from '../splats/splatRenderer.ts';
import {
  SCENE_SPLATS, SPLAT_STRIDE, type AtmosphereSettings, type EditorMode,
  type PlacedCloneInstance, type ScenePreset, type ThermometerStats,
} from '../types.ts';
import { serializeScene, type LoadedScene, type SceneDocument } from '../io/sceneFile.ts';
import type { ImportedScan } from '../io/splatImporter.ts';
import { bindEditorInput } from './editorInput.ts';
import { LogicEditor } from './logicEditor.ts';
import { SCENE_PRESETS } from './presets.ts';
import { PuppetController } from './puppetController.ts';
import { SceneProject } from './sceneProject.ts';
import { StrokeTool } from './tools/strokeTool.ts';
import { EditorViewport } from './viewport/editorViewport.ts';

/** Coordinates the editable project, the viewport and the live play session. */
export class DreamsEditorController {
  private readonly project = new SceneProject();
  private readonly projections = new ProjectionQueue(() => this.scheduleStrokePreview());
  private readonly viewport: EditorViewport;
  private readonly strokes = new StrokeTool(this.project, () => this.pushUndoState());
  private readonly lifetime = new AbortController();
  private readonly timer = new THREE.Timer();
  private effectClock = 0;
  private strokePending = false;
  private fpsFrames = 0;
  private fpsAccum = 0;

  readonly sdf = this.project.sdf;
  readonly assembly = this.project.assembly;
  readonly brush = this.project.brush;
  readonly guides = this.project.guides;
  readonly atmosphere = this.project.atmosphere;
  readonly splats = new HybridSplatRenderer();
  readonly puppet = new PuppetController();
  readonly logic: LogicEditor;

  onMessage?: (message: string) => void;
  private onUiSyncCallback?: () => void;
  private onStrokeSyncCallback?: () => void;
  private onStatsCallback?: (stats: ThermometerStats) => void;
  private onMixerTickCallback?: (angle: number) => void;

  constructor(container: HTMLElement) {
    // Parse the projection module in parallel with WebGL setup and the
    // first, synchronous surface. Both paths start from the same edits.
    const initial = SCENE_PRESETS[0];
    this.projections.prepare(initial.sculptEdits);
    this.viewport = new EditorViewport(container, this.project);
    this.scene.add(this.splats.skyDome, this.splats.mesh);
    this.logic = new LogicEditor(this);
    this.puppet.onUnpossess(() => this.togglePlayPossess(false));
    bindEditorInput(this, this.viewport, this.strokes, this.signal);
    this.loadPreset(initial);
    this.sdf.useProjectionQueue(this.projections);
    this.timer.connect(document);
    this.timer.reset();
    this.renderer.setAnimationLoop(this.animate);
  }

  get signal() { return this.lifetime.signal; }
  get scene() { return this.viewport.scene; }
  get camera() { return this.viewport.camera; }
  get controls() { return this.viewport.controls; }
  get renderer() { return this.viewport.renderer; }
  get projectName() { return this.project.name; }
  get genealogy() { return this.project.genealogy; }
  get presetId() { return this.project.presetId; }
  get mixerAngle() { return this.strokes.mixer.angle; }

  dispose(): void {
    this.lifetime.abort();
    this.projections.dispose();
    this.timer.dispose();
    this.logic.audio.dispose();
    this.splats.dispose();
    this.viewport.dispose();
  }

  onUiSync(cb: () => void): void { this.onUiSyncCallback = cb; }
  onStrokeSync(cb: () => void): void { this.onStrokeSyncCallback = cb; }

  /** Only placement can also change the selected object and the inspector. */
  refreshStrokeUi(): void {
    if (this.brush.mode === 'assembly') this.refreshUi();
    else this.onStrokeSyncCallback?.();
  }

  onStats(cb: (stats: ThermometerStats) => void): void { this.onStatsCallback = cb; }
  onMixerTick(cb: (angle: number) => void): void { this.onMixerTickCallback = cb; }
  refreshUi(): void { this.onUiSyncCallback?.(); }

  private notifyUi(): void {
    this.updateGuides();
    this.updateAtmosphere();
    this.refreshUi();
  }

  setMode(mode: EditorMode): void {
    if (this.editingLocked) return;
    this.logic.cancelTool();
    this.brush.mode = mode;
    this.notifyUi();
  }

  get editableSky(): AtmosphereSettings {
    return this.logic.recording?.sky ?? this.atmosphere;
  }

  updateAtmosphere(): void {
    this.splats.applyAtmosphere(this.logic.engine?.sky ?? this.editableSky);
  }

  resetCameraView(): void {
    this.viewport.resetCamera();
  }

  updateGuides(): void {
    if (this.puppet.isPossessed) return;
    this.viewport.overlays.update();
    this.splats.setStudioLighting(this.guides.studioLighting);
    this.rebuildGhostMeshes();
  }

  rebuildGhostMeshes(): void {
    this.viewport.overlays.rebuild();
    this.viewport.syncPreview();
  }

  evaluateMixerColorAtAngle(angle: number): THREE.Color {
    return this.strokes.mixer.colorAt(angle);
  }

  setSculptureDetail(detail: number): void {
    this.brush.sculptureDetail = detail;
    this.sdf.setDetail(detail);
  }

  deleteSelectedClone(): void {
    if (this.strokes.active || !this.assembly.selectedCloneId) return;
    this.pushUndoState();
    this.logic.detachClone(this.assembly.selectedCloneId);
    if (this.assembly.deleteSelectedClone()) {
      this.syncAllStaticSplats();
      this.notifyUi();
    }
  }

  updateSelectedCloneProps(patch: Partial<PlacedCloneInstance>): void {
    const sel = this.assembly.getSelectedClone();
    if (!sel) return;
    Object.assign(sel, patch);
    this.scheduleStrokePreview();
  }

  canUndo(): boolean { return this.project.canUndo; }
  canRedo(): boolean { return this.project.canRedo; }
  pushUndoState(): void { this.project.checkpoint(this.logic); }
  undo(): void { this.stepHistory('undo'); }
  redo(): void { this.stepHistory('redo'); }

  private stepHistory(direction: 'undo' | 'redo'): void {
    if (this.editingLocked) return;
    this.logic.cancelTool();
    if (!this.project.stepHistory(direction, this.logic)) return;
    this.syncAllStaticSplats();
    this.notifyUi();
  }

  private get editingLocked(): boolean {
    return this.puppet.isPossessed || this.strokes.active || !!this.logic.recording;
  }

  get canManageFiles(): boolean { return !this.editingLocked; }

  loadPreset(preset: ScenePreset | LoadedScene): void {
    if (this.strokes.active) return;
    if (this.puppet.isPossessed) this.togglePlayPossess(false);
    this.logic.load(preset.logic);
    this.project.load(preset);
    this.puppet.setSpawnPoint(...(preset.spawnPoint ?? [0, 1, 0.8]));
    this.project.markSaved(this.logic);
    this.syncAllStaticSplats();
    this.resetCameraView();
    this.notifyUi();
  }

  sceneDocument(): SceneDocument { return this.project.document(this.logic); }
  exportSceneJson(): string { return serializeScene(this.sceneDocument()); }
  hasUnsavedChanges(): boolean { return this.project.hasUnsavedChanges(this.logic); }

  markSaved(saved?: Pick<SceneDocument, 'name' | 'genealogy'>): void {
    this.project.markSaved(this.logic, saved);
    this.refreshUi();
  }

  get remainingSplats(): number {
    const { sculpt, paint } = this.splats.getCounts();
    const used = this.assembly.totalSplatCost();
    return Math.max(0, SCENE_SPLATS - sculpt - paint - used);
  }

  placeScan({ asset, position }: ImportedScan, fit: boolean, drop?: [number, number]): void {
    if (!this.canManageFiles || asset.data.length / SPLAT_STRIDE > this.remainingSplats) {
      throw new Error('La scène a changé. Relancez l’import.');
    }
    this.logic.cancelTool();
    const point = new THREE.Vector3(...position);
    if (fit) {
      if (drop) {
        this.viewport.aim(...drop, undefined, true);
        point.add(this.viewport.cursor.position);
      } else {
        point.add(this.viewport.cursor.scanAnchor(this.controls.target));
      }
    }
    this.pushUndoState();
    this.assembly.setScans([...this.assembly.scans, asset]);
    this.assembly.addClones([{
      id: THREE.MathUtils.generateUUID(), blueprintId: asset.id, position: point.toArray(), rotationY: 0,
      scale: 1, tintAmount: 0, tintHex: '#ffffff',
    }]);
    this.brush.assembly.blueprintId = asset.id;
    this.brush.assembly.subTool = 'select';
    this.brush.assembly.multiCloneCount = 1;
    this.brush.assembly.instanceScale = 1;
    this.brush.assembly.tintAmount = 0;
    this.brush.assembly.instanceRotationY = 0;
    this.setMode('assembly');
    this.syncAllStaticSplats();
  }

  /** File operations need the full surface, including a just-released stroke. */
  async whenSurfaceReady(): Promise<void> {
    while (this.projections.pending) await this.projections.whenReady();
    if (!this.signal.aborted && this.strokePending) this.syncAllStaticSplats();
  }

  captureGeometry() {
    if (!this.canManageFiles) throw new Error('Terminez la modification en cours.');
    return this.splats.captureScene((buf, start, end) =>
      this.assembly.writeCloneSplatsToBuffer(buf, start, end, null, false, false)
    );
  }

  captureThumbnail(): Promise<Blob> {
    this.splats.update(this.camera, this.effectClock);
    this.viewport.updateResolution(this.splats.sceneCount, this.splats.coverage);
    return this.viewport.captureThumbnail(this.logic.root);
  }

  evaluateWorldDistance = (x: number, y: number, z: number): number => Math.min(
    this.sdf.evaluateDistance(x, y, z),
    this.assembly.evaluateClonesDistance(x, y, z),
  );

  togglePlayPossess(forceState?: boolean): void {
    const playing = forceState ?? !this.puppet.isPossessed;
    if (playing === this.puppet.isPossessed || this.strokes.active || this.logic.recording) return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();

    if (playing) {
      this.logic.cancelTool();
      this.viewport.setPlaying(true);
      this.guides.pauseEffects = false;
      this.puppet.enterPossession(this.camera);
      this.logic.start();
    } else {
      this.puppet.exitPossession();
      this.logic.stop();
      this.viewport.setPlaying(false);
      this.updateGuides();
    }
    this.syncPuppet();
    this.refreshUi();
  }

  /** Keep all brush samples, but only repack the scene once per displayed frame. */
  scheduleStrokePreview(): void { this.strokePending = true; }

  syncAllStaticSplats(): void {
    this.strokePending = false;
    this.splats.syncSplats(
      this.sdf.getBrickChunks(), this.project.paintStrokes, this.strokes.paintPreview,
      (buf, start, max, retained) => this.assembly.writeCloneSplatsToBuffer(
        buf, start, max, this.strokes.clonePreview, false, !this.logic.engine, retained,
      ),
      this.assembly.totalSplatCost(this.strokes.clonePreview),
    );
    this.syncPuppet();
  }

  private syncPuppet(): void {
    this.splats.updateDynamicTail(
      (buf, start, max) => this.puppet.writePuppetSplatsToBuffer(buf, start, max),
    );
  }

  private reportStats(dt: number): void {
    this.fpsFrames++;
    this.fpsAccum += dt;
    if (this.fpsAccum < 0.35) return;
    const fps = Math.round(this.fpsFrames / this.fpsAccum);
    this.fpsFrames = this.fpsAccum = 0;
    const counts = this.splats.getCounts();
    this.onStatsCallback?.({
      totalSplats: counts.sculpt + counts.paint + counts.clones,
      sculptSplats: counts.sculpt,
      paintSplats: counts.paint,
      cloneSplats: counts.clones,
      maxSplats: SCENE_SPLATS,
      sculptCount: this.sdf.getPrimitives().length,
      strokeCount: this.project.paintStrokes.length + (this.strokes.paintPreview ? 1 : 0),
      cloneCount: this.assembly.getClones().length,
      uniqueBlueprintsUsed: this.assembly.getUniqueBlueprintCountUsed(),
      activeBricks: this.sdf.getActiveBrickCount(),
      fps,
      sortMs: this.splats.lastSortMs,
      isPlaying: this.puppet.isPossessed,
    });
  }

  private animate = (time: number): void => {
    this.timer.update(time);
    const dt = this.timer.getDelta();
    if (!this.guides.pauseEffects || this.puppet.isPossessed) this.effectClock += dt;
    if (this.brush.mixerSpin && !this.puppet.isPossessed) {
      this.strokes.mixer.advance(dt);
      this.onMixerTickCallback?.(this.mixerAngle);
    }

    const { cursor, overlays } = this.viewport;
    overlays.sculpt.sync(this.sdf.getPrimitives(), this.projections.previewFrom);
    if (this.strokePending) this.syncAllStaticSplats();
    if (!this.puppet.isPossessed) this.controls.update();
    this.logic.update(dt, cursor.position, this.effectClock, cursor.inside);
    if (this.puppet.isPossessed) this.syncPuppet();
    this.reportStats(dt);
    this.splats.update(this.camera, this.effectClock);
    this.viewport.updateResolution(this.splats.sceneCount, this.splats.coverage);
    this.renderer.render(this.scene, this.camera);
  };
}
