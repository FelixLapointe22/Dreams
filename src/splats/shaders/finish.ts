// Linear RGB throughout. The environment is analytic, so a glossy stroke
// never needs a second render of the scene (or a cube map per object).
export const FINISH_GLSL = /* glsl */ `
  uniform vec3 uSunDir, uSunColor, uSkyColor, uGroundColor;
  uniform float uSunIntensity, uStudioLighting;
  uniform bool uLinear, uSurfacePass, uBounceOnly;
  uniform float uContactStrength, uBounceForce;
  #ifdef SURFACE_LIGHT
    uniform vec2 uPixel;
    uniform sampler2D uContactMap;
    uniform highp sampler3D uBounce, uBounceNormal;
    uniform vec3 uBounceMin, uBounceSize;
    vec3 receiver;
  #endif

  const vec3 PANEL_AXIS = vec3(0.900, 0.198, 0.387);
  const vec3 PANEL_FACE = vec3(-0.47, 0.64, 0.59);

  vec3 shadeFinish(vec3 pigment, vec3 n, vec3 v, float finish, float rough, float glow,
                   vec3 light, vec3 sun, vec3 sky, vec3 ground, vec3 localLight) {
    float wax = clamp(-finish, 0.0, 1.0);
    float metal = clamp(finish, 0.0, 1.0);
    float r = clamp(rough, 0.0, 1.0);
    float blur = r * r;
    float polish = 1.0 - smoothstep(0.0, 0.82, r);
    float ndl = dot(n, light);
    float nv = clamp(dot(n, v), 0.0, 1.0);
    float edge = 1.0 - nv;
    float rim = edge * edge * edge;
    float wrap = 0.18 + 0.61 * wax;
    float diffuse = clamp((ndl + wrap) / (1.0 + wrap), 0.0, 1.0);
    vec3 ambient = mix(ground, sky, n.y * 0.5 + 0.5);
    vec3 indirect = ambient * .44;
    #ifdef SURFACE_LIGHT
      if (uContactStrength > 0.) {
        vec4 nearby = texture2D(uContactMap, gl_FragCoord.xy * uPixel);
        float valid = smoothstep(.2, .95, dot(n, nearby.gba * 2. - 1.));
        indirect *= 1. - nearby.r * uContactStrength * valid;
      }
      vec3 reflectedLight = vec3(0.);
      if (uBounceForce > 0.) {
        vec3 coord = (receiver - uBounceMin) * uBounceSize;
        if (all(greaterThan(coord,vec3(0.))) && all(lessThan(coord,vec3(1.)))) {
          vec4 energy = texture(uBounce, coord);
          vec4 axis = texture(uBounceNormal,coord);
          vec3 axisNormal = (axis.rgb * 2. - axis.a) / max(.2,axis.a);
          float confidence = smoothstep(.48,.88,dot(n,axisNormal));
          reflectedLight = confidence * energy.rgb * uBounceForce * (1. - metal) / max(.3, energy.a);
        }
      }
      if (uBounceOnly) return reflectedLight * pigment;
      indirect += reflectedLight;
    #endif
    vec3 body = pigment * (indirect + sun * (diffuse * 0.88));
    if (wax > 0.0) {
      // Soft, pigmented light across the terminator and through thin edges.
      float against = max(-dot(v, light), 0.0);
      float scatter = 0.095 + 0.27 * edge * edge + 0.48 * against * (1.0 - diffuse);
      vec3 transmitted = sqrt(max(pigment, vec3(0.0))) * vec3(1.0, 0.65, 0.42);
      body = body * (1.0 - 0.09 * wax) + wax * (pigment * ambient * 0.09 + transmitted * sun * scatter);
    }

    vec3 reflected = reflect(-v, n);
    float toward = max(0.0, dot(reflected, light));
    // Finite area light. Broaden and lower the highlight as the surface
    // roughens, keeping a little width even on a very small painted dab.
    float width = 0.024 + blur * (0.13 + 0.50 * blur);
    float lobe = width / (width + 1.0 - toward);
    float highlight = lobe * lobe * (0.01 + 2.65 * polish * polish + 0.18 * (1.0 - r));
    vec3 sheen = sun * (highlight * smoothstep(-0.03, 0.24, ndl));
    vec3 result = body + sheen * (1.0 - 0.40 * wax) + sky * (rim * (0.052 + 0.36 * polish));

    float clearcoat = 1.0 - smoothstep(0.0, 0.56, r);
    if (metal > 0.0 || clearcoat > 0.0) {
      // The horizon, a dark ground band and two soft panels give the eye
      // stable world-space references when turning even a small object.
      float y = reflected.y;
      float strip = 1.0 - smoothstep(0.062, 0.135 + 0.45 * blur,
                                    abs(dot(reflected, PANEL_AXIS)));
      strip *= smoothstep(0.49, 0.78, dot(reflected, PANEL_FACE));
      float top = smoothstep(0.70 - 0.38 * blur, 0.88 + 0.08 * blur, y);
      float kick = 1.0 - smoothstep(0.015, 0.092 + 0.42 * blur, abs(y + 0.65));
      vec3 panel = (sun * 0.83 + sky * 0.51) * (1.98 * strip + 0.70 * top + 0.35 * kick);
      result += panel * (0.22 * clearcoat * (1.0 - 0.84 * wax));
      if (metal > 0.0) {
        float spread = 0.048 + blur * 1.27;
        float above = smoothstep(-spread, spread, y + 0.05);
        float horizon = 1.0 - smoothstep(0.04, 0.38 + 0.35 * blur, abs(y - 0.08));
        float bounce = smoothstep(0.19, 0.83, -y);
        vec3 floorLight = mix(ground, vec3(dot(ground, vec3(0.25, 0.6, 0.15))), 0.58);
        vec3 environment = mix(floorLight * (0.04 + 0.58 * bounce), sky * (0.42 + 1.16 * horizon), above);
        environment += panel * polish;
        environment = mix(environment, ambient * 0.66 + sun * (0.30 * diffuse), r * (0.36 + 0.64 * r));
        vec3 tint = mix(pigment, vec3(1.0), 0.048 + (0.77 - 0.54 * blur) * rim);
        vec3 conductor = tint * (environment * 1.41 + sheen * 1.69) + body * (0.035 + 0.18 * blur);
        result = mix(result, conductor, metal);
      }
    }
    result += localLight;
    // A short shoulder preserves hue in glints on light pigments.
    if (uLinear) return result + pigment * (glow * 1.32);
    vec3 excess = max(result - 0.70, 0.0);
    result = min(result, 0.70) + excess / (1.0 + 3.0 * excess);
    return result + pigment * (glow * 1.32);
  }

  vec3 litFinish(vec3 pigment, vec3 n, vec3 v, vec3 settings, vec4 local) {
    if (uStudioLighting > 0.5) {
      return shadeFinish(pigment, n, v, settings.x, settings.y, settings.z,
        vec3(-0.523, 0.699, 0.488), vec3(1.0, 0.978, 0.95),
        vec3(0.81, 0.87, 0.98), vec3(0.35, 0.34, 0.33), vec3(0.0));
    }
    return shadeFinish(pigment, n, v, settings.x, settings.y, settings.z,
      uSunDir, uSunColor * (uSunIntensity * local.a), uSkyColor, uGroundColor, local.rgb);
  }
`;
