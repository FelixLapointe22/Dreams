import * as THREE from 'three';
import {
  MAX_SPLATS,
  type AtmosphereSettings,
  type PaintStroke,
  type SkyThemeId,
  type SplatBufferChunk,
  SPLAT_STRIDE,
} from '../types';

interface SkyPalette {
  zenith: THREE.Color;
  horizon: THREE.Color;
  ground: THREE.Color;
  sun: THREE.Color;
  fog: THREE.Color;
}

const SKY_THEMES: Record<SkyThemeId, SkyPalette> = {
  dusk: {
    zenith: new THREE.Color('#131b26'),
    horizon: new THREE.Color('#3b2c26'),
    ground: new THREE.Color('#1b1614'),
    sun: new THREE.Color('#ffbe7b'),
    fog: new THREE.Color('#2a2320'),
  },
  dawn: {
    zenith: new THREE.Color('#1f2f44'),
    horizon: new THREE.Color('#7c4d3a'),
    ground: new THREE.Color('#261d1a'),
    sun: new THREE.Color('#ffd39b'),
    fog: new THREE.Color('#4c362e'),
  },
  daylight: {
    zenith: new THREE.Color('#2d547a'),
    horizon: new THREE.Color('#7ea1b8'),
    ground: new THREE.Color('#38342e'),
    sun: new THREE.Color('#fff5e4'),
    fog: new THREE.Color('#5d778a'),
  },
  biolum: {
    zenith: new THREE.Color('#091319'),
    horizon: new THREE.Color('#12292e'),
    ground: new THREE.Color('#0a1012'),
    sun: new THREE.Color('#8ee8d8'),
    fog: new THREE.Color('#0f2024'),
  },
};

const SKYDOME_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKYDOME_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uGroundColor;
  uniform float uSunIntensity;
  uniform float uStudioLighting;

  varying vec3 vWorldDir;

  void main() {
    vec3 dir = normalize(vWorldDir);
    if (uStudioLighting > 0.5) {
      float g = smoothstep(-0.35, 0.65, dir.y);
      vec3 studioCol = mix(vec3(0.12, 0.115, 0.11), vec3(0.20, 0.195, 0.185), g);
      gl_FragColor = vec4(studioCol, 1.0);
      return;
    }

    float up = clamp(dir.y, 0.0, 1.0);
    float down = clamp(-dir.y, 0.0, 1.0);

    vec3 sky = mix(uHorizonColor, uZenithColor, pow(up, 0.58));
    sky = mix(sky, uGroundColor, smoothstep(0.0, 0.35, down));

    // Solar halo & soft sun disc
    float sunCos = max(0.0, dot(dir, normalize(uSunDir)));
    vec3 halo = uSunColor * (pow(sunCos, 9.0) * 0.24 + pow(sunCos, 64.0) * 0.48) * uSunIntensity;
    float disc = smoothstep(0.9982, 0.9994, sunCos);
    vec3 sunDisc = uSunColor * disc * 1.8 * uSunIntensity;

    gl_FragColor = vec4(sky + halo + sunDisc, 1.0);
  }
`;

const VERTEX_SHADER = /* glsl */ `
  attribute vec4 aCenter;    // xyz: center, w: opacity
  attribute vec4 aAxisU;     // xyz: tangent U * rx, w: profileId
  attribute vec4 aAxisV;     // xyz: tangent V * ry, w: seed
  attribute vec4 aColor;     // rgb: color, w: roughness
  attribute vec4 aMaterial;  // x: glow, y: thickness, z: waxMetal, w: hueCycle
  attribute vec2 aEffect;    // x: effectId (0..5), y: effectAmount

  uniform vec3 uCameraPos;
  uniform float uTime;
  uniform float uWindStrength;

  varying vec2 vUv;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vOpacity;
  varying float vProfile;
  varying float vSeed;
  varying float vRoughness;
  varying float vGlow;
  varying float vWaxMetal;
  varying float vHueCycle;

  void main() {
    vec3 center = aCenter.xyz;
    vec3 axisU = aAxisU.xyz;
    vec3 axisV = aAxisV.xyz;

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
    vHueCycle = aMaterial.w;

    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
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
  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vOpacity;
  varying float vProfile;
  varying float vSeed;
  varying float vRoughness;
  varying float vGlow;
  varying float vWaxMetal;
  varying float vHueCycle;

  vec3 rotateHue(vec3 col, float angle) {
    const vec3 k = vec3(0.577350269);
    float cosA = cos(angle);
    return col * cosA + cross(k, col) * sin(angle) + k * dot(k, col) * (1.0 - cosA);
  }

  void main() {
    vec2 u = vUv;
    float alpha = 0.0;
    vec3 normalPerturb = vec3(0.0);

    int pid = int(floor(vProfile + 0.5));

    if (pid == 0) {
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
    if (vHueCycle > 0.005) {
      baseCol = clamp(rotateHue(baseCol, uTime * vHueCycle * 3.8 + vSeed * 0.8), 0.0, 1.0);
    }

    vec3 N = normalize(vNormal + normalPerturb * 0.55);
    vec3 V = normalize(uCameraPos - vWorldPos);
    vec3 L = normalize(uSunDir);

    vec3 litColor = baseCol;

    if (uStudioLighting > 0.5) {
      float form = 0.82 + 0.18 * max(0.0, dot(N, normalize(V + vec3(0.0, 0.45, 0.0))));
      litColor = baseCol * form + baseCol * vGlow * 0.75;
    } else {
      float wax = clamp(-vWaxMetal, 0.0, 1.0);
      float metal = clamp(vWaxMetal, 0.0, 1.0);

      float ndl = dot(N, L);
      float wrap = mix(0.32, 0.92, wax);
      float wrapDiffuse = clamp((ndl + wrap) / (1.0 + wrap), 0.0, 1.0);

      float hemi = N.y * 0.5 + 0.5;
      vec3 ambient = mix(uGroundColor, uSkyColor, hemi) * 0.55;
      vec3 direct = uSunColor * (wrapDiffuse * 0.88 * uSunIntensity);

      // Waxy subsurface backlit transmission when looking towards the sun
      float backScatter = pow(clamp(dot(V, -L) * 0.5 + 0.5, 0.0, 1.0), 3.0) * (1.0 - max(0.0, ndl) * 0.5);
      vec3 sss = baseCol * uSunColor * (wax * backScatter * 0.62 * uSunIntensity);

      // Metallic sky reflection + specular highlight
      vec3 R = reflect(-V, N);
      vec3 envSky = mix(uGroundColor, uSkyColor, smoothstep(-0.25, 0.6, R.y));
      float envSun = pow(max(0.0, dot(R, L)), mix(64.0, 6.0, vRoughness));
      vec3 envColor = envSky * mix(1.0, 0.45, vRoughness) + uSunColor * envSun * uSunIntensity * 0.75;

      vec3 H = normalize(L + V);
      float shininess = mix(110.0, 7.0, clamp(vRoughness, 0.04, 1.0));
      float specStrength = mix(0.62, 0.04, clamp(vRoughness, 0.0, 1.0));
      vec3 specTint = mix(vec3(1.0), baseCol, metal * 0.85);
      vec3 spec = specTint * uSunColor * (pow(max(0.0, dot(N, H)), shininess) * specStrength * uSunIntensity * max(0.0, ndl + 0.2));

      float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.2);
      vec3 diffuseTerm = baseCol * (ambient + direct) * (1.0 - metal * 0.78);
      vec3 metalTerm = mix(vec3(1.0), baseCol, 0.78) * envColor * (metal * (0.65 + 0.35 * fresnel));
      vec3 rim = uSkyColor * (fresnel * 0.14 * (1.0 - metal * 0.5));

      litColor = diffuseTerm + sss + metalTerm + spec + rim;
      litColor += baseCol * (vGlow * 1.85);

      // Atmospheric distance fog with forward solar Mie glow
      if (uFogDensity > 0.005) {
        float dist = length(uCameraPos - vWorldPos);
        float fogNear = mix(24.0, 5.5, uFogDensity);
        float fogFar = mix(72.0, 22.0, uFogDensity);
        float fogAmt = smoothstep(fogNear, fogFar, dist) * clamp(uFogDensity * 1.15, 0.0, 0.94);
        float sunMie = pow(max(0.0, dot(-V, L)), 6.0) * 0.45 * uSunIntensity;
        vec3 tintedFog = mix(uFogColor, uSunColor, clamp(sunMie, 0.0, 0.65));
        litColor = mix(litColor, tintedFog, fogAmt);
      }
    }

    gl_FragColor = vec4(litColor * alpha, alpha);
  }
`;

const SORT_BUCKETS = 4096;

export class HybridSplatRenderer {
  public readonly mesh: THREE.Mesh;
  public readonly skyDome: THREE.Mesh;
  private readonly geometry: THREE.InstancedBufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly skyMaterial: THREE.ShaderMaterial;

  private rawData = new Float32Array(MAX_SPLATS * SPLAT_STRIDE);
  private totalSplats = 0;
  private staticSplatCount = 0;
  private sculptSplatCount = 0;
  private paintSplatCount = 0;
  private cloneSplatCount = 0;

  private bufCenter = new Float32Array(MAX_SPLATS * 4);
  private bufAxisU = new Float32Array(MAX_SPLATS * 4);
  private bufAxisV = new Float32Array(MAX_SPLATS * 4);
  private bufColor = new Float32Array(MAX_SPLATS * 4);
  private bufMaterial = new Float32Array(MAX_SPLATS * 4);
  private bufEffect = new Float32Array(MAX_SPLATS * 2);

  private attrCenter: THREE.InstancedBufferAttribute;
  private attrAxisU: THREE.InstancedBufferAttribute;
  private attrAxisV: THREE.InstancedBufferAttribute;
  private attrColor: THREE.InstancedBufferAttribute;
  private attrMaterial: THREE.InstancedBufferAttribute;
  private attrEffect: THREE.InstancedBufferAttribute;

  private depthBuckets = new Uint16Array(MAX_SPLATS);
  private bucketCounts = new Uint32Array(SORT_BUCKETS);
  private sortedIndices = new Uint32Array(MAX_SPLATS);

  private lastSortCamDir = new THREE.Vector3(0, 0, 1);
  private lastSortCamPos = new THREE.Vector3(999, 999, 999);
  private needsResort = true;
  public lastSortMs = 0;

  constructor() {
    // 3D Procedural Sky Dome
    this.skyMaterial = new THREE.ShaderMaterial({
      vertexShader: SKYDOME_VERT,
      fragmentShader: SKYDOME_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.62, 0.78, 0.44).normalize() },
        uSunColor: { value: SKY_THEMES.dusk.sun.clone() },
        uZenithColor: { value: SKY_THEMES.dusk.zenith.clone() },
        uHorizonColor: { value: SKY_THEMES.dusk.horizon.clone() },
        uGroundColor: { value: SKY_THEMES.dusk.ground.clone() },
        uSunIntensity: { value: 1.05 },
        uStudioLighting: { value: 0.0 },
      },
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(95, 32, 20), this.skyMaterial);
    this.skyDome.frustumCulled = false;
    this.skyDome.renderOrder = -10;

    // Instanced Splat Geometry
    const baseQuad = new THREE.PlaneGeometry(2, 2);
    this.geometry = new THREE.InstancedBufferGeometry();
    this.geometry.index = baseQuad.index;
    this.geometry.attributes.position = baseQuad.attributes.position;
    this.geometry.instanceCount = 0;

    this.attrCenter = new THREE.InstancedBufferAttribute(this.bufCenter, 4);
    this.attrAxisU = new THREE.InstancedBufferAttribute(this.bufAxisU, 4);
    this.attrAxisV = new THREE.InstancedBufferAttribute(this.bufAxisV, 4);
    this.attrColor = new THREE.InstancedBufferAttribute(this.bufColor, 4);
    this.attrMaterial = new THREE.InstancedBufferAttribute(this.bufMaterial, 4);
    this.attrEffect = new THREE.InstancedBufferAttribute(this.bufEffect, 2);

    this.attrCenter.setUsage(THREE.DynamicDrawUsage);
    this.attrAxisU.setUsage(THREE.DynamicDrawUsage);
    this.attrAxisV.setUsage(THREE.DynamicDrawUsage);
    this.attrColor.setUsage(THREE.DynamicDrawUsage);
    this.attrMaterial.setUsage(THREE.DynamicDrawUsage);
    this.attrEffect.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('aCenter', this.attrCenter);
    this.geometry.setAttribute('aAxisU', this.attrAxisU);
    this.geometry.setAttribute('aAxisV', this.attrAxisV);
    this.geometry.setAttribute('aColor', this.attrColor);
    this.geometry.setAttribute('aMaterial', this.attrMaterial);
    this.geometry.setAttribute('aEffect', this.attrEffect);

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        uCameraPos: { value: new THREE.Vector3() },
        uTime: { value: 0 },
        uWindStrength: { value: 0.85 },
        uSunDir: { value: new THREE.Vector3(0.62, 0.78, 0.44).normalize() },
        uSunColor: { value: SKY_THEMES.dusk.sun.clone() },
        uSkyColor: { value: new THREE.Color('#6f8aa3') },
        uGroundColor: { value: new THREE.Color('#3b2c23') },
        uFogColor: { value: SKY_THEMES.dusk.fog.clone() },
        uSunIntensity: { value: 1.05 },
        uFogDensity: { value: 0.28 },
        uStudioLighting: { value: 0.0 },
      },
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  public setStudioLighting(enabled: boolean): void {
    const val = enabled ? 1.0 : 0.0;
    this.material.uniforms.uStudioLighting.value = val;
    this.skyMaterial.uniforms.uStudioLighting.value = val;
  }

  public applyAtmosphere(atmo: AtmosphereSettings): void {
    const palette = SKY_THEMES[atmo.theme] ?? SKY_THEMES.dusk;
    const az = (atmo.sunAzimuth * Math.PI) / 180;
    const el = (atmo.sunElevation * Math.PI) / 180;
    const cosEl = Math.cos(el);
    const sunDir = new THREE.Vector3(
      Math.cos(az) * cosEl,
      Math.sin(el),
      Math.sin(az) * cosEl
    ).normalize();

    this.material.uniforms.uSunDir.value.copy(sunDir);
    this.material.uniforms.uSunColor.value.copy(palette.sun);
    this.material.uniforms.uSkyColor.value.copy(palette.horizon).lerp(palette.zenith, 0.4);
    this.material.uniforms.uGroundColor.value.copy(palette.ground).multiplyScalar(1.45);
    this.material.uniforms.uFogColor.value.copy(palette.fog);
    this.material.uniforms.uSunIntensity.value = atmo.sunIntensity;
    this.material.uniforms.uFogDensity.value = atmo.fogDensity;
    this.material.uniforms.uWindStrength.value = atmo.windStrength;

    this.skyMaterial.uniforms.uSunDir.value.copy(sunDir);
    this.skyMaterial.uniforms.uSunColor.value.copy(palette.sun);
    this.skyMaterial.uniforms.uZenithColor.value.copy(palette.zenith);
    this.skyMaterial.uniforms.uHorizonColor.value.copy(palette.horizon);
    this.skyMaterial.uniforms.uGroundColor.value.copy(palette.ground);
    this.skyMaterial.uniforms.uSunIntensity.value = atmo.sunIntensity;
  }

  public getCounts(): { total: number; sculpt: number; paint: number; clones: number } {
    return {
      total: this.totalSplats,
      sculpt: this.sculptSplatCount,
      paint: this.paintSplatCount,
      clones: this.cloneSplatCount,
    };
  }

  public syncSplats(
    bricks: IterableIterator<SplatBufferChunk>,
    strokes: PaintStroke[],
    activeStroke: PaintStroke | null,
    cloneWriter?: (buf: Float32Array, startCursor: number, maxSplats: number) => number
  ): void {
    let cursor = 0;

    for (const chunk of bricks) {
      const spaceLeft = MAX_SPLATS - cursor;
      if (spaceLeft <= 0) break;
      const toCopy = Math.min(chunk.count, spaceLeft);
      this.rawData.set(chunk.data.subarray(0, toCopy * SPLAT_STRIDE), cursor * SPLAT_STRIDE);
      cursor += toCopy;
    }
    this.sculptSplatCount = cursor;

    const allStrokes = activeStroke ? [...strokes, activeStroke] : strokes;
    const uVec = new THREE.Vector3();
    const vVec = new THREE.Vector3();
    const nVec = new THREE.Vector3();
    const tVec = new THREE.Vector3();

    for (let sIdx = 0; sIdx < allStrokes.length; sIdx++) {
      const stroke = allStrokes[sIdx];
      const samples = stroke.samples;
      const waxMetal = stroke.waxMetal ?? 0;
      const hueCycle = stroke.hueCycle ?? 0;
      const effect = stroke.effect ?? 0;
      const effectAmount = stroke.effectAmount ?? 0;

      for (let i = 0; i < samples.length; i++) {
        if (cursor >= MAX_SPLATS) break;
        const pt = samples[i];
        nVec.set(pt.normal[0], pt.normal[1], pt.normal[2]).normalize();
        tVec.set(pt.tangent[0], pt.tangent[1], pt.tangent[2]);
        if (tVec.lengthSq() < 1e-6) tVec.set(1, 0, 0);
        tVec.normalize();

        uVec.copy(tVec);
        vVec.crossVectors(nVec, uVec);
        if (vVec.lengthSq() < 1e-5) {
          uVec.set(0, 1, 0).cross(nVec);
          if (uVec.lengthSq() < 1e-5) uVec.set(1, 0, 0);
          uVec.normalize();
          vVec.crossVectors(nVec, uVec);
        }
        vVec.normalize();
        uVec.crossVectors(vVec, nVec).normalize();

        const seed = (((sIdx * 7919 + i * 104729) >>> 0) % 10000) / 10000;
        const ruffleAngle = (seed - 0.5) * stroke.ruffle * 2.4;
        const cosR = Math.cos(ruffleAngle);
        const sinR = Math.sin(ruffleAngle);

        const rux = uVec.x * cosR + vVec.x * sinR;
        const ruy = uVec.y * cosR + vVec.y * sinR;
        const ruz = uVec.z * cosR + vVec.z * sinR;

        let rvx = -uVec.x * sinR + vVec.x * cosR;
        let rvy = -uVec.y * sinR + vVec.y * cosR;
        let rvz = -uVec.z * sinR + vVec.z * cosR;

        if (stroke.ruffle > 0.02) {
          const lift = (seed - 0.35) * stroke.ruffle * 0.75;
          rvx += nVec.x * lift;
          rvy += nVec.y * lift;
          rvz += nVec.z * lift;
          const invL = 1 / Math.max(1e-5, Math.hypot(rvx, rvy, rvz));
          rvx *= invL;
          rvy *= invL;
          rvz *= invL;
        }

        const baseR = pt.radius * stroke.looseness;
        const rx = baseR * stroke.anisotropy;
        const ry = stroke.profile === 2 ? baseR * 1.95 : baseR;
        const thickness = stroke.profile === 0 ? 0.55 : 0.32;

        const baseOffset = cursor * SPLAT_STRIDE;
        this.rawData[baseOffset] = pt.position[0];
        this.rawData[baseOffset + 1] = pt.position[1];
        this.rawData[baseOffset + 2] = pt.position[2];
        this.rawData[baseOffset + 3] = pt.opacity;
        this.rawData[baseOffset + 4] = rux * rx;
        this.rawData[baseOffset + 5] = ruy * rx;
        this.rawData[baseOffset + 6] = ruz * rx;
        this.rawData[baseOffset + 7] = stroke.profile;
        this.rawData[baseOffset + 8] = rvx * ry;
        this.rawData[baseOffset + 9] = rvy * ry;
        this.rawData[baseOffset + 10] = rvz * ry;
        this.rawData[baseOffset + 11] = seed;
        this.rawData[baseOffset + 12] = pt.color[0];
        this.rawData[baseOffset + 13] = pt.color[1];
        this.rawData[baseOffset + 14] = pt.color[2];
        this.rawData[baseOffset + 15] = stroke.roughness;
        this.rawData[baseOffset + 16] = stroke.glow;
        this.rawData[baseOffset + 17] = thickness;
        this.rawData[baseOffset + 18] = waxMetal;
        this.rawData[baseOffset + 19] = hueCycle;
        this.rawData[baseOffset + 20] = effect;
        this.rawData[baseOffset + 21] = effectAmount;

        cursor++;
      }
    }

    this.paintSplatCount = cursor - this.sculptSplatCount;

    if (cloneWriter) {
      const addedClones = cloneWriter(this.rawData, cursor, MAX_SPLATS - 120);
      this.cloneSplatCount = addedClones;
      cursor += addedClones;
    } else {
      this.cloneSplatCount = 0;
    }

    this.staticSplatCount = cursor;
    this.totalSplats = cursor;
    this.needsResort = true;
  }

  /** Fast O(1) tail update for dynamic avatar / spawn ring splats without rebuilding static geometry */
  public updateDynamicTail(
    tailWriter: (buf: Float32Array, startCursor: number, maxSplats: number) => number,
    forceSort = false
  ): void {
    const added = tailWriter(this.rawData, this.staticSplatCount, MAX_SPLATS);
    const nextTotal = this.staticSplatCount + added;
    if (forceSort || nextTotal !== this.totalSplats) {
      this.needsResort = true;
    }
    this.totalSplats = nextTotal;
  }

  public update(camera: THREE.Camera, elapsedSeconds: number): void {
    this.material.uniforms.uCameraPos.value.copy(camera.position);
    this.material.uniforms.uTime.value = elapsedSeconds;
    this.skyDome.position.copy(camera.position);

    if (this.totalSplats === 0) {
      this.geometry.instanceCount = 0;
      this.lastSortMs = 0;
      return;
    }

    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    const angleMoved = 1 - camDir.dot(this.lastSortCamDir);
    const posMoved = camera.position.distanceToSquared(this.lastSortCamPos);

    if (!this.needsResort && angleMoved < 0.0004 && posMoved < 0.0025) {
      return;
    }

    const t0 = performance.now();
    this.sortBackToFront(camera.position, camDir);
    this.lastSortCamDir.copy(camDir);
    this.lastSortCamPos.copy(camera.position);
    this.needsResort = false;
    this.lastSortMs = performance.now() - t0;
  }

  private sortBackToFront(camPos: THREE.Vector3, camDir: THREE.Vector3): void {
    const n = this.totalSplats;
    const raw = this.rawData;
    const cx = camPos.x;
    const cy = camPos.y;
    const cz = camPos.z;
    const dx = camDir.x;
    const dy = camDir.y;
    const dz = camDir.z;

    let minZ = Infinity;
    let maxZ = -Infinity;

    for (let i = 0; i < n; i++) {
      const off = i * SPLAT_STRIDE;
      const z = (raw[off] - cx) * dx + (raw[off + 1] - cy) * dy + (raw[off + 2] - cz) * dz;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }

    const span = Math.max(1e-4, maxZ - minZ);
    const scale = (SORT_BUCKETS - 1) / span;
    const counts = this.bucketCounts;
    counts.fill(0);

    for (let i = 0; i < n; i++) {
      const off = i * SPLAT_STRIDE;
      const z = (raw[off] - cx) * dx + (raw[off + 1] - cy) * dy + (raw[off + 2] - cz) * dz;
      let b = Math.floor((maxZ - z) * scale);
      if (b < 0) b = 0;
      else if (b >= SORT_BUCKETS) b = SORT_BUCKETS - 1;
      this.depthBuckets[i] = b;
      counts[b]++;
    }

    let running = 0;
    for (let b = 0; b < SORT_BUCKETS; b++) {
      const c = counts[b];
      counts[b] = running;
      running += c;
    }

    const order = this.sortedIndices;
    for (let i = 0; i < n; i++) {
      const b = this.depthBuckets[i];
      order[counts[b]++] = i;
    }

    const bC = this.bufCenter;
    const bU = this.bufAxisU;
    const bV = this.bufAxisV;
    const bCol = this.bufColor;
    const bMat = this.bufMaterial;
    const bEff = this.bufEffect;

    for (let outIdx = 0; outIdx < n; outIdx++) {
      const srcOff = order[outIdx] * SPLAT_STRIDE;
      const o4 = outIdx * 4;
      const o2 = outIdx * 2;

      bC[o4] = raw[srcOff];
      bC[o4 + 1] = raw[srcOff + 1];
      bC[o4 + 2] = raw[srcOff + 2];
      bC[o4 + 3] = raw[srcOff + 3];

      bU[o4] = raw[srcOff + 4];
      bU[o4 + 1] = raw[srcOff + 5];
      bU[o4 + 2] = raw[srcOff + 6];
      bU[o4 + 3] = raw[srcOff + 7];

      bV[o4] = raw[srcOff + 8];
      bV[o4 + 1] = raw[srcOff + 9];
      bV[o4 + 2] = raw[srcOff + 10];
      bV[o4 + 3] = raw[srcOff + 11];

      bCol[o4] = raw[srcOff + 12];
      bCol[o4 + 1] = raw[srcOff + 13];
      bCol[o4 + 2] = raw[srcOff + 14];
      bCol[o4 + 3] = raw[srcOff + 15];

      bMat[o4] = raw[srcOff + 16];
      bMat[o4 + 1] = raw[srcOff + 17];
      bMat[o4 + 2] = raw[srcOff + 18];
      bMat[o4 + 3] = raw[srcOff + 19];

      bEff[o2] = raw[srcOff + 20];
      bEff[o2 + 1] = raw[srcOff + 21];
    }

    this.attrCenter.needsUpdate = true;
    this.attrAxisU.needsUpdate = true;
    this.attrAxisV.needsUpdate = true;
    this.attrColor.needsUpdate = true;
    this.attrMaterial.needsUpdate = true;
    this.attrEffect.needsUpdate = true;
    this.geometry.instanceCount = n;
  }
}
