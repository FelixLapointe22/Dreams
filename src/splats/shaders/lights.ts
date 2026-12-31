import { PROFILE_COVERAGE } from './profiles.ts';
import { MAX_LIGHTS } from '../../logic/logicTypes.ts';

import { MOTION_UNIFORM, SPLAT_FRAME } from './splatFrame.ts';

// Evaluate local sources at the corners of each splat. Large overlapping
// brushes can cover the same pixel many times. Only the analytic finish
// needs fragment precision. The fourth component is visibility of the sun.
export const LOCAL_LIGHTS = /* glsl */ `
  uniform int uLampCount;
  uniform vec4 uLampOrigin[${MAX_LIGHTS}], uLampColor[${MAX_LIGHTS}];
  uniform vec4 uLampAxis[${MAX_LIGHTS}], uLampRight[${MAX_LIGHTS}];
  uniform float uLampSoftness[${MAX_LIGHTS}], uSunSoftness;
  uniform float uLampTile[${MAX_LIGHTS}], uSunTile, uShadowGrid;
  uniform mat4 uSunProjection;
  uniform highp sampler2DShadow uShadowDepth;

  #ifdef PLAYER_SHADOWS
    uniform vec4 uPlayer;
    uniform vec3 uLeftFoot, uRightFoot;
    // Cheap moving contact marks. The player is never baked into the
    // sculpture cache, so running cannot trigger a scene-depth redraw.
    float contact(vec3 world) {
      if (uPlayer.w == 0.0) return 1.0;
      vec3 p = world - uPlayer.xyz;
      float d2 = dot(p, p);
      if (d2 > 0.19 || p.y > .08) return 1.0;
      vec3 dl = world - uLeftFoot, dr = world - uRightFoot;
      float boot = min(dot(dl, dl), dot(dr, dr));
      float occlusion = .46 * exp(-boot * 133.0) + .19 * exp(-d2 * 21.0);
      return 1.0 - occlusion * (1.0 - smoothstep(.0, .22, abs(p.y)));
    }
    float playerVisibility(vec3 world, vec3 dir, float distanceToLight) {
      vec3 p = uPlayer.xyz - world;
      if (uPlayer.w == 0.0 || p.y < -.09 || p.y > 2.5 || dir.y < .12) return 1.0;
      // Project a soft silhouette onto the receiving height. Keep the
      // footprint bounded and exclude lights between the player and floor.
      vec2 axis = dir.xz / dir.y;
      float t = clamp(dot(p.xz, axis) / max(.001, dot(axis, axis)), p.y + .08, p.y + .79);
      if (t > dir.y * distanceToLight) return 1.0;
      vec2 d = p.xz - axis * t;
      return .24 + .76 * smoothstep(.001, .047 + .04 * max(.0, p.y), dot(d,d));
    }
  #endif

  float visibility(float tile, vec2 q, float depth, float nl) {
    if (depth <= 0.0 || depth >= 1.0 || max(abs(q.x), abs(q.y)) >= 1.0) return 1.0;
    vec2 offset = vec2(mod(tile, uShadowGrid), floor(tile / uShadowGrid));
    vec2 uv = (offset + clamp(q * 0.5 + 0.5, 0.002, 0.998)) / uShadowGrid;
    float bias = 0.00145 + 0.0045 * (1.0 - clamp(nl, 0.0, 1.0));
    // One hardware-filtered depth comparison. No CPU readback.
    return texture(uShadowDepth, vec3(uv, depth - bias));
  }

  // Estimate blocker separation by probing the same comparison texture at
  // increasing biases. No second atlas or unbounded neighbourhood search.
  float softVisibility(float tile, vec2 q, float depth, float nl, float softness, float flip) {
    float center = visibility(tile, q, depth, nl);
    if (softness <= 0. || depth <= 0. || depth >= 1.) return center;
    float span = 0.;
    for (int k = 0; k < 4; k++) {
      vec2 dir = vec2(cos(float(k)*1.5708), sin(float(k)*1.5708));
      vec2 at = q + dir * (.012 * softness);
      float t = tile;
      if (flip != 0. && dot(at,at) > 1.) {
        at /= dot(at,at);
        t += flip;
      }
      span += 1. - visibility(t, at, depth - .003, nl);
      span += 2. * (1. - visibility(t, at, depth - .016, nl));
      span += 4. * (1. - visibility(t, at, depth - .055, nl));
    }
    if (span == 0. && center > .999) return center;
    float radius = (.0018 + span * .00115) * softness;
    float sum = center;
    for (int k = 0; k < 12; k++) {
      float a = 2.39996 * float(k);
      vec2 at = q + vec2(cos(a),sin(a)) * (radius * sqrt((float(k)+.5)/12.));
      float t = tile;
      if (flip != 0. && dot(at,at) > 1.) {
        at /= dot(at,at);
        t += flip;
      }
      sum += visibility(t, clamp(at, vec2(-.998), vec2(.998)), depth, nl);
    }
    return sum / 13.;
  }

  float projectionMask(vec2 q, float pattern) {
    if (pattern < 0.5) return 1.0;
    if (pattern < 1.5) {
      vec2 p = abs(q);
      return smoothstep(0.025, 0.055, min(p.x, p.y)) *
             (1.0 - smoothstep(0.64, 0.69, max(p.x, p.y)));
    }
    if (pattern < 2.5) return smoothstep(0.15, 0.29, abs(fract(q.y * 5.0 + q.x) - 0.5));
    vec2 uv = q * 8.0;
    float leaves = sin(uv.x + 1.8 * sin(uv.y)) + cos(uv.y * 2.1 - uv.x * 0.68)
                 + sin(dot(uv, vec2(2.7, 0.9))) * 0.55;
    return 0.09 + 0.91 * smoothstep(-0.24, 0.54, leaves);
  }

  vec4 sampleLights(vec3 world, vec3 n, vec3 v, vec3 pigment, vec3 settings, vec3 sunDir) {
    float sunVisibility = 1.0;
    if (uSunTile >= 0.0) {
      vec3 q = (uSunProjection * vec4(world, 1.0)).xyz;
      sunVisibility = softVisibility(uSunTile, q.xy, q.z * 0.5 + 0.5, dot(n, sunDir), uSunSoftness, 0.);
      #ifdef PLAYER_SHADOWS
        if (uPlayer.w > .5) sunVisibility *= playerVisibility(world, sunDir, 100.0);
      #endif
    }
    vec3 total = vec3(0.0);
    for (int i = 0; i < ${MAX_LIGHTS}; i++) {
      if (i >= uLampCount) break;
      vec3 delta = world - uLampOrigin[i].xyz;
      float invRange = uLampOrigin[i].w;
      float d2 = max(0.00001, dot(delta, delta));
      float reach = d2 * invRange * invRange;
      if (reach >= 1.0) continue;
      float dist = sqrt(d2);
      vec3 l = -delta / dist;
      float nl = dot(n, l);
      float strength = (1.0 - reach) * (1.0 - reach) / (1.0 + 0.16 * d2);
      float tile = uLampTile[i];
      float cone = uLampColor[i].w;
      if (cone > 0.0) {
        vec3 axis = uLampAxis[i].xyz;
        float z = dot(delta, axis);
        if (z <= 0.001) continue;
        vec3 right = uLampRight[i].xyz;
        vec2 q = vec2(dot(delta, right), dot(delta, cross(right, axis))) * (cone / z);
        float r2 = dot(q, q);
        if (r2 >= 1.0) continue;
        strength *= 1.0 - smoothstep(1.0 - max(0.01, uLampAxis[i].w), 1.0, sqrt(r2));
        strength *= projectionMask(q, uLampRight[i].w);
        if (tile >= 0.0) strength *= softVisibility(tile, q, dist * invRange, nl, uLampSoftness[i], 0.);
      } else if (tile >= 0.0) {
        // Dual paraboloid projection covers a point source in two tiles.
        vec2 q = delta.xy / (dist + abs(delta.z));
        strength *= softVisibility(tile + (delta.z < 0.0 ? 1.0 : 0.0), q, dist * invRange, nl,
          uLampSoftness[i], delta.z < 0. ? -1. : 1.);
      }
      #ifdef PLAYER_SHADOWS
        if (uPlayer.w > .5 && tile >= 0.0) strength *= playerVisibility(world, l, dist);
      #endif
      float wax = max(-settings.x, 0.0);
      float metal = max(settings.x, 0.0);
      float wrap = 0.09 + wax * 0.65;
      float diffuse = max(0.0, nl + wrap) / (1.0 + wrap);
      float rough = settings.y;
      float width = 0.023 + rough * rough * 0.37;
      float lobe = width / (width + 1.0 - clamp(dot(reflect(-v, n), l), 0.0, 1.0));
      float spec = lobe * lobe * (0.025 + (2.35 + metal * 1.6) * (1.0 - rough) * (1.0 - rough));
      vec3 body = pigment * (diffuse * (0.9 - 0.78 * metal) + wax * 0.045);
      vec3 sheen = mix(vec3(1.0), pigment, metal * 0.95) * (spec * smoothstep(-0.05, 0.23, nl));
      total += (body + sheen) * (strength * uLampColor[i].rgb);
    }
    return vec4(total, sunVisibility);
  }
`;

// The depth pass reuses the same packed position, opacity and two tangent
// axes as the display. It does not run effects, lighting or camera sorting.
export const DEPTH_VERTEX = /* glsl */ `
  attribute uint aIndex;
  ${MOTION_UNIFORM}
  uniform highp sampler2D uSplats;
  uniform mat4 uProjection;
  uniform vec4 uOrigin;
  uniform vec3 uAxis, uRight;
  uniform float uCone, uSide;
  varying vec2 vLocal;
  flat varying vec3 vBrush;

  void main() {
    ${SPLAT_FRAME}
    vLocal = position.xy;
    vBrush = vec3(aAxisU.w, aAxisV.w, abs(aCenter.w));
    vec3 world = aCenter.xyz + aAxisU.xyz * position.x + aAxisV.xyz * position.y;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    if (abs(aCenter.w) < 0.09) return;
    if (uOrigin.w == 0.0) {
      gl_Position = uProjection * vec4(world, 1.0);
    } else {
      vec3 d = world - uOrigin.xyz;
      float dist = length(d);
      vec2 q;
      if (uCone > 0.0) {
        float z = dot(d, uAxis);
        if (z <= 0.001) return;
        q = vec2(dot(d, uRight), dot(d, cross(uRight, uAxis))) * (uCone / z);
      } else {
        if ((aCenter.z - uOrigin.z) * uSide < -max(length(aAxisU.xyz), length(aAxisV.xyz))) return;
        q = d.xy / max(0.001, dist + d.z * uSide);
      }
      gl_Position = vec4(q, dist * uOrigin.w * 2.0 - 1.0, 1.0);
    }
  }
`;

export const DEPTH_FRAGMENT = /* glsl */ `
  varying vec2 vLocal;
  flat varying vec3 vBrush;
  ${PROFILE_COVERAGE}
  void main() {
    if (vBrush.x >= 6.) {
      vec3 unused = vec3(0.);
      if (profileAlpha(int(vBrush.x), vLocal, vBrush.y, unused) * vBrush.z < .32) discard;
    } else if (dot(vLocal, vLocal) > 0.86) discard;
    gl_FragColor = vec4(0.0);
  }
`;
