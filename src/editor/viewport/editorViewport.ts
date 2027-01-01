import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { GalleryView, Point3 } from '../../types.ts';
import type { BrushPoint } from '../tools/brushGeometry.ts';
import { gridLabel } from '../tools/placementGrid.ts';
import type { FinishLighting } from '../../splats/splatRenderer.ts';
import type { SceneProject } from '../sceneProject.ts';
import { EditorCursor, type CursorDrag } from './editorCursor.ts';
import { EditorGuides } from './editorGuides.ts';
import { drawingRatio } from './resolution.ts';
import { selectionFrame } from './selectionFrame.ts';

const ORBIT_LIMIT = 36;
const FAR = 160;
let thumbnailType: string | undefined;
interface OrbitView {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov?: number;
  focus?: GalleryView['focus'];
  limit: number;
  far: number;
}

export class EditorViewport {
  private readonly project: SceneProject;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(46, 1, 0.08, FAR);
  readonly renderer: THREE.WebGLRenderer;
  readonly controls: OrbitControls;
  readonly cursor: EditorCursor;
  readonly overlays: EditorGuides;
  anchor: BrushPoint | null = null;
  pressure = 1;
  strokeFrame?: THREE.Quaternion;
  focus?: GalleryView['focus'];
  private savedLens?: Pick<GalleryView,'fov'|'focus'>;
  private readonly savedPosition = new THREE.Vector3();
  private readonly savedTarget = new THREE.Vector3();
  private readonly previous: OrbitView[] = [];
  private readonly resizeObserver: ResizeObserver;
  private width = 1;
  private height = 1;
  private splatCount = 0;
  private coverage = 0;
  private previewVisible = false;
  private readonly marker = document.getElementById('grid-point')!;
  private readonly projected = new THREE.Vector3();
  private readonly lastAim = new THREE.Vector2();

  /** Seed Three's pixel-store cache on a fresh context. Otherwise the
   * first partial atlas upload calls getParameter while a dense frame
   * is in flight and the pen waits for the entire GPU queue. */
  prepareBrush(): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    for (const key of [gl.UNPACK_ROW_LENGTH, gl.UNPACK_IMAGE_HEIGHT, gl.UNPACK_SKIP_PIXELS,
      gl.UNPACK_SKIP_ROWS, gl.UNPACK_SKIP_IMAGES]) this.renderer.state.pixelStorei(key, 0);

    // compileAsync alone defers the first shader status and uniform
    // queries. Warm the shared cursor material behind the camera, before
    // loading the scene, so this draw cannot cover any pixels.
    const cursor = this.overlays.footprint.clone();
    cursor.frustumCulled = false;
    cursor.position.copy(this.camera.position);
    cursor.quaternion.copy(this.camera.quaternion);
    cursor.translateZ(1);
    this.renderer.render(cursor, this.camera);
  }

  constructor(container: HTMLElement, project: SceneProject, lighting: FinishLighting) {
    this.project = project;
    this.renderer = new THREE.WebGLRenderer({
      // The splat shader smooths its own edges. Multisampling all overlapping
      // transparent quads is particularly expensive on tile-based GPUs.
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.tabIndex = 0;
    this.renderer.domElement.setAttribute('aria-label', 'Scène 3D');
    container.appendChild(this.renderer.domElement);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.8;
    this.controls.maxDistance = ORBIT_LIMIT;
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.PAN,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    this.cursor = new EditorCursor(project);
    this.overlays = new EditorGuides(project.brush, project.guides, lighting);
    this.scene.add(this.overlays.root);
    this.prepareBrush();
    void this.renderer.compileAsync(this.overlays.sculpt, this.camera, this.scene);

    const resize = () => {
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      this.camera.aspect = width / height;
      this.camera.zoom = Math.min(1, this.camera.aspect / 1.25);
      this.camera.updateProjectionMatrix();
      this.width = width;
      this.height = height;
      this.updateResolution(this.splatCount, this.coverage, true);
    };
    this.resizeObserver = new ResizeObserver(resize);
    this.resizeObserver.observe(container);
    resize();
    this.resetCamera();
  }

  updateResolution(count: number, coverage: number, resize = false): void {
    this.coverage = coverage;
    this.splatCount = count;
    const { width, height, renderer } = this;
    const current = renderer.getPixelRatio();
    const ratio = drawingRatio(width, height, window.devicePixelRatio, count, coverage, resize ? 0 : current);
    if (!resize && ratio === current) return;
    renderer.setDrawingBufferSize(width, height, ratio);
    this.overlays.footprint.material.uniforms.ratio.value = ratio;
  }

  /** Remove the rest of a damped orbit before starting a stroke. */
  stopOrbit(): void {
    const { controls, camera } = this;
    const position = camera.position.clone();
    const target = controls.target.clone();
    controls.enableDamping = false;
    controls.update();
    camera.position.copy(position);
    controls.target.copy(target);
    controls.update();
    camera.updateMatrixWorld();
    controls.enableDamping = true;
  }

  get opening() {
    const { plans, opening } = this.project.visuals;
    return plans?.find(p => p.id === opening);
  }

  currentView(): GalleryView {
    const { camera, controls, focus } = this;
    return { position: camera.position.toArray(), target: controls.target.toArray(), far: camera.far,
      fov: camera.fov, focus: focus && { ...focus } };
  }

  setLens(fov = 46, focus?: GalleryView['focus']) {
    this.focus = focus && { ...focus };
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    this.reaim();
  }

  recall(view: GalleryView, remember = true): void {
    const { camera, controls, previous } = this;
    const position = new THREE.Vector3(...view.position), target = new THREE.Vector3(...view.target);
    if (remember) {
      if (camera.position.distanceToSquared(position) < 1e-12 && controls.target.distanceToSquared(target) < 1e-12 &&
        camera.far === view.far && camera.fov === (view.fov ?? 46) &&
        JSON.stringify(this.focus) === JSON.stringify(view.focus)) return;
      if (previous.length >= 8) previous.shift();
      previous.push({ position: camera.position.clone(), target: controls.target.clone(),
        limit: controls.maxDistance, far: camera.far, fov: camera.fov, focus: this.focus });
    }
    this.setOrbit({ position, target, limit: Math.max(ORBIT_LIMIT, position.distanceTo(target)),
      far: view.far, fov: view.fov, focus: view.focus });
  }

  resetCamera(view: GalleryView | undefined = this.project.initialView): void {
    this.previous.length = 0;
    if (this.opening) return this.recall(this.opening, false);
    // Older projects have no view. Ignore an invalid bookmark independently
    // of the scene itself, so a user can always open it and recenter.
    const valid = (p: Point3) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
    if (view && valid(view.position) && valid(view.target) && Number.isFinite(view.far)) {
      const position = new THREE.Vector3(...view.position), target = new THREE.Vector3(...view.target);
      const distance = position.distanceTo(target);
      if (distance >= this.controls.minDistance && distance < view.far) {
        this.setOrbit({ position, target, limit: Math.max(ORBIT_LIMIT, distance), far: Math.max(FAR, view.far),
          fov: typeof view.fov === 'number' && view.fov >= 20 && view.fov <= 90 ? view.fov : 46,
          focus: view.focus && typeof view.focus.enabled === 'boolean' && Number.isFinite(view.focus.distance) &&
            view.focus.distance >= .1 && view.focus.distance <= view.far - .01 && Number.isFinite(view.focus.blur) &&
            view.focus.blur >= 0 && view.focus.blur <= 1 ? view.focus : undefined });
        return;
      }
    }
    // Standard framing for an empty studio or a project without a home view.
    this.setOrbit({ position: new THREE.Vector3(7.2, 3.96, 7.96), target: new THREE.Vector3(0, 0, .46),
      limit: ORBIT_LIMIT, far: FAR });
  }

  private setOrbit({ position, target, limit, far, fov = 46, focus }: OrbitView): void {
    this.stopOrbit();
    this.controls.maxDistance = limit;
    this.camera.far = far;
    this.camera.fov = fov;
    this.focus = focus && { ...focus };
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(position);
    this.controls.target.copy(target);
    this.controls.update();
    this.camera.updateMatrixWorld();
    this.cursor.inside = false;
    this.syncPreview();
  }

  get canReturn(): boolean { return this.previous.length > 0; }

  frameSelection(bounds: THREE.Box3): void {
    if (bounds.isEmpty()) return;
    const { camera, controls, previous } = this;
    const frame = selectionFrame(bounds, camera, controls.minDistance);
    if (controls.target.distanceToSquared(frame.target) < 1e-10 &&
        camera.position.distanceToSquared(frame.position) < 1e-10) return;
    if (previous.length >= 8) previous.shift();
    previous.push({ position: camera.position.clone(), target: controls.target.clone(),
      limit: controls.maxDistance, far: camera.far, fov: camera.fov, focus: this.focus });
    this.setOrbit({ ...frame, fov: camera.fov, focus: this.focus, limit: Math.max(ORBIT_LIMIT, frame.distance), far: Math.max(FAR, frame.far) });
  }

  returnToView(): void {
    const previous = this.previous.pop();
    if (previous) this.setOrbit(previous);
  }

  frameSpawn(point: THREE.Vector3): void {
    this.stopOrbit();
    const direction = this.camera.getWorldDirection(new THREE.Vector3());
    this.controls.target.copy(point).y += .42;
    this.camera.position.copy(this.controls.target).addScaledVector(direction, -4.5);
    this.controls.update();
    this.camera.updateMatrixWorld();
  }

  /** Re-anchor the orbit along the final line of sight, keeping the lens still. */
  finishFlight(): void {
    const { camera, controls } = this;
    const direction = camera.getWorldDirection(new THREE.Vector3());
    const focus = this.cursor.solidHit(new THREE.Ray(camera.position, direction), controls.maxDistance);
    const distance = focus ? camera.position.distanceTo(focus) : 5;
    controls.target.copy(camera.position).addScaledVector(direction,
      THREE.MathUtils.clamp(distance, controls.minDistance, controls.maxDistance));
    controls.enabled = true;
    controls.update();
    camera.updateMatrixWorld();
  }

  setPlaying(playing: boolean): void {
    this.controls.enabled = !playing;
    this.overlays.root.visible = !playing;
    this.cursor.inside = false;
    this.syncPreview();
    if (playing) {
      // Damping left over would resume on return and shift the restored view.
      this.stopOrbit();
      this.savedPosition.copy(this.camera.position);
      this.savedTarget.copy(this.controls.target);
      this.savedLens = { fov: this.camera.fov, focus: this.focus };
      this.setLens();
    } else {
      this.camera.position.copy(this.savedPosition);
      this.controls.target.copy(this.savedTarget);
      this.setLens(this.savedLens?.fov, this.savedLens?.focus);
      this.controls.update();
    }
  }

  aim(x: number, y: number, drag?: CursorDrag, placingScan = false): void {
    this.lastAim.set(x, y);
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.cursor.update(x, y, rect, this.camera, this.controls.target, drag, placingScan);
    this.syncPreview();
  }

  reaim(): void {
    if (this.cursor.inside && !this.anchor) this.aim(this.lastAim.x, this.lastAim.y);
  }

  syncPreview(): void {
    const { brush, interaction, guides } = this.project;
    const detail = brush.mode === 'sculpt' && brush.detailLevel !== undefined;
    const needsSurface = detail || brush.mode === 'sculpt' && brush.op === 'sub' || brush.mode === 'paint' && guides.surfaceSnap;
    const valid = (!needsSurface || this.cursor.onSurface) && !(detail && this.cursor.onClone) &&
      !(brush.mode === 'assembly' && brush.assembly.subTool === 'select') &&
      !(brush.mode === 'coat' && brush.zone.active && (!this.cursor.onSurface || this.cursor.zoneHit?.blocked)) &&
      !(brush.mode === 'coat' && !brush.zone.active && (this.cursor.onClone
        ? !brush.coatChannels.applyTint : !Object.values(brush.coatChannels).some(Boolean)));
    this.previewVisible = !!this.anchor || this.cursor.inside && interaction.showCursor && valid;
    this.overlays.positionAt(this.anchor ?? this.cursor, this.previewVisible, this.pressure, this.strokeFrame);
  }

  /** CSS pixels keep a snapped pivot legible even with a very fine stamp.
   * Parked placements track the orbit until confirmation. */
  syncGridPoint(pivot?: THREE.Vector3): void {
    const { marker, cursor, anchor } = this;
    const { guides, brush } = this.project;
    const stamp = brush.mode === 'assembly' && brush.assembly.subTool === 'stamp' ||
      brush.mode === 'sculpt' && brush.detailLevel === undefined && brush.application === 'stamp';
    const placement = anchor ?? cursor;
    const step = pivot ? guides.gridStep : stamp && this.previewVisible && placement.snapStep;
    if (!step || !guides.snapToGrid || !this.overlays.root.visible) {
      if (!marker.hidden) marker.hidden = true;
      return;
    }
    const { x, y, z } = this.projected.copy(pivot ?? placement.position).project(this.camera);
    const hidden = Math.abs(z) > 1 || Math.abs(x) > 1 || Math.abs(y) > 1;
    if (marker.hidden !== hidden) marker.hidden = hidden;
    if (hidden) return;
    const label = gridLabel(step);
    if (marker.textContent !== label) marker.textContent = label;
    marker.style.transform = `translate(${(1 + x) * this.width / 2}px, ${(1 - y) * this.height / 2}px)`;
  }

  captureThumbnail(logicView: THREE.Object3D, draw: () => void): Promise<Blob> {
    const canvas = document.createElement('canvas');
    // An unsupported WebP request silently produces a much larger PNG
    // in WebKit. Probe a blank canvas once, before copying the GPU frame.
    if (!thumbnailType) {
      canvas.width = canvas.height = 1;
      thumbnailType = canvas.toDataURL('image/webp').startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
    }
    // A 320-point gallery card at 2×.
    canvas.width = 640;
    canvas.height = 400;
    const ctx = canvas.getContext('2d')!;
    const source = this.renderer.domElement;
    const hidden = [this.overlays.root, logicView];
    const visibility = hidden.map(obj => obj.visible);
    try {
      hidden.forEach(obj => obj.visible = false);
      // Read immediately after rendering, even when preserveDrawingBuffer is disabled.
      draw();
      const scale = Math.max(canvas.width / source.width, canvas.height / source.height);
      const w = source.width * scale, h = source.height * scale;
      ctx.drawImage(source, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    } finally {
      hidden.forEach((obj, i) => obj.visible = visibility[i]);
    }
    return new Promise((resolve, reject) => canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('Capture de la vignette impossible.'));
    }, thumbnailType, 0.87));
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.overlays.sculpt.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
