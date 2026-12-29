import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SdfEngine } from '../sdf/sdfEngine';
import { HybridSplatRenderer } from '../splats/splatRenderer';
import {
  MAX_SPLATS,
  type AtmosphereSettings,
  type BrushSettings,
  type GuideSettings,
  type PaintStroke,
  type PlacedCloneInstance,
  type PrimitiveType,
  type ScenePreset,
  type SculptPrimitive,
  type ThermometerStats,
} from '../types';
import { AssemblySystem } from './assemblySystem';
import { SCENE_PRESETS } from './presets';
import { PuppetController } from './puppetController';

interface HistorySnapshot {
  sculptEdits: SculptPrimitive[];
  paintStrokes: PaintStroke[];
  clones: PlacedCloneInstance[];
}

export class DreamsEditorController {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  public readonly sdf = new SdfEngine();
  public readonly splats = new HybridSplatRenderer();
  public readonly assembly = new AssemblySystem();
  public readonly puppet = new PuppetController();

  public brush: BrushSettings = {
    mode: 'sculpt',
    primitive: 'sphere',
    op: 'add',
    application: 'smear',
    radius: 0.46,
    blend: 0.24,
    profile: 0,
    colorHex: '#d47c4b',
    colorJitter: 0.08,
    mixerSpin: false,
    mixerColors: ['#d47c4b', '#e2a857', '#4f9d59'],
    looseness: 1.0,
    ruffle: 0.12,
    anisotropy: 1.25,
    roughness: 0.58,
    waxMetal: 0.0,
    glow: 0.0,
    opacity: 0.96,
    sculptureDetail: 1.05,
    effect: 0,
    effectAmount: 0.7,
    hueCycle: 0.0,
    coatChannels: {
      applyTint: true,
      applyFinish: true,
      applyStyle: false,
    },
    assembly: {
      subTool: 'stamp',
      blueprintId: 'floating-pad',
      multiCloneCount: 4,
      cloneArcHeight: 0.45,
      cloneScaleStep: 1.0,
      cloneSpinStep: 20,
      instanceScale: 0.9,
      instanceRotationY: 0,
      tintAmount: 0.0,
    },
  };

  public guides: GuideSettings = {
    mirrorX: false,
    kaleidoscope: false,
    kaleidoscopeCount: 5,
    surfaceSnap: true,
    showGrid: true,
    studioLighting: false,
    pauseEffects: false,
  };

  public atmosphere: AtmosphereSettings = {
    theme: 'dusk',
    sunAzimuth: 42,
    sunElevation: 34,
    sunIntensity: 1.12,
    fogDensity: 0.25,
    windStrength: 0.9,
  };

  public mixerAngle = 0;

  private paintStrokes: PaintStroke[] = [];
  private activePaintStroke: PaintStroke | null = null;
  private previewMultiClones: PlacedCloneInstance[] | null = null;
  private multiCloneStartPos = new THREE.Vector3();
  private draggingSelectedClone = false;

  private isStrokeActive = false;
  private isPlayPointerDragging = false;
  private lastPointerClient = new THREE.Vector2();
  private lastStrokeWorldPos = new THREE.Vector3();
  private strokePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private currentStrokeColor: [number, number, number] = [0.83, 0.48, 0.29];

  // Saved editor camera state so Unpossess restores exact creative view!
  private savedEditorCamPos = new THREE.Vector3(5.2, 3.5, 6.1);
  private savedEditorTarget = new THREE.Vector3(0, 1.05, 0);

  private undoStack: HistorySnapshot[] = [];
  private redoStack: HistorySnapshot[] = [];

  private gridGroup: THREE.Group;
  private mirrorPlaneMesh: THREE.Mesh;
  private kaleidoLines: THREE.LineSegments;
  private ghostGroup: THREE.Group;
  private ghostGeometries: Record<PrimitiveType, THREE.BufferGeometry>;
  private ghostMatAdd: THREE.MeshBasicMaterial;
  private ghostMatSub: THREE.MeshBasicMaterial;
  private ghostRing: THREE.Line;
  private ghostSphereWire: THREE.Mesh;

  private pointerNdc = new THREE.Vector2(0, 0);
  private pointerInside = false;
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private cursorPos = new THREE.Vector3(0, 0.75, 0);
  private cursorNormal = new THREE.Vector3(0, 1, 0);
  private tempAltSubtract = false;

  private clock = new THREE.Clock();
  private effectClock = 0;
  private fpsFrames = 0;
  private fpsAccum = 0;
  private currentFps = 60;

  private onUiSyncCallback?: () => void;
  private onStatsCallback?: (stats: ThermometerStats) => void;
  private onMixerTickCallback?: (angle: number) => void;

  private readonly container: HTMLElement;

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      46,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.08,
      160
    );
    this.camera.position.set(5.6, 3.7, 6.6);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0.3, 1.05, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.8;
    this.controls.maxDistance = 36;
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.PAN,
      RIGHT: THREE.MOUSE.ROTATE,
    };

    this.scene.add(this.splats.skyDome);
    this.scene.add(this.splats.mesh);

    this.gridGroup = this.createFloorGrid();
    this.scene.add(this.gridGroup);

    this.mirrorPlaneMesh = this.createMirrorGuide();
    this.scene.add(this.mirrorPlaneMesh);

    this.kaleidoLines = this.createKaleidoscopeGuide();
    this.scene.add(this.kaleidoLines);

    this.ghostGeometries = {
      sphere: new THREE.SphereGeometry(1, 20, 14),
      box: new THREE.BoxGeometry(1.64, 1.64, 1.64),
      cylinder: new THREE.CylinderGeometry(0.82, 0.82, 1.7, 20),
      capsule: new THREE.CapsuleGeometry(0.58, 1.1, 8, 16),
      torus: this.createTorusGhostGeometry(),
    };
    this.ghostMatAdd = new THREE.MeshBasicMaterial({
      color: 0xf4a261,
      wireframe: true,
      transparent: true,
      opacity: 0.34,
      depthTest: true,
    });
    this.ghostMatSub = new THREE.MeshBasicMaterial({
      color: 0xe76f51,
      wireframe: true,
      transparent: true,
      opacity: 0.48,
      depthTest: true,
    });

    const ringPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      ringPts.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0));
    }
    this.ghostRing = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(ringPts),
      new THREE.LineBasicMaterial({ color: 0xf8e9d2, transparent: true, opacity: 0.78 })
    );
    this.ghostSphereWire = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0x76c8b2,
        wireframe: true,
        transparent: true,
        opacity: 0.28,
      })
    );

    this.ghostGroup = new THREE.Group();
    this.scene.add(this.ghostGroup);
    this.rebuildGhostMeshes();

    this.puppet.onUnpossess(() => this.togglePlayPossess(false));

    this.bindEvents();
    this.loadPreset(SCENE_PRESETS[0]);
    this.animate();
  }

  public onUiSync(cb: () => void): void {
    this.onUiSyncCallback = cb;
  }

  public onStats(cb: (stats: ThermometerStats) => void): void {
    this.onStatsCallback = cb;
  }

  public onMixerTick(cb: (angle: number) => void): void {
    this.onMixerTickCallback = cb;
  }

  public canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  public canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  /** Combined world SDF distance: main CSG Sculpt volume U all placed Multi-Clone Elements! */
  public evaluateWorldDistance = (x: number, y: number, z: number): number => {
    const dMain = this.sdf.evaluateDistance(x, y, z);
    const dClones = this.assembly.evaluateClonesDistance(x, y, z);
    return dMain < dClones ? dMain : dClones;
  };

  /** Toggles between Edit Mode and 1-Click Dreams "Possess / Play Mode" */
  public togglePlayPossess(forceState?: boolean): void {
    const nextState = forceState ?? !this.puppet.isPossessed;
    if (nextState === this.puppet.isPossessed) return;

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    if (nextState) {
      this.savedEditorCamPos.copy(this.camera.position);
      this.savedEditorTarget.copy(this.controls.target);
      this.controls.enabled = false;
      this.ghostGroup.visible = false;
      this.gridGroup.visible = false;
      this.mirrorPlaneMesh.visible = false;
      this.kaleidoLines.visible = false;
      this.guides.pauseEffects = false;
      this.puppet.enterPossession(this.camera);
    } else {
      this.puppet.exitPossession();
      this.camera.position.copy(this.savedEditorCamPos);
      this.controls.target.copy(this.savedEditorTarget);
      this.controls.enabled = true;
      this.controls.update();
      this.updateGuides();
    }

    this.splats.updateDynamicTail(
      (buf, start, max) => this.puppet.writePuppetSplatsToBuffer(buf, start, max),
      true
    );
    this.onUiSyncCallback?.();
  }

  public syncAllStaticSplats(): void {
    this.splats.syncSplats(
      this.sdf.getBrickChunks(),
      this.paintStrokes,
      this.activePaintStroke,
      (buf, start, max) =>
        this.assembly.writeCloneSplatsToBuffer(buf, start, max, this.previewMultiClones)
    );
    this.splats.updateDynamicTail(
      (buf, start, max) => this.puppet.writePuppetSplatsToBuffer(buf, start, max),
      true
    );
  }

  public loadPreset(preset: ScenePreset): void {
    if (this.puppet.isPossessed) {
      this.togglePlayPossess(false);
    }
    this.undoStack = [];
    this.redoStack = [];
    this.brush.sculptureDetail = preset.sculptureDetail;
    if (preset.atmosphere) {
      this.atmosphere = {
        ...this.atmosphere,
        ...preset.atmosphere,
      };
    }
    if (preset.spawnPoint) {
      this.puppet.setSpawnPoint(preset.spawnPoint[0], preset.spawnPoint[1], preset.spawnPoint[2]);
    } else {
      this.puppet.setSpawnPoint(0, 1.0, 0.8);
    }
    this.splats.applyAtmosphere(this.atmosphere);
    this.sdf.setDetail(preset.sculptureDetail);
    this.sdf.setPrimitives(preset.sculptEdits);
    this.paintStrokes = preset.paintStrokes.map((s) => structuredClone(s));
    this.assembly.setClones(preset.clones ?? []);
    this.assembly.selectedCloneId = null;
    this.syncAllStaticSplats();
    this.resetCameraView();
    this.notifyUi();
  }

  public updateAtmosphere(): void {
    this.splats.applyAtmosphere(this.atmosphere);
  }

  public resetCameraView(): void {
    this.camera.position.set(5.6, 3.7, 6.6);
    this.controls.target.set(0.3, 1.05, 0);
    this.controls.update();
  }

  public setSculptureDetail(detail: number): void {
    this.brush.sculptureDetail = detail;
    if (this.sdf.setDetail(detail)) {
      this.syncAllStaticSplats();
    }
  }

  public deleteSelectedClone(): void {
    if (!this.assembly.selectedCloneId) return;
    this.pushUndoState();
    if (this.assembly.deleteSelectedClone()) {
      this.syncAllStaticSplats();
      this.notifyUi();
    }
  }

  public updateSelectedCloneProps(patch: Partial<PlacedCloneInstance>): void {
    const sel = this.assembly.getSelectedClone();
    if (!sel) return;
    Object.assign(sel, patch);
    this.syncAllStaticSplats();
  }

  public updateGuides(): void {
    if (this.puppet.isPossessed) return;
    this.gridGroup.visible = this.guides.showGrid;
    this.mirrorPlaneMesh.visible = this.guides.mirrorX;
    this.kaleidoLines.visible = this.guides.kaleidoscope;
    if (this.guides.kaleidoscope) {
      this.updateKaleidoscopeGeometry();
    }
    this.splats.setStudioLighting(this.guides.studioLighting);
    this.rebuildGhostMeshes();
  }

  public undo(): void {
    if (this.puppet.isPossessed) return;
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push(this.captureSnapshot());
    this.restoreSnapshot(prev);
    this.notifyUi();
  }

  public redo(): void {
    if (this.puppet.isPossessed) return;
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push(this.captureSnapshot());
    this.restoreSnapshot(next);
    this.notifyUi();
  }

  public exportSceneJson(): string {
    const payload = {
      version: 3,
      app: 'SplatShaper — Phase 3 Hybrid SDF, Multi-Clone & Playable World',
      sculptureDetail: this.brush.sculptureDetail,
      atmosphere: this.atmosphere,
      spawnPoint: [this.puppet.spawnPoint.x, this.puppet.spawnPoint.y, this.puppet.spawnPoint.z],
      sculptEdits: this.sdf.getPrimitives(),
      paintStrokes: this.paintStrokes,
      clones: this.assembly.getClones(),
    };
    return JSON.stringify(payload, null, 2);
  }

  private captureSnapshot(): HistorySnapshot {
    return {
      sculptEdits: this.sdf.getPrimitives().map((p) => structuredClone(p)),
      paintStrokes: this.paintStrokes.map((s) => structuredClone(s)),
      clones: this.assembly.getClones().map((c) => structuredClone(c)),
    };
  }

  private pushUndoState(): void {
    this.undoStack.push(this.captureSnapshot());
    if (this.undoStack.length > 40) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  private restoreSnapshot(snap: HistorySnapshot): void {
    this.sdf.setPrimitives(snap.sculptEdits);
    this.paintStrokes = snap.paintStrokes.map((s) => structuredClone(s));
    this.assembly.setClones(snap.clones);
    this.syncAllStaticSplats();
  }

  private notifyUi(): void {
    this.rebuildGhostMeshes();
    this.updateGuides();
    this.updateAtmosphere();
    this.onUiSyncCallback?.();
  }

  private createFloorGrid(): THREE.Group {
    const group = new THREE.Group();
    const grid = new THREE.GridHelper(16, 32, 0x5c5346, 0x2c2925);
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.42;
    group.add(grid);

    const ringGeo = new THREE.RingGeometry(2.38, 2.42, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xd49b6a,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.004;
    group.add(ring);
    return group;
  }

  private createMirrorGuide(): THREE.Mesh {
    const geo = new THREE.PlaneGeometry(9, 6);
    geo.rotateY(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe2a86f,
      transparent: true,
      opacity: 0.07,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 1.8, 0);
    mesh.visible = false;
    return mesh;
  }

  private createKaleidoscopeGuide(): THREE.LineSegments {
    const geo = new THREE.BufferGeometry();
    const mat = new THREE.LineBasicMaterial({
      color: 0x62b6a5,
      transparent: true,
      opacity: 0.35,
    });
    const lines = new THREE.LineSegments(geo, mat);
    lines.visible = false;
    this.updateKaleidoscopeGeometry(lines);
    return lines;
  }

  private updateKaleidoscopeGeometry(target: THREE.LineSegments = this.kaleidoLines): void {
    const count = Math.max(2, this.guides.kaleidoscopeCount);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      pts.push(new THREE.Vector3(0, 0.01, 0));
      pts.push(new THREE.Vector3(Math.cos(a) * 5.2, 0.01, Math.sin(a) * 5.2));
    }
    target.geometry.dispose();
    target.geometry = new THREE.BufferGeometry().setFromPoints(pts);
  }

  private createTorusGhostGeometry(): THREE.BufferGeometry {
    const geo = new THREE.TorusGeometry(0.72, 0.28, 12, 28);
    geo.rotateX(Math.PI / 2);
    return geo;
  }

  public rebuildGhostMeshes(): void {
    while (this.ghostGroup.children.length > 0) {
      this.ghostGroup.remove(this.ghostGroup.children[0]);
    }
    if (this.puppet.isPossessed) return;

    const effectiveSub = this.brush.op === 'sub' || this.tempAltSubtract;
    const symTransforms = this.getSymmetryTransforms(
      new THREE.Vector3(1, 0, 0),
      new THREE.Quaternion()
    );

    if (this.brush.mode === 'sculpt') {
      const geo = this.ghostGeometries[this.brush.primitive];
      const mat = effectiveSub ? this.ghostMatSub : this.ghostMatAdd;
      for (let i = 0; i < symTransforms.length; i++) {
        this.ghostGroup.add(new THREE.Mesh(geo, mat));
      }
    } else if (this.brush.mode === 'paint' || this.brush.mode === 'assembly') {
      for (let i = 0; i < symTransforms.length; i++) {
        const ring = this.ghostRing.clone();
        if (this.brush.mode === 'assembly') {
          ring.rotateX(-Math.PI / 2);
        }
        this.ghostGroup.add(ring);
      }
    } else {
      for (let i = 0; i < symTransforms.length; i++) {
        this.ghostGroup.add(this.ghostSphereWire.clone());
      }
    }
  }

  private getSymmetryTransforms(
    pos: THREE.Vector3,
    quat: THREE.Quaternion
  ): Array<{ position: THREE.Vector3; quaternion: THREE.Quaternion }> {
    if (this.brush.mode === 'assembly') {
      return [{ position: pos.clone(), quaternion: quat.clone() }];
    }

    const baseList: Array<{ position: THREE.Vector3; quaternion: THREE.Quaternion }> = [
      { position: pos.clone(), quaternion: quat.clone() },
    ];

    if (this.guides.mirrorX) {
      const mirroredPos = new THREE.Vector3(-pos.x, pos.y, pos.z);
      const mirroredQuat = new THREE.Quaternion(-quat.x, quat.y, quat.z, -quat.w).normalize();
      baseList.push({ position: mirroredPos, quaternion: mirroredQuat });
    }

    if (!this.guides.kaleidoscope) {
      return baseList;
    }

    const result: Array<{ position: THREE.Vector3; quaternion: THREE.Quaternion }> = [];
    const count = Math.max(2, this.guides.kaleidoscopeCount);
    const upAxis = new THREE.Vector3(0, 1, 0);

    for (let k = 0; k < count; k++) {
      const angle = (k / count) * Math.PI * 2;
      const rotQ = new THREE.Quaternion().setFromAxisAngle(upAxis, angle);
      for (const item of baseList) {
        result.push({
          position: item.position.clone().applyQuaternion(rotQ),
          quaternion: rotQ.clone().multiply(item.quaternion).normalize(),
        });
      }
    }
    return result;
  }

  private updateCursorFromPointer(clientX: number, clientY: number): void {
    if (this.puppet.isPossessed) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const origin = this.raycaster.ray.origin;
    const dir = this.raycaster.ray.direction;

    if (
      this.isStrokeActive &&
      ((this.brush.mode === 'paint' && !this.guides.surfaceSnap) ||
        this.brush.mode === 'assembly')
    ) {
      const planeHit = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.strokePlane, planeHit)) {
        this.cursorPos.copy(planeHit);
        this.cursorNormal.set(0, 1, 0);
        this.syncGhostTransforms();
        return;
      }
    }

    const sdfHit = this.sdf.raycast(origin, dir, 42);
    const forceSurface =
      this.guides.surfaceSnap ||
      this.brush.mode === 'sculpt' ||
      this.brush.mode === 'coat' ||
      this.brush.mode === 'effects';

    if (sdfHit.hit && forceSurface) {
      this.cursorPos.copy(sdfHit.point);
      this.cursorNormal.copy(sdfHit.normal);
    } else {
      const nearestPaint =
        this.brush.mode === 'coat' || this.brush.mode === 'effects'
          ? this.raycastPaintStrokes(origin, dir)
          : null;
      if (nearestPaint) {
        this.cursorPos.copy(nearestPaint);
        this.cursorNormal.set(0, 1, 0);
      } else {
        const floorHit = new THREE.Vector3();
        const hitFloor = this.raycaster.ray.intersectPlane(this.groundPlane, floorHit);
        if (hitFloor && floorHit.distanceTo(this.controls.target) < 18) {
          this.cursorPos.copy(floorHit);
          this.cursorNormal.set(0, 1, 0);
        } else {
          const viewDir = new THREE.Vector3();
          this.camera.getWorldDirection(viewDir);
          const fallbackPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(
            viewDir.negate(),
            this.controls.target
          );
          if (this.raycaster.ray.intersectPlane(fallbackPlane, floorHit)) {
            this.cursorPos.copy(floorHit);
            this.cursorNormal.copy(viewDir);
          }
        }
      }
    }

    this.syncGhostTransforms();
  }

  private raycastPaintStrokes(origin: THREE.Vector3, dir: THREE.Vector3): THREE.Vector3 | null {
    let bestT = Infinity;
    let bestPt: THREE.Vector3 | null = null;
    const tmp = new THREE.Vector3();

    for (const stroke of this.paintStrokes) {
      for (const s of stroke.samples) {
        tmp.set(s.position[0] - origin.x, s.position[1] - origin.y, s.position[2] - origin.z);
        const t = tmp.dot(dir);
        if (t < 0.1 || t > bestT) continue;
        const perpSq = tmp.lengthSq() - t * t;
        const hitR = Math.max(0.18, s.radius * 2.2);
        if (perpSq <= hitR * hitR) {
          bestT = t;
          bestPt = new THREE.Vector3(s.position[0], s.position[1], s.position[2]);
        }
      }
    }
    return bestPt;
  }

  private computeBrushOrientation(): THREE.Quaternion {
    const q = new THREE.Quaternion();
    if (this.brush.mode === 'sculpt') {
      if (this.guides.surfaceSnap) {
        q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.cursorNormal);
      }
      return q;
    }
    if (this.brush.mode === 'paint') {
      q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.cursorNormal);
    }
    return q;
  }

  private syncGhostTransforms(): void {
    this.ghostGroup.visible = this.pointerInside && !this.puppet.isPossessed;
    if (!this.ghostGroup.visible) return;

    const baseQuat = this.computeBrushOrientation();
    const transforms = this.getSymmetryTransforms(this.cursorPos, baseQuat);
    const r =
      this.brush.mode === 'assembly'
        ? 0.72 * this.brush.assembly.instanceScale
        : this.brush.radius;

    for (let i = 0; i < this.ghostGroup.children.length && i < transforms.length; i++) {
      const child = this.ghostGroup.children[i];
      child.position.copy(transforms[i].position);
      if (this.brush.mode !== 'assembly') {
        child.quaternion.copy(transforms[i].quaternion);
      }
      child.scale.setScalar(r);
    }
  }

  public evaluateMixerColorAtAngle(angleRad: number): THREE.Color {
    const list = this.brush.mixerColors;
    if (!this.brush.mixerSpin || list.length < 2) {
      return new THREE.Color(this.brush.colorHex);
    }
    const norm = (((angleRad / (Math.PI * 2)) % 1) + 1) % 1;
    const scaled = norm * list.length;
    const i0 = Math.floor(scaled) % list.length;
    const i1 = (i0 + 1) % list.length;
    const frac = scaled - Math.floor(scaled);
    return new THREE.Color(list[i0]).lerp(new THREE.Color(list[i1]), frac);
  }

  private sampleBrushColor(): [number, number, number] {
    if (this.brush.mixerSpin && this.brush.mixerColors.length >= 2) {
      this.mixerAngle = (this.mixerAngle + 0.14) % (Math.PI * 2);
    }
    const base = this.evaluateMixerColorAtAngle(this.mixerAngle);
    if (this.brush.colorJitter <= 0.001) {
      return [base.r, base.g, base.b];
    }
    const hsl = { h: 0, s: 0, l: 0 };
    base.getHSL(hsl);
    const j = this.brush.colorJitter;
    hsl.h = (hsl.h + (Math.random() - 0.5) * j * 0.25 + 1) % 1;
    hsl.s = Math.max(0, Math.min(1, hsl.s + (Math.random() - 0.5) * j * 0.3));
    hsl.l = Math.max(0.05, Math.min(0.95, hsl.l + (Math.random() - 0.5) * j * 0.28));
    base.setHSL(hsl.h, hsl.s, hsl.l);
    return [base.r, base.g, base.b];
  }

  private applySculptDab(pressure: number): void {
    const effectiveRadius = Math.max(0.07, this.brush.radius * (0.4 + 0.6 * pressure));
    const effectiveOp = this.tempAltSubtract
      ? this.brush.op === 'add'
        ? 'sub'
        : 'add'
      : this.brush.op;

    const baseQuat = this.computeBrushOrientation();
    const symList = this.getSymmetryTransforms(this.cursorPos, baseQuat);
    const col = this.brush.mixerSpin ? this.sampleBrushColor() : this.currentStrokeColor;

    const added: SculptPrimitive[] = symList.map((item, idx) => ({
      id: `sculpt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${idx}`,
      type: this.brush.primitive,
      op: effectiveOp,
      position: [item.position.x, item.position.y, item.position.z],
      quaternion: [
        item.quaternion.x,
        item.quaternion.y,
        item.quaternion.z,
        item.quaternion.w,
      ],
      scale: [effectiveRadius, effectiveRadius, effectiveRadius],
      blend: this.brush.blend,
      color: col,
      profile: this.brush.profile,
      looseness: this.brush.looseness,
      ruffle: this.brush.ruffle,
      roughness: this.brush.roughness,
      waxMetal: this.brush.waxMetal,
      glow: this.brush.glow,
      effect: this.brush.effect,
      effectAmount: this.brush.effect === 0 ? 0 : this.brush.effectAmount,
      hueCycle: this.brush.hueCycle,
    }));

    this.sdf.appendPrimitives(added);
    this.syncAllStaticSplats();
  }

  private appendPaintDab(pressure: number, tangentDir: THREE.Vector3): void {
    if (!this.activePaintStroke) return;
    const effectiveRadius = Math.max(0.025, this.brush.radius * 0.34 * (0.35 + 0.65 * pressure));
    const normalQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      this.cursorNormal
    );
    const symList = this.getSymmetryTransforms(this.cursorPos, normalQuat);
    const lift = this.guides.surfaceSnap ? effectiveRadius * 0.25 : 0;

    for (const item of symList) {
      const symNormal = new THREE.Vector3(0, 1, 0).applyQuaternion(item.quaternion).normalize();
      const symTangent = tangentDir.clone();
      if (symTangent.lengthSq() < 1e-5) {
        symTangent.set(1, 0, 0);
      }
      symTangent.normalize();

      this.activePaintStroke.samples.push({
        position: [
          item.position.x + symNormal.x * lift,
          item.position.y + symNormal.y * lift,
          item.position.z + symNormal.z * lift,
        ],
        normal: [symNormal.x, symNormal.y, symNormal.z],
        tangent: [symTangent.x, symTangent.y, symTangent.z],
        radius: effectiveRadius,
        color: this.sampleBrushColor(),
        opacity: this.brush.opacity,
      });
    }

    this.syncAllStaticSplats();
  }

  private applyCoatDab(pressure: number): void {
    const r = Math.max(0.1, this.brush.radius * (0.5 + 0.5 * pressure));
    const symList = this.getSymmetryTransforms(this.cursorPos, new THREE.Quaternion());
    const col = this.sampleBrushColor();
    const ch = this.brush.coatChannels;
    let changed = false;

    for (const item of symList) {
      const hitSdf = this.sdf.applyCoatToPrimitives(
        item.position,
        r,
        ch,
        {
          color: col,
          roughness: this.brush.roughness,
          waxMetal: this.brush.waxMetal,
          glow: this.brush.glow,
          profile: this.brush.profile,
          looseness: this.brush.looseness,
          ruffle: this.brush.ruffle,
        },
        0.52
      );
      if (hitSdf) changed = true;

      const rSq = r * r;
      for (const stroke of this.paintStrokes) {
        let strokeHit = false;
        for (const s of stroke.samples) {
          const dx = s.position[0] - item.position.x;
          const dy = s.position[1] - item.position.y;
          const dz = s.position[2] - item.position.z;
          const dSq = dx * dx + dy * dy + dz * dz;
          if (dSq <= rSq) {
            strokeHit = true;
            if (ch.applyTint) {
              const w = 0.5 * (1 - Math.sqrt(dSq) / r);
              s.color[0] = s.color[0] * (1 - w) + col[0] * w;
              s.color[1] = s.color[1] * (1 - w) + col[1] * w;
              s.color[2] = s.color[2] * (1 - w) + col[2] * w;
            }
          }
        }
        if (strokeHit) {
          changed = true;
          if (ch.applyFinish) {
            stroke.roughness = this.brush.roughness;
            stroke.waxMetal = this.brush.waxMetal;
            stroke.glow = this.brush.glow;
          }
          if (ch.applyStyle) {
            stroke.profile = this.brush.profile;
            stroke.looseness = this.brush.looseness;
            stroke.ruffle = this.brush.ruffle;
          }
        }
      }

      // Also Coat-Tint placed Clones without breaking instancing!
      if (ch.applyTint) {
        for (const clone of this.assembly.getClones()) {
          const dx = clone.position[0] - item.position.x;
          const dy = clone.position[1] - item.position.y;
          const dz = clone.position[2] - item.position.z;
          if (dx * dx + dy * dy + dz * dz <= (r + 0.65) * (r + 0.65)) {
            clone.tintHex = this.brush.colorHex;
            clone.tintAmount = Math.min(0.85, clone.tintAmount + 0.35);
            changed = true;
          }
        }
      }
    }

    if (changed) {
      this.syncAllStaticSplats();
    }
  }

  private applyEffectsDab(pressure: number): void {
    const r = Math.max(0.1, this.brush.radius * (0.5 + 0.5 * pressure));
    const symList = this.getSymmetryTransforms(this.cursorPos, new THREE.Quaternion());
    let changed = false;

    for (const item of symList) {
      const hitSdf = this.sdf.applyEffectsToPrimitives(
        item.position,
        r,
        this.brush.effect,
        this.brush.effectAmount,
        this.brush.hueCycle
      );
      if (hitSdf) changed = true;

      const rSq = r * r;
      for (const stroke of this.paintStrokes) {
        for (const s of stroke.samples) {
          const dx = s.position[0] - item.position.x;
          const dy = s.position[1] - item.position.y;
          const dz = s.position[2] - item.position.z;
          if (dx * dx + dy * dy + dz * dz <= rSq) {
            stroke.effect = this.brush.effect;
            stroke.effectAmount = this.brush.effect === 0 ? 0 : this.brush.effectAmount;
            stroke.hueCycle = this.brush.hueCycle;
            changed = true;
            break;
          }
        }
      }
    }

    if (changed) {
      this.syncAllStaticSplats();
    }
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('contextmenu', (e) => e.preventDefault());

    dom.addEventListener(
      'pointerdown',
      (e: PointerEvent) => {
        // Play / Possess Mode: mouse drag orbits 3rd-person follow camera!
        if (this.puppet.isPossessed) {
          e.stopImmediatePropagation();
          dom.setPointerCapture(e.pointerId);
          this.isPlayPointerDragging = true;
          this.lastPointerClient.set(e.clientX, e.clientY);
          return;
        }

        this.pointerInside = true;
        this.updateCursorFromPointer(e.clientX, e.clientY);

        if (e.button !== 0 || e.altKey) {
          return;
        }

        e.stopImmediatePropagation();
        dom.setPointerCapture(e.pointerId);

        const viewNormal = new THREE.Vector3();
        this.camera.getWorldDirection(viewNormal).negate();

        if (this.brush.mode === 'assembly') {
          const asm = this.brush.assembly;
          if (asm.subTool === 'select') {
            const hitClone = this.assembly.pickClone(
              this.raycaster.ray.origin,
              this.raycaster.ray.direction
            );
            this.assembly.selectedCloneId = hitClone ? hitClone.id : null;
            if (hitClone) {
              this.pushUndoState();
              this.isStrokeActive = true;
              this.draggingSelectedClone = true;
              // Drag along horizontal plane at clone's current Y height (or camera plane if Shift held)
              const planeNorm = e.shiftKey ? viewNormal : new THREE.Vector3(0, 1, 0);
              this.strokePlane.setFromNormalAndCoplanarPoint(
                planeNorm,
                new THREE.Vector3(...hitClone.position)
              );
            }
            this.syncAllStaticSplats();
            this.onUiSyncCallback?.();
            return;
          }

          // Assembly Stamp / Multi-Clone drag start!
          this.pushUndoState();
          this.isStrokeActive = true;
          this.draggingSelectedClone = false;
          this.multiCloneStartPos.copy(this.cursorPos);
          // Horizontal drag plane with slight camera tilt so dragging upward raises platforms too!
          const tiltNorm = new THREE.Vector3(viewNormal.x * 0.35, 0.92, viewNormal.z * 0.35).normalize();
          this.strokePlane.setFromNormalAndCoplanarPoint(tiltNorm, this.cursorPos);

          this.previewMultiClones = this.assembly.buildMultiClonePreview(
            asm.blueprintId,
            this.multiCloneStartPos,
            this.cursorPos,
            1,
            (asm.instanceRotationY * Math.PI) / 180,
            asm.instanceScale,
            asm.cloneArcHeight,
            asm.cloneScaleStep,
            asm.cloneSpinStep,
            this.brush.colorHex,
            asm.tintAmount
          );
          this.syncAllStaticSplats();
          this.onUiSyncCallback?.();
          return;
        }

        this.strokePlane.setFromNormalAndCoplanarPoint(viewNormal, this.cursorPos);
        this.pushUndoState();
        this.isStrokeActive = true;
        this.lastStrokeWorldPos.copy(this.cursorPos);
        this.currentStrokeColor = this.sampleBrushColor();

        const pressure = e.pointerType === 'pen' ? Math.max(0.15, e.pressure) : 1.0;

        if (this.brush.mode === 'sculpt') {
          this.applySculptDab(pressure);
        } else if (this.brush.mode === 'paint') {
          this.activePaintStroke = {
            id: `paint-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            samples: [],
            profile: this.brush.profile,
            looseness: this.brush.looseness,
            ruffle: this.brush.ruffle,
            anisotropy: this.brush.anisotropy,
            roughness: this.brush.roughness,
            waxMetal: this.brush.waxMetal,
            glow: this.brush.glow,
            effect: this.brush.effect,
            effectAmount: this.brush.effect === 0 ? 0 : this.brush.effectAmount,
            hueCycle: this.brush.hueCycle,
          };
          this.appendPaintDab(pressure, new THREE.Vector3(1, 0, 0));
        } else if (this.brush.mode === 'coat') {
          this.applyCoatDab(pressure);
        } else if (this.brush.mode === 'effects') {
          this.applyEffectsDab(pressure);
        }
        this.onUiSyncCallback?.();
      },
      { capture: true }
    );

    dom.addEventListener('pointermove', (e: PointerEvent) => {
      if (this.puppet.isPossessed) {
        if (this.isPlayPointerDragging) {
          const dx = e.clientX - this.lastPointerClient.x;
          const dy = e.clientY - this.lastPointerClient.y;
          this.lastPointerClient.set(e.clientX, e.clientY);
          this.puppet.handlePointerDrag(dx, dy);
        }
        return;
      }

      this.pointerInside = true;
      this.updateCursorFromPointer(e.clientX, e.clientY);

      if (!this.isStrokeActive) return;

      if (this.brush.mode === 'assembly') {
        if (this.draggingSelectedClone) {
          const sel = this.assembly.getSelectedClone();
          if (sel) {
            sel.position = [this.cursorPos.x, this.cursorPos.y, this.cursorPos.z];
            this.syncAllStaticSplats();
          }
          return;
        }

        const asm = this.brush.assembly;
        const dragDist = this.multiCloneStartPos.distanceTo(this.cursorPos);
        const count = dragDist < 0.25 ? 1 : asm.multiCloneCount;
        this.previewMultiClones = this.assembly.buildMultiClonePreview(
          asm.blueprintId,
          this.multiCloneStartPos,
          this.cursorPos,
          count,
          (asm.instanceRotationY * Math.PI) / 180,
          asm.instanceScale,
          asm.cloneArcHeight,
          asm.cloneScaleStep,
          asm.cloneSpinStep,
          this.brush.colorHex,
          asm.tintAmount
        );
        this.syncAllStaticSplats();
        return;
      }

      const pressure = e.pointerType === 'pen' ? Math.max(0.15, e.pressure) : 1.0;
      const dist = this.cursorPos.distanceTo(this.lastStrokeWorldPos);

      if (this.brush.mode === 'sculpt') {
        if (this.brush.application === 'stamp') return;
        const spacing = Math.max(0.06, this.brush.radius * 0.34);
        if (dist >= spacing) {
          this.lastStrokeWorldPos.copy(this.cursorPos);
          this.applySculptDab(pressure);
        }
      } else if (this.brush.mode === 'paint') {
        const spacing = Math.max(0.025, this.brush.radius * 0.17);
        if (dist >= spacing) {
          const tangent = this.cursorPos.clone().sub(this.lastStrokeWorldPos).normalize();
          this.lastStrokeWorldPos.copy(this.cursorPos);
          this.appendPaintDab(pressure, tangent);
        }
      } else if (this.brush.mode === 'coat') {
        if (dist >= Math.max(0.08, this.brush.radius * 0.28)) {
          this.lastStrokeWorldPos.copy(this.cursorPos);
          this.applyCoatDab(pressure);
        }
      } else if (this.brush.mode === 'effects') {
        if (dist >= Math.max(0.08, this.brush.radius * 0.28)) {
          this.lastStrokeWorldPos.copy(this.cursorPos);
          this.applyEffectsDab(pressure);
        }
      }
    });

    const finishStroke = (e: PointerEvent) => {
      if (this.isPlayPointerDragging) {
        this.isPlayPointerDragging = false;
        if (dom.hasPointerCapture(e.pointerId)) {
          dom.releasePointerCapture(e.pointerId);
        }
      }
      if (!this.isStrokeActive) return;
      this.isStrokeActive = false;
      this.draggingSelectedClone = false;
      if (dom.hasPointerCapture(e.pointerId)) {
        dom.releasePointerCapture(e.pointerId);
      }
      if (this.previewMultiClones) {
        this.assembly.addClones(this.previewMultiClones);
        this.previewMultiClones = null;
        this.syncAllStaticSplats();
      }
      if (this.activePaintStroke) {
        if (this.activePaintStroke.samples.length > 0) {
          this.paintStrokes.push(this.activePaintStroke);
        }
        this.activePaintStroke = null;
        this.syncAllStaticSplats();
      }
      this.onUiSyncCallback?.();
    };

    dom.addEventListener('pointerup', finishStroke);
    dom.addEventListener('pointercancel', finishStroke);
    dom.addEventListener('pointerleave', () => {
      if (!this.isStrokeActive) {
        this.pointerInside = false;
        this.ghostGroup.visible = false;
      }
    });

    dom.addEventListener(
      'wheel',
      (e: WheelEvent) => {
        if (this.puppet.isPossessed) {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.puppet.handleWheel(e.deltaY);
          return;
        }
        if (!e.shiftKey) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const factor = e.deltaY < 0 ? 1.08 : 0.92;
        this.brush.radius = Math.max(0.08, Math.min(2.2, +(this.brush.radius * factor).toFixed(2)));
        this.syncGhostTransforms();
        this.onUiSyncCallback?.();
      },
      { capture: true, passive: false }
    );

    window.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      // Tab toggles 1-click Play / Possess Mode from anywhere!
      if (e.code === 'Tab') {
        e.preventDefault();
        this.togglePlayPossess();
        return;
      }

      if (this.puppet.isPossessed) {
        this.puppet.handleKeyDown(e);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) this.redo();
        else this.undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        this.redo();
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && this.brush.mode === 'assembly') {
        e.preventDefault();
        this.deleteSelectedClone();
        return;
      }

      switch (e.key) {
        case '1':
          this.brush.mode = 'sculpt';
          this.notifyUi();
          break;
        case '2':
          this.brush.mode = 'paint';
          this.notifyUi();
          break;
        case '3':
          this.brush.mode = 'coat';
          this.notifyUi();
          break;
        case '4':
          this.brush.mode = 'effects';
          this.notifyUi();
          break;
        case '5':
          this.brush.mode = 'assembly';
          this.notifyUi();
          break;
        case ' ':
          e.preventDefault();
          this.guides.pauseEffects = !this.guides.pauseEffects;
          this.notifyUi();
          break;
        case 'x':
        case 'X':
          this.brush.op = this.brush.op === 'add' ? 'sub' : 'add';
          this.notifyUi();
          break;
        case '[':
          this.brush.radius = Math.max(0.08, +(this.brush.radius * 0.88).toFixed(2));
          this.syncGhostTransforms();
          this.onUiSyncCallback?.();
          break;
        case ']':
          this.brush.radius = Math.min(2.2, +(this.brush.radius * 1.14).toFixed(2));
          this.syncGhostTransforms();
          this.onUiSyncCallback?.();
          break;
        case 'm':
        case 'M':
          this.guides.mirrorX = !this.guides.mirrorX;
          this.notifyUi();
          break;
        case 'k':
        case 'K':
          this.guides.kaleidoscope = !this.guides.kaleidoscope;
          this.notifyUi();
          break;
        case 's':
        case 'S':
          this.guides.surfaceSnap = !this.guides.surfaceSnap;
          this.notifyUi();
          break;
        case 'g':
        case 'G':
          this.guides.showGrid = !this.guides.showGrid;
          this.notifyUi();
          break;
      }
    });

    window.addEventListener('keyup', (e: KeyboardEvent) => {
      this.puppet.handleKeyUp(e);
    });

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
    resizeObserver.observe(this.container);
  }

  private animate = (): void => {
    requestAnimationFrame(this.animate);

    const dt = this.clock.getDelta();
    if (!this.guides.pauseEffects || this.puppet.isPossessed) {
      this.effectClock += dt;
    }

    if (this.brush.mixerSpin && !this.puppet.isPossessed) {
      this.mixerAngle = (this.mixerAngle + dt * 1.85) % (Math.PI * 2);
      this.onMixerTickCallback?.(this.mixerAngle);
    }

    if (this.puppet.isPossessed) {
      this.puppet.update(dt, this.evaluateWorldDistance, this.camera);
      this.splats.updateDynamicTail(
        (buf, start, max) => this.puppet.writePuppetSplatsToBuffer(buf, start, max),
        true
      );
    } else {
      this.controls.update();
    }

    this.fpsFrames++;
    this.fpsAccum += dt;
    if (this.fpsAccum >= 0.35) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsFrames = 0;
      this.fpsAccum = 0;

      const counts = this.splats.getCounts();
      this.onStatsCallback?.({
        totalSplats: counts.total,
        sculptSplats: counts.sculpt,
        paintSplats: counts.paint,
        cloneSplats: counts.clones,
        maxSplats: MAX_SPLATS,
        sculptCount: this.sdf.getPrimitives().length,
        strokeCount: this.paintStrokes.length + (this.activePaintStroke ? 1 : 0),
        cloneCount: this.assembly.getClones().length,
        uniqueBlueprintsUsed: this.assembly.getUniqueBlueprintCountUsed(),
        activeBricks: this.sdf.getActiveBrickCount(),
        fps: this.currentFps,
        sortMs: this.splats.lastSortMs,
        isPlaying: this.puppet.isPossessed,
      });
    }

    this.splats.update(this.camera, this.effectClock);
    this.renderer.render(this.scene, this.camera);
  };
}
