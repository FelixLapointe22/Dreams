import { ISOLATION } from './isolation.ts';

export const SKYDOME_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = wp.xyz - cameraPosition;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const SKYDOME_FRAG = /* glsl */ `
  precision highp float;
  ${ISOLATION}
  uniform bool uIsolation, uDesert;
  uniform bool uBounceOnly;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uGroundColor;
  uniform float uSunIntensity;
  uniform float uStudioLighting, uAmbient;

  varying vec3 vWorldDir;

  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  float noise(vec2 p) {
    vec2 cell = floor(p);
    vec2 f = smoothstep(0., 1., fract(p));
    return mix(mix(hash(cell), hash(cell + vec2(1., 0.)), f.x),
               mix(hash(cell + vec2(0., 1.)), hash(cell + vec2(1.)), f.x), f.y);
  }

  void main() {
    if (uBounceOnly) { gl_FragColor = vec4(0.,0.,0.,1.); return; }
    vec3 dir = normalize(vWorldDir);
    if (uStudioLighting > 0.5) {
      float g = smoothstep(-0.35, 0.65, dir.y);
      vec3 studioCol = mix(vec3(0.12, 0.115, 0.11), vec3(0.20, 0.195, 0.185), g);
      gl_FragColor = vec4(uIsolation ? quiet(studioCol) : studioCol, 1.0);
      return;
    }

    // Warm light along the horizon, layered ridgelines and a sea of clouds.
    float h = dir.y + (uDesert ? -.015 : .19);
    vec3 sky = mix(uHorizonColor, uZenithColor, smoothstep(-.04, .37, h));
    sky = mix(sky, uGroundColor, smoothstep(.0, .55, -h));
    float night = 1. - smoothstep(.12, .55, uHorizonColor.r);
    if (h > -.45 && h < .025) {
      vec2 bearing = normalize(dir.xz + vec2(.00001));
      for (int i = 0; i < 3; i++) {
        float layer = float(i);
        vec2 p = bearing * (8. + layer * 3.) + layer * 43.;
        float hills = .11 * noise(p) + .036 * noise(p * 3.) + .009 * noise(p * 11.);
        float ridge = hills - .13 - layer * .084;
        float fog = 1. - smoothstep(.0, .15, ridge - h);
        vec3 distant = mix(uZenithColor, uGroundColor, layer * .4);
        sky = mix(sky, distant, (.21 + layer * .14) * fog * (1. - smoothstep(ridge-.021, ridge, h)));
      }
    }
    if (h < -.04) {
      vec2 uv = dir.xz / max(.16, -h + .26);
      float mist = noise(uv * 2.5) * .66 + noise(uv * 7.) * .24 + noise(uv * 23.) * .1;
      float clouds = smoothstep(.32, .83, mist) * smoothstep(.04, .34, -h);
      sky = mix(sky, mix(uHorizonColor, vec3(.9,.96,1.), .5), clouds * mix(.56, .12, night));
    }
    if (uDesert) {
      // Dust at the horizon and broad, wind-stretched high clouds.
      vec2 uv = dir.xz / max(.095, dir.y + .14) * vec2(1.65, 6.2);
      float veil = .66 * noise(uv) + .26 * noise(uv * 2.1) + .08 * noise(uv * 5.);
      float cloud = smoothstep(.55, .82, veil) * smoothstep(.045, .31, h);
      sky = mix(sky, vec3(1., .913, .787), cloud * .49);
    } else {
      vec2 stars = vec2(atan(dir.z, dir.x) * 62., h * 62.);
      float dotSize = hash(floor(stars));
      float spark = (1. - smoothstep(.0, .11, length(fract(stars) - .5))) * smoothstep(.957, 1., dotSize);
      sky += spark * (.28 + night) * (.3 + smoothstep(-.3, .12, h));
    }

    // Solar halo & soft sun disc
    float sunCos = max(0.0, dot(dir, normalize(uSunDir)));
    vec3 halo = uSunColor * (pow(sunCos, 9.0) * 0.24 + pow(sunCos, 64.0) * 0.48) * uSunIntensity;
    float disc = smoothstep(0.9982, 0.9994, sunCos);
    vec3 sunDisc = uSunColor * disc * 1.8 * uSunIntensity;

    gl_FragColor = vec4(sky * uAmbient + halo + sunDisc, 1.0);
    #include <colorspace_fragment>
    if (uIsolation) gl_FragColor.rgb = quiet(gl_FragColor.rgb);
  }
`;
