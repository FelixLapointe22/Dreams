import type * as THREE from 'three';
import type { CoatChannels, SculptPrimitive, SplatBufferChunk, SplatEffectId } from '../types.ts';
import { SurfaceBrick } from './surfaceBrick.ts';
import { projectBricks, type BrickPatch } from './projection.ts';
import type { ProjectionQueue } from './projectionQueue.ts';
import { compilePrimitive, evaluateField, MaterialWeights, primitiveDistance } from './field.ts';
import { SdfSurface } from './surface.ts';

export type { SdfSampleResult } from './field.ts';
export type { RaycastHit } from './surface.ts';

type CoatTarget = Required<Pick<SculptPrimitive,
  'color' | 'roughness' | 'waxMetal' | 'glow' | 'profile' | 'looseness' | 'ruffle'>>;

// World-space sampling interval at 1×, shared by initial and rebuilt surfaces.
const DEFAULT_STEP = 1 / 20;

function sampleStep(detail: number): number {
  return DEFAULT_STEP / Math.max(0.4, Math.min(1.75, detail));
}

function sameShape(a: SculptPrimitive, b: SculptPrimitive): boolean {
  return a.type === b.type && a.op === b.op && a.blend === b.blend && a.fineAxes === b.fineAxes &&
    a.position.every((value, i) => value === b.position[i]) &&
    a.scale.every((value, i) => value === b.scale[i]) &&
    a.quaternion.every((value, i) => value === b.quaternion[i]);
}

/** Owns authored primitives, their compiled representation and the sparse brick cache. */
export class SdfEngine extends SdfSurface {
  private primitives: SculptPrimitive[] = [];
  private bricks = new Map<string, SurfaceBrick>();
  private previous?: { step: number; primitives: SculptPrimitive[]; bricks: Map<string, SurfaceBrick> };
  private readonly changedMaterials = new Set<number>();
  private baseStep = DEFAULT_STEP;
  private queue?: ProjectionQueue;

  /** Catalog assets and noninteractive tools use the synchronous path. */
  useProjectionQueue(queue: ProjectionQueue): void {
    if (queue === this.queue) return;
    this.queue?.dispose();
    this.queue = queue;
  }

  get pending(): boolean { return !!this.queue?.pending; }

  /** One shallow cache for instant undo/redo, independent of history length.
   * Projection replaces tiles. Existing ones can be shared and re-shaded. */
  private rememberSurface(): void {
    if (!this.queue || this.pending) return;
    this.previous = { step: this.baseStep, primitives: this.primitives.slice(), bricks: new Map(this.bricks) };
  }

  beginStroke(): SdfSurface {
    this.rememberSurface();
    return this.snapshot();
  }

  public setDetail(detailMultiplier: number): boolean {
    const nextStep = sampleStep(detailMultiplier);
    if (Math.abs(nextStep - this.baseStep) < 1e-4) return false;
    this.previous = undefined;
    this.baseStep = nextStep;
    // Keep displaying the current surface until its new resolution is ready.
    this.rebuildAllBricks();
    return true;
  }

  public getPrimitives(): SculptPrimitive[] {
    return this.primitives;
  }

  /** Resolve a hit on a blended or carved boundary in the same order as the renderer. */
  primitiveAt({ x, y, z }: THREE.Vector3): SculptPrimitive | undefined {
    const weights = new MaterialWeights(new Map(this.compiled.map((p, index) => [p, index])));
    evaluateField(this.compiled, x, y, z, undefined, weights);
    const { values } = weights.pack();
    let index = values[0];
    for (let i = 1; i < values.length; i += 2) {
      if (values[i + 1] >= .5) index = values[i];
    }
    return this.primitives[index];
  }

  public getBrickChunks(): IterableIterator<SplatBufferChunk> {
    // A single displayed frame may contain several pointer events, mirrored
    // dabs and radial copies. Shade their union only once when packing it.
    if (this.changedMaterials.size) {
      for (const brick of this.bricks.values()) {
        for (const index of brick.sources) {
          if (!this.changedMaterials.has(index)) continue;
          brick.shade(this.compiled);
          break;
        }
      }
      this.changedMaterials.clear();
    }
    return this.bricks.values();
  }

  public getActiveBrickCount(): number {
    return this.bricks.size;
  }

  public setPrimitives(next: SculptPrimitive[], detail?: number): void {
    const step = detail === undefined ? this.baseStep : sampleStep(detail);
    if (step === this.baseStep && next.length === this.primitives.length &&
        next.every((p, i) => p === this.primitives[i])) return;
    const keepSurface = step === this.baseStep && next.length === this.primitives.length &&
      next.every((p, i) => sameShape(p, this.primitives[i]));
    if (keepSurface) {
      // Keep the list identity for an in-flight projection. Material edits
      // leave all indices and the worker's geometric inputs valid.
      for (let i = 0; i < next.length; i++) {
        if (this.primitives[i] === next[i]) continue;
        this.primitives[i] = structuredClone(next[i]);
        this.compiled[i] = compilePrimitive(this.primitives[i]);
        this.changedMaterials.add(i);
      }
    } else {
      this.changedMaterials.clear();
      const cached = this.previous;
      this.rememberSurface();
      this.baseStep = step;
      this.primitives = next.map((p) => structuredClone(p));
      this.compiled = this.primitives.map(compilePrimitive);
      if (cached && cached.step === step && cached.primitives.length === next.length &&
          next.every((p, i) => sameShape(p, cached.primitives[i]))) {
        this.queue?.reset();
        this.bricks = cached.bricks;
        if (this.previous === cached) this.previous = undefined;
        for (const brick of this.bricks.values()) brick.shade(this.compiled);
      } else {
        this.bricks.clear();
        this.rebuildAllBricks();
      }
    }
  }

  public appendPrimitives(added: SculptPrimitive[]): void {
    if (!added.length) return;
    const from = this.primitives.length;
    for (const primitive of added) {
      const copy = structuredClone(primitive);
      this.primitives.push(copy);
      this.compiled.push(compilePrimitive(copy));
    }
    this.project(from);
  }

  /** Material edits leave the surface intact, even for a wide floor under the brush. */
  private editUnderBrush(
    center: THREE.Vector3,
    radius: number,
    scope: 'all' | 'additive',
    edit: (primitive: SculptPrimitive, distance: number) => boolean
  ): boolean {
    let changed = false;
    for (let i = 0; i < this.compiled.length; i++) {
      const compiled = this.compiled[i];
      if (scope === 'additive' && compiled.isSub) continue;
      const distance = primitiveDistance(compiled, center.x, center.y, center.z);
      if (distance > radius) continue;
      const original = this.primitives[i];
      const primitive: SculptPrimitive = { ...original, color: [...original.color] };
      if (!edit(primitive, distance)) continue;
      this.primitives[i] = primitive;
      this.compiled[i] = compilePrimitive(primitive);
      this.changedMaterials.add(i);
      changed = true;
    }
    return changed;
  }

  public applyCoatToPrimitives(
    center: THREE.Vector3,
    brushRadius: number,
    channels: CoatChannels,
    target: CoatTarget,
    strength = 0.55
  ): boolean {
    return this.editUnderBrush(center, brushRadius, 'all', (prim, d) => {
      const falloff = Math.max(0.18, Math.min(1, 1 - d / Math.max(0.05, brushRadius * 1.35))) * strength;

      if (channels.applyTint) {
        prim.color[0] = prim.color[0] * (1 - falloff) + target.color[0] * falloff;
        prim.color[1] = prim.color[1] * (1 - falloff) + target.color[1] * falloff;
        prim.color[2] = prim.color[2] * (1 - falloff) + target.color[2] * falloff;
      }
      if (channels.applyFinish) {
        prim.roughness = prim.roughness * (1 - falloff) + target.roughness * falloff;
        const prevWM = prim.waxMetal ?? 0;
        prim.waxMetal = prevWM * (1 - falloff) + target.waxMetal * falloff;
        prim.glow = prim.glow * (1 - falloff) + target.glow * falloff;
      }
      if (channels.applyStyle) {
        prim.profile = target.profile;
        prim.looseness = prim.looseness * (1 - falloff) + target.looseness * falloff;
        prim.ruffle = prim.ruffle * (1 - falloff) + target.ruffle * falloff;
      }
      return channels.applyTint || channels.applyFinish || channels.applyStyle;
    });
  }

  public applyEffectsToPrimitives(
    center: THREE.Vector3,
    brushRadius: number,
    effect: SplatEffectId,
    effectAmount: number,
    hueCycle: number
  ): boolean {
    return this.editUnderBrush(center, brushRadius, 'additive', prim => {
      const amount = effect === 0 ? 0 : effectAmount;
      if (prim.effect === effect && prim.effectAmount === amount && prim.hueCycle === hueCycle) return false;
      prim.effect = effect;
      prim.effectAmount = amount;
      prim.hueCycle = hueCycle;
      return true;
    });
  }

  public rebuildAllBricks(): void {
    this.queue?.reset();
    this.project(0, true);
  }

  private project(from: number, rebuild = false): void {
    if (this.queue && this.primitives.length) {
      this.queue.append(this.primitives, from, this.baseStep, this.commit, rebuild);
    } else {
      this.commit(projectBricks(this.compiled, this.baseStep, from), rebuild);
    }
  }

  private readonly commit = (patch: BrickPatch, replace: boolean): void => {
    if (replace) {
      this.bricks.clear();
      this.changedMaterials.clear();
    }
    for (const [key, projection] of patch) {
      if (projection) this.bricks.set(key, new SurfaceBrick(projection, this.compiled));
      else this.bricks.delete(key);
    }
  };
}
