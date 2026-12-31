import type * as THREE from 'three';
import type { CoatChannels, DetailStroke, SculptPrimitive, SplatBufferChunk, SplatEffectId } from '../types.ts';
import { SurfaceBrick } from './surfaceBrick.ts';
import { projectBricks, type BrickPatch } from './projection.ts';
import type { ProjectionQueue, Undone } from './projectionQueue.ts';
import { compilePrimitive, evaluateField, primitiveDistance, type CompiledPrimitive } from './field.ts';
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
    a.tipHeight === b.tipHeight &&
    a.position.every((value, i) => value === b.position[i]) &&
    a.scale.every((value, i) => value === b.scale[i]) &&
    a.quaternion.every((value, i) => value === b.quaternion[i]);
}

function sharedPrefix<T>(a: readonly T[], b: readonly T[], same: (a: T, b: T) => boolean): number {
  const length = Math.min(a.length, b.length);
  let n = 0;
  while (n < length && same(a[n], b[n])) n++;
  return n;
}

function sameCompiled(a: CompiledPrimitive, b: CompiledPrimitive): boolean {
  for (const key in a) {
    if (a[key as keyof CompiledPrimitive] !== b[key as keyof CompiledPrimitive]) return false;
  }
  return true;
}

/** Owns authored primitives, their compiled representation and the sparse brick cache. */
export class SdfEngine extends SdfSurface {
  private primitives: SculptPrimitive[] = [];
  private density: readonly DetailStroke[] = [];
  get detailStrokes(): readonly DetailStroke[] { return this.density; }

  private bricks = new Map<string, SurfaceBrick>();
  private previous?: { step: number; density: readonly DetailStroke[]; primitives: SculptPrimitive[]; bricks: Map<string, SurfaceBrick> };
  /** The geometry in `bricks`, which trails the edits during a projection. */
  private shown?: { step: number; density: readonly DetailStroke[]; primitives: readonly SculptPrimitive[] };
  // During a history step, tiles that use a source from this index on still
  // hold the previous numbering. They wait for their replacement as they are.
  private renumbered = Infinity;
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
    this.previous = { step: this.baseStep, density: this.density, primitives: this.primitives.slice(), bricks: new Map(this.bricks) };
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
  primitiveAt({ x, y, z }: THREE.Vector3, tolerance = Infinity): SculptPrimitive | undefined {
    // A brush needs only the dominant contributor. Avoid building a whole
    // primitive map and packing a material buffer for each pointer sample.
    let picked: (typeof this.compiled)[number] | undefined;
    const distance = evaluateField(this.compiled, x, y, z, undefined, {
      replace: p => { picked = p; },
      blend: (p, weight) => { if (weight >= .5) picked = p; },
    });
    if (picked && Math.abs(distance) <= tolerance) return this.primitives[this.compiled.indexOf(picked)];
    return;
  }

  public getBrickChunks(): IterableIterator<SplatBufferChunk> {
    // A single displayed frame may contain several pointer events, mirrored
    // dabs and radial copies. Shade their union only once when packing it.
    if (this.changedMaterials.size) {
      for (const brick of this.bricks.values()) {
        for (const index of brick.sources) {
          if (!this.changedMaterials.has(index)) continue;
          if (!this.outdated(brick)) brick.shade(this.compiled);
          break;
        }
      }
      this.changedMaterials.clear();
    }
    return this.bricks.values();
  }

  private outdated(brick: SurfaceBrick): boolean {
    if (this.renumbered === Infinity) return false;
    for (const index of brick.sources) if (index >= this.renumbered) return true;
    return false;
  }

  public getActiveBrickCount(): number {
    return this.bricks.size;
  }

  public setPrimitives(next: SculptPrimitive[], detail?: number, density: readonly DetailStroke[] = []): void {
    const sameDensity = this.density === density || (!this.density.length && !density.length);
    const step = detail === undefined ? this.baseStep : sampleStep(detail);
    if (sameDensity && step === this.baseStep && next.length === this.primitives.length &&
        next.every((p, i) => p === this.primitives[i])) return;
    const keepSurface = sameDensity && step === this.baseStep && next.length === this.primitives.length &&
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
      const cached = this.previous;
      this.rememberSurface();
      this.baseStep = step;
      this.density = density;
      const painted = this.pending ? [] : this.compiled;
      this.primitives = next.map((p) => structuredClone(p));
      this.compiled = this.primitives.map(compilePrimitive);
      if (cached && cached.step === step && (cached.density === density || !cached.density.length && !density.length) &&
          cached.primitives.length === next.length &&
          next.every((p, i) => sameShape(p, cached.primitives[i]))) {
        this.queue?.reset();
        this.bricks = cached.bricks;
        this.changedMaterials.clear();
        this.settle(cached.primitives);
        if (this.previous === cached) this.previous = undefined;
        for (const brick of this.bricks.values()) brick.shade(this.compiled);
      } else if (!this.updateTiles(painted)) {
        this.changedMaterials.clear();
        this.bricks.clear();
        this.shown = undefined;
        this.renumbered = Infinity;
        this.rebuildAllBricks();
      }
    }
  }

  private settle(primitives: readonly SculptPrimitive[]): void {
    this.shown = { step: this.baseStep, density: this.density, primitives };
    this.renumbered = Infinity;
  }

  /** Undo and redo share most of their edits with the visible surface. Keep
   * it on screen and project only the footprints that differ. A tile that no
   * differing edit can reach is the same as in a complete projection. */
  private updateTiles(painted: readonly CompiledPrimitive[]): boolean {
    const { shown, primitives, density, compiled } = this;
    if (!shown || shown.step !== this.baseStep) return false;
    const from = sharedPrefix(shown.primitives, primitives, sameShape);
    if (!from) return false;
    // An interrupted batch never reached the tiles. Compare with what they show.
    if (this.pending) this.queue!.reset();
    for (const index of this.changedMaterials) if (index >= from) this.changedMaterials.delete(index);
    for (let i = 0; i < from; i++) {
      if (!painted[i] || !sameCompiled(painted[i], compiled[i])) this.changedMaterials.add(i);
    }
    const marks = sharedPrefix(shown.density, density, (a, b) => a === b);
    const undone: Undone = {
      shapes: shown.primitives.slice(from),
      strokes: [...shown.density.slice(marks), ...density.slice(marks)],
    };
    if (from === primitives.length && !undone.shapes.length && !undone.strokes.length) {
      this.settle(primitives.slice());
      return true;
    }
    this.renumbered = from;
    if (this.queue?.available) {
      this.queue.append(primitives, from, this.baseStep, this.commit, true, density, false, undone);
    } else {
      this.commit(projectBricks(compiled, this.baseStep, from, undone.shapes.map(compilePrimitive), 0, 1,
        density, undone.strokes), false, primitives.slice());
    }
    return true;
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

  /** A stationary press changes only the latest dab and its symmetry copies.
   * Keep prior poses immutable for undo, picking and in-flight projections. */
  replaceLastDab(next: SculptPrimitive[]): void {
    const from = this.primitives.length - next.length;
    if (!next.length || from < 0 || next.some((p, i) => p.id !== this.primitives[from + i].id)) return;
    const replaced = this.queue?.available ? undefined : this.compiled.slice(from);
    for (const [i, p] of next.entries()) {
      this.primitives[from + i] = structuredClone(p);
      this.compiled[from + i] = compilePrimitive(p);
    }
    this.project(from, false, replaced);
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
    strength = 0.55,
    finishStrength = strength
  ): boolean {
    return this.editUnderBrush(center, brushRadius, 'all', (prim, d) => {
      const weight = Math.max(0.18, Math.min(1, 1 - d / Math.max(0.05, brushRadius * 1.35)));
      const falloff = weight * strength;

      if (channels.applyTint) {
        prim.color[0] = prim.color[0] * (1 - falloff) + target.color[0] * falloff;
        prim.color[1] = prim.color[1] * (1 - falloff) + target.color[1] * falloff;
        prim.color[2] = prim.color[2] * (1 - falloff) + target.color[2] * falloff;
      }
      if (channels.applyFinish) {
        // Reach the selected finish in one pass at the contact, including
        // the raycast tolerance. Keep a soft transition to adjacent shapes.
        const coat = Math.min(1, weight / .9) * finishStrength;
        prim.roughness = prim.roughness * (1 - coat) + target.roughness * coat;
        prim.waxMetal = (prim.waxMetal ?? 0) * (1 - coat) + target.waxMetal * coat;
        prim.glow = prim.glow * (1 - coat) + target.glow * coat;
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

  /** Reproject a brush stroke in isolation. The caller can inspect the
   * exact cost before checkpointing history or replacing any visible tile.
   * A cancellation, full scene or no-op therefore cannot truncate a layer. */
  async prepareDetail(stroke: DetailStroke) {
    if (this.pending || !this.primitives.length || !stroke.samples.length) return;
    const previous = this.density, primitives = this.primitives, step = this.baseStep;
    const density = [...previous, stroke];
    let patch: BrickPatch | undefined;
    if (this.queue?.available) {
      this.queue.append(primitives, primitives.length, step, result => { patch = result; }, true, density, true);
      await this.queue.whenReady();
    } else {
      patch = projectBricks(this.compiled, step, this.compiled.length, [], 0, 1, density, [stroke]);
    }
    if (!patch || this.density !== previous || this.primitives !== primitives || this.baseStep !== step) return;
    const changes = new Map<string, SurfaceBrick | null>();
    let delta = 0;
    for (const [key, projection] of patch) {
      const before = this.bricks.get(key);
      if (!projection && !before) continue;
      const after = projection && new SurfaceBrick(projection, this.compiled);
      if (before && after && before.count === after.count &&
          before.data.every((value, i) => value === after.data[i])) continue;
      changes.set(key, after);
      delta += (after?.count ?? 0) - (before?.count ?? 0);
    }
    if (!changes.size) return;
    return { delta, apply: () => {
      this.rememberSurface();
      this.density = density;
      for (const [key, brick] of changes) {
        if (brick) this.bricks.set(key, brick);
        else this.bricks.delete(key);
      }
      this.settle(primitives.slice());
    } };
  }

  public rebuildAllBricks(): void {
    this.queue?.reset();
    this.project(0, true);
  }

  private project(from: number, rebuild = false, replaced?: typeof this.compiled): void {
    if (this.queue?.available && this.primitives.length) {
      this.queue.append(this.primitives, from, this.baseStep, this.commit, rebuild, this.density);
    } else {
      this.commit(projectBricks(this.compiled, this.baseStep, from, replaced, 0, 1, this.density), rebuild,
        this.primitives.slice());
    }
  }

  private readonly commit = (patch: BrickPatch, replace: boolean, shapes: SculptPrimitive[]): void => {
    if (replace) {
      this.bricks.clear();
      this.changedMaterials.clear();
    }
    for (const [key, projection] of patch) {
      if (projection) this.bricks.set(key, new SurfaceBrick(projection, this.compiled));
      else this.bricks.delete(key);
    }
    this.settle(shapes);
  };
}
