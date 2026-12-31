import * as THREE from 'three';
import { floorReflectionMaterial, type GroundRenderer } from './groundRenderer.ts';
import { REFLECTION_COMPOSITE, REFLECTION_FRAGMENT, REFLECTION_VERTEX } from './shaders/reflections.ts';
import { FRAGMENT_SHADER, VERTEX_SHADER } from './shaders/splat.ts';

/** One shared depth/normal pass for all receivers. The colour pass still
 * blends translucent splats directly into the sRGB drawing buffer. */
export class ScreenSpaceReflections {
  private readonly size = new THREE.Vector2();
  private readonly surface = new THREE.WebGLRenderTarget(1, 1, {
    depthTexture: new THREE.DepthTexture(1, 1),
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
  });
  private readonly reflected = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  private readonly splatMaterial: THREE.ShaderMaterial;
  private readonly floorMaterial = floorReflectionMaterial();
  private readonly uniforms = {
    uFrame: { value: new THREE.FramebufferTexture(1, 1) },
    uSurface: { value: this.surface.texture },
    uDepth: { value: this.surface.depthTexture },
    uProjection: { value: new THREE.Matrix4() },
  };
  private readonly trace = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: this.uniforms, vertexShader: REFLECTION_VERTEX, fragmentShader: REFLECTION_FRAGMENT,
    depthTest: false, depthWrite: false,
  }));
  private readonly composite = new THREE.Mesh(this.trace.geometry, new THREE.ShaderMaterial({
    uniforms: { uSurface: this.uniforms.uSurface, uReflected: { value: this.reflected.texture } },
    vertexShader: REFLECTION_VERTEX, fragmentShader: REFLECTION_COMPOSITE,
    transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
  }));

  constructor(splats: THREE.Mesh, uniforms: THREE.ShaderMaterial['uniforms'], floors: GroundRenderer,
    player: THREE.Group) {
    this.splatMaterial = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER, fragmentShader: FRAGMENT_SHADER, uniforms,
      defines: { REFLECTION_PASS: 1 },
    });
    // Copy the current frame after the sorted splats, before the handles
    // and logic overlays. A miss leaves the existing finish untouched.
    this.composite.renderOrder = splats.renderOrder + .5;
    this.trace.frustumCulled = this.composite.frustumCulled = false;
    this.composite.onBeforeRender = (renderer, _scene, camera) =>
      this.render(renderer, camera, splats, floors.occluders, player);
    splats.add(this.composite);
  }

  private render(renderer: THREE.WebGLRenderer, camera: THREE.Camera, splats: THREE.Mesh,
    floor: THREE.InstancedMesh | undefined, player: THREE.Group): void {
    const { x, y } = renderer.getDrawingBufferSize(this.size);
    const frame = this.uniforms.uFrame;
    if (frame.value.image.width !== x || frame.value.image.height !== y) {
      frame.value.dispose();
      frame.value = new THREE.FramebufferTexture(x, y);
      frame.value.minFilter = frame.value.magFilter = THREE.LinearFilter;
      // Bound the extra depth and normal storage on high-density screens.
      const scale = Math.min(1, Math.sqrt(1_500_000 / (x * y)));
      this.surface.setSize(Math.max(1, Math.round(x * scale)), Math.max(1, Math.round(y * scale)));
      this.reflected.setSize(Math.ceil(this.surface.width / 2), Math.ceil(this.surface.height / 2));
    }
    renderer.copyFramebufferToTexture(frame.value);
    this.uniforms.uProjection.value.copy(camera.projectionMatrix);
    const previous = renderer.getRenderTarget(), auto = renderer.autoClear;
    const material = splats.material, ground = floor?.material;
    try {
      renderer.setRenderTarget(this.surface);
      renderer.autoClear = false;
      renderer.clear();
      if (floor) {
        floor.material = this.floorMaterial;
        renderer.render(floor, camera);
      }
      // The opaque puppet already writes depth and alpha 1 (non-receiver).
      if (player.visible) renderer.render(player, camera);
      this.composite.visible = false;
      splats.material = this.splatMaterial;
      renderer.render(splats, camera);
      renderer.setRenderTarget(this.reflected);
      renderer.render(this.trace, camera);
    } finally {
      splats.material = material;
      if (floor && ground) floor.material = ground;
      this.composite.visible = true;
      renderer.autoClear = auto;
      renderer.setRenderTarget(previous);
    }
  }

  dispose(): void {
    this.composite.removeFromParent();
    this.composite.geometry.dispose();
    this.composite.material.dispose();
    this.trace.material.dispose();
    this.uniforms.uFrame.value.dispose();
    this.surface.dispose();
    this.reflected.dispose();
    this.splatMaterial.dispose();
    this.floorMaterial.dispose();
  }
}
