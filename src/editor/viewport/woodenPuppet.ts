import * as THREE from 'three';
import { FINISH_GLSL } from '../../splats/shaders/finish.ts';
import { LOCAL_LIGHTS } from '../../splats/shaders/lights.ts';
import type { FinishLighting } from '../../splats/splatRenderer.ts';
import { JOINTS, puppetModel } from './puppetModel.ts';
import { PuppetRig } from './puppetRig.ts';
import type { PuppetMotion } from '../puppetMotion.ts';

/** One opaque draw. The transparent splat pass tests this depth, so
 * scenery in front of the character still occludes it. */
export class WoodenPuppet {
  readonly root = new THREE.Group();
  private readonly rig = new PuppetRig();
  private readonly lighting: FinishLighting;
  private mesh?: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(lighting: FinishLighting) {
    this.lighting = lighting;
    this.root.name = 'Pantin';
    this.root.visible = false;
  }

  private createMesh(): void {
    const material = new THREE.ShaderMaterial({
      uniforms: { ...this.lighting, joints: { value: this.rig.bones }, ivory: { value: new THREE.Color('#f0eeea') } },
      vertexShader: `
        uniform mat4 joints[${JOINTS.length}];
        attribute vec4 piece;
        varying vec3 vNormal, vWorld;
        flat varying vec3 vSurface;
        void main() {
          mat4 bone = joints[int(piece.x)];
          vWorld = (bone * vec4(position, 1.0)).xyz;
          vNormal = mat3(bone) * normal;
          vSurface = piece.yzw;
          gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }
      `,
      fragmentShader: `
        #define SURFACE_LIGHT
        ${FINISH_GLSL}
        ${LOCAL_LIGHTS}
        uniform vec3 ivory;
        varying vec3 vNormal, vWorld;
        flat varying vec3 vSurface;

        void main() {
          vec3 n = normalize(vNormal);
          if (uSurfacePass) { gl_FragColor = vec4(n * .5 + .5, 1.); return; }
          receiver = vWorld;
          vec3 v = normalize(cameraPosition - vWorld);
          float metal = vSurface.z;
          vec3 pigment = mix(ivory, vec3(.50, .32, .15), metal);
          vec3 finish = vec3(metal * .8, mix(.78, .28, metal), 0.0);
          vec4 local = sampleLights(vWorld, n, v, pigment, finish, uSunDir);
          vec3 color = litFinish(pigment, n, v, finish, local);
          float rim = 1.0 - max(dot(n,v), 0.0);
          // Let dim sky light catch the joints of a backlit puppet.
          // The lift follows the sky colour and vanishes in a blackout.
          if (!uBounceOnly && uStudioLighting < .5) {
            const vec3 weights = vec3(.213, .715, .072);
            float night = 1. - smoothstep(.04, .18, dot(uSkyColor, weights));
            float shade = 1. - smoothstep(.018, .22, dot(color, weights));
            vec3 sky = uSkyColor / max(.065, length(uSkyColor));
            vec3 fill = mix(vec3(length(sky)), sky, .5);
            color += pigment * fill * night * shade * (.085 + .048 * n.y + .16 * rim * rim);
          }
          float seam = 1.0 - .10 * rim * rim;
          gl_FragColor = vec4(color * vSurface.y * seam, 1.0);
          #include <colorspace_fragment>
        }
      `,
    });
    this.mesh = new THREE.Mesh(puppetModel(), material);
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh);
  }

  sync(motion?: PuppetMotion, preview?: THREE.Vector3Like): void {
    this.root.visible = !!motion;
    const { uPlayer, uLeftFoot, uRightFoot } = this.lighting;
    uPlayer.value.w = motion ? 1 : 0;
    if (!motion) return;
    if (!this.mesh) this.createMesh();
    this.rig.pose(motion, preview);
    const at = preview ?? motion.position;
    uPlayer.value.set(at.x, at.y, at.z, 1);
    uLeftFoot.value.set(0, -.049, .023).applyMatrix4(this.rig.bones[JOINTS.indexOf('leftFoot')]);
    uRightFoot.value.set(0, -.049, .023).applyMatrix4(this.rig.bones[JOINTS.indexOf('rightFoot')]);
  }

  dispose(): void {
    this.mesh?.geometry.dispose();
    this.mesh?.material.dispose();
  }
}
