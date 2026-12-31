import * as THREE from 'three';
import { reflectionStrength } from '../types.ts';
import { FLOOR_HEIGHT, FLOOR_RADIUS } from '../catalog/studioFloor.ts';
import { rotationMatrix } from '../editor/instanceRotation.ts';
import { localScale } from '../editor/instanceScale.ts';
import { Field, SPLAT_STRIDE } from './layout.ts';
import { FINISH_GLSL } from './shaders/finish.ts';
import { ISOLATION } from './shaders/isolation.ts';
import { LOCAL_LIGHTS } from './shaders/lights.ts';
import { REFLECTION_SURFACE } from './shaders/reflections.ts';
import { FOG } from './shaders/splat.ts';
import type { SplatRange } from './splatRanges.ts';

const VERTEX = /* glsl */ `
  attribute vec2 aDisplay;
  varying vec3 vWorld, vNormal, vPigment;
  flat varying vec2 vDisplay;
  void main() {
    vec4 world = instanceMatrix * vec4(position, 1.);
    vWorld = world.xyz;
    vNormal = transpose(inverse(mat3(instanceMatrix))) * normal;
    vPigment = instanceColor;
    vDisplay = aDisplay;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uCameraPos;
  varying vec3 vWorld, vNormal, vPigment;
  flat varying vec2 vDisplay;
  #define PLAYER_SHADOWS
  #define SURFACE_LIGHT
  ${FINISH_GLSL}
  ${LOCAL_LIGHTS}
  ${FOG}
  ${ISOLATION}
  void main() {
    vec3 n = normalize(vNormal), v = normalize(uCameraPos - vWorld);
    if (uSurfacePass) { gl_FragColor = vec4(n * .5 + .5, 1.); return; }
    receiver = vWorld;
    vec3 settings = vec3(0., .95, 0.);
    vec4 lights = sampleLights(vWorld, n, v, vPigment, settings, uSunDir);
    vec3 color = litFinish(vPigment, n, v, settings, lights) * (uContactStrength > 0. ? 1. : contact(vWorld));
    gl_FragColor = vec4(uBounceOnly ? color : fogged(color, vWorld, v), 1.);
    #include <colorspace_fragment>
    if (vDisplay.x > .5) gl_FragColor.rgb = quiet(gl_FragColor.rgb);
  }
`;

export function floorReflectionMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: `
      varying vec3 vNormal;
      flat varying vec2 vDisplay;
      ${REFLECTION_SURFACE}
      void main() {
        gl_FragColor = reflectionSurface(vNormal, .4, vDisplay.y);
      }
    `,
  });
}

/** A thin, opaque floor shares the scene lighting, but writes real depth.
 * The export samples alone would need a very high density to avoid holes
 * near the camera. All floor instances share a single draw. */
export class GroundRenderer {
  readonly root = new THREE.Group();
  private mesh?: THREE.InstancedMesh;
  private readonly uniforms: THREE.ShaderMaterial['uniforms'];
  private readonly matrix = new THREE.Matrix4();
  private readonly extra = new THREE.Matrix4();
  private readonly size = new THREE.Vector3();
  private readonly color = new THREE.Color();

  constructor(uniforms: THREE.ShaderMaterial['uniforms']) {
    this.uniforms = uniforms;
    this.root.visible = false;
  }

  get occluders(): THREE.InstancedMesh | undefined {
    return this.root.visible ? this.mesh : undefined;
  }

  private reserve(count: number): THREE.InstancedMesh {
    if (this.mesh && this.mesh.instanceMatrix.count >= count) return this.mesh;
    this.dispose();
    const geometry = new THREE.CylinderGeometry(FLOOR_RADIUS, FLOOR_RADIUS, FLOOR_HEIGHT, 192);
    geometry.translate(0, -FLOOR_HEIGHT * .5, 0);
    const capacity = THREE.MathUtils.ceilPowerOfTwo(count);
    geometry.setAttribute('aDisplay', new THREE.InstancedBufferAttribute(new Float32Array(capacity * 2), 2));
    const mat = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT });
    const mesh = this.mesh = new THREE.InstancedMesh(geometry, mat, capacity);
    mesh.frustumCulled = false;
    this.root.add(mesh);
    return mesh;
  }

  update(ranges: readonly SplatRange[], data: Float32Array, count: number): void {
    this.root.visible = count > 0;
    if (!count) return;
    const mesh = this.reserve(count);
    const display = mesh.geometry.getAttribute('aDisplay');
    let i = 0;
    for (const range of ranges) {
      const pose = range.floor;
      if (!pose) continue;
      const world = rotationMatrix(pose, this.matrix).scale(localScale(pose, this.size)).setPosition(...pose.position);
      // Runtime poses already include the current animation. A selection
      // drag is separate and only exists on the preview draw ranges.
      if (!range.slot && range.translation) {
        if (range.linear) this.extra.setFromMatrix3(range.linear);
        else this.extra.identity();
        world.premultiply(this.extra.setPosition(range.translation));
      }
      const p = range.start * SPLAT_STRIDE;
      this.color.fromArray(data, p + Field.red).multiplyScalar(1 + data[p + Field.glow] * 1.32);
      mesh.setMatrixAt(i, world);
      mesh.setColorAt(i, this.color);
      display.setXY(i++, range.muted ? 1 : 0, range.muted ? 0 : reflectionStrength(pose));
    }
    mesh.count = i;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    display.needsUpdate = true;
  }

  dispose(): void {
    if (!this.mesh) return;
    this.root.remove(this.mesh);
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.ShaderMaterial).dispose();
    this.mesh = undefined;
  }
}
