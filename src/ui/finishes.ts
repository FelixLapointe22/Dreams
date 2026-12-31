import * as THREE from 'three';
import type { DreamsEditorController } from '../editor/editorController';
import { LOCAL_LIGHTS } from '../splats/shaders/lights';
import { FINISH_GLSL } from '../splats/shaders/finish';
import { byId } from './controls';

/** Draw one smooth reference sphere in the editor's own WebGL context.
 * Same lights, pigment and shader as the scene, without its fog or texture.
 * No readback while sculpting. Keep at most one outstanding GPU request. */
export function bindFinishes(editor: DreamsEditorController): () => void {
  const { renderer, brush, camera, signal } = editor;
  const sheet = byId('studio-sidebar');
  const section = byId('section-coat-material', 'details');
  const canvas = byId('finish-live', 'canvas');
  const ctx = canvas.getContext('2d')!;
  const size = canvas.width;
  const image = ctx.createImageData(size, size);
  const bytes = new Uint8Array(image.data.buffer);
  const target = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false });
  const pigment = new THREE.Color();
  const settings = new THREE.Vector3();
  const basis = new THREE.Matrix3();
  const rotation = new THREE.Matrix4();
  const sphere = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { ...editor.splats.finishLighting, reference: { value: editor.controls.target },
       pigment: { value: pigment }, settings: { value: settings }, basis: { value: basis } },
    vertexShader: `
      varying vec2 xy;
      void main() {
        // readPixels and ImageData start on opposite edges.
        xy = vec2(position.x, -position.y);
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      ${FINISH_GLSL}
      ${LOCAL_LIGHTS}
      uniform vec3 reference;
      uniform vec3 pigment, settings;
      uniform mat3 basis;
      varying vec2 xy;
      void main() {
        float r2 = dot(xy, xy);
        vec3 n = basis * vec3(xy, sqrt(max(0.0, 1.0 - r2)));
        vec3 color = litFinish(pigment, n, basis[2], settings,
          sampleLights(reference + n * 0.3, n, basis[2], pigment, settings, uSunDir));
        gl_FragColor = sRGBTransferOETF(vec4(color, 1.0 - smoothstep(0.975, 1.0, r2)));
      }
    `,
  }));
  sphere.frustumCulled = false;

  let yaw = 0;
  let frame = 0, reading = false, pending = false;
  const visible = () => !signal.aborted && !sheet.hidden && !section.hidden && section.open;
  function draw(): void {
    if (!visible() || frame) return;
    if (reading) pending = true;
    else frame = requestAnimationFrame(render);
  }

  async function render(): Promise<void> {
    frame = 0;
    if (!visible()) return;
    pigment.set(brush.colorHex);
    settings.set(brush.waxMetal, brush.roughness, brush.glow);
    basis.setFromMatrix4(rotation.makeRotationY(yaw).multiply(camera.matrixWorld));
    const previous = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      renderer.render(sphere, camera);
    } finally {
      renderer.setRenderTarget(previous);
    }
    reading = true;
    try {
      await renderer.readRenderTargetPixelsAsync(target, 0, 0, size, size, bytes);
    } catch {
      if (visible() && !renderer.getContext().isContextLost()) {
        renderer.readRenderTargetPixels(target, 0, 0, size, size, bytes);
      }
    } finally {
      reading = false;
      if (visible()) ctx.putImageData(image, 0, 0);
      if (pending) {
        pending = false;
        draw();
      }
    }
  }

  // Orbit just the sample. This gesture never moves or edits the project.
  let lastX = 0;
  canvas.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    lastX = event.clientX;
    canvas.setPointerCapture(event.pointerId);
  };
  canvas.onpointermove = event => {
    if (!canvas.hasPointerCapture(event.pointerId)) return;
    yaw += (lastX - event.clientX) * Math.PI / canvas.clientWidth;
    lastX = event.clientX;
    draw();
  };
  canvas.onkeydown = event => {
    if (event.key === 'Home') yaw = 0;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') yaw += (event.key === 'ArrowLeft' ? 1 : -1) * Math.PI / 12;
    else return;
    event.preventDefault();
    draw();
  };
  section.ontoggle = () => {
    yaw = 0;
    if (!visible()) return;
    if (!section.classList.contains('inline-section')) section.scrollIntoView({ block: 'nearest' });
    draw();
  };
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame);
    target.dispose();
    sphere.geometry.dispose();
    sphere.material.dispose();
  }, { once: true });
  return draw;
}
