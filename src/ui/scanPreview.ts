import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { ScanAsset } from '../io/scanCollision';
import { SplatAtlas } from '../splats/splatAtlas';
import { SPLAT_STRIDE } from '../splats/layout';
import { createSplatMaterial } from '../splats/splatRenderer';
import { byId } from './controls';

/** An on-demand view of the worker's actual splats with the editor shader.
 * No live scene objects, camera or history are changed while comparing sizes. */
export function scanPreview(signal: AbortSignal) {
  const canvas = byId('scan-preview', 'canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
  const camera = new THREE.PerspectiveCamera(40);
  const controls = new OrbitControls(camera, canvas);
  const direction = new THREE.Vector3();
  const scene = new THREE.Scene();
  let atlas: SplatAtlas | undefined;
  let mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> | undefined;
  let frame = 0, count = 0, radius = 0;

  function draw(): void {
    frame = 0;
    if (!mesh || !atlas) return;
    mesh.material.uniforms.uCameraPos.value.copy(camera.position);
    atlas.update(camera.getWorldDirection(direction), [{ start: 0, count }]);
    renderer.render(scene, camera);
  }

  function requestDraw(): void {
    if (!frame && mesh) frame = requestAnimationFrame(draw);
  }

  function reset(): void {
    if (!radius) return;
    const halfAngle = Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.min(1, camera.aspect));
    controls.target.set(0, 0, 0);
    camera.position.set(-.45, .2, 1).setLength(radius / Math.sin(halfAngle));
    controls.update();
    requestDraw();
  }

  function resize(): void {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const scale = Math.min(devicePixelRatio, 2, 1024 / Math.max(w, h));
    renderer.setSize(Math.round(w * scale), Math.round(h * scale), false);
    camera.setViewOffset(w, h, 0, 19, w, h);
    requestDraw();
  }

  function clear(): void {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    atlas?.dispose();
    atlas = undefined;
    if (mesh) {
      scene.remove(mesh);
      mesh.material.dispose();
      mesh = undefined;
    }
    renderer.renderLists.dispose();
  }

  function display(asset: ScanAsset): void {
    clear();
    count = asset.data.length / SPLAT_STRIDE;
    atlas = new SplatAtlas(count, asset.data.buffer);
    atlas.changed(0, count);
    const material = createSplatMaterial(atlas.texture);
    material.uniforms.uFogDensity.value = 0;
    material.uniforms.uSunColor.value.set('#fff4e5');
    material.uniforms.uSkyColor.value.set('#e0e7ff');
    material.uniforms.uGroundColor.value.set('#a096a9');
    material.uniforms.uSunDir.value.set(-.42, .76, .52).normalize();
    mesh = new THREE.Mesh(atlas.geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    // Keep the same viewing angle and zoom when switching resolutions.
    const previous = radius;
    radius = asset.radius;
    camera.near = radius * .002;
    camera.far = radius * 25;
    controls.minDistance = radius * .25;
    controls.maxDistance = radius * 12;
    resize();
    if (!previous) reset();
    else controls.update();
    if (frame) cancelAnimationFrame(frame);
    draw();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  controls.addEventListener('change', requestDraw);
  byId('scan-reset').addEventListener('click', reset, { signal });
  byId('scan-in').addEventListener('click', () => { controls.dollyIn(.75); controls.update(); }, { signal });
  byId('scan-out').addEventListener('click', () => { controls.dollyOut(.75); controls.update(); }, { signal });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    controls.dispose();
    clear();
    renderer.clear();
    renderer.dispose();
  }, { once: true });
  return { display, clear };
}
