import * as THREE from 'three';
import { MAX_LIGHTS, type LightGadget } from '../logic/logicTypes.ts';
import type { LogicEngine } from '../logic/logicEngine.ts';
import type { SplatAtlas } from './splatAtlas.ts';
import type { SplatRanges } from './splatRanges.ts';
import { ShadowAtlas, type Casters } from './shadowAtlas.ts';

const vectors = () => Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4());
const patterns = { plain: 0, window: 1, blinds: 2, leaves: 3 };
export const SHADOW_DELAY = 200;

export function lightUniforms() {
  return {
    uPlayer: { value: new THREE.Vector4(0, 0, 0, 0) },
    uLeftFoot: { value: new THREE.Vector3() },
    uRightFoot: { value: new THREE.Vector3() },
    uLampCount: { value: 0 },
    uLampOrigin: { value: vectors() },
    uLampColor: { value: vectors() },
    uLampAxis: { value: vectors() },
    uLampRight: { value: vectors() },
    uLampTile: { value: new Float32Array(MAX_LIGHTS).fill(-1) },
    uLampSoftness: { value: new Float32Array(MAX_LIGHTS) },
    uSunSoftness: { value: 0 },
    uSunTile: { value: -1 },
    uShadowGrid: { value: 1 },
    uSunProjection: { value: new THREE.Matrix4() },
    uShadowDepth: { value: null as THREE.DepthTexture | null },
  };
}

type Uniforms = ReturnType<typeof lightUniforms> & {
  uSunDir: { value: THREE.Vector3 };
  uSunIntensity: { value: number };
  uStudioLighting: { value: number };
};
export interface LightSources {
  lights: readonly LightGadget[];
  engine: Pick<LogicEngine, 'value'> | null;
  lightPreview?: LightGadget;
  lightPosition?: (g: LightGadget) => LightGadget['position'];
}

class Tile {
  revision = -1;
  tile = -1;
  owner = '';
  readonly pos = new THREE.Vector4();
  readonly axis = new THREE.Vector3();
  cone = 0;

  matches(id: string, offset: number, pos: THREE.Vector4, axis: THREE.Vector4, cone: number): boolean {
    return this.owner === id && this.tile === offset && this.pos.equals(pos) && this.cone === cone &&
      (!cone || this.axis.x === axis.x && this.axis.y === axis.y && this.axis.z === axis.z);
  }
}

/** Shadow maps depend on geometry and the light's projection, never on the
 * viewer, light colour, signal or exposure. A static scene takes no depth
 * passes after the cache is warm. */
export class SceneLighting {
  private readonly uniforms: Uniforms;
  private readonly sun = new Tile();
  private readonly slots = Array.from({ length: MAX_LIGHTS }, () => new Tile());
  private readonly hues = Array.from({ length: MAX_LIGHTS }, () => ({ hex: '', rgb: new THREE.Color() }));
  private atlas?: ShadowAtlas;
  private revision = 0;
  private repack = true;
  private refit = true;
  private moving = false;
  private lastMove = -Infinity;
  private resume = 0;
  private active = false;
  private layout = 0;
  sunShadows = false;
  readonly activeLights: string[] = [];

  constructor(uniforms: Uniforms) { this.uniforms = uniforms; }

  invalidate(): void {
    this.revision++;
    this.repack = this.refit = true;
  }

  motion(): void { this.moving = true; }

  postpone(now = performance.now()): void { this.resume = now + SHADOW_DELAY; }

  update(renderer: THREE.WebGLRenderer, splats: SplatAtlas, ranges: SplatRanges, assembly: Casters,
    sources: LightSources | undefined, busy: boolean, force: boolean, now = performance.now()): void {
    this.activeLights.length = 0;
    const u = this.uniforms;
    const count = sources?.lights.length ?? 0;
    const sun = this.sunShadows && u.uSunIntensity.value > 0;
    if (u.uStudioLighting.value || !sources || (!sun && !count)) {
      if (this.active) {
        this.active = false;
        u.uLampCount.value = 0;
        u.uSunTile.value = -1;
      }
      if (this.atlas && (!sources || (!sun && !count))) this.dispose();
      return;
    }
    this.active = true;
    if (busy) this.postpone(now);
    if (this.moving && (force || now - this.lastMove >= 90)) {
      this.revision++;
      this.moving = false;
      this.lastMove = now;
      this.refit = true;
    }
    let tiles = sun ? 1 : 0;
    let layout = 2 + tiles; // Retain a leading bit even when the sun is off.
    for (const light of sources.lights) {
      const size = !light.shadows || !light.enabled ? 0 : light.type === 'point' ? 2 : 1;
      layout = (layout << 2) | size;
      tiles += size;
    }
    // Repartitioning can overwrite another slot even if the grid size is
    // unchanged. Invalidate ownership before a disabled source comes back.
    if (this.layout !== layout) {
      this.layout = layout;
      this.sun.tile = -1;
      for (const slot of this.slots) slot.tile = -1;
    }
    if (!ranges.sceneCount) tiles = 0;
    const grid = Math.ceil(Math.sqrt(tiles));
    if (grid !== (this.atlas?.grid ?? 0)) {
      this.dispose();
      if (grid) {
        this.atlas = new ShadowAtlas(grid);
        u.uShadowGrid.value = grid;
      }
    }

    const atlas = this.atlas;
    // Render at most one source per normal frame. A thumbnail, in contrast,
    // must represent the complete saved document on its very first frame.
    let available = force || (!busy && now >= this.resume);
    let prepared = false;
    const prepare = () => {
      if (prepared || !atlas) return;
      if (this.repack) {
        atlas.pack(splats, ranges, assembly);
        this.repack = false;
      }
      splats.upload(renderer);
      prepared = true;
      u.uShadowDepth.value = atlas.depth;
    };
    u.uSunTile.value = -1;
    if (sun && atlas) {
      const dir = u.uSunDir.value;
      const valid = this.sun.tile === 0 && this.sun.axis.equals(dir);
      if (available && (!valid || this.sun.revision !== this.revision)) {
        prepare();
        if (this.refit) {
          atlas.fitSun(splats, ranges);
          this.refit = false;
        }
        atlas.sun(renderer, 0, dir, u.uSunProjection.value);
        this.sun.tile = 0;
        this.sun.axis.copy(dir);
        this.sun.revision = this.revision;
        available = force;
        u.uSunTile.value = 0;
      } else if (valid) u.uSunTile.value = 0;
    }

    let next = sun ? 1 : 0;
    let i = 0;
    for (let j = 0; j < count; j++) {
      const source = sources.lights[j];
      const g = sources.lightPreview?.id === source.id ? sources.lightPreview : source;
      if (!g.enabled) continue;
      const tile = next;
      if (g.shadows) next += g.type === 'point' ? 2 : 1;
      const intensity = g.intensity * (sources.engine?.value(g.id) ?? 1);
      if (intensity <= .0001) continue;
      const hue = this.hues[i];
      if (hue.hex !== g.color) hue.rgb.set(hue.hex = g.color);
      const cone = g.type === 'spot' ? 1 / Math.tan(g.angle * Math.PI / 360) : 0;
      const yaw = THREE.MathUtils.degToRad(g.yaw), pitch = THREE.MathUtils.degToRad(g.pitch);
      const sy = Math.sin(yaw), cy = Math.cos(yaw), cp = Math.cos(pitch);
      this.activeLights.push(g.id);
      u.uLampSoftness.value[i] = g.shadowSoftness ?? 0;
      const pos = u.uLampOrigin.value[i].set(...(sources.lightPosition?.(g) ?? g.position), 1 / g.range);
      const axis = u.uLampAxis.value[i].set(sy * cp, Math.sin(pitch), -cy * cp, g.softness);
      const right = u.uLampRight.value[i].set(cy, 0, sy, patterns[g.pattern]);
      u.uLampColor.value[i].set(hue.rgb.r * intensity, hue.rgb.g * intensity, hue.rgb.b * intensity, cone);
      u.uLampTile.value[i] = -1;
      if (atlas && g.shadows) {
        const slot = this.slots[j];
        const valid = slot.matches(g.id, tile, pos, axis, cone);
        if (available && (!valid || slot.revision !== this.revision)) {
          prepare();
          atlas.lamp(renderer, tile, pos, axis, right, cone);
          slot.tile = tile;
          slot.owner = g.id;
          slot.pos.copy(pos);
          slot.axis.set(axis.x, axis.y, axis.z);
          slot.cone = cone;
          slot.revision = this.revision;
          available = force;
          u.uLampTile.value[i] = tile;
        } else if (valid) u.uLampTile.value[i] = tile;
      }
      i++;
    }
    u.uLampCount.value = i;
  }

  dispose(): void {
    this.atlas?.dispose();
    this.atlas = undefined;
    this.uniforms.uShadowDepth.value = null;
    this.sun.tile = -1;
    for (const slot of this.slots) slot.tile = -1;
    this.invalidate();
  }
}
