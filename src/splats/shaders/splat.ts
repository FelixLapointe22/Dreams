import { SPLATS_PER_ROW, SPLAT_STRIDE, PREVIEW_FLAG, SURFACE_PROFILE } from '../layout.ts';

export const VERTEX_SHADER = /* glsl */ `
  attribute uint aIndex;
  uniform highp sampler2D uSplats;
  uniform vec3 uCameraPos;
  uniform vec3 uTranslation;
  uniform mat3 uSelectionLinear;
  uniform float uTime;
  uniform float uWindStrength;

  varying vec2 vUv;
  flat varying vec3 vColor;
  flat varying vec3 vNormal;
  varying vec3 vWorldPos;
  flat varying float vOpacity;
  flat varying float vProfile;
  flat varying float vSeed;
  flat varying float vRoughness;
  flat varying float vGlow;
  flat varying float vWaxMetal;

  vec3 rotateHue(vec3 col, float angle) {
    const vec3 k = vec3(0.577350269);
    float cosA = cos(angle);
    return col * cosA + cross(k, col) * sin(angle) + k * dot(k, col) * (1.0 - cosA);
  }

  void main() {
    // Each pair of records shares one texel between the even effect and
    // the odd center. Swizzle its two halves without padding the CPU data.
    int id = int(aIndex & ~${PREVIEW_FLAG}u);
    ivec2 uv = ivec2((id % ${SPLATS_PER_ROW}) * ${SPLAT_STRIDE} / 4, id / ${SPLATS_PER_ROW});
    vec4 a = texelFetch(uSplats, uv, 0);
    vec4 b = texelFetch(uSplats, uv + ivec2(1, 0), 0);
    vec4 c = texelFetch(uSplats, uv + ivec2(2, 0), 0);
    vec4 d = texelFetch(uSplats, uv + ivec2(3, 0), 0);
    vec4 e = texelFetch(uSplats, uv + ivec2(4, 0), 0);
    vec4 f = texelFetch(uSplats, uv + ivec2(5, 0), 0);
    bool odd = (id & 1) != 0;
    vec4 aCenter = odd ? vec4(a.zw, b.xy) : a;
    vec4 aAxisU = odd ? vec4(b.zw, c.xy) : b;
    vec4 aAxisV = odd ? vec4(c.zw, d.xy) : c;
    vec4 aColor = odd ? vec4(d.zw, e.xy) : d;
    vec4 aMaterial = odd ? vec4(e.zw, f.xy) : e;
    vec2 aEffect = odd ? f.zw : f.xy;

    vec3 center = aCenter.xyz;
    vec3 axisU = aAxisU.xyz;
    vec3 axisV = aAxisV.xyz;
    if ((aIndex & ${PREVIEW_FLAG}u) != 0u) {
      center = uSelectionLinear * center + uTranslation;
      axisU = uSelectionLinear * axisU;
      axisV = uSelectionLinear * axisV;
    }

    float lenU = max(1e-5, length(axisU));
    float lenV = max(1e-5, length(axisV));
    vec3 dirU = axisU / lenU;
    vec3 dirV = axisV / lenV;
    vec3 surfNormal = normalize(cross(dirU, dirV));

    float opacityMul = 1.0;
    float scaleMul = 1.0;
    float glowBoost = 0.0;

    int effId = int(floor(aEffect.x + 0.5));
    float amt = aEffect.y;
    float seed = aAxisV.w;

    if (effId == 1 && amt > 0.001) {
      // 1: WAVE — Traveling spatial wind gusts bending foliage & grass
      float windSpeed = 2.0 + uWindStrength * 0.9;
      float phase = uTime * windSpeed + center.x * 1.45 + center.z * 1.15 + seed * 3.8;
      float gust = (sin(phase) + 0.45 * sin(phase * 2.1 + 1.3)) * amt * (0.45 + 0.65 * uWindStrength);
      vec3 windVec = vec3(0.82, 0.14 * sin(phase * 1.5), 0.55) * gust * lenV * 0.55;
      // Tip bends more than root (especially natural for Streaky blades)
      float tipFactor = clamp((position.y + 1.0) * 0.5, 0.0, 1.0);
      center += windVec * 0.45;
      axisV += windVec * (0.65 + 0.55 * tipFactor);
    } else if (effId == 2 && amt > 0.001) {
      // 2: BOIL — Sketchy hand-drawn Dreams frame-boil at ~11 Hz
      float quantT = floor(uTime * 11.0 + seed * 23.0);
      float j1 = fract(sin(quantT * 12.9898 + seed * 78.233) * 43758.5453) - 0.5;
      float j2 = fract(sin(quantT * 39.346 + seed * 19.17) * 24634.6345) - 0.5;
      center += (dirU * j1 + dirV * j2) * lenU * 0.42 * amt;
      scaleMul = 1.0 + j1 * 0.34 * amt;
      opacityMul = clamp(1.0 - abs(j2) * 0.38 * amt, 0.35, 1.0);
    } else if (effId == 3 && amt > 0.001) {
      // 3: FLOW — Continuous current along tangent V (waterfalls, streams, lava)
      float speed = 0.55 + 0.75 * amt;
      float life = fract(uTime * speed + seed);
      // Flow downward along -dirV when sloped, or forward along +dirU on ribbons
      vec3 flowDir = dirV.y > 0.15 ? -dirV : dirU;
      center += flowDir * ((life - 0.45) * lenV * 2.8 * (0.5 + 0.7 * amt));
      scaleMul = mix(0.82, 1.18, sin(life * 3.14159));
      opacityMul = smoothstep(0.0, 0.22, life) * (1.0 - smoothstep(0.76, 1.0, life));
    } else if (effId == 4 && amt > 0.001) {
      // 4: EVAPORATE — Rising wisps for fire, steam, and magic mist
      float speed = 0.42 + 0.58 * amt;
      float life = fract(uTime * speed + seed);
      float swirlA = life * 5.2 + seed * 6.2831;
      vec3 drift = vec3(
        sin(swirlA) * 0.16 * (0.5 + uWindStrength * 0.5),
        life * 0.92,
        cos(swirlA * 0.9) * 0.16
      ) * amt * (0.6 + lenV * 2.2);
      center += drift;
      scaleMul = 0.85 + life * 0.55 * amt;
      opacityMul = sin(life * 3.14159) * (1.0 - life * 0.32);
    } else if (effId == 5 && amt > 0.001) {
      // 5: THROB — Volumetric breathing & emissive pulse
      float pulse = sin(uTime * 3.1 + seed * 6.2831);
      center += surfNormal * (pulse * lenU * 0.36 * amt);
      scaleMul = 1.0 + pulse * 0.18 * amt;
      glowBoost = max(0.0, pulse) * 0.45 * amt;
    }

    vec3 toCam = normalize(uCameraPos - center);
    float ndotv = dot(surfNormal, toCam);
    if (ndotv < 0.0) {
      surfNormal = -surfNormal;
      ndotv = -ndotv;
    }

    float grazing = pow(1.0 - clamp(ndotv, 0.0, 1.0), 2.2) * clamp(aMaterial.y, 0.0, 0.85);
    vec3 camRight = normalize(cross(vec3(0.0, 1.0, 0.0), toCam + vec3(1e-5)));
    vec3 camUp = cross(toCam, camRight);

    vec3 finalU = mix(axisU, camRight * lenU * 0.82, grazing) * scaleMul;
    vec3 finalV = mix(axisV, camUp * lenV * 0.82, grazing) * scaleMul;

    if (aAxisU.w == ${SURFACE_PROFILE}.0) {
      if (aMaterial.y >= 0.99) {
        // No normal available in a point-only cloud.
        finalU = camRight * lenU;
        finalV = camUp * lenV;
        surfNormal = toCam;
      } else {
        // Keep the authored tangent plane and its transformed ellipse intact.
        // Only widen the thin projected axis at grazing angles.
        float spread = max(0.0, aMaterial.y - ndotv);
        vec3 side = cross(toCam, surfNormal);
        vec3 along = cross(surfNormal, side);
        vec3 lift = cross(toCam, side) * spread;
        finalU = axisU + lift * dot(along, axisU);
        finalV = axisV + lift * dot(along, axisV);
        if (dot(cross(dirU, dirV), toCam) < 0.0) finalV = -finalV;
      }
    }

    vec3 worldPos = center + finalU * position.x + finalV * position.y;

    vUv = position.xy;
    vColor = aColor.rgb;
    vNormal = surfNormal;
    vWorldPos = worldPos;
    vOpacity = aCenter.w * opacityMul;
    vProfile = aAxisU.w;
    vSeed = seed;
    vRoughness = aColor.w;
    vGlow = aMaterial.x + glowBoost;
    vWaxMetal = aMaterial.z;
    if (aMaterial.w > 0.005) {
      vColor = clamp(rotateHue(vColor, uTime * aMaterial.w * 3.8 + seed * 0.8), 0.0, 1.0);
    }

    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

export const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform vec3 uCameraPos;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSkyColor;
  uniform vec3 uGroundColor;
  uniform vec3 uFogColor;
  uniform float uSunIntensity;
  uniform float uFogDensity;
  uniform float uStudioLighting;

  varying vec2 vUv;
  flat varying vec3 vColor;
  flat varying vec3 vNormal;
  varying vec3 vWorldPos;
  flat varying float vOpacity;
  flat varying float vProfile;
  flat varying float vSeed;
  flat varying float vRoughness;
  flat varying float vGlow;
  flat varying float vWaxMetal;

  void main() {
    vec2 u = vUv;
    float alpha = 0.0;
    vec3 normalPerturb = vec3(0.0);

    int pid = int(floor(vProfile + 0.5));

    if (pid == ${SURFACE_PROFILE}) {
      float r2 = dot(u, u);
      if (r2 > 1.0) discard;
      alpha = 1.0 - smoothstep(0.18, 1.0, r2);
    } else if (pid == 0) {
      float r2 = dot(u, u);
      if (r2 > 1.0) discard;
      alpha = exp(-2.35 * r2) * smoothstep(1.0, 0.72, r2);
      normalPerturb = vec3(-u.x, -u.y, 0.0) * 0.22;
    } else if (pid == 1) {
      float bristle = sin(u.x * 16.0 + vSeed * 25.0) * 0.06 + sin(u.x * 33.0 - vSeed * 11.0) * 0.035;
      vec2 bu = vec2(u.x * 0.96, u.y + bristle * (1.0 - abs(u.y) * 0.5));
      float superEllipse = pow(abs(bu.x), 2.5) + pow(abs(bu.y), 2.3);
      if (superEllipse > 1.0) discard;
      float edgeAA = fwidth(superEllipse) * 1.4 + 0.14;
      alpha = 1.0 - smoothstep(1.0 - edgeAA, 1.0, superEllipse);
      float ridge = cos(u.x * 18.0 + vSeed * 19.0) * 0.16;
      normalPerturb = vec3(ridge, -bu.y * 0.28, 0.0);
    } else if (pid == 2) {
      float t = clamp((u.y + 1.0) * 0.5, 0.0, 1.0);
      float curve = sin(t * 2.2 + vSeed * 6.28) * 0.12 * t;
      float halfWidth = mix(0.88, 0.06, pow(t, 1.25));
      float dx = abs(u.x - curve) / max(0.04, halfWidth);
      if (dx > 1.0 || abs(u.y) > 0.98) discard;
      alpha = (1.0 - smoothstep(0.62, 1.0, dx)) * smoothstep(1.0, 0.84, abs(u.y));
      normalPerturb = vec3((u.x - curve) * 0.35, 0.12 * t, 0.0);
    } else if (pid == 3) {
      float d = max(abs(u.x), abs(u.y));
      if (d > 0.92) discard;
      float aa = max(0.03, fwidth(d) * 1.35);
      alpha = 1.0 - smoothstep(0.92 - aa, 0.92, d);
    } else {
      float a1 = fract(vSeed * 13.37) * 6.2831;
      vec2 c1 = vec2(cos(a1), sin(a1)) * 0.24;
      vec2 c2 = vec2(cos(a1 + 2.15), sin(a1 + 2.15)) * 0.31;
      vec2 c3 = vec2(cos(a1 + 4.35), sin(a1 + 4.35)) * 0.27;
      float g1 = exp(-5.4 * dot(u - c1, u - c1));
      float g2 = exp(-6.8 * dot(u - c2, u - c2));
      float g3 = exp(-6.2 * dot(u - c3, u - c3));
      float field = clamp((g1 + g2 * 0.9 + g3 * 0.85) * 0.78, 0.0, 1.0);
      alpha = smoothstep(0.14, 0.62, field);
      normalPerturb = vec3(-(u.x - c1.x), -(u.y - c1.y), 0.0) * 0.24;
    }

    alpha *= vOpacity;
    if (alpha < 0.012) discard;

    vec3 baseCol = vColor;

    vec3 N = normalize(vNormal + normalPerturb * 0.55);
    vec3 V = normalize(uCameraPos - vWorldPos);
    vec3 L = uSunDir;

    vec3 litColor = baseCol;

    if (uStudioLighting > 0.5) {
      float form = 0.82 + 0.18 * max(0.0, dot(N, normalize(V + vec3(0.0, 0.45, 0.0))));
      litColor = baseCol * form + baseCol * vGlow * 0.75;
    } else {
      float wax = clamp(-vWaxMetal, 0.0, 1.0);
      float metal = clamp(vWaxMetal, 0.0, 1.0);

      float ndl = dot(N, L);
      float wrap = mix(0.18, 0.66, wax);
      float wrapDiffuse = clamp((ndl + wrap) / (1.0 + wrap), 0.0, 1.0);

      float hemi = N.y * 0.5 + 0.5;
      vec3 ambient = mix(uGroundColor, uSkyColor, hemi) * 0.44;
      vec3 direct = uSunColor * (wrapDiffuse * 0.88 * uSunIntensity);

      vec3 sss = vec3(0.);
      vec3 metalTerm = vec3(0.);
      float fresnel = pow(clamp(1.0 - dot(N, V), 0.0, 1.0), 3.2);
      // Wax transmission and metallic reflection are mutually exclusive.
      if (wax > 0.0) {
        float back = clamp(dot(V, -L) * 0.5 + 0.5, 0.0, 1.0);
        float backScatter = back * back * back * (1.0 - max(0.0, ndl) * 0.5);
        sss = baseCol * uSunColor * (wax * backScatter * 0.62 * uSunIntensity);
      } else if (metal > 0.0) {
        vec3 R = reflect(-V, N);
        vec3 envSky = mix(uGroundColor, uSkyColor, smoothstep(-0.25, 0.6, R.y));
        float envSun = pow(max(0.0, dot(R, L)), mix(64.0, 6.0, vRoughness));
        vec3 envColor = envSky * mix(1.0, 0.45, vRoughness) + uSunColor * envSun * uSunIntensity * 0.75;
        metalTerm = mix(vec3(1.0), baseCol, 0.78) * envColor * (metal * (0.65 + 0.35 * fresnel));
      }

      vec3 H = normalize(L + V);
      float shininess = mix(110.0, 7.0, clamp(vRoughness, 0.04, 1.0));
      float specStrength = mix(0.62, 0.04, clamp(vRoughness, 0.0, 1.0));
      vec3 specTint = mix(vec3(1.0), baseCol, metal * 0.85);
      vec3 spec = specTint * uSunColor * (pow(max(0.0, dot(N, H)), shininess) * specStrength * uSunIntensity * max(0.0, ndl + 0.2));

      vec3 diffuseTerm = baseCol * (ambient + direct) * (1.0 - metal * 0.78);
      vec3 rim = uSkyColor * (fresnel * 0.065 * (1.0 - metal * 0.5));

      litColor = diffuseTerm + sss + metalTerm + spec + rim;
      litColor += baseCol * (vGlow * 1.32);

      // Atmospheric distance fog with forward solar Mie glow
      float fogNear = mix(24.0, 5.5, uFogDensity);
      float dist = length(uCameraPos - vWorldPos);
      if (uFogDensity > 0.005 && dist > fogNear) {
        float fogFar = mix(72.0, 22.0, uFogDensity);
        float fogAmt = smoothstep(fogNear, fogFar, dist) * clamp(uFogDensity * 1.15, 0.0, 0.94);
        float sunMie = pow(max(0.0, dot(-V, L)), 6.0) * 0.45 * uSunIntensity;
        vec3 tintedFog = mix(uFogColor, uSunColor, clamp(sunMie, 0.0, 0.65));
        litColor = mix(litColor, tintedFog, fogAmt);
      }
    }

    // Match Three's sRGB output (including gadget colours) before premultiplication.
    gl_FragColor = vec4(litColor, alpha);
    #include <colorspace_fragment>
    gl_FragColor.rgb *= alpha;
  }
`;
