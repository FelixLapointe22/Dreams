import * as THREE from 'three';
import type { AssemblySystem } from '../editor/assemblySystem.ts';
import { INDEX_BITS, SPLAT_STRIDE } from './layout.ts';
import { DEPTH_FRAGMENT, DEPTH_VERTEX } from './shaders/lights.ts';
import type { SplatAtlas } from './splatAtlas.ts';
import type { SplatRanges } from './splatRanges.ts';

export const SHADOW_SIZE = 512;
export type Casters = Pick<AssemblySystem, 'getClones' | 'splatCost'>;

/** Shadow rendering shares the live GPU texture. The additional index is
 * unsorted and excludes the avatar, guides and non-casting instances. */
export class ShadowAtlas {
  private readonly camera = new THREE.OrthographicCamera();
  private readonly target: THREE.WebGLRenderTarget;
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private indices?: THREE.InstancedBufferAttribute;
  private readonly uniforms = {
    uSplats: { value: null as THREE.DataTexture | null },
    uMotion: { value: [] as THREE.Matrix4[] },
    uProjection: { value: new THREE.Matrix4() },
    uOrigin: { value: new THREE.Vector4() },
    uAxis: { value: new THREE.Vector3() },
    uRight: { value: new THREE.Vector3() },
    uCone: { value: 0 },
    uSide: { value: 1 },
  };
  private readonly mesh = new THREE.Mesh(this.geometry, new THREE.ShaderMaterial({
    vertexShader: DEPTH_VERTEX, fragmentShader: DEPTH_FRAGMENT,
    uniforms: this.uniforms, side: THREE.DoubleSide, colorWrite: false,
    depthTest: true, depthWrite: true, blending: THREE.NoBlending,
  }));
  private readonly center = new THREE.Vector3();
  private radius = 1;
  readonly grid: number;
  readonly depth: THREE.DepthTexture;

  constructor(grid: number) {
    this.grid = grid;
    const size = grid * SHADOW_SIZE;
    this.depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    this.depth.compareFunction = THREE.LessEqualCompare;
    this.depth.magFilter = this.depth.minFilter = THREE.LinearFilter;
    this.target = new THREE.WebGLRenderTarget(size, size, {
      format: THREE.RedFormat, depthTexture: this.depth, generateMipmaps: false,
    });
    this.target.scissorTest = true;
    const quad = new THREE.PlaneGeometry(2, 2);
    this.geometry.setAttribute('position', quad.attributes.position);
    this.geometry.index = quad.index;
    this.mesh.frustumCulled = false;
    this.mesh.name = 'Ombres';
  }

  /** The physical sculpt layer may contain holes. Never iterate over the
   * allocated capacity or Studio's unsaved stamp preview. */
  pack(splats: SplatAtlas, ranges: SplatRanges, assembly: Casters): void {
    this.uniforms.uSplats.value = splats.texture;
    this.uniforms.uMotion.value = ranges.matrices;
    if (!this.indices || this.indices.count < ranges.sceneCount) {
      if (this.indices) this.geometry.dispose();
      const capacity = Math.max(1024, THREE.MathUtils.ceilPowerOfTwo(ranges.sceneCount));
      this.indices = new THREE.InstancedBufferAttribute(new Uint32Array(capacity), 1);
      this.indices.setUsage(THREE.DynamicDrawUsage);
      this.geometry.setAttribute('aIndex', this.indices);
    }
    const index = this.indices.array;
    let count = 0;
    function include(start: number, size: number, flag = 0) {
      for (let i = start, end = start + size; i < end; i++) index[count++] = i | flag;
    }
    for (const run of ranges.drawOrder) {
      if (run === ranges.clones) break;
      include(run.start, run.count);
    }
    const slots = new Map(ranges.posed.filter(run => run.slot).map(run => [run.start, run.slot! << INDEX_BITS]));
    let start = ranges.clones.start;
    const end = start + ranges.clones.count;
    for (const clone of assembly.getClones()) {
      if (start >= end) break;
      const size = Math.min(end - start, assembly.splatCost(clone.blueprintId, clone.decorated));
      if (clone.castShadow !== false) include(start, size, slots.get(start));
      start += size;
    }
    this.geometry.instanceCount = count;
    this.indices.clearUpdateRanges();
    if (count) this.indices.addUpdateRange(0, count);
    this.indices.needsUpdate = true;
  }

  /** Fit a stable orthographic sun to occupied records, independent of
   * camera orbit. A non-caster still receives shadows. */
  fitSun(splats: SplatAtlas, ranges: SplatRanges): void {
    const data = splats.data;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity;
    let x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (const run of ranges.posed) {
      if (run === ranges.avatar) break;
      const m = run.slot && ranges.matrices[run.slot - 1].elements;
      const end = (run.start + run.count) * SPLAT_STRIDE;
      for (let i = run.start * SPLAT_STRIDE; i < end; i += SPLAT_STRIDE) {
        const a = data[i], b = data[i + 1], c = data[i + 2];
        const x = m ? a*m[0] + b*m[4] + c*m[8] + m[12] : a;
        const y = m ? a*m[1] + b*m[5] + c*m[9] + m[13] : b;
        const z = m ? a*m[2] + b*m[6] + c*m[10] + m[14] : c;
        x0 = Math.min(x0, x); y0 = Math.min(y0, y); z0 = Math.min(z0, z);
        x1 = Math.max(x1, x); y1 = Math.max(y1, y); z1 = Math.max(z1, z);
      }
    }
    this.center.set((x0 + x1) * .5, (y0 + y1) * .5, (z0 + z1) * .5);
    this.radius = .16 + .52 * Math.hypot(x1 - x0, y1 - y0, z1 - z0);
  }

  sun(renderer: THREE.WebGLRenderer, tile: number, direction: THREE.Vector3, matrix: THREE.Matrix4): void {
    const { camera, radius, center } = this;
    camera.left = camera.bottom = -radius;
    camera.right = camera.top = radius;
    camera.near = 0;
    camera.far = 2 * radius;
    camera.position.copy(center).addScaledVector(direction, radius);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.uniforms.uProjection.value.copy(matrix);
    this.uniforms.uOrigin.value.set(0, 0, 0, 0);
    this.draw(renderer, tile);
  }

  lamp(renderer: THREE.WebGLRenderer, tile: number, pos: THREE.Vector4, axis: THREE.Vector4,
    right: THREE.Vector4, cone: number): void {
    const u = this.uniforms;
    u.uOrigin.value.copy(pos);
    u.uAxis.value.set(axis.x, axis.y, axis.z);
    u.uRight.value.set(right.x, right.y, right.z);
    u.uCone.value = cone;
    u.uSide.value = 1;
    this.draw(renderer, tile);
    if (!cone) {
      u.uSide.value = -1;
      this.draw(renderer, tile + 1);
    }
  }

  private draw(renderer: THREE.WebGLRenderer, tile: number): void {
    const x = (tile % this.grid) * SHADOW_SIZE;
    const y = Math.floor(tile / this.grid) * SHADOW_SIZE;
    this.target.viewport.set(x, y, SHADOW_SIZE, SHADOW_SIZE);
    this.target.scissor.copy(this.target.viewport);
    const previous = renderer.getRenderTarget();
    const auto = renderer.autoClear;
    try {
      renderer.setRenderTarget(this.target);
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(this.mesh, this.camera);
    } finally {
      renderer.autoClear = auto;
      renderer.setRenderTarget(previous);
    }
  }

  dispose(): void {
    this.target.dispose();
    this.geometry.dispose();
    this.mesh.material.dispose();
  }
}
