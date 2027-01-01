import * as THREE from 'three';
import type { BakeLighting } from '../io/splatExporter.ts';
import {
  AVATAR_SPLATS,
  type AtmosphereSettings,
  type CloneReuse,
  type PaintStroke,
  type SkyThemeId,
  type SplatBufferChunk,
  SPLAT_STRIDE,
} from '../types.ts';
import { SceneLighting, lightUniforms, type LightSources } from './sceneLighting.ts';
import type { Casters } from './shadowAtlas.ts';
import { MOTION_SLOTS } from './layout.ts';
import { EDIT_LAYER_MIN, SplatBounds, VisibleRanges, type EditDetail } from './visibility.ts';
import { screenCoverage } from './coverage.ts';
import { BrickPacking } from './brickPacking.ts';
import { SplatAtlas } from './splatAtlas.ts';
import { GroundRenderer } from './groundRenderer.ts';
import { ScreenSpaceReflections } from './screenSpaceReflections.ts';
import { SplatRanges, type SplatRange, type ClonePreview, type PlaybackRun } from './splatRanges.ts';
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
  desert: {
    zenith: new THREE.Color('#1d93c0'),
    horizon: new THREE.Color('#ffd595'),
    ground: new THREE.Color('#ba6e56'),
    sun: new THREE.Color('#ffe3af'),
    fog: new THREE.Color('#ffc78b'),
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

// Bind the same live uniforms to the scene, the brush and the finish swatch.
export function createFinishLighting() {
  return {
    ...lightUniforms(),
    uLinear: { value: false },
    uSurfacePass: { value: false },
    uContactMap: { value: null as THREE.Texture | null },
    uContactStrength: { value: 0 },
    uPixel: { value: new THREE.Vector2() },
    uBounce: { value: null as THREE.Data3DTexture | null },
    uBounceNormal: { value: null as THREE.Data3DTexture | null },
    uBounceMin: { value: new THREE.Vector3() },
    uBounceSize: { value: new THREE.Vector3() },
    uBounceForce: { value: 0 },
    uBounceOnly: { value: false },
    uSunDir: { value: new THREE.Vector3(0.62, 0.78, 0.44).normalize() },
    uSunColor: { value: SKY_THEMES.dusk.sun.clone() },
    uSkyColor: { value: new THREE.Color('#6f8aa3') },
    uGroundColor: { value: new THREE.Color('#3b2c23') },
    uSunIntensity: { value: 1.05 },
    uStudioLighting: { value: 0.0 },
  };
}

export type FinishLighting = ReturnType<typeof createFinishLighting>;

export function createSplatMaterial(texture: THREE.DataTexture, lighting = createFinishLighting(),
  poses?: THREE.Matrix4[]): THREE.ShaderMaterial {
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
      uMotion: { value: poses ?? Array.from({ length: MOTION_SLOTS }, () => new THREE.Matrix4()) },
      uSelectionLinear: { value: new THREE.Matrix3() },
      uTranslation: { value: new THREE.Vector3() },
      uCameraPos: { value: new THREE.Vector3() },
      uTime: { value: 0 },
      uWindStrength: { value: 0.85 },
      uPlay: { value: false },
      uEditPreview: { value: 0 },
      ...lighting,
      uFogColor: { value: SKY_THEMES.dusk.fog.clone() },
      uFogDensity: { value: 0.28 },
    },
  });
}

export class HybridSplatRenderer {
  public readonly mesh: THREE.Mesh;
  public readonly skyDome: THREE.Mesh;
  readonly floors: GroundRenderer;
  private reflections?: ScreenSpaceReflections;
  private floorCount = 0;
  private marks: readonly SplatRange[] = [];
  private display?: readonly SplatRange[];
  private group = false;
  private hideSurroundings = false;
  readonly finishLighting = createFinishLighting();
  readonly lighting = new SceneLighting(this.finishLighting);
  private readonly material: THREE.ShaderMaterial;
  private readonly skyMaterial: THREE.ShaderMaterial;

  private capacity: number;
  private atlas: SplatAtlas;
  private packedBricks = new BrickPacking();
  private readonly ranges = new SplatRanges();
  private visible?: VisibleRanges;
  private readonly packedStrokes: PackedStroke[] = [];
  private readonly strokeBounds = new WeakMap<PackedStroke, SplatBounds>();
  private paintRuns?: SplatRange[];

  private readonly cameraDirection = new THREE.Vector3();
  private readonly lastView = new THREE.Matrix4();
  private readonly lastProjection = new THREE.Matrix4();
  private reusableView = false;
  private paintChanged = false;
  private lastVisible: readonly SplatRange[] = [];
  private detailStage = 0;
  private detailDepth = 0;
  private detailFrom = 0;
  private detailFocal = 0;
  public lastSortMs = 0;
  public coverage = 0;
  get sceneCount(): number { return this.ranges.sceneCount; }

  constructor(capacity = 32_768) {
    this.capacity = capacity;
    this.atlas = new SplatAtlas(capacity);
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
        uAmbient: { value: 1 },
        uDesert: { value: false },
        uIsolation: { value: false },
        uBounceOnly: this.finishLighting.uBounceOnly,
      },
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(95, 32, 20), this.skyMaterial);
    this.skyDome.frustumCulled = false;
    this.skyDome.renderOrder = -10;

    this.material = createSplatMaterial(this.atlas.texture, this.finishLighting, this.ranges.matrices);

    this.floors = new GroundRenderer(this.material.uniforms);
    this.mesh = new THREE.Mesh(this.atlas.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.onBeforeRender = renderer => this.atlas.upload(renderer);
  }

  releaseContext() {
    this.reflections?.releaseContext();
    this.lighting.dispose();
    this.atlas.dispose();
    this.atlas.restoreContext();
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

    const ambient = atmo.ambient ?? 1;
    this.skyMaterial.uniforms.uAmbient.value = ambient;
    this.skyMaterial.uniforms.uDesert.value = atmo.theme === 'desert';
    this.finishLighting.uSunSoftness.value = atmo.shadowSoftness ?? 0;
    this.lighting.sunShadows = !!atmo.sunShadows;
    this.material.uniforms.uSunDir.value.copy(sunDir);
    this.material.uniforms.uSunColor.value.copy(palette.sun);
    this.material.uniforms.uSkyColor.value.copy(palette.horizon).lerp(palette.zenith, 0.4).multiplyScalar(ambient);
    this.material.uniforms.uGroundColor.value.copy(palette.ground).multiplyScalar(1.45 * ambient);
    this.material.uniforms.uFogColor.value.copy(palette.fog).multiplyScalar(ambient);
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
    const required = count + AVATAR_SPLATS;
    if (required <= this.capacity && (this.capacity <= 524_288 || required > this.capacity / 4)) return;
    // Keep some headroom for editing. Crossing a million by a few dabs
    // shouldn't allocate another million records. Release large project
    // buffers when returning to a small scene.
    const capacity = required < 524_288 ? Math.max(32_768, THREE.MathUtils.ceilPowerOfTwo(required))
      : Math.ceil(required / 65_536) * 65_536;
    const atlas = new SplatAtlas(capacity);
    this.atlas.dispose();
    this.capacity = capacity;
    this.atlas = atlas;
    this.mesh.geometry = this.atlas.geometry;
    this.material.uniforms.uSplats.value = this.atlas.texture;
    this.packedBricks = new BrickPacking();
  }

  /** Only new paint enters this path. A gap may close the last ribbon
   * and start several more in the same frame. All their samples append
   * contiguously, without touching the existing marks or clone layer. */
  extendPaint(strokes: PaintStroke[], active: PaintStroke | null): boolean {
    if (this.group || this.material.uniforms.uPlay.value) return false;
    const { paint } = this.ranges;
    const last = this.packedStrokes.at(-1);
    const index = Math.max(0, this.packedStrokes.length - 1);
    if (last && (last.stroke !== (strokes[index] ?? active) || last.count > last.stroke.samples.length ||
        last.offset + last.count !== paint.count)) return false;
    let next = (last?.offset ?? 0) + (active?.samples.length ?? 0);
    for (let i = index; i < strokes.length; i++) next += strokes[i].samples.length;
    if (!this.ranges.canGrowPaint(next)) return false;
    if (next === paint.count) return true;
    writePaintSplats(this.atlas.data, paint.start, paint.start + next, strokes, active, {
      entries: this.packedStrokes, retained: paint.count, from: index,
    });
    this.atlas.changed(paint.start + paint.count, next - paint.count, true);
    if (this.paintRuns) this.paintRuns.at(-1)!.count += next - paint.count;
    paint.count = next;
    this.lighting.invalidate();
    this.paintChanged = true;
    return true;
  }

  /** Bound finished ribbons individually so a small accent never gets
   * sampled as part of a long stroke. The final, unfiltered run grows in
   * place while painting, including breaks in the current ribbon. */
  private finishedPaint(active: PaintStroke | null): SplatRange[] | undefined {
    const { paint } = this.ranges;
    if (paint.count < EDIT_LAYER_MIN) return;
    const runs: SplatRange[] = [];
    let cursor = paint.start;
    for (const entry of this.packedStrokes) {
      if (entry.stroke === active || entry.count < 128) continue;
      const start = paint.start + entry.offset;
      if (cursor < start) runs.push({ start: cursor, count: start - cursor });
      cursor = start + entry.count;
      let bounds = this.strokeBounds.get(entry);
      if (bounds?.count !== entry.count) {
        bounds = new SplatBounds(this.atlas.data.subarray(start * SPLAT_STRIDE, cursor * SPLAT_STRIDE), true);
        this.strokeBounds.set(entry, bounds);
      }
      runs.push({ start, count: entry.count, bounds });
    }
    if (!runs.length) return;
    runs.push({ start: cursor, count: paint.start + paint.count - cursor });
    return runs;
  }

  public syncSplats(
    bricks: IterableIterator<SplatBufferChunk>,
    strokes: PaintStroke[],
    activeStroke: PaintStroke | null,
    cloneWriter?: CloneWriter,
    cloneCount?: number,
    motion?: readonly PlaybackRun[],
  ): void {
    this.reusableView = false;
    this.lighting.invalidate();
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

    clones.count = cloneWriter ? this.packClones(cloneWriter, retainedClones, avatar.start, movedClones) : 0;
    this.ranges.setMotion(motion);
    this.display = undefined;
    this.material.uniforms.uPlay.value = !!motion;
    this.atlas.preparePlayback(motion ? this.ranges.posed : undefined, avatar.start);
    // Only playback freezes the whole paint layer. In the editor, keep
    // the moving tip independent from the bounds of finished strokes.
    const playback = !!motion && this.sceneCount >= 16_384;
    this.paintRuns = motion ? undefined : this.finishedPaint(activeStroke);
    paint.bounds = playback && paint.count >= 64
      ? new SplatBounds(data.subarray(paint.start * SPLAT_STRIDE, (paint.start + paint.count) * SPLAT_STRIDE)) : undefined;
    const filterClay = playback || !motion && sculpture >= EDIT_LAYER_MIN;
    this.visible = playback ? this.visible ?? new VisibleRanges() : undefined;
    for (const range of runs) {
      if (!filterClay || range.count < 64) range.bounds = undefined;
      else if (range.bounds?.count !== range.count) {
        range.bounds = new SplatBounds(data.subarray(range.start * SPLAT_STRIDE, (range.start + range.count) * SPLAT_STRIDE));
      }
    }
  }

  get isolated(): boolean { return this.skyMaterial.uniforms.uIsolation.value; }

  // The same mask applies to the main pass and a live transform. Never
  // remove the hidden geometry from the project, the shadow atlas or exports.
  private displayRanges(ranges: readonly SplatRange[]): readonly SplatRange[] {
    if (!this.group && this.paintRuns) {
      const i = ranges.indexOf(this.ranges.paint);
      if (i >= 0) ranges = ranges.slice(0, i).concat(this.paintRuns, ranges.slice(i + 1));
    }
    const decorated = this.ranges.decorate(ranges, this.marks, this.group);
    return this.hideSurroundings ? decorated.filter(range => !range.muted) : decorated;
  }

  setContext(draft: boolean, group: boolean, marks: readonly SplatRange[], hide = false): void {
    this.reusableView = false;
    this.skyMaterial.uniforms.uIsolation.value = draft || group;
    // Even an unused per-fragment isolation branch costs time on a dense
    // transparent scene. Keep it out of the normal editor and game program.
    if (this.group !== group) {
      if (group) this.material.defines.ISOLATE_GROUP = 1;
      else delete this.material.defines.ISOLATE_GROUP;
      this.material.needsUpdate = true;
      this.group = group;
    }
    this.marks = marks;
    this.hideSurroundings = group && hide;
    // Only the main editor opts in. Standalone renderers, including
    // material previews and exports, retain the complete authored order.
    if (!this.visible && (this.paintRuns || this.ranges.sculpt.count >= EDIT_LAYER_MIN || marks.some(mark => mark.bounds))) {
      this.visible = new VisibleRanges();
    }
    this.display = this.displayRanges(this.ranges.posed);
    this.floorCount = this.display.reduce((n, mark) => n + (mark.floor ? 1 : 0), 0);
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
  public updateMovingClones(writer: CloneWriter | undefined, movingCasters = true): void {
    const { start, count } = this.ranges.clones;
    this.reusableView = false;
    if (writer) this.packClones(writer, count, start + count, false);
    if (movingCasters) this.lighting.motion();
  }

  public updateDynamicTail(writer: (data: Float32Array, start: number, limit: number) => number): void {
    const { avatar } = this.ranges;
    const previous = avatar.count;
    avatar.count = writer(this.atlas.data, avatar.start, this.capacity);
    if (previous || avatar.count) this.reusableView = false;
    this.atlas.changed(avatar.start, avatar.count);
  }

  public update(camera: THREE.Camera, elapsedSeconds: number, preview?: ClonePreview, editing?: EditDetail): void {
    this.material.uniforms.uCameraPos.value.copy(camera.position);
    this.material.uniforms.uTime.value = elapsedSeconds;
    this.skyDome.position.copy(camera.position);

    const direction = camera.getWorldDirection(this.cameraDirection);
    // A static play view keeps its draw list, including the footprint
    // estimate. Time, the puppet mesh, lighting and effects still advance.
    const blocks = Math.abs(this.material.uniforms.uWindStrength.value) <= 2 ? this.visible : undefined;
    const detail = blocks && !this.material.uniforms.uPlay.value && !this.group &&
      camera.projectionMatrix.elements[11] === -1 ? editing : undefined;
    const stage = !detail ? 0 : (detail.amount === 1 ? 1 : -1) * (detail.fast ? 2 : 1);
    this.material.uniforms.uEditPreview.value = detail?.amount ?? 0;
    if (stage !== this.detailStage || detail && (this.detailDepth !== detail.protect ||
        this.detailFrom !== (detail.protectFrom ?? 0) || this.detailFocal !== detail.focal)) {
      this.reusableView = false;
      this.detailStage = stage;
      this.detailDepth = detail?.protect ?? 0;
      this.detailFrom = detail?.protectFrom ?? 0;
      this.detailFocal = detail?.focal ?? 0;
    }
    const same = blocks && !preview && this.reusableView && this.lastView.equals(camera.matrixWorldInverse) &&
      this.lastProjection.equals(camera.projectionMatrix);
    if (same && !this.paintChanged) return;
    this.paintChanged = false;
    this.reusableView = !!blocks && !preview;
    if (blocks) {
      this.lastView.copy(camera.matrixWorldInverse);
      this.lastProjection.copy(camera.projectionMatrix);
    }
    const ranges = preview ? this.displayRanges(this.ranges.preview(preview))
      : this.display ?? this.ranges.posed;
    if (!same) this.floors.update(ranges, this.atlas.data, this.floorCount);
    if (preview) {
      this.material.uniforms.uTranslation.value.copy(preview.delta);
      const basis: THREE.Matrix3 = this.material.uniforms.uSelectionLinear.value;
      if (preview.linear) basis.copy(preview.linear);
      else basis.identity();
    }
    this.coverage = screenCoverage(camera, this.atlas.data, ranges, this.sceneCount);
    const t0 = performance.now();
    // The paint range is shared by reference. Growing it does not change
    // the frustum, floor mask or detail of any immutable background copy.
    const visible = same ? this.lastVisible
      : blocks ? blocks.collect(camera, ranges, this.floors.occluders, detail) : ranges;
    this.lastVisible = visible;
    const perspectiveEye = camera.projectionMatrix.elements[11] === -1 ? camera.position : undefined;
    if (this.atlas.update(direction, visible, perspectiveEye)) {
      this.lastSortMs = performance.now() - t0;
    }
  }

  updateLights(renderer: THREE.WebGLRenderer, assembly: Casters, sources: LightSources | undefined,
    busy: boolean, force = false): void {
    this.lighting.update(renderer, this.atlas, this.ranges, assembly, sources, busy, force);
  }

  setReflectionVisibility(visible: boolean): void {
    if (this.reflections) this.reflections.visible = visible;
  }

  setReflections(enabled: boolean, player: THREE.Group): void {
    if (enabled) this.reflections ??= new ScreenSpaceReflections(this.mesh, this.material.uniforms, this.floors, player);
    else if (this.reflections) {
      this.reflections.dispose();
      this.reflections = undefined;
    }
  }

  public dispose(): void {
    this.reflections?.dispose();
    this.floors.dispose();
    this.lighting.dispose();
    this.atlas.dispose();
    this.material.dispose();
    this.skyDome.geometry.dispose();
    this.skyMaterial.dispose();
  }
}
