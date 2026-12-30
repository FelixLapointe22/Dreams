import { DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three';

/** A real tangent plane projected with the brush, including when orbiting
 * around a parked stamp. Screen derivatives keep the outline legible on
 * slopes and under adaptive render resolution, without enabling global MSAA. */
export function createFootprint(): Mesh<PlaneGeometry, ShaderMaterial> {
  const mesh = new Mesh(new PlaneGeometry(2.6, 2.6), new ShaderMaterial({
    side: DoubleSide, transparent: true, forceSinglePass: true, depthTest: false, depthWrite: false,
    uniforms: { cut: { value: false }, square: { value: false }, ratio: { value: 1 } },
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
      uniform float ratio;
      void main() {
        float r = length(local);
        float d = square ? max(abs(local.x), abs(local.y)) : r;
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
