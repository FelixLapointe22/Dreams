import * as THREE from 'three';
import { dot, stroke } from '../catalog/marks';
import { scenePrimitive } from '../catalog/primitives';
import type { DreamsEditorController } from '../editor/editorController';
import { SdfEngine } from '../sdf/sdfEngine';
import { HybridSplatRenderer } from '../splats/splatRenderer';
import { byId } from './controls';

const width = 384, height = 164;

/** Render the actual two brush paths into a small target in the editor's
 * context. Keep at most one readback in flight, even on a continuous drag. */
class Sampler {
  readonly sphere = new SdfEngine();
  readonly splats = new HybridSplatRenderer(4096);
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(31, width / height, .1, 8);
  readonly target = new THREE.WebGLRenderTarget(width, height, {
    colorSpace: THREE.SRGBColorSpace, depthBuffer: false,
  });
  readonly pixels = new Uint8Array(width * height * 4);

  constructor() {
    this.camera.position.z = 2.6;
    this.camera.updateMatrixWorld();
    this.scene.background = new THREE.Color('#101725');
    this.scene.add(this.splats.mesh);
    this.splats.setStudioLighting(true);
  }

  read({ brush, renderer }: DreamsEditorController) {
    const { colorHex, profile, roughness, waxMetal, glow, ruffle, looseness } = brush;
    const material = { profile, roughness, waxMetal, glow, ruffle, looseness, recipe: { ...brush.recipe } };
    const pigment = new THREE.Color(colorHex).toArray() as THREE.Vector3Tuple;
    this.sphere.setPrimitives([scenePrimitive('sphere', 'sphere', 'add',
      [-.9,0,0], [.54,.54,.54], pigment, material)], .84);
    const ribbon = stroke('ribbon', { ...material, anisotropy: 1.25 });
    for (let i = 0; i <= 22; i++) {
      const t = i / 22, a = t * 5.2 - 1.3;
      dot(ribbon, [.02 + t * 1.33, .21 * Math.sin(a), 0], .09 + .14 * Math.sin(t * Math.PI),
        colorHex, [0,0,1], [1,.82 * Math.cos(a),0]);
    }
    this.splats.syncSplats(this.sphere.getBrickChunks(), [ribbon], null);
    this.splats.update(this.camera, 0);
    const before = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(this.target);
      renderer.render(this.scene, this.camera);
      return renderer.readRenderTargetPixelsAsync(this.target, 0, 0, width, height, this.pixels);
    } finally {
      renderer.setRenderTarget(before);
    }
  }

  dispose() {
    this.target.dispose();
    this.splats.dispose();
  }
}

export function materialPreview(editor: DreamsEditorController) {
  const panel = byId('section-style-flecks', 'details');
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Matière éclairée sur une boule sculptée et un ruban peint');
  canvas.id = 'recipe-preview';
  const { signal } = editor;
  let sampler: Sampler | undefined;
  let frame = 0, busy = false, dirty = false, visible = false, failed = false;
  const release = () => {
    if (busy) return;
    sampler?.dispose();
    sampler = undefined;
  };
  const draw = async () => {
    frame = 0;
    if (!visible || busy || signal.aborted || failed) return;
    dirty = false;
    busy = true;
    try {
      sampler ??= new Sampler();
      await sampler.read(editor);
      if (visible && !dirty && !signal.aborted) {
        const data = new Uint8ClampedArray(sampler.pixels.buffer);
        canvas.getContext('2d')!.putImageData(new ImageData(data,width,height),0,0);
      }
    } catch {
      failed = canvas.hidden = true;
      if (!signal.aborted) editor.hint('Aperçu de la matière indisponible');
    } finally {
      busy = false;
      if (!visible || failed || signal.aborted) release();
      else if (dirty) update();
    }
  };
  const update = () => {
    dirty = true;
    if (visible && !frame && !busy) frame = requestAnimationFrame(draw);
  };
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) update();
    else release();
  });
  observer.observe(canvas);
  editor.renderer.domElement.addEventListener('webglcontextlost', release, { signal });
  editor.renderer.domElement.addEventListener('webglcontextrestored', update, { signal });
  panel.addEventListener('input', update, { signal });
  panel.addEventListener('change', update, { signal });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    release();
  }, { once: true });
  return { canvas, update };
}
