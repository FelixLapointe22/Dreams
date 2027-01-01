import * as THREE from 'three';
import { writePaintSplats } from '../splats/paintSplats.ts';
import type { SurfaceStroke } from '../quality.ts';
import { resolveMaterial } from '../splats/surfaceMaterial.ts';
import { pickStroke } from '../splats/paintBounds.ts';
import { compileObject, type CompiledObject, type PreparedObjects } from './objectGeometry.ts';
import { instanceBounds, InstanceMotion } from './instanceMotion.ts';
import { BrushTrace } from './brushTrace.ts';
import { ContactGrid } from './contactGrid.ts';
import type { LogicGraph } from '../logic/logicTypes.ts';
import { rotationMatrix, sameRotation } from './instanceRotation.ts';
import { localScale, sameScale } from './instanceScale.ts';
import { Field } from '../splats/layout.ts';
import { CloneGroups, insertMembers, type CloneSelection } from './cloneGroups.ts';
import type { SplatRange } from '../splats/splatRanges.ts';
import { SdfEngine } from '../sdf/sdfEngine.ts';
import { SdfSurface } from '../sdf/surface.ts';
import { sampleGrid, type ScanAsset } from '../io/scanCollision.ts';
import {
  reflectionStrength,
  SPLAT_STRIDE,
  ROTATION_FIELDS,
  SCALE_AXES,
  type LocalScale,
  type CloneGroup,
  type CloneReuse,
  type ElementBlueprint,
  type ElementCatalogId,
  type ObjectSource,
  type PlacedCloneInstance,
  type SplatBufferChunk,
} from '../types.ts';
import { STUDIO_FLOOR, FLOOR_HEIGHT, floorDistance, floorHit, floorSplats } from '../catalog/studioFloor.ts';
import { ELEMENT_CATALOG } from '../catalog/elements.ts';

export { ELEMENT_CATALOG };

interface CachedBlueprint {
  blueprint: ElementBlueprint;
  sdf: SdfSurface | Pick<SdfSurface, 'evaluateDistance'>;
  localSplats: Float32Array;
  baseSplatCount: number;
  contactRadius?: number;
}

const TRACE_MARGIN = 1.2;
const CONTACT_RANGE = .3;

function contactRadius(entry: CachedBlueprint, maxScale: number): number {
  return (entry.contactRadius ?? entry.blueprint.boundingRadius) * maxScale + .1;
}

function splatCountFor(entry: CachedBlueprint, decorated = false): number {
  return decorated ? entry.localSplats.length / SPLAT_STRIDE : entry.baseSplatCount;
}

interface PackedClone {
  source: CachedBlueprint;
  offset: number;
  pose: PlacedCloneInstance;
  selected: boolean;
  bounds?: SplatRange['bounds'];
}

function matchesPose(previous: PlacedCloneInstance, next: PlacedCloneInstance): boolean {
  return previous.surfaceStrokes === next.surfaceStrokes && previous.decorated === next.decorated && sameScale(previous, next) && sameRotation(previous, next) &&
    previous.tintHex === next.tintHex && previous.tintAmount === next.tintAmount &&
    reflectionStrength(previous) === reflectionStrength(next) && previous.position.every((value, i) => value === next.position[i]);
}

/** Instances share source splats and a local distance field. Animation overrides
 * the live transform without changing the authored placement. */
export class AssemblySystem {
  private selectionHit?: { clone: PlacedCloneInstance; offset: THREE.Vector3 };
  private readonly basis = new THREE.Matrix4();
  private readonly size = new THREE.Vector3();
  private readonly packed: PackedClone[] = [];
  private cache = new Map<ElementCatalogId, CachedBlueprint>();
  private assets: readonly ScanAsset[] = [];
  private models: readonly ObjectSource[] = [];
  private personal = new Map<ElementCatalogId, CompiledObject>();
  private elements: ElementBlueprint[] = ELEMENT_CATALOG;
  private clones: PlacedCloneInstance[] = [];
  motion?: InstanceMotion;
  private animated = new Map<string, PlacedCloneInstance>();
  private contacts?: ContactGrid;
  private brushTrace?: BrushTrace;
  private index = new CloneGroups([]);
  private picked = this.index.select([], false);

  constructor() {
    this.prewarmCatalog();
  }

  private prewarmCatalog(): void {
    for (const bp of ELEMENT_CATALOG) {
      if (bp.id === STUDIO_FLOOR.id) {
        const localSplats = floorSplats();
        this.cache.set(bp.id, { blueprint: bp, localSplats, baseSplatCount: localSplats.length / SPLAT_STRIDE,
          sdf: { evaluateDistance: floorDistance } });
        continue;
      }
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

      // Library picking radii can be smaller than a tall column or arch.
      let radiusSq = 0;
      for (let i = 0; i < total * SPLAT_STRIDE; i += SPLAT_STRIDE) {
        radiusSq = Math.max(radiusSq, merged[i] ** 2 + merged[i + 1] ** 2 + merged[i + 2] ** 2);
      }
      writePaintSplats(merged, total, size, ornaments, null);
      this.cache.set(bp.id, {
        blueprint: bp,
        sdf: sdf.snapshot(),
        localSplats: merged,
        contactRadius: Math.sqrt(radiusSq) + .1,
        baseSplatCount: total,
      });
    }
  }

  livePose(id: string) { return this.animated.get(id) ?? this.clones.find(c => c.id === id); }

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

  /** Sample the parked scene directly from shared sources. Never allocate a
   * second full splat buffer just to show context in the object workshop. */
  sampleBackdrop(
    clones: readonly PlacedCloneInstance[], stride: number, offset: number, vertices: number[], colors: number[],
  ): void {
    const p = new THREE.Vector3(), color = new THREE.Color(), tint = new THREE.Color();
    for (const clone of clones) {
      const entry = this.cache.get(clone.blueprintId);
      if (!entry) continue;
      const m = rotationMatrix(clone, this.basis).scale(localScale(clone, this.size)).setPosition(...clone.position);
      const count = splatCountFor(entry, clone.decorated);
      tint.set(clone.tintHex);
      for (let i = (stride - offset % stride) % stride; i < count; i += stride) {
        const start = i * SPLAT_STRIDE;
        p.fromArray(entry.localSplats, start + Field.x).applyMatrix4(m);
        color.fromArray(entry.localSplats, start + Field.red).lerp(tint, clone.tintAmount);
        vertices.push(p.x, p.y, p.z);
        colors.push(color.r, color.g, color.b);
      }
      offset += count;
    }
  }

  object(id: ElementCatalogId): CompiledObject | undefined {
    return this.personal.get(id);
  }

  /** Framing runs on demand, not during orbit. Include the real silhouette
   * of stretched scans, ornaments and linked copies, even off screen. */
  selectionBounds(): THREE.Box3 {
    const box = new THREE.Box3(), point = new THREE.Vector3();
    const group = !this.picked.ids.size && this.index.scope;
    const targets = group ? this.clones.filter(c => this.index.unitOf(c.id)) : this.selectedClones;
    for (const clone of targets) {
      const entry = this.cache.get(clone.blueprintId);
      if (!entry) continue;
      const m = rotationMatrix(clone, this.basis).scale(localScale(clone, this.size)).setPosition(...clone.position);
      const a = m.elements, data = entry.localSplats;
      const count = splatCountFor(entry, clone.decorated);
      for (let i = 0; i < count; i++) {
        const j = i * SPLAT_STRIDE;
        point.fromArray(data, j + Field.x).applyMatrix4(m);
        const ux = data[j + Field.ux], uy = data[j + Field.uy], uz = data[j + Field.uz];
        const vx = data[j + Field.vx], vy = data[j + Field.vy], vz = data[j + Field.vz];
        for (let k = 0; k < 3; k++) {
          const r = Math.abs(a[k] * ux + a[k + 4] * uy + a[k + 8] * uz)
            + Math.abs(a[k] * vx + a[k + 4] * vy + a[k + 8] * vz);
          const center = point.getComponent(k);
          if (center - r < box.min.getComponent(k)) box.min.setComponent(k, center - r);
          if (center + r > box.max.getComponent(k)) box.max.setComponent(k, center + r);
        }
      }
    }
    return box;
  }

  /** Project a bounded sample of the actual silhouette. Projecting the eight
   * corners of a local box puts the grips far outside tilted or thin models. */
  screenBounds(clone: PlacedCloneInstance, viewProjection: THREE.Matrix4, samples = 1024, outline?: number[]): THREE.Box2 {
    const box = new THREE.Box2();
    const entry = this.cache.get(clone.blueprintId);
    if (!entry) return box;
    const world = rotationMatrix(clone).scale(localScale(clone, this.size)).setPosition(...clone.position);
    const matrix = world.premultiply(viewProjection);
    const count = splatCountFor(entry, clone.decorated);
    const stride = Math.max(1, Math.ceil(count / samples));
    const point = new THREE.Vector3(), xy = new THREE.Vector2();
    for (let i = 0; i < count; i += stride) {
      point.fromArray(entry.localSplats, i * SPLAT_STRIDE + Field.x).applyMatrix4(matrix);
      if (point.z < -1 || point.z > 1) continue;
      box.expandByPoint(xy.set(point.x, point.y));
      outline?.push(point.x, point.y);
    }
    return box;
  }

  private rebuildCatalog(): void {
    this.contacts = undefined;
    this.brushTrace = undefined;
    this.elements = [
      ...ELEMENT_CATALOG,
      ...this.assets.map(scan => this.cache.get(scan.id)!.blueprint),
      ...this.models.map(source => this.personal.get(source.id)!.blueprint),
    ];
  }

  /** Compile once per edition, before replacing anything in the live scene.
   * History holds the source records, not old meshes or collision fields. */
  setObjects(sources: readonly ObjectSource[], prepared?: CompiledObject, projected?: PreparedObjects): void {
    if (this.models === sources) return;
    const next = new Map<ElementCatalogId, CompiledObject>();
    for (const source of sources) {
      const old = this.personal.get(source.id);
      const compiled = old?.source === source ? old : prepared?.source === source ? prepared :
        compileObject(source, undefined, projected?.get(source));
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

  get selection(): CloneSelection { return this.picked; }
  get groups(): CloneGroups { return this.index; }
  get selectedGroup(): CloneGroup | undefined {
    const { units } = this.picked;
    return units.size === 1 ? this.index.byId.get(units.values().next().value!) : undefined;
  }
  get selectedClones(): PlacedCloneInstance[] {
    return this.clones.filter(c => this.picked.ids.has(c.id));
  }

  private reindex(groups: readonly CloneGroup[], scope: string | undefined, selected: Iterable<string>, multiple = false) {
    this.contacts = undefined;
    this.brushTrace = undefined;
    this.index = new CloneGroups(this.clones, groups, scope);
    this.selectClones(selected, multiple);
  }

  /** Only choosing a row changes the editing scope. Expanding it is UI-only. */
  selectTreeItem(id: string): void {
    const { parent, records, byId, scope } = this.index;
    if (!byId.has(id) && !this.clones.some(clone => clone.id === id)) return;
    const owner = parent.get(id);
    if (owner === scope?.id) this.selectClones([id], false);
    else this.reindex(records, owner, [id]);
  }

  enterGroup(): void {
    const group = this.selectedGroup;
    if (group) this.reindex(this.index.records, group.id, []);
  }

  leaveGroup(): void {
    const { scope, parent, records } = this.index;
    if (scope) this.reindex(records, parent.get(scope.id), [scope.id]);
  }

  groupSelection(): void {
    if (!this.index.canGroup(this.picked)) return;
    const { records, id } = this.index.group(this.picked);
    this.reindex(records, this.picked.scope, [id]);
  }

  joinSelection(): void {
    const group = this.index.joinTarget(this.picked);
    if (group) this.reindex(this.index.join(this.picked, group), this.picked.scope, [group.id]);
  }

  renameGroup(name: string): void {
    const group = this.selectedGroup;
    if (!group || !name.trim()) return;
    const records = this.index.records.map(g => g === group ? { ...g, name: name.trim().slice(0, 60) } : g);
    this.reindex(records, this.picked.scope, this.picked.ids, this.picked.multiple);
  }

  ungroupSelection(): void {
    const group = this.selectedGroup;
    if (group) this.reindex(this.index.dissolve(group), this.picked.scope, group.members, true);
  }

  releaseSelection(): void {
    if (!this.index.scope || !this.picked.ids.size) return;
    const { records, scope } = this.index.remove(this.picked, true);
    this.reindex(records, scope, this.picked.units);
  }

  duplicateSelection(offset: THREE.Vector3): void {
    if (!this.picked.ids.size) return;
    const ids = new Map<string, string>();
    const copies = this.selectedClones.map(clone => {
      const id = THREE.MathUtils.generateUUID();
      ids.set(clone.id, id);
      const position = new THREE.Vector3(...clone.position).add(offset).toArray();
      return { ...clone, id, position };
    });
    const { records, units } = this.index.duplicate(this.picked, ids);
    this.clones = this.clones.concat(copies);
    this.reindex(records, this.picked.scope, units);
  }

  /** Single-object commands (handles, model editing, delete) must never act
   * on an arbitrary member, even while building a selection of one. */
  get selectedCloneId(): string | null {
    if (this.picked.multiple || this.picked.ids.size !== 1) return null;
    return this.picked.ids.values().next().value ?? null;
  }

  set selectedCloneId(id: string | null) {
    this.selectClones(id ? [id] : [], false);
  }

  selectClones(requested: Iterable<string>, multiple = true): void {
    this.picked = this.index.select(requested, multiple);
  }

  selectAllClones(): void {
    this.selectClones(this.index.units.keys());
  }

  toggleClone(id: string): void {
    const unit = this.index.unitOf(id);
    if (!unit) return;
    const units = new Set(this.picked.units);
    if (!units.delete(unit)) units.add(unit);
    this.selectClones(units);
  }

  /** No editor colour or ground-mesh substitution enters the saved records. */
  displayMarks(group: boolean, draft?: PlacedCloneInstance, filterStatic = false): SplatRange[] {
    const marks: SplatRange[] = [];
    const editing = filterStatic && !this.motion && !this.animated.size;
    if (!editing && !group && !this.clones.some(c => c.blueprintId === STUDIO_FLOOR.id)) return marks;
    let start = 0;
    for (let i = 0; i < this.clones.length; i++) {
      const c = this.clones[i];
      const count = this.splatCost(c.blueprintId, c.decorated);
      const muted = group && !this.index.unitOf(c.id);
      const floor = c.blueprintId === STUDIO_FLOOR.id ?
        this.animated.get(c.id) ?? (draft?.id === c.id ? draft : c) : undefined;
      // Replacing a packed pose also invalidates its cached bounds.
      // New placements and live transforms keep their entire preview.
      const packed = editing && !floor && draft?.id !== c.id && this.packed[i];
      const bounds = packed && packed.offset === start && packed.pose.id === c.id
        ? packed.bounds ??= instanceBounds(packed.pose, count, packed.source.localSplats, this.size) : undefined;
      if (count && (muted || floor || bounds)) marks.push({ start, count, muted, floor, bounds });
      start += count;
    }
    return marks;
  }

  /** A drag needs only the offsets of consecutive selected instances.
   * Rendering and picking continue to share the unmodified model sources. */
  selectedRuns(): SplatRange[] {
    const runs: SplatRange[] = [];
    let start = 0;
    for (const clone of this.clones) {
      const count = this.splatCost(clone.blueprintId, clone.decorated);
      if (this.picked.ids.has(clone.id)) {
        const previous = runs.at(-1);
        if (previous && previous.start + previous.count === start) previous.count += count;
        else runs.push({ start, count });
      }
      start += count;
    }
    return runs;
  }

  public setClones(next: PlacedCloneInstance[], selection?: CloneSelection, groups: readonly CloneGroup[] = []): void {
    this.clones = next.map((c) => structuredClone(c));
    this.reindex(groups, selection?.scope, selection?.ids ?? [], selection?.multiple);
  }

  public addClones(items: PlacedCloneInstance[]): void {
    if (!items.length) return;
    for (const item of items) this.clones.push(structuredClone(item));
    const ids = items.map(item => item.id);
    const scope = this.picked.scope;
    this.reindex(insertMembers(this.index.records, scope, ids), scope, ids);
  }

  public getSelectedClone(): PlacedCloneInstance | null {
    const id = this.selectedCloneId;
    return id ? this.clones.find(c => c.id === id) ?? null : null;
  }

  public deleteSelectedClone(): boolean {
    if (!this.selectedCloneId) return false;
    this.deleteSelection();
    return true;
  }

  deleteSelection(): void {
    if (!this.picked.ids.size) return;
    const { records, scope } = this.index.remove(this.picked, false);
    this.clones = this.clones.filter(c => !this.picked.ids.has(c.id));
    this.reindex(records, scope, []);
  }

  public getUniqueBlueprintCountUsed(): number {
    const set = new Set<ElementCatalogId>();
    for (const c of this.clones) set.add(c.blueprintId);
    return set.size;
  }

  /** Keep editor poses intact, even during a preview or a checkpoint respawn. */
  public setMotionTargets(targets?: ReadonlyMap<string, PlacedCloneInstance>, graph?: LogicGraph): void {
    this.animated.clear();
    for (const c of this.clones) {
      if (targets?.has(c.id)) this.animated.set(c.id, structuredClone(c));
    }
    // Editing and small scenes keep the direct scan. A contact probe can
    // reach at most the sphere below plus the initial distance budget.
    this.brushTrace = undefined;
    this.contacts = graph && this.clones.length >= 64 ? new ContactGrid(this.clones, c => {
      if (this.animated.has(c.id)) return Infinity;
      const entry = this.cache.get(c.blueprintId);
      if (!entry || (entry.sdf instanceof SdfSurface && !entry.blueprint.primitives.length)) return;
      const size = localScale(c, this.size);
      return contactRadius(entry, Math.max(size.x, size.y, size.z)) + CONTACT_RANGE + 1e-5;
    }) : undefined;
    this.motion = graph ? new InstanceMotion(this.clones, this.animated, graph, c => {
      const entry = this.cache.get(c.blueprintId);
      return entry && { count: splatCountFor(entry, c.decorated), data: entry.localSplats };
    }) : undefined;
  }

  get movingCasters(): boolean {
    for (const clone of this.animated.values()) if (clone.castShadow !== false) return true;
    return false;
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
      const d = this.contactDistance(feet.x, feet.y + 0.21, feet.z, contact);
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

  /** The clone transforms cannot change during a paint gesture. */
  beginPaint(): void {
    if (this.clones.length < 64 || this.motion || this.animated.size) return;
    this.brushTrace = new BrushTrace(this.clones, c => {
      const entry = this.cache.get(c.blueprintId);
      if (!entry) return Infinity;
      const { x, y, z } = localScale(c, this.size);
      return entry.blueprint.boundingRadius * Math.max(x, y, z) + TRACE_MARGIN;
    });
  }

  endPaint(): void { this.brushTrace = undefined; }

  /** Only the capsule and its normal probes need contact within 30 cm.
   * Skip the rest of a large scene, including paint-only decorations. */
  public contactDistance(x: number, y: number, z: number, contact?: { id: string }): number {
    return this.evaluateClonesDistance(x, y, z, contact, undefined, undefined, CONTACT_RANGE);
  }

  /** Physics needs a distance along the surface normal. A tracing ray
   * instead advances by the distance travelled in local coordinates. */
  public evaluateClonesDistance(
    wx: number, wy: number, wz: number, contact?: { id: string }, trace?: THREE.Vector3, exclude?: ReadonlySet<string>,
    contactRange?: number,
  ): number {
    let bestD = contactRange ?? 1e5;
    const indices = contactRange === CONTACT_RANGE ? this.contacts?.candidates(wx, wz) : undefined;
    const count = indices?.length ?? this.clones.length;
    const brush = trace && !contactRange ? this.brushTrace : undefined;
    for (let i = 0; i < count; i++) {
      if (brush) {
        i = brush.next(i, wx, wy, wz, bestD);
        if (i >= count) break;
      }
      const clone = this.clones[indices ? indices[i] : i];
      const inst = this.animated.get(clone.id) ?? clone;
      if (exclude?.has(inst.id)) continue;
      const entry = this.cache.get(inst.blueprintId);
      if (!entry) continue;
      if (contactRange && entry.sdf instanceof SdfSurface && !entry.blueprint.primitives.length) continue;

      const size = localScale(inst, this.size);
      const maxScale = Math.max(size.x, size.y, size.z);
      const dx = wx - inst.position[0];
      const dy = wy - inst.position[1];
      const dz = wz - inst.position[2];

      // Quick bounding sphere cull before entering blueprint SDF
      const boundR = contactRange ? contactRadius(entry, maxScale)
        : entry.blueprint.boundingRadius * maxScale + TRACE_MARGIN;
      const distCenterSq = dx * dx + dy * dy + dz * dz;
      if (distCenterSq > (boundR + Math.max(0, bestD)) * (boundR + Math.max(0, bestD))) {
        if (contactRange) continue;
        const approx = Math.sqrt(distCenterSq) - entry.blueprint.boundingRadius * maxScale;
        if (approx < bestD) bestD = approx;
        continue;
      }

      // Dot with the three orthonormal world axes to invert the rotation.
      const m = rotationMatrix(inst, this.basis).elements;
      const lx = (dx * m[0] + dy * m[1] + dz * m[2]) / size.x;
      const ly = (dx * m[4] + dy * m[5] + dz * m[6]) / size.y;
      const lz = (dx * m[8] + dy * m[9] + dz * m[10]) / size.z;
      const sdf = entry.sdf;
      const physical = contactRange && sdf instanceof SdfSurface;
      const d = physical ? sdf.contactDistance(lx, ly, lz) : sdf.evaluateDistance(lx, ly, lz);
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
          const h = .001;
          const sample = physical ? sdf.contactDistance : sdf.evaluateDistance;
          const nx = sample.call(sdf, lx + h, ly, lz) - sample.call(sdf, lx - h, ly, lz);
          const ny = sample.call(sdf, lx, ly + h, lz) - sample.call(sdf, lx, ly - h, lz);
          const nz = sample.call(sdf, lx, ly, lz + h) - sample.call(sdf, lx, ly, lz - h);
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

  /** The modelling brush can rest on a floor without treating every
   * placed object as editable clay. Include transformed copies and edges. */
  floorContact(ray: THREE.Ray, limit: number) {
    let nearest: PlacedCloneInstance | undefined;
    for (const base of this.clones) {
      if (base.blueprintId !== STUDIO_FLOOR.id) continue;
      const pose = this.animated.get(base.id) ?? base;
      const inverse = rotationMatrix(pose, this.basis).scale(localScale(pose, this.size)).setPosition(...pose.position).invert();
      const local = ray.clone().applyMatrix4(inverse);
      const t = floorHit(local);
      if (!Number.isFinite(t)) continue;
      const distance = local.at(t, new THREE.Vector3()).applyMatrix4(inverse.invert()).distanceTo(ray.origin);
      if (distance < .05 || distance >= limit) continue;
      nearest = pose;
      limit = distance;
    }
    if (!nearest) return null;
    const position = ray.at(limit, new THREE.Vector3());
    const world = rotationMatrix(nearest).scale(localScale(nearest)).setPosition(...nearest.position);
    const inverse = world.clone().invert();
    const p = position.clone().applyMatrix4(inverse);
    const n = Math.abs(p.y) < 1e-6 ? new THREE.Vector3(0, 1, 0)
      : Math.abs(p.y + FLOOR_HEIGHT) < 1e-6 ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(p.x, 0, p.z).normalize();
    n.applyMatrix3(new THREE.Matrix3().getNormalMatrix(world));
    const scale = 1 / n.length();
    return { position, normal: n.normalize(), distance: (x: number, y: number, z: number) => {
      p.set(x, y, z).applyMatrix4(inverse);
      return floorDistance(p.x, p.y, p.z) * scale;
    } };
  }

  /** Snap logic gadgets to the actual surface of platforms, including scaled/rotated ones. */
  public raycastClones(ray: THREE.Ray, maxDistance: number, exclude?: ReadonlySet<string>): THREE.Vector3 | null {
    if (!this.clones.length) return null;
    const point = new THREE.Vector3();
    let t = 0.05;
    for (let i = 0; i < 96 && t < maxDistance; i++) {
      ray.at(t, point);
      const d = this.evaluateClonesDistance(point.x, point.y, point.z, undefined, ray.direction, exclude);
      if (d < 0.008) return point;
      t += Math.max(0.015, d * 0.88);
    }
    return null;
  }

  /** The material tool has no forgiving pivot or bounding-sphere fallback. */
  surfaceContact(ray: THREE.Ray, limit: number, tolerance: number) {
    let best: { clone: PlacedCloneInstance; position: THREE.Vector3; normal: THREE.Vector3;
      distance: number; blocked: boolean; label: string } | undefined;
    for (const clone of this.clones) {
      if (this.index.scope && !this.index.unitOf(clone.id)) continue;
      const entry = this.cache.get(clone.blueprintId);
      if (!entry) continue;
      const scale = localScale(clone);
      const matrix = rotationMatrix(clone).scale(scale).setPosition(...clone.position);
      const inverse = matrix.clone().invert();
      const local = ray.clone().applyMatrix4(inverse);
      const speed = ray.direction.clone().applyMatrix3(new THREE.Matrix3().setFromMatrix4(inverse)).length();
      const model = this.personal.get(clone.blueprintId);
      if (model && !local.intersectsBox(model.bounds)) continue;
      let t = Infinity;
      const normal = new THREE.Vector3(0,1,0);
      if (clone.blueprintId === STUDIO_FLOOR.id) t = floorHit(local);
      else if (entry.sdf instanceof SdfSurface) {
        const hit = entry.sdf.raycast(local.origin, local.direction, limit * speed,
          Math.min(.001, tolerance / Math.max(scale.x, scale.y, scale.z)));
        if (hit.hit) { t = hit.distance; normal.copy(hit.normal); }
      } else {
        for (let j = 0, d = .01; j < 128 && d < limit * speed; j++) {
          const q = local.at(d, new THREE.Vector3());
          const step = entry.sdf.evaluateDistance(q.x, q.y, q.z);
          if (step < .004) { t = d; break; }
          d += step * .9;
        }
      }
      t /= speed;
      if (t < .001 || t >= limit) continue;
      limit = t;
      const copies = this.clones.filter(c => c.blueprintId === clone.blueprintId);
      const rank = copies.length > 1 ? ' ' + (copies.indexOf(clone) + 1) + '/' + copies.length : '';
      best = { clone, position: ray.at(t, new THREE.Vector3()), normal: normal.applyNormalMatrix(
        new THREE.Matrix3().getNormalMatrix(matrix)), distance: t, blocked: !model,
        label: model ? model.source.name + rank + ' · Cet exemplaire' :
          clone.blueprintId === STUDIO_FLOOR.id ? 'Le disque ne reçoit pas de retouches.' :
          clone.blueprintId.startsWith('scan-') ? 'Zone indisponible sur un scan.' : 'Ouvrez Modifier pour créer une variante.' };
    }
    return best;
  }

  previewRecord(model: CompiledObject, clone: PlacedCloneInstance, i: number, record: Float32Array) {
    if (!clone.surfaceStrokes || !privateMaterial(model,i,clone,previewTint.set(clone.tintHex),clone.surfaceStrokes,record))
      record.set(model.localSplats.subarray(i*SPLAT_STRIDE,(i+1)*SPLAT_STRIDE));
  }

  markChangesClone(clone: PlacedCloneInstance, next: SurfaceStroke[]) {
    const model = this.personal.get(clone.blueprintId);
    if (!model) return false;
    const before = new Float32Array(SPLAT_STRIDE), after = new Float32Array(SPLAT_STRIDE);
    const tint = new THREE.Color(clone.tintHex);
    for (let i = 0; i < model.sculptCount; i++) {
      if (!privateMaterial(model, i, clone, tint, next, after)) continue;
      if (!privateMaterial(model, i, clone, tint, clone.surfaceStrokes ?? [], before))
        copyTinted(model.localSplats, i * SPLAT_STRIDE, clone, tint, before);
      if (!before.every((value, k) => value === after[k])) return true;
    }
    return false;
  }

  /** Raycasts against placed clones to select/grab them in Assembly Mode */
  public pickClone(origin: THREE.Vector3, dir: THREE.Vector3, onlyId?: string, remember = false): PlacedCloneInstance | null {
    let bestT = Infinity;
    let bestClone: PlacedCloneInstance | null = null;
    let fallback: PlacedCloneInstance | null = null, fallbackT = Infinity;
    const ray = new THREE.Ray(), center = new THREE.Vector3();

    for (const base of this.clones) {
      if (onlyId ? base.id !== onlyId : this.index.scope && !this.index.unitOf(base.id)) continue;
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
      if (inst.blueprintId === STUDIO_FLOOR.id) {
        const t = floorHit(ray) / speed;
        if (t >= .05 && t < bestT) {
          bestT = t;
          bestClone = base;
        }
        continue;
      }
      const custom = this.personal.get(inst.blueprintId);
      if (entry.sdf instanceof SdfSurface) {
        // A forgiving touch target can overlap an object that is actually
        // under the finger. Always prefer the nearest solid or painted hit.
        let near = bestT * speed;
        if (!custom || ray.intersectsBox(custom.bounds)) {
          const hit = entry.sdf.raycast(local, direction, near);
          if (hit.hit) near = hit.distance;
        }
        const strokes = custom?.source.paintStrokes ?? (inst.decorated && entry.blueprint.ornaments);
        const paint = strokes && pickStroke(ray, strokes, near);
        if (paint || near < bestT * speed) {
          bestT = (paint ? paint.distance : near) / speed;
          bestClone = base;
        }
        // Personal models may be hollow or completely off-centre.
        if (custom || bestClone) continue;
      }
      const scan = inst.blueprintId.startsWith('scan-');
      const r = entry.blueprint.boundingRadius * (scan ? 1 : .92);
      center.set(0, scan ? 0 : r * .45, 0);
      const tProj = (center.y * direction.y - local.dot(direction)) / speed;
      if (tProj < .05 || ray.distanceSqToPoint(center) > r * r) continue;
      if (tProj < fallbackT) {
        fallbackT = tProj;
        fallback = base;
      }
      if (scan) {
        // Scans can be sparse and their collision field excludes translucent
        // points. Only a visible point should beat a solid in the background.
        const data = entry.localSplats;
        for (let i = 0; i < data.length; i += SPLAT_STRIDE) {
          if (data[i + Field.opacity] <= 0) continue;
          center.fromArray(data, i + Field.x);
          const distance = ray.distanceSqToPoint(center);
          const t = center.sub(local).dot(direction) / speed;
          if (t < .05 || t >= bestT) continue;
          const u = center.fromArray(data, i + Field.ux).lengthSq();
          const v = center.fromArray(data, i + Field.vx).lengthSq();
          if (distance > Math.max(u, v, .02 ** 2)) continue;
          bestT = t;
          bestClone = base;
        }
      }
    }
    if (remember) {
      this.selectionHit = undefined;
      if (bestClone) {
        const inverse = rotationMatrix(bestClone).scale(localScale(bestClone)).setPosition(...bestClone.position).invert();
        const offset = origin.clone().addScaledVector(dir, bestT).applyMatrix4(inverse);
        this.selectionHit = { clone: bestClone, offset };
      }
    }
    return bestClone ?? fallback;
  }

  /** Sample the visible pigment on demand, after tint and private edits. */
  lightOrigin(clone: PlacedCloneInstance) {
    const p = this.selectionHit?.clone === clone ? this.selectionHit.offset : new THREE.Vector3();
    const color = new THREE.Color(clone.tintHex);
    const entry = this.cache.get(clone.blueprintId);
    const model = this.personal.get(clone.blueprintId);
    if (entry) {
      const count = splatCountFor(entry, clone.decorated);
      let nearest = -1, best = Infinity;
      for (let i = 0; i < count; i++) {
        const offset = i * SPLAT_STRIDE;
        if (!entry.localSplats[offset + Field.opacity]) continue;
        const distance = center.fromArray(entry.localSplats, offset).distanceToSquared(p);
        if (distance < best) { best = distance; nearest = i; }
      }
      if (nearest >= 0) {
        if (!model || !privateMaterial(model, nearest, clone, color, clone.surfaceStrokes ?? [], scratch))
          copyTinted(entry.localSplats, nearest * SPLAT_STRIDE, clone, color, scratch);
        color.fromArray(scratch, Field.red);
      }
    }
    return { offset: p.toArray(), color: '#' + color.getHexString() };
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
    const decoration = blueprintId.startsWith('object-oasis-') &&
      !this.object(blueprintId)?.source.sculptEdits.length ? { castShadow:false } : {};

    if (n === 1 || startPos.distanceToSquared(endPos) < 0.0025) {
      out.push({
        id: `clone-${Date.now()}-${Math.random().toString(36).slice(2, 6)}-0`,
        blueprintId,
        position: [startPos.x, startPos.y, startPos.z],
        rotationY: baseRotationY,
        ...tilt, ...decoration,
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
        ...tilt, ...decoration,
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
        // Exports without a retained atlas still bake the exact world pose.
        const id = list[cIdx].id;
        const animated = retained && this.motion?.ids.has(id) ? undefined : this.animated.get(id);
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

        const personal = inst.surfaceStrokes?.length ? this.personal.get(inst.blueprintId) : undefined;
        const isSelected = highlight && !isPreview && this.picked.ids.has(inst.id);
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

        // Only marked receivers store intensity in the fractional part of
        // the integer effect ID. Rounding still gives the original animation.
        const intensity = retained && !isPreview ? reflectionStrength(inst) : 0;
        const opacityFactor = isPreview ? 0.62 : intensity > 0 ? -1 : 1;

        for (let i = 0; i < count; i++) {
          if (cursor >= maxSplats) return;
          const patched = personal && privateMaterial(personal, i, inst, tintColor, inst.surfaceStrokes!, scratch);
          const src = patched ? scratch : entry.localSplats;
          const sOff = patched ? 0 : i * SPLAT_STRIDE;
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
          if (!patched && tintW > 0.005) {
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
          const effect = src[sOff + Field.effect];
          targetBuffer[dOff + Field.effect] = intensity > 0 ? Math.round(effect) + .25 * intensity : effect;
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

// One scratch record, independent of the size of the source and number of copies.
const scratch = new Float32Array(SPLAT_STRIDE);
const previewTint = new THREE.Color();
const center = new THREE.Vector3(), localNormal = new THREE.Vector3();
function copyTinted(data: Float32Array, offset: number, clone: PlacedCloneInstance, tint: THREE.Color, out: Float32Array) {
  out.set(data.subarray(offset, offset + SPLAT_STRIDE));
  if (clone.tintAmount > .005) {
    out[Field.red] += (tint.r - out[Field.red]) * clone.tintAmount;
    out[Field.green] += (tint.g - out[Field.green]) * clone.tintAmount;
    out[Field.blue] += (tint.b - out[Field.blue]) * clone.tintAmount;
  }
}

function privateMaterial(model: CompiledObject, i: number, clone: PlacedCloneInstance, tint: THREE.Color,
  strokes: readonly SurfaceStroke[], out: Float32Array) {
  if (i >= model.sculptCount || !strokes.length) return false;
  const offset = i * SPLAT_STRIDE;
  center.fromArray(model.localSplats, offset);
  if (!strokes.some(s => s.samples.some(pt => {
    const [x,y,z] = pt.position, m = s.metric;
    return ((center.x-x)*(m?.[0] ?? 1))**2 + ((center.y-y)*(m?.[1] ?? 1))**2 +
      ((center.z-z)*(m?.[2] ?? 1))**2 <= pt.radius**2;
  }))) return false;
  const anchor = model.sdf.anchorAt(center);
  if (!anchor) return false;
  copyTinted(model.localSplats, offset, clone, tint, out);
  model.sdf.evaluateNormal(center.x, center.y, center.z, localNormal);
  // A tile or primitive inserted before this one must not reshuffle its grain.
  const key = Math.imul(Math.round(center.x * 100000), 73856093) ^
    Math.imul(Math.round(center.y * 100000), 19349663) ^ Math.imul(Math.round(center.z * 100000), 83492791);
  resolveMaterial(out, 0, anchor, localNormal, strokes, key, model.sdf.distanceAt);
  return true;
}
