import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { SceneProject } from '../sceneProject.ts';
import { EditorCursor, type CursorDrag } from './editorCursor.ts';
import { EditorGuides } from './editorGuides.ts';
import { drawingRatio } from './resolution.ts';

export class EditorViewport {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(46, 1, 0.08, 160);
  readonly renderer: THREE.WebGLRenderer;
  readonly controls: OrbitControls;
  readonly cursor: EditorCursor;
  readonly overlays: EditorGuides;
  private readonly savedPosition = new THREE.Vector3();
  private readonly savedTarget = new THREE.Vector3();
  private readonly resizeObserver: ResizeObserver;
  private width = 1;
  private height = 1;
  private splatCount = 0;
  private coverage = 0;

  constructor(container: HTMLElement, project: SceneProject) {
    this.renderer = new THREE.WebGLRenderer({
      // The splat shader smooths its own edges. Multisampling all overlapping
      // transparent quads is particularly expensive on tile-based GPUs.
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.8;
    this.controls.maxDistance = 36;
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.PAN,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    this.cursor = new EditorCursor(project);
    this.overlays = new EditorGuides(project.brush, project.guides);
    this.scene.add(this.overlays.root);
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
  }

  resetCamera(): void {
    this.camera.position.set(6.2, 4.65, 7.35);
    this.controls.target.set(-0.46, 0.98, 0.4);
    this.controls.update();
  }

  setPlaying(playing: boolean): void {
    this.controls.enabled = !playing;
    this.overlays.root.visible = !playing;
    this.cursor.inside = false;
    this.syncPreview();
    if (playing) {
      this.savedPosition.copy(this.camera.position);
      this.savedTarget.copy(this.controls.target);
    } else {
      this.camera.position.copy(this.savedPosition);
      this.controls.target.copy(this.savedTarget);
      this.controls.update();
    }
  }

  aim(x: number, y: number, drag?: CursorDrag, placingScan = false): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.cursor.update(x, y, rect, this.camera, this.controls.target, drag, placingScan);
    this.syncPreview();
  }

  syncPreview(): void {
    this.overlays.positionAt(this.cursor, this.cursor.inside);
  }

  captureThumbnail(logicView: THREE.Object3D): Promise<Blob> {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 240;
    const ctx = canvas.getContext('2d')!;
    const source = this.renderer.domElement;
    const hidden = [this.overlays.root, logicView];
    const visibility = hidden.map(obj => obj.visible);
    try {
      hidden.forEach(obj => obj.visible = false);
      // Read immediately after rendering, even when preserveDrawingBuffer is disabled.
      this.renderer.render(this.scene, this.camera);
      const scale = Math.max(canvas.width / source.width, canvas.height / source.height);
      const w = source.width * scale, h = source.height * scale;
      ctx.drawImage(source, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    } finally {
      hidden.forEach((obj, i) => obj.visible = visibility[i]);
    }
    return new Promise((resolve, reject) => canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('Capture de la vignette impossible.'));
    }, 'image/webp', 0.82));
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
