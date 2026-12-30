import { Color, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three';

/** A fixed view-space key light keeps the tilt readable against every sky,
 * including on the underside of a cut. NormalMatrix accounts for unequal
 * tip axes. A small rim separates a pale stamp from a pale surface. */
export function createVolumeMaterial() {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false,
    uniforms: { pigment: { value: new Color() } },
    vertexShader: `
      varying vec3 viewNormal, toEye;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        viewNormal = normalMatrix * normal;
        toEye = -view.xyz;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: `
      varying vec3 viewNormal, toEye;
      uniform vec3 pigment;
      void main() {
        vec3 n = normalize(viewNormal);
        vec3 v = normalize(toEye);
        vec3 key = normalize(vec3(-.58, .78, .42));
        float diffuse = max(dot(n, key), 0.0);
        float specular = pow(max(dot(n, normalize(key + v)), 0.0), 32.0);
        float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
        vec3 light = pigment * (.29 + 1.13 * diffuse) + vec3(.022, .026, .035);
        light += vec3(1.0, .91, .76) * (.23 * specular + .34 * rim);
        gl_FragColor = vec4(light, .68 + .18 * rim);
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
    uniforms: { cut: { value: false }, square: { value: false }, corner: { value: 0 }, ratio: { value: 1 } },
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
      uniform float ratio, corner;
      void main() {
        float r = length(local);
        vec2 edgeXY = abs(local) - (1.0 - corner);
        float d = square ? length(max(edgeXY, 0.0)) + min(max(edgeXY.x, edgeXY.y), 0.0) + 1.0 - corner : r;
        float px = max(length(vec2(dFdx(d), dFdy(d))), .0001);
        float edge = abs(d - 1.0) / px;
        float width = max(.8, .87 * ratio);
        float ring = 1.0 - smoothstep(width - .55, width + .55, edge);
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
