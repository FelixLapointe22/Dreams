// RGBA8 stores an octahedral world normal, intensity and roughness.
// The axes encode exactly. Alpha 1 marks surfaces that only occlude rays.
export const REFLECTION_SURFACE = /* glsl */ `
  vec4 reflectionSurface(vec3 n, float roughness, float intensity) {
    if (intensity <= 0.) return vec4(0., 0., 0., 1.);
    n /= max(1.e-8, dot(abs(n), vec3(1.)));
    if (n.z < 0.) n.xy = (1. - abs(n.yx)) * (2. * step(vec2(0.), n.xy) - 1.);
    return vec4((128. + 127. * n.xy) / 255., intensity, clamp(roughness, 0., 1.) * .9);
  }
`;

export const REFLECTION_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = .5 * position.xy + .5;
    gl_Position = vec4(position.xy, 0., 1.);
  }
`;

export const REFLECTION_FRAGMENT = /* glsl */ `
  uniform highp sampler2D uDepth;
  uniform sampler2D uSurface, uFrame;
  uniform mat4 uProjection;
  varying vec2 vUv;

  // Positive camera-space distance along the viewing axis.
  float depthAt(vec2 uv) {
    float z = texture2D(uDepth, uv).x;
    if (z >= 1.) return 1.e15; // Sky has no surface at the far clip plane.
    float ndc = z * 2. - 1.;
    return uProjection[3][2] / (ndc + uProjection[2][2]);
  }

  vec2 projectPoint(vec3 p, vec2 lens) {
    return .5 - .5 * lens * p.xy / p.z;
  }

  void main() {
    gl_FragColor = vec4(0.);
    vec2 size = vec2(textureSize(uDepth, 0));
    vec2 uv = (floor(vUv * size) + .5) / size;
    vec4 surface = texture2D(uSurface, uv);
    if (surface.a > .95) return;
    vec2 lens = vec2(uProjection[0][0], uProjection[1][1]);
    float nearPlane = uProjection[3][2] / (uProjection[2][2] - 1.);
    float depth = depthAt(uv);
    vec3 p = vec3((uv * 2. - 1.) / lens, -1.) * depth;
    vec2 oct = (surface.xy * 255. - 128.) / 127.;
    vec3 n = vec3(oct, 1. - abs(oct.x) - abs(oct.y));
    n.xy -= sign(n.xy) * max(0., -n.z);
    n = normalize(mat3(viewMatrix) * n);
    vec3 incident = normalize(p);
    float facing = -dot(incident, n);
    if (facing < .025) return;
    vec3 ray = reflect(incident, n);

    // Start just above the receiver. Widen the steps with distance, then
    // refine the first crossing to avoid stripes on a broad, polished plane.
    vec3 origin = p + n * max(.006, .0015 * depth);
    float stride = clamp(.006 * depth, .014, .08);
    float t = 0.;
    for (int i = 0; i < 32; i++) {
      float before = t;
      t += stride;
      vec3 q = origin + t * ray;
      if (q.z >= -nearPlane || t > 32.) return;
      vec2 hit = projectPoint(q, lens);
      if (any(greaterThan(abs(hit - .5), vec2(.5)))) return;
      if (-q.z >= depthAt(hit)) {
        for (int j = 0; j < 5; j++) {
          float mid = (before + t) * .5;
          vec3 m = origin + mid * ray;
          if (-m.z >= depthAt(projectPoint(m, lens))) t = mid;
          else before = mid;
        }
        q = origin + t * ray;
        hit = projectPoint(q, lens);
        // Reject jumps over a foreground silhouette and fade near the frame.
        float behind = -q.z - depthAt(hit);
        float tolerance = .04 - .014 * q.z + .08 * stride;
        if (behind > tolerance) return;
        vec2 edge = min(hit, 1. - hit);
        float fade = smoothstep(.0, .06, min(edge.x, edge.y))
                   * (1. - smoothstep(.5 * tolerance, tolerance, behind))
                   * (1. - smoothstep(20., 32., t));
        float rough = surface.a / .9;
        float strength = .68 - .36 * rough + .23 * pow(1. - clamp(facing, 0., 1.), 3.);
        gl_FragColor = vec4(texture2D(uFrame, hit).rgb, 1.) * (strength * fade);
        return;
      }
      stride *= 1.14;
    }
  }
`;

// Filter both the colour and coverage of the ray hits, then apply the
// sharper receiver mask so the blur cannot spill onto neighbouring objects.
export const REFLECTION_COMPOSITE = /* glsl */ `
  uniform sampler2D uSurface, uReflected;
  varying vec2 vUv;
  void main() {
    vec4 surface = texture2D(uSurface, vUv);
    if (surface.a > .95) discard;
    vec2 d = (.35 + 1.45 * surface.a) / vec2(textureSize(uReflected, 0));
    vec2 e = vec2(d.x, -d.y);
    gl_FragColor = .36 * texture2D(uReflected, vUv) + .16 * (
        texture2D(uReflected, vUv + d) + texture2D(uReflected, vUv - d)
      + texture2D(uReflected, vUv + e) + texture2D(uReflected, vUv - e));
    // Scale premultiplied colour and coverage together, after filtering.
    gl_FragColor *= surface.b;
  }
`;
