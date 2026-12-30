import * as THREE from 'three';
import type { BakeLighting } from '../io/splatExporter.ts';
import {
  AVATAR_SPLATS, MAX_SPLATS, SCENE_SPLATS,
  type AtmosphereSettings,
  type CloneReuse,
  type PaintStroke,
  type SkyThemeId,
  type SplatBufferChunk,
  SPLAT_STRIDE,
} from '../types.ts';
import { screenCoverage } from './coverage.ts';
import { BrickPacking } from './brickPacking.ts';
import { SplatAtlas } from './splatAtlas.ts';
import { SplatRanges, type ClonePreview } from './splatRanges.ts';
import { writePaintSplats, type PackedStroke } from './paintSplats.ts';
import { SKYDOME_VERT, SKYDOME_FRAG } from './shaders/sky.ts';
import { VERTEX_SHADER, FRAGMENT_SHADER } from './shaders/splat.ts';

interface SkyPalette {
  zenith: THREE.Color;
  horizon: THREE.Color;
  ground: THREE.Color;
  sun: THREE.Color;
  fog: THREE.Color;
}

const SKY_THEMES: Record<SkyThemeId, SkyPalette> = {
  dusk: {
    zenith: new THREE.Color('#35296d'),
    horizon: new THREE.Color('#df95ac'),
    ground: new THREE.Color('#413377'),
    sun: new THREE.Color('#ffce9d'),
    fog: new THREE.Color('#b597cd'),
  },
  dawn: {
    zenith: new THREE.Color('#b95c89'),
    horizon: new THREE.Color('#ffce94'),
    ground: new THREE.Color('#90587d'),
    sun: new THREE.Color('#ffe3b0'),
    fog: new THREE.Color('#ffb88a'),
  },
  daylight: {
    zenith: new THREE.Color('#3b72cb'),
    horizon: new THREE.Color('#ffceaf'),
    ground: new THREE.Color('#437fc4'),
    sun: new THREE.Color('#fff0d2'),
    fog: new THREE.Color('#bce2fc'),
  },
  biolum: {
    zenith: new THREE.Color('#161741'),
    horizon: new THREE.Color('#37599e'),
    ground: new THREE.Color('#0e1635'),
    sun: new THREE.Color('#98f2ee'),
    fog: new THREE.Color('#315e8f'),
  },
};

type CloneWriter = (data: Float32Array, start: number, limit: number, reuse: CloneReuse) => number;

export function createSplatMaterial(texture: THREE.DataTexture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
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
      uSplats: { value: texture },
      uSelectionLinear: { value: new THREE.Matrix3() },
      uTranslation: { value: new THREE.Vector3() },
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
}

export class HybridSplatRenderer {
  public readonly mesh: THREE.Mesh;
  public readonly skyDome: THREE.Mesh;
  private readonly material: THREE.ShaderMaterial;
  private readonly skyMaterial: THREE.ShaderMaterial;

  private capacity = 32_768;
  private atlas = new SplatAtlas(this.capacity);
  private packedBricks = new BrickPacking();
  private readonly ranges = new SplatRanges();
  private readonly packedStrokes: PackedStroke[] = [];

  private readonly cameraDirection = new THREE.Vector3();
  public lastSortMs = 0;
  public coverage = 0;
  get sceneCount(): number { return this.ranges.sceneCount; }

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

    this.material = createSplatMaterial(this.atlas.texture);

    this.mesh = new THREE.Mesh(this.atlas.geometry, this.material);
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
    const { sculpt, paint, clones, avatar, sceneCount } = this.ranges;
    return { total: sceneCount + avatar.count, sculpt: sculpt.count, paint: paint.count, clones: clones.count };
  }

  /** Exclude the avatar/spawn ring and re-emit clones without editor highlights. */
  public captureScene(writeClones: (data: Float32Array, start: number, end: number) => void): SplatBufferChunk {
    const count = this.ranges.sceneCount;
    const data = this.ranges.capture(this.atlas.data);
    writeClones(data, count - this.ranges.clones.count, count);
    return { data, count };
  }

  public captureLighting(): BakeLighting {
    const u = this.material.uniforms;
    return {
      direction: u.uSunDir.value.toArray(), sun: u.uSunColor.value.toArray(),
      sky: u.uSkyColor.value.toArray(), ground: u.uGroundColor.value.toArray(),
      intensity: u.uSunIntensity.value,
    };
  }

  private reserve(count: number): void {
    const required = Math.min(MAX_SPLATS, count + AVATAR_SPLATS);
    if (required <= this.capacity) return;
    while (this.capacity < required) this.capacity *= 2;
    this.atlas.dispose();
    this.atlas = new SplatAtlas(this.capacity);
    this.mesh.geometry = this.atlas.geometry;
    this.material.uniforms.uSplats.value = this.atlas.texture;
    this.packedBricks = new BrickPacking();
  }

  public syncSplats(
    bricks: IterableIterator<SplatBufferChunk>,
    strokes: PaintStroke[],
    activeStroke: PaintStroke | null,
    cloneWriter?: CloneWriter,
    cloneCount?: number,
  ): void {
    const chunks = Array.from(bricks);
    const sculpture = chunks.reduce((sum, chunk) => sum + chunk.count, 0);
    const samples = strokes.reduce((sum, stroke) => sum + stroke.samples.length, activeStroke?.samples.length ?? 0);
    const { paint, clones, avatar, sculpt } = this.ranges;
    const oldPaint = { ...paint }, oldClones = { ...clones };
    const original = this.atlas.data;
    this.reserve(sculpture + samples + (cloneCount ?? 0));
    this.ranges.place(this.capacity, sculpture, samples, cloneCount ?? 0);

    const retainedPaint = Math.min(oldPaint.count, paint.count);
    const retainedClones = Math.min(oldClones.count, clones.count);
    const data = this.atlas.data;
    const movedPaint = paint.start !== oldPaint.start || data !== original;
    const movedClones = clones.start !== oldClones.start || data !== original;
    const move = (from: number, to: number, count: number) => {
      if (count) data.set(original.subarray(from * SPLAT_STRIDE, (from + count) * SPLAT_STRIDE), to * SPLAT_STRIDE);
    };
    // On an overlapping move, copy whichever span would be overwritten first.
    if (movedClones && clones.start >= oldClones.start) move(oldClones.start, clones.start, retainedClones);
    if (movedPaint) move(oldPaint.start, paint.start, retainedPaint);
    if (movedClones && clones.start < oldClones.start) move(oldClones.start, clones.start, retainedClones);

    // Writers without a size hint append at the logical end of the scene.
    // Keep that tail free even when there are no strokes before the clones.
    const sculptLimit = cloneWriter && cloneCount === undefined && !paint.count
      ? clones.start : this.ranges.sculptLimit;
    const runs = this.packedBricks.pack(this.atlas, chunks, sculpt.count, sculptLimit);
    this.ranges.setSculptRuns(runs);
    writePaintSplats(data, paint.start, paint.start + paint.count, strokes, activeStroke, {
      entries: this.packedStrokes,
      retained: retainedPaint,
      changed: (start, count) => { if (!movedPaint) this.atlas.changed(start, count); },
    });
    if (movedPaint) this.atlas.changed(paint.start, paint.count);

    const limit = Math.min(avatar.start, clones.start + SCENE_SPLATS - sculpt.count - paint.count);
    clones.count = cloneWriter ? this.packClones(cloneWriter, retainedClones, limit, movedClones) : 0;
  }

  private packClones(writer: CloneWriter, count: number, limit: number, relocated: boolean): number {
    const { start: cloneStart } = this.ranges.clones;
    let dirty = cloneStart;
    const written = writer(this.atlas.data, cloneStart, limit, {
      count,
      keep: (start, length) => {
        if (relocated) return;
        this.atlas.changed(dirty, start - dirty);
        dirty = start + length;
      },
    });
    this.atlas.changed(dirty, cloneStart + written - dirty);
    return written;
  }

  /** A transform leaves the clone count and avatar offset unchanged. */
  public updateMovingClones(writer: CloneWriter): void {
    const { start, count } = this.ranges.clones;
    this.packClones(writer, count, start + count, false);
  }

  public updateDynamicTail(writer: (data: Float32Array, start: number, limit: number) => number): void {
    const { avatar } = this.ranges;
    avatar.count = writer(this.atlas.data, avatar.start, this.capacity);
    this.atlas.changed(avatar.start, avatar.count);
  }

  public update(camera: THREE.Camera, elapsedSeconds: number, preview?: ClonePreview): void {
    this.material.uniforms.uCameraPos.value.copy(camera.position);
    this.material.uniforms.uTime.value = elapsedSeconds;
    this.skyDome.position.copy(camera.position);

    const direction = camera.getWorldDirection(this.cameraDirection);
    const ranges = preview ? this.ranges.preview(preview) : this.ranges.drawOrder;
    if (preview) {
      this.material.uniforms.uTranslation.value.copy(preview.delta);
      const basis: THREE.Matrix3 = this.material.uniforms.uSelectionLinear.value;
      if (preview.linear) basis.copy(preview.linear);
      else basis.identity();
    }
    this.coverage = screenCoverage(camera, this.atlas.data, ranges, this.sceneCount);
    const t0 = performance.now();
    if (this.atlas.update(direction, ranges)) {
      this.lastSortMs = performance.now() - t0;
    }
  }

  public dispose(): void {
    this.atlas.dispose();
    this.material.dispose();
    this.skyDome.geometry.dispose();
    this.skyMaterial.dispose();
  }
}
