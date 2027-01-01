import * as THREE from 'three';
import { ProjectionQueue } from '../sdf/projectionQueue.ts';
import { HybridSplatRenderer } from '../splats/splatRenderer.ts';
import {
  reflectionStrength, SCENE_SPLAT_LIMIT, SPLAT_STRIDE, type AtmosphereSettings, type DetailLevel, type EditorMode, type GalleryView,
  type PlacedCloneInstance, type ScenePreset, type ThermometerStats,
} from '../types.ts';
import { serializeScene, type LoadedScene, type SceneDocument } from '../io/sceneFile.ts';
import type { ImportedScan } from '../io/splatImporter.ts';
import { readGamepads, type PadList } from './gamepads.ts';
import { bindEditorInput } from './editorInput.ts';
import { BounceLighting } from '../splats/bounceLighting.ts';
import { ImagePipeline, type Diagnostic } from '../splats/imagePipeline.ts';
import type { SceneVisuals } from '../quality.ts';
import { linkedPosition } from './lightLink.ts';
import { LogicEditor } from './logicEditor.ts';
import { EditorNavigation } from './navigation.ts';
import { BLANK_STUDIO } from './presets.ts';
import { WoodenPuppet } from './viewport/woodenPuppet.ts';
import { PuppetController } from './puppetController.ts';
import { SceneProject } from './sceneProject.ts';
import type { PreparedObjects } from './objectGeometry.ts';
import { ObjectEditor } from './objectEditor.ts';
import { MAX_RADIUS, MIN_RADIUS } from './tools/brushGeometry.ts';
import { StrokeTool } from './tools/strokeTool.ts';
import { SurfacePreview } from './viewport/surfacePreview.ts';
import { EditPreview } from './viewport/editPreview.ts';
import { EDIT_LAYER_MIN } from '../splats/visibility.ts';
import { EditorViewport } from './viewport/editorViewport.ts';
import { PadCamera } from './viewport/padCamera.ts';
import { TransformHandles } from './viewport/transformHandles.ts';

/** Coordinates the editable project, the viewport and the live play session. */
export class DreamsEditorController {
  private readonly project = new SceneProject();
  private readonly projections = new ProjectionQueue(() => this.scheduleStrokePreview());
  readonly image = new ImagePipeline();
  visualPreview?: SceneVisuals;
  skyPreview?: AtmosphereSettings;
  diagnostic?: Diagnostic;
  freezePreview = false;
  compareBounce = false;
  cancelPick?: () => void;
  private imageWarning = '';
  onImageStatus?: (message: string) => void;
  get imageStatus() { return [this.bounceStatus, this.imageWarning].filter(Boolean).join(' · '); }
  readonly viewport: EditorViewport;
  private readonly strokes = new StrokeTool(this.project, () => this.pushUndoState());
  private readonly lifetime = new AbortController();
  private readonly timer = new THREE.Timer();
  private readonly padCamera = new PadCamera();
  private away = false;
  private contextLost = false;
  private observing = false;
  private effectClock = 0;
  showMask = false;
  showDirections = false;
  showEdges = false;
  private surfacePreview?: SurfacePreview;
  private readonly zoneLabel = document.getElementById('zone-target-label')!;
  private readonly editPreview = new EditPreview();
  private strokePending = false;
  private onlyPaint = false;
  private pointerActive = false;
  private restoreTool?: () => void;
  private cloneDraft?: PlacedCloneInstance;
  private fpsFrames = 0;
  private fpsAccum = 0;

  readonly interaction = this.project.interaction;
  get sdf() { return this.project.sdf; }
  readonly objects: ObjectEditor;
  readonly handles: TransformHandles;
  readonly assembly = this.project.assembly;
  readonly brush = this.project.brush;
  readonly guides = this.project.guides;
  readonly atmosphere = this.project.atmosphere;
  readonly splats = new HybridSplatRenderer();
  readonly bounce = new BounceLighting(this.splats.finishLighting);
  private bounceRevision = -1;
  private bounceStatus = '';
  readonly puppet = new PuppetController();
  private readonly player = new WoodenPuppet(this.splats.finishLighting);
  readonly logic: LogicEditor;
  readonly navigation: EditorNavigation;

  confirmLostMarks?: (count: number) => Promise<boolean>;
  confirmRemoval?: (kind: 'object' | 'gadget', count: number, objects?: number) => Promise<boolean>;
  releasePointers?: () => void;
  afterRender?: () => void;
  onSculptPressure?: (fraction: number) => void;
  onMessage?: (message: string, duration?: number) => void;
  private onUiSyncCallback?: () => void;
  private onStrokeSyncCallback?: () => void;
  private onStatsCallback?: (stats: ThermometerStats) => void;
  private onMixerTickCallback?: (angle: number) => void;

  constructor(container: HTMLElement, initial: ScenePreset = BLANK_STUDIO, projected?: PreparedObjects) {
    // Parse the projection module in parallel with WebGL setup and the
    // first, synchronous surface. Both paths start from the same edits.
    this.projections.prepare(initial.sculptEdits);
    try {
      this.viewport = new EditorViewport(container, this.project, this.splats.finishLighting);
    } catch (error) {
      this.projections.dispose();
      this.bounce.invalidate();
      this.image.dispose();
      this.splats.dispose();
      throw error;
    }
    this.scene.add(this.splats.skyDome, this.splats.floors.root, this.splats.mesh, this.player.root);
    this.logic = new LogicEditor(this);
    this.navigation = new EditorNavigation(this, this.project, this.viewport);
    this.objects = new ObjectEditor(this, this.project, this.viewport);
    this.handles = new TransformHandles(this);
    this.renderer.domElement.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      this.contextLost = true;
      // Release listeners while the original context still owns its handles.
      // Disposing a Three resource keeps the CPU data for the next upload.
      this.bounce.invalidate();
      this.image.dispose();
      this.splats.releaseContext();
      this.scene.traverse(object => {
        if (object instanceof THREE.InstancedMesh) object.dispose();
        if (!(object instanceof THREE.Mesh || object instanceof THREE.Line ||
          object instanceof THREE.Points || object instanceof THREE.Sprite)) return;
        object.geometry.dispose();
        const materials: THREE.Material[] = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if ('map' in material && material.map instanceof THREE.Texture) material.map.dispose();
          material.dispose();
        }
      });
      this.padCamera.suspend(this.navigation.flight);
      this.onMessage?.('Affichage interrompu. Le projet est conservé.', 5000);
    }, { signal: this.signal });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.viewport.prepareBrush();
      this.timer.reset();
      this.contextLost = false;
      this.onMessage?.('Affichage rétabli.', 1800);
    }, { signal: this.signal });
    // The last reading before the page left the screen may still hold a stick.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.padCamera.suspend(this.navigation.flight);
    }, { signal: this.signal });
    window.addEventListener('blur', () => {
      this.away = true;
      this.padCamera.suspend(this.navigation.flight);
    }, { signal: this.signal });
    window.addEventListener('focus', () => { this.away = false; }, { signal: this.signal });
    this.puppet.onUnpossess(() => this.togglePlayPossess(false));
    bindEditorInput(this, this.viewport, this.strokes, this.signal);
    this.loadPreset(initial, undefined, projected);
    this.project.useProjectionQueue(this.projections);
    this.timer.connect(document);
    this.timer.reset();
    this.renderer.setAnimationLoop(this.animate);
  }

  /** The opaque gallery covers the entire canvas. Keep the scene and its
   * history alive without rendering a second, invisible animation. */
  setGalleryVisible(visible: boolean): void {
    if (this.signal.aborted) return;
    if (visible) {
      // No frames will run to notice the dialog until it is already closed.
      this.padCamera.suspend(this.navigation.flight);
      if (!this.navigation.flight && !this.puppet.isPossessed) this.viewport.stopOrbit();
    } else {
      this.timer.reset();
    }
    this.renderer.setAnimationLoop(visible ? null : this.animate);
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
    this.surfacePreview?.dispose();
    this.player.dispose();
    this.bounce.invalidate();
    this.image.dispose();
    this.splats.dispose();
    this.viewport.dispose();
  }

  onUiSync(cb: () => void): void { this.onUiSyncCallback = cb; }
  onStrokeSync(cb: () => void): void { this.onStrokeSyncCallback = cb; }

  /** Placement updates the selection. Workshop strokes also affect Terminer. */
  refreshStrokeUi(): void {
    if (this.brush.mode === 'assembly' || this.objects.draft) this.refreshUi();
    else this.onStrokeSyncCallback?.();
  }

  onStats(cb: (stats: ThermometerStats) => void): void { this.onStatsCallback = cb; }
  onMixerTick(cb: (angle: number) => void): void { this.onMixerTickCallback = cb; }
  refreshUi(): void {
    this.handles.invalidate();
    if (this.cloneDraft) this.previewSelectedClone();
    if (this.strokes.awaitingPlacement) this.refreshPlacement();
    this.onUiSyncCallback?.();
  }

  get pendingPlacement() {
    return this.strokes.awaitingPlacement ? this.strokes.placement : null;
  }

  get awaitingSecondPoint() { return this.strokes.awaitingPlacement === 'second'; }

  refreshPlacement(): void {
    this.strokes.updatePlacement(this.remainingSplats);
    this.viewport.anchor = this.strokes.anchor;
    this.viewport.syncPreview();
    if (this.strokes.clonePreview) this.scheduleStrokePreview();
  }

  resolvePlacement(apply: boolean): void {
    const pending = this.pendingPlacement;
    if (!pending) return;
    if (apply) {
      this.refreshPlacement();
      if (pending.kind === 'stamp' && !pending.preview.length) {
        this.onMessage?.('Espace insuffisant pour cette série.');
        return;
      }
      this.strokes.finish();
    } else {
      this.strokes.abort();
      if (pending.kind === 'stamp' && this.interaction.selectAfterPlacement) {
        this.brush.assembly.subTool = 'select';
        this.interaction.selectAfterPlacement = false;
      }
    }
    this.viewport.anchor = null;
    this.viewport.pressure = 1;
    this.viewport.syncPreview();
    this.scheduleStrokePreview();
    this.refreshUi();
  }

  beginGesture(): void {
    this.pointerActive = true;
    if (this.brush.mode === 'assembly') {
      const { ids, multiple } = this.assembly.selection;
      this.restoreTool = () => this.assembly.selectClones(ids, multiple);
    } else if (this.brush.mode === 'logic') this.restoreTool = this.logic.preserveTool();
    // These tools raycast the same stationary copies throughout the drag.
    // Coating changes their pigment, never their transforms.
    const { mode, zone, detailLevel } = this.brush;
    const snapped = this.guides.surfaceSnap && (mode === 'paint' || (mode === 'coat' && !zone.active));
    if (snapped || (mode === 'sculpt' && detailLevel !== undefined)) this.assembly.beginPaint();
    this.project.beginGesture();
  }

  endGesture(status: 'commit' | 'empty' | 'cancel'): void {
    this.pointerActive = false;
    this.assembly.endPaint();
    if (this.brush.mode !== 'logic') this.splats.lighting.postpone();
    const changed = this.project.endGesture(status, this.logic);
    if (status === 'cancel') this.restoreTool?.();
    this.restoreTool = undefined;
    const pending = this.pendingPlacement;
    this.viewport.strokeFrame = undefined;
    this.viewport.pressure = pending?.kind === 'imprint' ? pending.pressure : 1;
    this.viewport.anchor = pending ? this.strokes.anchor : null;
    this.viewport.syncPreview();
    if (status === 'cancel') {
      this.scheduleStrokePreview();
      if (changed) this.updateAtmosphere();
    }
    if (this.pendingPlacement || this.brush.mode === 'logic') this.refreshUi();
    else this.refreshStrokeUi();
  }

  private notifyUi(): void {
    this.updateGuides();
    this.updateAtmosphere();
    this.refreshUi();
  }

  setMode(mode: EditorMode): void {
    if (this.editingLocked) return;
    if (this.objects.selection || this.objects.draft && (mode === 'assembly' || mode === 'logic')) {
      this.onMessage?.('Terminez ou annulez l’objet en cours.');
      return;
    }
    if (this.logic.testing || this.logic.wiring || this.logic.choosingSource) {
      this.onMessage?.(this.logic.testing ? 'Arrêtez le test avant de changer de mode.' : 'Terminez ou annulez le fil.');
      return;
    }
    this.logic.cancelTool();
    if (mode === 'assembly' && this.brush.mode !== 'assembly') this.brush.assembly.subTool = 'select';
    if ((this.assembly.selection.ids.size || this.assembly.groups.scope) && mode !== this.brush.mode) this.scheduleStrokePreview();
    if (mode !== 'sculpt') this.brush.detailLevel = undefined;
    if (mode !== 'coat') this.showMask = this.showDirections = false;
    if (mode !== 'sculpt') this.showEdges = false;
    this.brush.mode = mode;
    this.notifyUi();
  }

  /** A pointing tool owns the full pointer sequence. Never let a focus tap
   * fall through to orbit, painting or a previously selected logic tool. */
  pickSurface(pick: (ray: THREE.Ray, uv: THREE.Vector2) => boolean) {
    this.cancelPick?.();
    const canvas = this.renderer.domElement;
    const overlay = document.createElement('div');
    overlay.className = 'qv-pick';
    canvas.parentElement!.append(overlay);
    const lifetime = new AbortController();
    const stop = this.cancelPick = () => { overlay.remove(); lifetime.abort(); this.cancelPick = undefined; };
    const ids = new Set<number>();
    let cancel = false;
    overlay.onpointerdown = e => {
      overlay.setPointerCapture(e.pointerId);
      ids.add(e.pointerId);
      if (ids.size > 1) cancel = true;
    };
    overlay.onpointercancel = stop;
    overlay.onpointerup = e => {
      ids.delete(e.pointerId);
      if (ids.size) return;
      const rect = canvas.getBoundingClientRect();
      const ray = this.viewport.cursor.pointerRay(e.clientX, e.clientY, rect, this.camera);
      const uv = new THREE.Vector2((e.clientX - rect.left)/rect.width, 1 - (e.clientY-rect.top)/rect.height);
      stop();
      if (!cancel && !pick(ray, uv)) this.hint('Touchez une surface visible');
    };
    window.addEventListener('keydown', e => { if (e.key === 'Escape') stop(); }, { signal: lifetime.signal });
    for (const event of ['blur','resize']) window.addEventListener(event, stop, { signal: lifetime.signal });
    this.signal.addEventListener('abort', stop, { once: true, signal: lifetime.signal });
  }

  get visuals() { return this.project.visuals; }
  applyVisuals(next: SceneVisuals, sky = this.atmosphere) {
    if (!this.canManageFiles || this.logic.engine) return;
    if (JSON.stringify(this.visuals) === JSON.stringify(next) && JSON.stringify(this.atmosphere) === JSON.stringify(sky)) return;
    this.pushUndoState();
    this.project.visuals = structuredClone(next);
    Object.assign(this.atmosphere, sky);
    this.updateAtmosphere();
    this.refreshUi();
  }

  lightPosition(id: string, offset: THREE.Vector3Tuple) {
    const draft = this.handles.preview ?? this.cloneDraft;
    const clone = draft?.id === id ? draft : this.assembly.livePose(id);
    if (!clone) return;
    return linkedPosition(clone, offset, this.assembly.selection.ids.has(id) ? this.selectionPreview : undefined);
  }

  get editableSky(): AtmosphereSettings {
    return this.logic.recording?.sky ?? this.atmosphere;
  }

  updateAtmosphere(): void {
    this.splats.applyAtmosphere(this.logic.engine?.sky ?? this.skyPreview ?? this.editableSky);
  }

  resetCameraView(): void {
    if (this.objects.draft) this.objects.frameDraft();
    else this.viewport.resetCamera();
  }

  hint(text: string): void {
    if (this.interaction.showHints) this.onMessage?.(text, 1800);
  }

  toggleApplication(): void {
    if (this.drawing || this.pendingPlacement || this.brush.mode !== 'sculpt') return;
    this.brush.detailLevel = undefined;
    this.brush.application = this.brush.application === 'smear' ? 'stamp' : 'smear';
    this.updateGuides();
    this.refreshUi();
  }

  turnRibbon(degrees: number): number | undefined {
    const path = this.strokes.sculptPath;
    if (!path || !this.brush.form.followStroke) return;
    const turn = path.turn(degrees);
    this.viewport.strokeFrame = path.orientation;
    this.viewport.syncPreview();
    return turn;
  }

  setSculptPressure(value: number): void {
    if (!Number.isFinite(value)) return;
    this.brush.sculptPressure = THREE.MathUtils.clamp(Math.round(value * 100) / 100, .1, 1);
    if (this.drawing) this.strokes.press(this.viewport.pressure);
    this.viewport.syncPreview();
    this.refreshUi();
  }

  setRadius(radius: number): void {
    if (!Number.isFinite(radius)) return;
    this.brush.radius = THREE.MathUtils.clamp(Math.round(radius * 100) / 100, MIN_RADIUS, MAX_RADIUS);
    this.viewport.syncPreview();
    this.refreshUi();
  }

  /** Relative shortcuts still move by a visible hundredth near the minimum. */
  stepRadius(fraction: number): void {
    const step = Math.max(.01, this.brush.radius * Math.abs(fraction));
    this.setRadius(this.brush.radius + Math.sign(fraction) * step);
  }

  private get selectingObjects(): boolean {
    return this.brush.mode === 'assembly' && this.brush.assembly.subTool === 'select';
  }

  get followingSurface(): boolean {
    return this.selectingObjects ? this.interaction.dragPlane === 'surface' : this.guides.surfaceSnap;
  }

  toggleSurface(): void {
    if (this.selectingObjects) this.interaction.dragPlane = this.followingSurface ? 'floor' : 'surface';
    else this.guides.surfaceSnap = !this.guides.surfaceSnap;
    this.updateGuides();
    this.refreshUi();
  }

  updateGuides(): void {
    if (this.puppet.isPossessed) return;
    this.viewport.overlays.update();
    this.splats.setStudioLighting(this.guides.studioLighting);
    // The magnet may be toggled from the keyboard with a stationary grab.
    // Recompute the shared delta now so release matches the visible preview.
    if (this.strokes.translation) this.strokes.move(this.viewport.cursor, this.viewport.pressure);
    else if (!this.drawing) this.viewport.reaim();
    this.rebuildGhostMeshes();
  }

  rebuildGhostMeshes(): void {
    this.viewport.overlays.rebuild();
    this.viewport.syncPreview();
  }

  evaluateMixerColorAtAngle(angle: number): THREE.Color {
    return this.strokes.mixer.colorAt(angle);
  }

  setDetailBrush(level?: DetailLevel): void {
    if (this.editingLocked || this.brush.mode !== 'sculpt') return;
    this.brush.detailLevel = level;
    this.updateGuides();
    this.refreshUi();
  }

  setSculptureDetail(detail: number): void {
    if (this.editingLocked || this.brush.sculptureDetail === detail) return;
    this.pushUndoState();
    this.brush.sculptureDetail = detail;
    this.sdf.setDetail(detail);
    this.refreshUi();
  }

  async deleteSelectedClone(): Promise<void> {
    const { selection } = this.assembly;
    const { ids } = selection;
    if (!ids.size || this.editingLocked || this.logic.testing || this.brush.assembly.subTool !== 'select' ||
        (selection.multiple && ids.size === 1)) return;
    const attached = this.logic.graph.gadgets.filter(g => 'cloneId' in g && ids.has(g.cloneId) ||
      g.kind === 'light' && g.link && ids.has(g.link.cloneId));
    if ((attached.length || ids.size > 1) && !await this.confirmRemoval?.('object', attached.length, ids.size)) return;
    if (this.signal.aborted || this.editingLocked || this.assembly.selection !== selection) return;
    this.pushUndoState();
    this.logic.detachClones(ids);
    this.assembly.deleteSelection();
    this.syncAllStaticSplats();
    this.notifyUi();
  }

  /** Keep live slider previews out of the file, undo stack and play session. */
  previewSelectedClone(patch?: Partial<PlacedCloneInstance>, clone = this.assembly.getSelectedClone()): void {
    this.cloneDraft = patch && clone && !this.editingLocked ? { ...clone, ...patch } : undefined;
    this.scheduleStrokePreview();
  }

  updateSelectedCloneProps(patch: Partial<PlacedCloneInstance>, sel = this.assembly.getSelectedClone()): void {
    if (this.cloneDraft) this.previewSelectedClone();
    if (!sel || this.editingLocked) return;
    if (Object.keys(patch).every(key => sel[key as keyof PlacedCloneInstance] === patch[key as keyof PlacedCloneInstance])) return;
    this.pushUndoState();
    Object.assign(sel, patch);
    this.scheduleStrokePreview();
    this.refreshUi();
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
    // Restore the hit targets with the pose, before a second gesture can begin.
    this.handles.sync();
  }

  private get editingLocked(): boolean {
    return this.observing || this.puppet.isPossessed || this.pointerActive || this.strokes.active || !!this.logic.recording ||
      !!this.objects.selection || this.objects.busy || this.navigation.active;
  }

  get interfaceHidden(): boolean { return this.observing; }

  get canHideInterface(): boolean {
    const { logic } = this;
    return !this.editingLocked && !this.pendingPlacement && !this.cloneDraft && !this.selectionPreview &&
      !logic.engine && !logic.aiming && !logic.placing && !logic.wiring && !logic.choosingSource && !logic.overlaps.length;
  }

  setInterfaceHidden(hidden: boolean): void {
    if (hidden === this.observing || hidden && (!this.canHideInterface || document.querySelector('dialog[open], [data-adjusting]'))) return;
    this.releasePointers?.();
    this.viewport.stopOrbit();
    this.observing = hidden;
    this.viewport.overlays.root.visible = !hidden;
    if (this.brush.mode === 'assembly' && this.assembly.selection.ids.size) this.scheduleStrokePreview();
    this.refreshUi();
  }

  get drawing(): boolean { return this.pointerActive; }
  get movingSelection(): boolean { return this.strokes.movingClones; }
  get selectionPreview() { return this.strokes.translation ?? this.handles.collectivePreview; }
  get canManageFiles(): boolean { return !this.editingLocked && !this.objects.draft; }

  loadPreset(preset: ScenePreset | LoadedScene, view?: GalleryView, projected?: PreparedObjects): void {
    if (this.navigation.active || this.strokes.active || this.drawing || this.objects.draft || this.objects.selection || this.objects.busy) return;
    if (this.puppet.isPossessed) this.togglePlayPossess(false);
    this.setInterfaceHidden(false);
    this.cancelPick?.();
    this.bounce.invalidate();
    this.image.reset();
    this.showMask = this.showDirections = this.showEdges = false;
    this.project.load(preset, projected);
    this.logic.load(preset.logic);
    this.project.markSaved(this.logic);
    this.syncAllStaticSplats();
    this.viewport.resetCamera(view);
    this.notifyUi();
  }

  sceneDocument(): SceneDocument { return this.project.document(this.logic); }
  exportSceneJson(): string { return serializeScene(this.sceneDocument()); }
  get dirty(): boolean { return this.project.dirty; }
  get sceneRevision() { return this.project.currentRevision; }

  hasUnsavedChanges(): boolean { return this.project.hasUnsavedChanges(this.logic); }

  markSaved(saved?: Pick<SceneDocument, 'name' | 'genealogy'>): void {
    this.project.markSaved(this.logic, saved);
    this.refreshUi();
  }

  forgetSavedCopy(): void {
    this.project.forgetSavedCopy();
    this.refreshUi();
  }

  get remainingSplats(): number {
    if (!Number.isFinite(SCENE_SPLAT_LIMIT)) return Infinity;
    const { sculpt, paint } = this.splats.getCounts();
    const used = this.assembly.totalSplatCost();
    return Math.max(0, SCENE_SPLAT_LIMIT - sculpt - paint - used);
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
    this.brush.assembly.instanceStretch = {};
    this.brush.assembly.tintAmount = 0;
    this.brush.assembly.instanceRotationX = this.brush.assembly.instanceRotationY = this.brush.assembly.instanceRotationZ = 0;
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

  subjectAt(ray: THREE.Ray, uv: THREE.Vector2) {
    const helpers = [this.viewport.overlays.root, this.logic.root];
    const studio = this.splats.finishLighting.uStudioLighting.value;
    try {
      this.splats.setStudioLighting(false);
      this.splats.update(this.camera, this.effectClock);
      this.image.render(this.renderer, this.scene, this.camera, this.splats, helpers,
        { contact: { strength: .001, radius: .1 } });
      const depth = this.image.depthAt(this.renderer, this.camera, this.splats, uv);
      const cosine = ray.direction.dot(this.camera.getWorldDirection(new THREE.Vector3()));
      if (depth && cosine > 0) return { depth, point: ray.at(depth / cosine, new THREE.Vector3()) };
    } finally {
      this.splats.setStudioLighting(!!studio);
    }
    return undefined;
  }

  captureThumbnail(view: GalleryView | undefined = this.viewport.opening, sky = this.atmosphere, visuals = this.visuals): Promise<Blob> {
    const before = this.viewport.currentView();
    const limit = this.controls.maxDistance;
    const highlighted = (this.assembly.selection.ids.size || this.assembly.groups.scope) && !this.logic.engine;
    const strength = this.splats.finishLighting.uBounceForce.value;
    if (highlighted) this.syncAllStaticSplats(false);
    // A thumbnail records the project's lighting, without the studio guide.
    if (this.guides.studioLighting) this.splats.setStudioLighting(false);
    try {
      if (view) this.viewport.recall(view, false);
      this.splats.applyAtmosphere(sky);
      this.splats.update(this.camera, this.effectClock);
      this.splats.updateLights(this.renderer, this.assembly, this.logic, false, true);
      this.viewport.updateResolution(this.splats.sceneCount, this.splats.coverage);
      return this.viewport.captureThumbnail(this.logic.root, () => this.renderFrame(visuals));
    } finally {
      if (view) {
        this.viewport.recall(before, false);
        this.controls.maxDistance = limit;
      }
      this.updateAtmosphere();
      this.splats.finishLighting.uBounceForce.value = strength;
      // The viewport copies the frame synchronously before WebP encoding.
      if (this.guides.studioLighting) this.splats.setStudioLighting(true);
      if (highlighted) this.scheduleStrokePreview();
    }
  }

  evaluateWorldDistance = (x: number, y: number, z: number): number => Math.min(
    this.sdf.contactDistance(x, y, z),
    this.assembly.contactDistance(x, y, z),
  );

  togglePlayPossess(forceState?: boolean): void {
    if (this.objects.draft || this.objects.selection || this.objects.busy || this.navigation.spawn) return;
    const playing = forceState ?? !this.puppet.isPossessed;
    if (this.observing || playing === this.puppet.isPossessed || this.drawing || this.strokes.active || this.logic.recording) return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.releasePointers?.();

    if (playing) {
      if (this.navigation.flight) this.navigation.finish();
      this.logic.cancelTool();
      this.splats.setStudioLighting(false);
      this.viewport.setPlaying(true);
      this.puppet.enterPossession(this.camera);
      this.padCamera.suspend();
      this.puppet.pollGamepad(this.activeGamepads());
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
  scheduleStrokePreview(paintOnly = false): void {
    this.onlyPaint = paintOnly && (!this.strokePending || this.onlyPaint);
    this.strokePending = true;
  }

  syncAllStaticSplats(highlight = true): void {
    if (highlight && (this.bounceRevision !== this.sceneRevision || this.strokePending || this.sdf.pending)) {
      this.bounce.invalidate();
      this.bounceRevision = this.sceneRevision;
    }
    this.surfacePreview?.invalidate();
    const extend = highlight && this.strokePending && this.onlyPaint && this.brush.mode === 'paint';
    this.strokePending = false;
    if (extend && !this.sdf.pending && this.splats.extendPaint(this.project.paintStrokes, this.strokes.paintPreview)) return;
    const selecting = highlight && this.brush.mode === 'assembly' && !this.logic.engine && !this.navigation.active;
    const group = selecting && !!this.assembly.groups.scope;
    const draft = this.handles.preview ?? this.cloneDraft;
    const cloneCount = this.assembly.totalSplatCost(this.strokes.clonePreview);
    this.splats.syncSplats(
      this.sdf.getBrickChunks(), this.project.paintStrokes, this.strokes.paintPreview,
      (buf, start, max, retained) => this.assembly.writeCloneSplatsToBuffer(
        buf, start, max, this.strokes.clonePreview, false,
        selecting && !this.observing, retained, draft,
      ),
      cloneCount,
      this.assembly.motion?.runs,
    );
    const backdrop = this.guides.backdrop;
    const isolate = group && backdrop !== 'visible';
    const marks = this.assembly.displayMarks(isolate, draft, cloneCount >= EDIT_LAYER_MIN);
    this.splats.setContext(!!this.objects.draft, isolate, marks, backdrop === 'hidden');
    const reflections = this.assembly.getClones().some(c =>
      reflectionStrength(draft?.id === c.id ? draft : c) > 0 && (!isolate || this.assembly.groups.unitOf(c.id)));
    this.splats.setReflections(reflections, this.player.root);
    this.syncPuppet();
  }

  syncPuppet(): void {
    if (!this.puppet.isPossessed) this.puppet.setSpawnPoint(...this.project.spawnPoint);
    const visible = !this.objects.draft && (this.puppet.isPossessed || this.navigation.spawn);
    this.player.sync(visible ? this.puppet.motion : undefined, this.navigation.spawn);
    this.splats.updateDynamicTail(
      (buf, start, max) => this.splats.isolated ? 0 : this.puppet.writePuppetSplatsToBuffer(buf, start, max, this.navigation.spawn),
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

  private activeGamepads(): PadList {
    // WKWebView can retain document focus while its app is inactive.
    return document.hidden || this.away ? [] : readGamepads();
  }

  /** Keep the edit camera still during a stroke, a dialog or a game. */
  private updateGamepads(dt: number): void {
    const pads = this.activeGamepads();
    const { padCamera, navigation: { flight } } = this;
    if (this.puppet.isPossessed) {
      this.puppet.pollGamepad(pads);
      return;
    }
    if (!pads.length || this.drawing || this.objects.busy || document.querySelector('dialog[open]')) {
      padCamera.suspend(flight);
      return;
    }
    padCamera.update(dt, pads, this.controls, flight);
  }

  private donors = () => {
    const {data,count} = this.splats.captureScene((buf,start,end) =>
      this.assembly.writeCloneSplatsToBuffer(buf,start,end,null,false,false));
    const dynamic = new Set<string>();
    for (const g of this.logic.graph.gadgets) if (g.kind === 'mover' || g.kind === 'keyframe') dynamic.add(g.cloneId);
    const {sculpt,paint}=this.splats.getCounts();
    data.fill(0,sculpt*SPLAT_STRIDE,(sculpt+paint)*SPLAT_STRIDE);
    let cursor=sculpt+paint;
    for (const clone of this.assembly.getClones()) {
      const length=this.assembly.splatCost(clone.blueprintId,clone.decorated);
      if (dynamic.has(clone.id) || clone.castShadow === false || clone.blueprintId.startsWith('scan-')) {
        data.fill(0,cursor*SPLAT_STRIDE,Math.min(cursor+length,count)*SPLAT_STRIDE);
      }
      cursor+=length;
    }
    return data;
  };

  private renderFrame(capture?: SceneVisuals) {
    const options = capture ?? this.visualPreview ?? this.visuals;
    if (capture) {
      if (!this.bounce.forThumbnail(options.bounce)) this.hint('Aperçu réduit · Rebond indisponible pour cette vue');
    } else {
      this.bounce.update(options.bounce, !!(this.drawing || this.sdf.pending || this.objects.draft ||
        this.pendingPlacement || this.selectionPreview || this.cloneDraft || this.handles.preview),
        this.donors, this.compareBounce);
    }
    if (!capture && this.bounceStatus !== this.bounce.status) {
      this.bounceStatus = this.bounce.status;
      this.onImageStatus?.(this.imageStatus);
      if (this.bounceStatus) this.hint(this.bounceStatus);
    }
    const indirect = this.splats.finishLighting.uBounceOnly;
    const only = !capture && this.diagnostic==='bounce' && !this.guides.studioLighting;
    indirect.value = only;
    this.image.render(this.renderer, this.scene, this.camera, this.splats, [this.viewport.overlays.root, this.logic.root],
      only ? {} : options,
      only || this.puppet.isPossessed ? undefined : this.viewport.focus, capture ? undefined : this.diagnostic,
      this.puppet.isPossessed && this.logic.hasWorldMarkers);
    indirect.value = false;
    if (!capture && this.imageWarning !== this.image.warning) {
      this.imageWarning = this.image.warning;
      this.onImageStatus?.(this.imageStatus);
      if (this.imageWarning) this.onMessage?.(this.imageWarning, 4500);
    }
  }

  private animate = (time: number): void => {
    if (this.contextLost) return;
    this.timer.update(time);
    const dt = this.timer.getDelta();
    if (this.puppet.isPossessed ? !this.puppet.paused : !this.freezePreview && !this.guides.pauseEffects &&
      !(this.drawing && this.brush.mode === 'coat' && this.brush.zone.active)) this.effectClock += dt;
    if (this.brush.mixerSpin && !this.puppet.isPossessed) {
      this.strokes.mixer.advance(dt);
      this.onMixerTickCallback?.(this.mixerAngle);
    }

    const { cursor, overlays } = this.viewport;
    cursor.effectClock = this.effectClock;
    const zone = this.brush.mode === 'coat' && this.brush.zone.active && cursor.inside && overlays.root.visible;
    this.zoneLabel.hidden = !zone;
    if (zone) {
      const text = (cursor.zoneHit?.label ?? '') + ' · ' + Math.round(this.brush.radius * (.5 + .5 * this.viewport.pressure) * 100) + ' cm';
      if (this.zoneLabel.textContent !== text) this.zoneLabel.textContent = text;
    }
    if (this.brush.mode === 'sculpt') this.onSculptPressure?.(this.brush.sculptPressure * this.viewport.pressure);
    overlays.sculpt.sync(this.sdf.getPrimitives(), this.projections.previewFrom);
    if (this.strokePending) this.syncAllStaticSplats();
    this.updateGamepads(dt);
    if (this.navigation.flight) this.navigation.flight.update(dt);
    else if (!this.puppet.isPossessed) this.controls.update();
    if (!this.objects.draft) this.logic.update(dt, cursor.position, this.effectClock, cursor.inside);
    if (this.puppet.isPossessed) this.syncPuppet();
    this.reportStats(dt);
    const preview = this.editPreview.update(this.camera, this.renderer.domElement.height, this.splats.sceneCount, time,
      this.puppet.isPossessed || this.observing || this.logic.engine || this.diagnostic ? 'full' : this.interaction.editQuality,
      this.drawing && this.strokes.active && this.brush.mode !== 'assembly' ? cursor.position : undefined,
      !!(this.selectionPreview || this.handles.preview || this.cloneDraft || this.strokes.clonePreview),
      this.brush.mode === 'paint' ? this.strokes.dragPlane : undefined);
    this.splats.update(this.camera, this.effectClock, this.selectionPreview, preview);
    this.splats.updateLights(this.renderer, this.assembly, this.objects.draft ? undefined : this.logic,
      this.sdf.pending || (this.drawing && this.brush.mode !== 'logic'));
    this.viewport.updateResolution(this.splats.sceneCount, this.splats.coverage);
    if (this.showMask || this.showEdges || this.showDirections) this.surfacePreview ??= new SurfacePreview();
    this.surfacePreview?.update(this,this.project);
    this.renderFrame();
    this.afterRender?.();
    this.viewport.syncGridPoint(this.strokes.snappedPivot);
    this.handles.sync();
  };
}
