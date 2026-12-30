import * as THREE from 'three';
import { writePaintSplats } from '../splats/paintSplats.ts';
import { pickStroke } from '../splats/paintBounds.ts';
import { compileObject, type CompiledObject } from './objectGeometry.ts';
import { rotationMatrix, sameRotation } from './instanceRotation.ts';
import { localScale, sameScale } from './instanceScale.ts';
import { Field } from '../splats/layout.ts';
import { SdfEngine } from '../sdf/sdfEngine.ts';
import { sampleGrid, type ScanAsset } from '../io/scanCollision.ts';
import {
  SPLAT_STRIDE,
  ROTATION_FIELDS,
  SCALE_AXES,
  type LocalScale,
  type CloneReuse,
  type ElementBlueprint,
  type ElementCatalogId,
  type ObjectSource,
  type PlacedCloneInstance,
  type SplatBufferChunk,
} from '../types.ts';
import { ELEMENT_CATALOG } from '../catalog/elements.ts';

export { ELEMENT_CATALOG };

interface CachedBlueprint {
  blueprint: ElementBlueprint;
  sdf: Pick<SdfEngine, 'evaluateDistance'>;
  localSplats: Float32Array;
  baseSplatCount: number;
}

function splatCountFor(entry: CachedBlueprint, decorated = false): number {
  return decorated ? entry.localSplats.length / SPLAT_STRIDE : entry.baseSplatCount;
}

interface PackedClone {
  source: CachedBlueprint;
  offset: number;
  pose: PlacedCloneInstance;
  selected: boolean;
}

function matchesPose(previous: PlacedCloneInstance, next: PlacedCloneInstance): boolean {
  return previous.decorated === next.decorated && sameScale(previous, next) && sameRotation(previous, next) &&
    previous.tintHex === next.tintHex && previous.tintAmount === next.tintAmount &&
    previous.position.every((value, i) => value === next.position[i]);
}

/** Instances share source splats and a local distance field. Animation overrides
 * the live transform without changing the authored placement. */
export class AssemblySystem {
  private readonly basis = new THREE.Matrix4();
  private readonly size = new THREE.Vector3();
  private readonly packed: PackedClone[] = [];
  private cache = new Map<ElementCatalogId, CachedBlueprint>();
  private assets: readonly ScanAsset[] = [];
  private models: readonly ObjectSource[] = [];
  private personal = new Map<ElementCatalogId, CompiledObject>();
  private elements: ElementBlueprint[] = ELEMENT_CATALOG;
  private clones: PlacedCloneInstance[] = [];
  private animated = new Map<string, PlacedCloneInstance>();
  public selectedCloneId: string | null = null;

  constructor() {
    this.prewarmCatalog();
  }

  private prewarmCatalog(): void {
    for (const bp of ELEMENT_CATALOG) {
      const sdf = new SdfEngine();
      // Keep reusable models at their fixed 16 cells per brick, independent of scene detail.
      sdf.setPrimitives(bp.primitives, 0.5);

      const chunks: SplatBufferChunk[] = Array.from(sdf.getBrickChunks());
      let total = 0;
      for (const c of chunks) total += c.count;

      // A shared suffix follows the same transforms and tint as the solid, without adding collisions.
      const ornaments = bp.ornaments ?? [];
      const size = ornaments.reduce((count, stroke) => count + stroke.samples.length, total);
      const merged = new Float32Array(size * SPLAT_STRIDE);
      let offset = 0;
      for (const c of chunks) {
        merged.set(c.data.subarray(0, c.count * SPLAT_STRIDE), offset);
        offset += c.count * SPLAT_STRIDE;
      }

      writePaintSplats(merged, total, size, ornaments, null);
      this.cache.set(bp.id, {
        blueprint: bp,
        sdf: sdf.snapshot(),
        localSplats: merged,
        baseSplatCount: total,
      });
    }
  }

  public getClones(): PlacedCloneInstance[] {
    return this.clones;
  }

  public get catalog(): readonly ElementBlueprint[] {
    return this.elements;
  }

  public get scans(): readonly ScanAsset[] {
    return this.assets;
  }

  get objects(): readonly ObjectSource[] { return this.models; }

  object(id: ElementCatalogId): CompiledObject | undefined {
    return this.personal.get(id);
  }

  /** Project a bounded sample of the actual silhouette. Projecting the eight
   * corners of a local box puts the grips far outside tilted or thin models. */
  screenBounds(clone: PlacedCloneInstance, viewProjection: THREE.Matrix4): THREE.Box2 {
    const box = new THREE.Box2();
    const entry = this.cache.get(clone.blueprintId);
    if (!entry) return box;
    const world = rotationMatrix(clone).scale(localScale(clone, this.size)).setPosition(...clone.position);
    const matrix = world.premultiply(viewProjection);
    const count = splatCountFor(entry, clone.decorated);
    const stride = Math.max(1, Math.ceil(count / 1024));
    const point = new THREE.Vector3(), xy = new THREE.Vector2();
    for (let i = 0; i < count; i += stride) {
      point.fromArray(entry.localSplats, i * SPLAT_STRIDE + Field.x).applyMatrix4(matrix);
      if (point.z >= -1 && point.z <= 1) box.expandByPoint(xy.set(point.x, point.y));
    }
    return box;
  }

  private rebuildCatalog(): void {
    this.elements = [
      ...ELEMENT_CATALOG,
      ...this.assets.map(scan => this.cache.get(scan.id)!.blueprint),
      ...this.models.map(source => this.personal.get(source.id)!.blueprint),
    ];
  }

  /** Compile once per edition, before replacing anything in the live scene.
   * History holds the source records, not old meshes or collision fields. */
  setObjects(sources: readonly ObjectSource[], prepared?: CompiledObject): void {
    if (this.models === sources) return;
    const next = new Map<ElementCatalogId, CompiledObject>();
    for (const source of sources) {
      const old = this.personal.get(source.id);
      const compiled = old?.source === source ? old : prepared?.source === source ? prepared : compileObject(source);
      next.set(source.id, compiled);
    }
    for (const id of this.personal.keys()) this.cache.delete(id);
    for (const [id, entry] of next) this.cache.set(id, entry);
    this.personal = next;
    this.models = sources;
    this.rebuildCatalog();
  }

  /** Immutable source arrays and collision grids are shared by clones and undo states. */
  public setScans(scans: readonly ScanAsset[]): void {
    if (this.assets === scans) return;
    for (const scan of this.assets) this.cache.delete(scan.id);
    this.assets = scans;
    for (const scan of scans) {
      const count = scan.data.length / SPLAT_STRIDE;
      const blueprint: ElementBlueprint = {
        id: scan.id, name: scan.name, boundingRadius: scan.radius,
        subtitle: 'Scan · ' + count.toLocaleString('fr-FR') + ' splats', primitives: [],
      };
      this.cache.set(scan.id, {
        blueprint, localSplats: scan.data, baseSplatCount: count,
        sdf: { evaluateDistance: (x, y, z) => sampleGrid(scan.grid, x, y, z) },
      });
    }
    this.rebuildCatalog();
  }

  public splatCost(id: ElementCatalogId, decorated = false): number {
    const entry = this.cache.get(id);
    return entry ? splatCountFor(entry, decorated) : 0;
  }

  public totalSplatCost(preview: readonly PlacedCloneInstance[] | null = null): number {
    let count = 0;
    for (const clone of this.clones) count += this.splatCost(clone.blueprintId, clone.decorated);
    if (preview) for (const clone of preview) count += this.splatCost(clone.blueprintId, clone.decorated);
    return count;
  }

  public setClones(next: PlacedCloneInstance[]): void {
    this.clones = next.map((c) => structuredClone(c));
    if (this.selectedCloneId && !this.clones.some((c) => c.id === this.selectedCloneId)) {
      this.selectedCloneId = null;
    }
  }

  public addClones(items: PlacedCloneInstance[]): void {
    for (const item of items) {
      this.clones.push(structuredClone(item));
    }
    if (items.length > 0) {
      this.selectedCloneId = items[items.length - 1].id;
    }
  }

  public getSelectedClone(): PlacedCloneInstance | null {
    if (!this.selectedCloneId) return null;
    return this.clones.find((c) => c.id === this.selectedCloneId) ?? null;
  }

  public deleteSelectedClone(): boolean {
    if (!this.selectedCloneId) return false;
    const idx = this.clones.findIndex((c) => c.id === this.selectedCloneId);
    if (idx === -1) return false;
    this.clones.splice(idx, 1);
    this.selectedCloneId = null;
    return true;
  }

  public getUniqueBlueprintCountUsed(): number {
    const set = new Set<ElementCatalogId>();
    for (const c of this.clones) set.add(c.blueprintId);
    return set.size;
  }

  /** Keep editor poses intact, even during a preview or a checkpoint respawn. */
  public setMotionTargets(targets?: ReadonlyMap<string, PlacedCloneInstance>): void {
    this.animated.clear();
    for (const c of this.clones) {
      if (targets?.has(c.id)) this.animated.set(c.id, structuredClone(c));
    }
  }

  /** Move each collider by a fraction of its remaining travel for this physics tick. */
  public advanceMotion(
    targets: ReadonlyMap<string, PlacedCloneInstance>,
    fraction: number,
    feet?: THREE.Vector3,
    terrainDistance = Infinity
  ): void {
    if (!this.animated.size) return;
    const contact = { id: '' };
    if (feet) {
      const d = this.evaluateClonesDistance(feet.x, feet.y + 0.21, feet.z, contact);
      if (d > 0.22 || d >= terrainDistance) contact.id = '';
    }

    for (const [id, c] of this.animated) {
      const next = targets.get(id)!;
      const supporting = feet && id === contact.id ? feet : null;
      if (supporting) {
        supporting.x -= c.position[0];
        supporting.y -= c.position[1];
        supporting.z -= c.position[2];
        supporting.applyMatrix4(rotationMatrix(c, this.basis).transpose()).divide(localScale(c, this.size));
      }
      for (let i = 0; i < 3; i++) {
        c.position[i] = THREE.MathUtils.lerp(c.position[i], next.position[i], fraction);
      }
      for (const axis of ROTATION_FIELDS) {
        if (c[axis] === undefined && next[axis] === undefined) continue;
        c[axis] = THREE.MathUtils.lerp(c[axis] ?? 0, next[axis] ?? 0, fraction);
      }
      c.scale = THREE.MathUtils.lerp(c.scale, next.scale, fraction);
      for (const axis of SCALE_AXES) {
        if (c[axis] === undefined && next[axis] === undefined) continue;
        c[axis] = THREE.MathUtils.lerp(c[axis] ?? 1, next[axis] ?? 1, fraction);
      }
      c.tintHex = next.tintHex;
      c.tintAmount = next.tintAmount;
      if (supporting) {
        supporting.multiply(localScale(c, this.size)).applyMatrix4(rotationMatrix(c, this.basis));
        supporting.x += c.position[0];
        supporting.y += c.position[1];
        supporting.z += c.position[2];
      }
    }
  }

  /** Physics needs a distance along the surface normal. A tracing ray
   * instead advances by the distance travelled in local coordinates. */
  public evaluateClonesDistance(wx: number, wy: number, wz: number, contact?: { id: string }, trace?: THREE.Vector3): number {
    let bestD = 1e5;
    for (let i = 0; i < this.clones.length; i++) {
      const inst = this.animated.get(this.clones[i].id) ?? this.clones[i];
      const entry = this.cache.get(inst.blueprintId);
      if (!entry) continue;

      const size = localScale(inst, this.size);
      const maxScale = Math.max(size.x, size.y, size.z);
      const dx = wx - inst.position[0];
      const dy = wy - inst.position[1];
      const dz = wz - inst.position[2];

      // Quick bounding sphere cull before entering blueprint SDF
      const boundR = entry.blueprint.boundingRadius * maxScale + 1.2;
      const distCenterSq = dx * dx + dy * dy + dz * dz;
      if (distCenterSq > (boundR + Math.max(0, bestD)) * (boundR + Math.max(0, bestD))) {
        const approx = Math.sqrt(distCenterSq) - entry.blueprint.boundingRadius * maxScale;
        if (approx < bestD) bestD = approx;
        continue;
      }

      // Dot with the three orthonormal world axes to invert the rotation.
      const m = rotationMatrix(inst, this.basis).elements;
      const lx = (dx * m[0] + dy * m[1] + dz * m[2]) / size.x;
      const ly = (dx * m[4] + dy * m[5] + dz * m[6]) / size.y;
      const lz = (dx * m[8] + dy * m[9] + dz * m[10]) / size.z;
      const d = entry.sdf.evaluateDistance(lx, ly, lz);
      let distance = d * maxScale;
      if (Number.isFinite(d) && (size.x !== size.y || size.x !== size.z)) {
        if (trace) {
          const vx = (trace.x * m[0] + trace.y * m[1] + trace.z * m[2]) / size.x;
          const vy = (trace.x * m[4] + trace.y * m[5] + trace.z * m[6]) / size.y;
          const vz = (trace.x * m[8] + trace.y * m[9] + trace.z * m[10]) / size.z;
          distance = d / Math.hypot(vx, vy, vz);
        } else {
          // The minimum scale alone makes the player hover over a flattened
          // copy. Transform the local SDF gradient by the inverse transpose.
          const minScale = Math.min(size.x, size.y, size.z);
          if (d >= 0 && d * minScale >= bestD) continue;
          const h = .001, sdf = entry.sdf;
          const nx = sdf.evaluateDistance(lx + h, ly, lz) - sdf.evaluateDistance(lx - h, ly, lz);
          const ny = sdf.evaluateDistance(lx, ly + h, lz) - sdf.evaluateDistance(lx, ly - h, lz);
          const nz = sdf.evaluateDistance(lx, ly, lz + h) - sdf.evaluateDistance(lx, ly, lz - h);
          const length = Math.hypot(nx / size.x, ny / size.y, nz / size.z);
          distance = d * (length > 0 ? Math.hypot(nx, ny, nz) / length : minScale);
        }
      }
      if (distance < bestD) {
        bestD = distance;
        if (contact) contact.id = inst.id;
      }
    }
    return bestD;
  }

  /** Snap logic gadgets to the actual surface of platforms, including scaled/rotated ones. */
  public raycastClones(ray: THREE.Ray, maxDistance: number): THREE.Vector3 | null {
    if (!this.clones.length) return null;
    const point = new THREE.Vector3();
    let t = 0.05;
    for (let i = 0; i < 96 && t < maxDistance; i++) {
      ray.at(t, point);
      const d = this.evaluateClonesDistance(point.x, point.y, point.z, undefined, ray.direction);
      if (d < 0.008) return point;
      t += Math.max(0.015, d * 0.88);
    }
    return null;
  }

  /** Raycasts against placed clones to select/grab them in Assembly Mode */
  public pickClone(origin: THREE.Vector3, dir: THREE.Vector3, onlyId?: string): PlacedCloneInstance | null {
    let bestT = Infinity;
    let bestClone: PlacedCloneInstance | null = null;
    const ray = new THREE.Ray(), center = new THREE.Vector3();

    for (const base of this.clones) {
      if (onlyId && base.id !== onlyId) continue;
      const inst = this.animated.get(base.id) ?? base;
      const entry = this.cache.get(inst.blueprintId);
      if (!entry) continue;
      // A unit of world travel generally has a different local length
      // for each ray. Compare hits in world units, including painted strokes.
      const size = localScale(inst, this.size);
      const inverse = rotationMatrix(inst, this.basis).transpose();
      const local = ray.origin.copy(origin).sub(center.fromArray(inst.position)).applyMatrix4(inverse).divide(size);
      const direction = ray.direction.copy(dir).applyMatrix4(inverse).divide(size);
      const speed = direction.length();
      direction.multiplyScalar(1 / speed);
      const custom = this.personal.get(inst.blueprintId);
      if (custom) {
        // The anchor of an asymmetric model can be far from its centre.
        let near = bestT * speed;
        if (ray.intersectsBox(custom.bounds)) {
          const hit = custom.sdf.raycast(local, ray.direction, near);
          if (hit.hit) near = hit.distance;
        }
        const paint = pickStroke(ray, custom.source.paintStrokes, near);
        if (paint || near < bestT * speed) {
          bestT = (paint?.distance ?? near) / speed;
          bestClone = base;
        }
        continue;
      }
      const scan = inst.blueprintId.startsWith('scan-');
      const r = entry.blueprint.boundingRadius * (scan ? 1 : .92);
      // The local sphere becomes an oriented ellipsoid in world space.
      center.set(0, scan ? 0 : r * .45, 0);
      const tProj = (center.y * direction.y - local.dot(direction)) / speed;
      if (tProj < 0.05 || tProj > bestT) continue;

      if (ray.distanceSqToPoint(center) <= r * r) {
        bestT = tProj;
        bestClone = inst;
      }
    }
    return bestClone;
  }

  /** Generates interpolated Multi-Clone array between startPos and endPos (linear or curved bridge/staircase!) */
  public buildMultiClonePreview(
    blueprintId: ElementCatalogId,
    startPos: THREE.Vector3,
    endPos: THREE.Vector3,
    count: number,
    baseRotationY: number,
    baseScale: number,
    arcHeight: number,
    scaleStep: number,
    spinStepDeg: number,
    tintHex: string,
    tintAmount: number,
    rotationX = 0,
    rotationZ = 0,
    proportions: LocalScale = {},
  ): PlacedCloneInstance[] {
    const n = Math.max(1, Math.min(12, Math.round(count)));
    const out: PlacedCloneInstance[] = [];
    const tilt = rotationX || rotationZ ? { rotationX, rotationZ } : {};

    if (n === 1 || startPos.distanceToSquared(endPos) < 0.0025) {
      out.push({
        id: `clone-${Date.now()}-${Math.random().toString(36).slice(2, 6)}-0`,
        blueprintId,
        position: [startPos.x, startPos.y, startPos.z],
        rotationY: baseRotationY,
        ...tilt,
        ...proportions,
        scale: baseScale,
        tintHex,
        tintAmount,
      });
      return out;
    }

    const spinRad = (spinStepDeg * Math.PI) / 180;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const px = startPos.x + (endPos.x - startPos.x) * t;
      const pz = startPos.z + (endPos.z - startPos.z) * t;
      const parabola = Math.sin(t * Math.PI) * arcHeight;
      const py = startPos.y + (endPos.y - startPos.y) * t + parabola;

      const s = Math.max(0.2, Math.min(3.5, baseScale * Math.pow(scaleStep, i)));
      const rot = baseRotationY + spinRad * i;

      out.push({
        id: `clone-${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${i}`,
        blueprintId,
        position: [px, py, pz],
        rotationY: rot,
        ...tilt,
        ...proportions,
        scale: s,
        tintHex,
        tintAmount,
      });
    }
    return out;
  }

  /** Appends transformed & tinted splats for all clones (+ optional live Multi-Clone drag preview) into rawData */
  public writeCloneSplatsToBuffer(
    targetBuffer: Float32Array,
    startCursor: number,
    maxSplats: number,
    previewClones: PlacedCloneInstance[] | null,
    motionOnly = false,
    highlight = true,
    retained?: CloneReuse,
    draft?: PlacedCloneInstance,
  ): number {
    // Only the live renderer supplies a retained range. Exports use an
    // independent buffer, and moving objects invalidate the stored poses.
    if (motionOnly && !retained) this.packed.length = 0;
    if (retained !== undefined) this.packed.length = this.clones.length;
    let cursor = startCursor;
    const tintColor = new THREE.Color();

    const emitList = (list: PlacedCloneInstance[], isPreview: boolean) => {
      for (let cIdx = 0; cIdx < list.length; cIdx++) {
        if (cursor >= maxSplats) break;
        const animated = this.animated.get(list[cIdx].id);
        const inst = animated ?? (draft?.id === list[cIdx].id ? draft : list[cIdx]);
        const entry = this.cache.get(inst.blueprintId);
        if (!entry) continue;
        const count = splatCountFor(entry, inst.decorated);
        if (motionOnly && !animated) {
          const kept = Math.min(count, maxSplats - cursor);
          retained?.keep(cursor, kept);
          cursor += kept;
          continue;
        }

        const src = entry.localSplats;
        const isSelected = highlight && !isPreview && inst.id === this.selectedCloneId;
        if (!isPreview && retained !== undefined) {
          const previous = this.packed[cIdx];
          const offset = cursor - startCursor;
          if (offset + count <= retained.count && previous?.source === entry && previous.offset === offset &&
              previous.selected === isSelected && matchesPose(previous.pose, inst)) {
            retained.keep(cursor, count);
            cursor += count;
            continue;
          }
          this.packed[cIdx] = {
            source: entry, offset, selected: isSelected, pose: { ...inst, position: [...inst.position] },
          };
        }
        const m = rotationMatrix(inst, this.basis).scale(localScale(inst, this.size)).elements;
        const tx = inst.position[0];
        const ty = inst.position[1];
        const tz = inst.position[2];

        const tintW = inst.tintAmount;
        tintColor.set(inst.tintHex);
        const tr = tintColor.r;
        const tg = tintColor.g;
        const tb = tintColor.b;

        const opacityFactor = isPreview ? 0.62 : 1.0;

        for (let i = 0; i < count; i++) {
          if (cursor >= maxSplats) return;
          const sOff = i * SPLAT_STRIDE;
          const dOff = cursor * SPLAT_STRIDE;

          const lx = src[sOff + Field.x];
          const ly = src[sOff + Field.y];
          const lz = src[sOff + Field.z];

          targetBuffer[dOff + Field.x] = tx + lx * m[0] + ly * m[4] + lz * m[8];
          targetBuffer[dOff + Field.y] = ty + lx * m[1] + ly * m[5] + lz * m[9];
          targetBuffer[dOff + Field.z] = tz + lx * m[2] + ly * m[6] + lz * m[10];
          targetBuffer[dOff + Field.opacity] = src[sOff + Field.opacity] * opacityFactor;

          const ux = src[sOff + Field.ux];
          const uy = src[sOff + Field.uy];
          const uz = src[sOff + Field.uz];
          targetBuffer[dOff + Field.ux] = ux * m[0] + uy * m[4] + uz * m[8];
          targetBuffer[dOff + Field.uy] = ux * m[1] + uy * m[5] + uz * m[9];
          targetBuffer[dOff + Field.uz] = ux * m[2] + uy * m[6] + uz * m[10];
          targetBuffer[dOff + Field.profile] = src[sOff + Field.profile];

          const vx = src[sOff + Field.vx];
          const vy = src[sOff + Field.vy];
          const vz = src[sOff + Field.vz];
          targetBuffer[dOff + Field.vx] = vx * m[0] + vy * m[4] + vz * m[8];
          targetBuffer[dOff + Field.vy] = vx * m[1] + vy * m[5] + vz * m[9];
          targetBuffer[dOff + Field.vz] = vx * m[2] + vy * m[6] + vz * m[10];
          targetBuffer[dOff + Field.seed] = src[sOff + Field.seed];

          let cr = src[sOff + Field.red];
          let cg = src[sOff + Field.green];
          let cb = src[sOff + Field.blue];
          if (tintW > 0.005) {
            cr = cr * (1 - tintW) + tr * tintW;
            cg = cg * (1 - tintW) + tg * tintW;
            cb = cb * (1 - tintW) + tb * tintW;
          }
          targetBuffer[dOff + Field.red] = cr;
          targetBuffer[dOff + Field.green] = cg;
          targetBuffer[dOff + Field.blue] = cb;
          targetBuffer[dOff + Field.roughness] = src[sOff + Field.roughness];

          // Subtle warm selection pulse on selected clone in Assembly mode
          targetBuffer[dOff + Field.glow] = src[sOff + Field.glow] + (isSelected ? 0.22 : 0);
          targetBuffer[dOff + Field.thickness] = src[sOff + Field.thickness];
          targetBuffer[dOff + Field.waxMetal] = src[sOff + Field.waxMetal];
          targetBuffer[dOff + Field.hueCycle] = src[sOff + Field.hueCycle];
          targetBuffer[dOff + Field.effect] = src[sOff + Field.effect];
          targetBuffer[dOff + Field.effectAmount] = src[sOff + Field.effectAmount];

          cursor++;
        }
      }
    };

    emitList(this.clones, false);
    if (previewClones && previewClones.length > 0) {
      emitList(previewClones, true);
    }

    return cursor - startCursor;
  }
}
