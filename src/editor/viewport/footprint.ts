import { Color, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { LOCAL_LIGHTS } from '../../splats/shaders/lights.ts';
import { FINISH_GLSL } from '../../splats/shaders/finish.ts';
import type { FinishLighting } from '../../splats/splatRenderer.ts';

/** One lighting model for the translucent stamp and the instanced dabs
 * still awaiting their surface. Instance normals include nonuniform scale. */
export function createVolumeMaterial(lighting: FinishLighting, ghost: boolean) {
  return new ShaderMaterial({
    transparent: ghost, depthWrite: !ghost, depthTest: !ghost,
    uniforms: { ...lighting, pigment: { value: new Color() }, settings: { value: new Vector3() } },
    vertexShader: `
      varying vec3 viewNormal, toEye;
      flat varying vec3 tint, finishSettings;
      #ifdef USE_INSTANCING
        attribute vec3 instanceFinish;
      #else
        uniform vec3 pigment, settings;
      #endif
      void main() {
        #include <beginnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <project_vertex>
        viewNormal = transformedNormal;
        toEye = -mvPosition.xyz;
        #ifdef USE_INSTANCING
          tint = instanceColor;
          finishSettings = instanceFinish;
        #else
          tint = pigment;
          finishSettings = settings;
        #endif
      }
    `,
    fragmentShader: `
      ${FINISH_GLSL}
      ${LOCAL_LIGHTS}
      varying vec3 viewNormal, toEye;
      flat varying vec3 tint, finishSettings;
      void main() {
        vec3 n = normalize(viewNormal) * mat3(viewMatrix);
        vec3 v = normalize(toEye) * mat3(viewMatrix);
        vec3 light = litFinish(tint, n, v, finishSettings,
          sampleLights(cameraPosition - toEye * mat3(viewMatrix), n, v, tint, finishSettings, uSunDir));
        float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
        gl_FragColor = vec4(light, ${ghost ? '.73 + .18 * rim' : '1.0'});
        #include <colorspace_fragment>
      }
    `,
  });
}

/** A real tangent plane projected with the brush, including when orbiting
 * around a parked stamp. Screen derivatives keep the outline legible on
 * slopes and under adaptive render resolution, without enabling global MSAA. */
export function createFootprint(): Mesh<PlaneGeometry, ShaderMaterial> {
  const mesh = new Mesh(new PlaneGeometry(2.6, 2.6), new ShaderMaterial({
    side: DoubleSide, transparent: true, forceSinglePass: true, depthTest: false, depthWrite: false,
    uniforms: { core: { value: -1 }, cut: { value: false }, square: { value: false }, corner: { value: 0 }, ratio: { value: 1 } },
    vertexShader: `
      varying vec2 local;
      void main() {
        local = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 local;
      uniform bool square, cut;
      uniform float ratio, corner, core;
      void main() {
        float r = length(local);
        vec2 edgeXY = abs(local) - (1.0 - corner);
        float d = square ? length(max(edgeXY, 0.0)) + min(max(edgeXY.x, edgeXY.y), 0.0) + 1.0 - corner : r;
        float px = max(length(vec2(dFdx(d), dFdy(d))), .0001);
        float edge = abs(d - 1.0) / px;
        float width = max(.8, .87 * ratio);
        float ring = 1.0 - smoothstep(width - .55, width + .55, edge);
        if (core > 0.) ring = max(ring, 1. - smoothstep(width - .55, width + .55, abs(r-core) / px));
        float dotPx = max(fwidth(r), .0001);
        float mark = 1.0 - smoothstep(.06 - .5 * dotPx, .06 + .5 * dotPx, r);
        if (cut) {
          float angle = atan(local.y, local.x + 1e-7) * 16.0;
          ring *= smoothstep(-.42, -.16, cos(angle));
          float bar = max(abs(local.x) - .27, abs(local.y) - .07);
          mark = 1.0 - smoothstep(-.5 * dotPx, .5 * dotPx, bar);
        }
        gl_FragColor = vec4(1.0, .995, .96, .98 * max(mark, ring));
      }
    `,
  }));
  mesh.renderOrder = 5;
  return mesh;
}
