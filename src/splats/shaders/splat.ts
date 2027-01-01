import { PROFILE_COVERAGE } from './profiles.ts';
import { FINISH_GLSL } from './finish.ts';
import { LOCAL_LIGHTS } from './lights.ts';
import { MOTION_UNIFORM, SPLAT_FRAME } from './splatFrame.ts';
import { ISOLATION } from './isolation.ts';
import { REFLECTION_SURFACE } from './reflections.ts';
import { FADING_DETAIL, MUTED_FLAG, POSE_MASK, RIBBON_DETAIL, SURFACE_PROFILE } from '../layout.ts';

export const FOG = /* glsl */ `
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  vec3 fogged(vec3 litColor, vec3 worldPos, vec3 V) {
    // Atmospheric distance fog with forward solar Mie glow.
    if (uStudioLighting < 0.5 && uFogDensity > 0.005) {
      float fogNear = mix(24.0, 5.5, uFogDensity);
      float dist = length(uCameraPos - worldPos);
      if (dist > fogNear) {
        float fogFar = mix(72.0, 22.0, uFogDensity);
        float fogAmt = smoothstep(fogNear, fogFar, dist) * clamp(uFogDensity * 1.15, 0.0, 0.94);
        float sunMie = pow(max(0.0, dot(-V, uSunDir)), 6.0) * 0.45 * uSunIntensity;
        vec3 tintedFog = mix(uFogColor, uSunColor, clamp(sunMie, 0.0, 0.65));
        litColor = mix(litColor, tintedFog, fogAmt);
      }
    }
    return litColor;
  }
`;

// Negative values exist only in the shader. Reuse the flat profile tag
// and the normal and lighting varyings without increasing bandwidth.
const PATCHES = /* glsl */ `
  const float LIT_ROUND = -1.0;
  const float LIT_SURFACE = -2.0;
  const float LIT_CURVED = -3.0;
`;

export const VERTEX_SHADER = /* glsl */ `
  attribute uint aIndex;
  ${MOTION_UNIFORM}
  uniform highp sampler2D uSplats;
  uniform vec3 uCameraPos;
  uniform vec3 uTranslation;
  uniform mat3 uSelectionLinear;
  uniform float uTime;
  uniform float uWindStrength;
  uniform bool uPlay;
  #define EDIT_PREVIEW
  uniform float uEditPreview;
  ${FINISH_GLSL}
  ${FOG}
  ${PATCHES}
  #include <colorspace_pars_fragment>
  #define PLAYER_SHADOWS
  ${LOCAL_LIGHTS}

  varying vec2 vUv;
  flat varying vec3 vColor;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec4 vLocalLights;
  varying float vContact;
  flat varying float vOpacity;
  flat varying float vProfile;
  flat varying float vSeed;
  flat varying float vRoughness;
  flat varying float vGlow;
  flat varying float vWaxMetal;
  #ifdef REFLECTION_PASS
    flat varying float vReflectionIntensity;
  #endif
  #ifdef ISOLATE_GROUP
    flat varying float vMuted;
  #endif

  vec3 rotateHue(vec3 col, float angle) {
    const vec3 k = vec3(0.577350269);
    float cosA = cos(angle);
    return col * cosA + cross(k, col) * sin(angle) + k * dot(k, col) * (1.0 - cosA);
  }

  vec3 patchColor(vec3 normal, vec3 view, vec3 settings, vec4 lights) {
    vec3 V = normalize(view);
    vec3 lit = litFinish(vColor, normal, V, settings, lights);
    return sRGBTransferOETF(vec4(fogged(vContact * lit, vWorldPos, V), 1.)).rgb;
  }

  void main() {
    ${SPLAT_FRAME}
    vec4 e = texelFetch(uSplats, uv + ivec2(4, 0), 0);
    vec4 f = texelFetch(uSplats, uv + ivec2(5, 0), 0);
    vec4 aColor = odd ? vec4(d.zw, e.xy) : d;
    vec4 aMaterial = odd ? vec4(e.zw, f.xy) : e;
    vec2 aEffect = odd ? f.zw : f.xy;

    vec3 center = aCenter.xyz;
    vec3 axisU = aAxisU.xyz;
    vec3 axisV = aAxisV.xyz;
    if (slot == ${POSE_MASK}) {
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

    // Paint outside collision surfaces can still cross the boom. Fade
    // those dabs along the sightline to the body in play, keeping the
    // floor, editing, contacts, shadow atlas and geometry intact.
    if (uPlay && uPlayer.w > .5 && !isOrthographic) {
      vec3 eye = uCameraPos - (uPlayer.xyz + vec3(0., .52, 0.));
      float span = max(.001, length(eye));
      vec3 ray = eye / span;
      vec3 delta = uCameraPos - center;
      float d = dot(delta, ray);
      float h = center.y - uPlayer.y + .81 * (abs(axisU.y) + abs(axisV.y));
      if (d < span - .18 && h > .06) {
        vec3 side = delta - d * ray;
        float r = min(1.8, max(lenU, lenV)) * .96;
        float inner = .20 + .21 * clamp(d / span, 0., 1.) + r;
        float outer = inner + .23 + .6 * r;
        float fade = 1. - smoothstep(inner * inner, outer * outer, dot(side, side));
        fade *= smoothstep(.18, .39, span - d) * smoothstep(.06, .24, h);
        opacityMul *= 1. - fade;
        if (opacityMul < .012) {
          gl_Position = vec4(0., 0., 2., 1.);
          return;
        }
      }
    }
    vec3 toCam = normalize(uCameraPos - center);
    float facing = dot(surfNormal, toCam);
    float ndotv = abs(facing);
    if (facing < 0.0) surfNormal = -surfNormal;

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
    } else if (!isOrthographic && effId != 1 && dot(cross(finalU, finalV), toCam) < -.045 * lenU * lenV) {
      // These triangles would be back-face culled after lighting. Test
      // the final axes, since grazing dabs can turn towards the eye.
      // Wind bends the two tips differently, so leave it to the GPU.
      gl_Position = vec4(0., 0., 2., 1.);
      return;
    }

    if (detail > 0) {
      if (detail == ${FADING_DETAIL}) opacityMul *= 1. - uEditPreview;
      else if (detail == ${RIBBON_DETAIL}) finalU *= 1. + uEditPreview;
      else {
        // Limit the extra footprint of already broad painted accents.
        float margin = .0015 * length(uCameraPos - center) / max(lenU, lenV);
        float wider = 1. + uEditPreview * min(margin, detail == 1 ? .36 : detail == 2 ? .84 : 1.45);
        finalU *= wider;
        finalV *= wider;
      }
    }
    vec3 worldPos = center + finalU * position.x + finalV * position.y;

    #ifdef ISOLATE_GROUP
      vMuted = (aIndex & ${MUTED_FLAG}u) != 0u ? 1.0 : 0.0;
    #endif
    vUv = position.xy;
    vColor = aColor.rgb;
    vNormal = surfNormal;
    if (seed < 0.0 && aAxisU.w == 0.0) {
      vNormal += (dirU * position.x + dirV * position.y) * (-seed * sign(facing));
    }
    vWorldPos = worldPos;
    vOpacity = abs(aCenter.w) * opacityMul;
    vProfile = aAxisU.w;
    vSeed = seed;
    vRoughness = aColor.w;
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
    #ifdef REFLECTION_PASS
    // Keep the actual animated footprint and surface normal, before the
    // lighting shortcuts can reuse them for interpolated colours.
    bool receiver = aCenter.w < 0. && (aIndex & ${MUTED_FLAG}u) == 0u;
    vReflectionIntensity = receiver ? 4. * (aEffect.x - float(effId)) : 0.;
    #else
    vGlow = aMaterial.x + glowBoost;
    vWaxMetal = aMaterial.z;
    if (aMaterial.w > 0.005) {
      vColor = clamp(rotateHue(vColor, uTime * aMaterial.w * 3.8 + seed * 0.8), 0.0, 1.0);
    }

    if (uSurfacePass) {
      if (effId == 4 || effId == 3 || abs(aCenter.w) < .38) vOpacity = 0.;
      gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      return;
    }
    vContact = uContactStrength > 0. ? 1. : contact(worldPos);
    vec3 settings = vec3(vWaxMetal, vRoughness, vGlow);
    vLocalLights = sampleLights(worldPos, normalize(vNormal), toCam, vColor, settings, uSunDir);
    // Interpolate the finish only for small, softly lit marks. Keep
    // close-ups, strong metallic reflections and sharper glints per pixel.
    float radius = max(lenU, lenV);
    float eyeDistance = distance(uCameraPos, center);
    if (!uLinear && !uSurfacePass && !uBounceOnly && uContactStrength == 0. && uBounceForce == 0. && uPlay && vProfile == 0.0 && vRoughness >= .12 && seed >= -.12 &&
        abs(vWaxMetal) < .85 && radius < .025 * eyeDistance) {
      vec3 spec = reflect(-toCam, surfNormal);
      bool panel = dot(spec, PANEL_FACE) > .42 && abs(dot(spec, PANEL_AXIS)) < .23;
      float bump = .22 * mix(.06, .55, smoothstep(.04, .66, vRoughness));
      vec3 slope = vNormal - surfNormal - vec3(position.xy, 0.) * bump;
      // A polished rim can cross the horizon, panel or solar highlight
      // within a single mark. Interpolate only away from these transitions.
      bool sharp = vRoughness < .22 && (abs(spec.y) <= .18 ||
        abs(spec.y + .65) <= .1 || dot(spec, uSunDir) >= .93);
      if (seed >= -.035 && radius < .02 * eyeDistance && !sharp && (!panel || vRoughness >= .42)) {
        vProfile = LIT_ROUND;
        vec3 N = normalize(surfNormal + .56 * slope);
        vLocalLights = vec4(patchColor(N, uCameraPos - worldPos, settings, vLocalLights), 1.);
      } else if (seed < -.035 && vRoughness >= .22 && vWaxMetal <= 0. && !panel) {
        // A curved dab needs its centre highlight. Symmetric samples inside
        // the dense core give the linear term and a radial correction.
        vProfile = LIT_CURVED;
        const float t = .42;
        vec3 v = uCameraPos - center;
        vec3 d = t * (worldPos - center);
        vec3 mid = patchColor(surfNormal, v, settings, vLocalLights);
        vec3 positive = patchColor(normalize(surfNormal + t * slope), v - d, settings, vLocalLights);
        vec3 negative = patchColor(normalize(surfNormal - t * slope), v + d, settings, vLocalLights);
        vLocalLights = vec4(mid + (positive - negative) * (.5 / t), 1.);
        vNormal = (positive + negative - 2. * mid) * (.25 / (t * t));
      }
    } else if (!uLinear && !uSurfacePass && !uBounceOnly && uContactStrength == 0. && uBounceForce == 0. && vProfile == ${SURFACE_PROFILE}.0 && vWaxMetal == 0.0 && vRoughness >= .8 &&
        radius < .055 * eyeDistance) {
      vProfile = LIT_SURFACE;
      vLocalLights = vec4(patchColor(vNormal, uCameraPos - worldPos, vec3(0., vRoughness, vGlow), vLocalLights), 1.);
    }
    #endif
  }
`;

export const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform vec3 uCameraPos;


  varying vec2 vUv;
  flat varying vec3 vColor;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec4 vLocalLights;
  varying float vContact;
  flat varying float vOpacity;
  flat varying float vProfile;
  flat varying float vSeed;
  flat varying float vRoughness;
  flat varying float vGlow;
  flat varying float vWaxMetal;
  #ifdef REFLECTION_PASS
    flat varying float vReflectionIntensity;
  #endif
  #ifdef ISOLATE_GROUP
    flat varying float vMuted;
  #endif

  #define SURFACE_LIGHT
  ${FINISH_GLSL}
  ${FOG}
  ${PATCHES}
  #ifdef REFLECTION_PASS
    ${REFLECTION_SURFACE}
  #endif
  #ifdef ISOLATE_GROUP
    ${ISOLATION}
  #endif

  ${PROFILE_COVERAGE}
  vec4 painted(vec3 color, float a) {
    a *= step(.012, a);
    #ifdef ISOLATE_GROUP
      if (vMuted > .5) color = quiet(color);
    #endif
    return vec4(color * a, a);
  }

  void main() {
    vec2 u = vUv;
    #ifndef REFLECTION_PASS
    // Keep the alpha falloff and cutoff of the original profile.
    // Zero premultiplied colour is a no-op in this depth-read-only pass.
    if (vProfile == LIT_SURFACE) {
      float a = vOpacity * (1.0 - smoothstep(.18, 1.0, dot(u, u)));
      gl_FragColor = painted(vLocalLights.rgb, a);
      return;
    }
    if (vProfile < 0.) {
      float r2 = dot(u, u);
      float a = vOpacity * (exp(-2.35 * r2) * smoothstep(1.0, .72, r2));
      vec3 color = vLocalLights.rgb;
      if (vProfile == LIT_CURVED) color += vNormal * r2;
      gl_FragColor = painted(color, a);
      return;
    }
    #endif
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
    } else if (pid >= 6) {
      alpha = profileAlpha(pid, u, vSeed, normalPerturb);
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

    float impasto = fract(vProfile) * 4.;
    if (impasto > .0) {
      float t = 18. * u.x + vSeed * 8. + u.y * u.y * 2.;
      // Recover the U tangent in world space, independent of screen rotation.
      vec2 dx = dFdx(u), dy = dFdy(u);
      vec3 tangent = dFdx(vWorldPos) * dy.y - dFdy(vWorldPos) * dx.y;
      vec3 raised = tangent * sign(dx.x * dy.y - dx.y * dy.x) / max(length(tangent), 1.e-12);
      normalPerturb += raised * sin(t) * impasto * (1. - smoothstep(.9, 3., fwidth(t)));
    }
    alpha *= vOpacity;
    #ifdef REFLECTION_PASS
    // Only the dense part of a translucent dab can occlude a reflection.
    if (alpha < .14) discard;
    gl_FragColor = reflectionSurface(vNormal, vRoughness, vReflectionIntensity);
    #else
    if (alpha < 0.012) discard;

    if (uSurfacePass) {
      if (alpha < .32) discard;
      gl_FragColor = vec4(normalize(vNormal) * .5 + .5, alpha);
      return;
    }
    receiver = vWorldPos;
    vec3 N = normalize(vNormal + normalPerturb * mix(0.06, 0.55, smoothstep(0.04, 0.66, vRoughness)));
    vec3 V = normalize(uCameraPos - vWorldPos);
    vec3 litColor = vContact * litFinish(vColor, N, V, vec3(vWaxMetal, vRoughness, vGlow), vLocalLights);

    if (!uBounceOnly) litColor = fogged(litColor, vWorldPos, V);

    // Match Three's sRGB output (including gadget colours) before premultiplication.
    gl_FragColor = vec4(litColor, alpha);
    #include <colorspace_fragment>
    #ifdef ISOLATE_GROUP
      if (vMuted > .5) gl_FragColor.rgb = quiet(gl_FragColor.rgb);
    #endif
    gl_FragColor.rgb *= alpha;
    #endif
  }
`;
