import * as THREE from 'three';
import { SdfEngine } from '../sdf/sdfEngine';
import {
  SPLAT_STRIDE,
  type ElementBlueprint,
  type ElementCatalogId,
  type PlacedCloneInstance,
  type SculptPrimitive,
  type SplatBufferChunk,
} from '../types';

function bpPrim(
  id: string,
  type: SculptPrimitive['type'],
  op: SculptPrimitive['op'],
  position: [number, number, number],
  scale: [number, number, number],
  color: [number, number, number],
  opts: Partial<SculptPrimitive> = {}
): SculptPrimitive {
  return {
    id,
    type,
    op,
    position,
    quaternion: opts.quaternion ?? [0, 0, 0, 1],
    scale,
    blend: opts.blend ?? 0.14,
    color,
    profile: opts.profile ?? 0,
    looseness: opts.looseness ?? 1.0,
    ruffle: opts.ruffle ?? 0.1,
    roughness: opts.roughness ?? 0.62,
    waxMetal: opts.waxMetal ?? 0,
    glow: opts.glow ?? 0,
    effect: opts.effect ?? 0,
    effectAmount: opts.effectAmount ?? 0,
    hueCycle: opts.hueCycle ?? 0,
  };
}

export const ELEMENT_CATALOG: ElementBlueprint[] = [
  {
    id: 'floating-pad',
    name: 'Dalle Flottante',
    subtitle: 'Plateforme de saut en pierre & mousse',
    boundingRadius: 0.95,
    primitives: [
      bpPrim('pad-stone', 'cylinder', 'add', [0, -0.06, 0], [0.76, 0.18, 0.76], [0.46, 0.42, 0.39], {
        blend: 0.12,
        profile: 1,
        roughness: 0.68,
      }),
      bpPrim('pad-keel', 'sphere', 'add', [0, -0.24, 0], [0.48, 0.28, 0.48], [0.36, 0.28, 0.24], {
        blend: 0.22,
        profile: 0,
      }),
      bpPrim('pad-moss', 'cylinder', 'add', [0, 0.08, 0], [0.72, 0.09, 0.72], [0.27, 0.56, 0.31], {
        blend: 0.1,
        profile: 0,
        waxMetal: -0.25,
      }),
    ],
  },
  {
    id: 'stone-pillar',
    name: 'Colonne Ruine',
    subtitle: 'Pilier architectural sculpté',
    boundingRadius: 1.05,
    primitives: [
      bpPrim('col-base', 'box', 'add', [0, 0.14, 0], [0.42, 0.16, 0.42], [0.58, 0.55, 0.5], {
        blend: 0.06,
        profile: 3,
      }),
      bpPrim('col-shaft', 'cylinder', 'add', [0, 0.78, 0], [0.28, 0.62, 0.28], [0.64, 0.61, 0.56], {
        blend: 0.08,
        profile: 1,
        ruffle: 0.12,
      }),
      bpPrim('col-cap', 'box', 'add', [0, 1.42, 0], [0.44, 0.15, 0.44], [0.6, 0.57, 0.52], {
        blend: 0.06,
        profile: 3,
      }),
    ],
  },
  {
    id: 'moss-boulder',
    name: 'Rocher Moussu',
    subtitle: 'Bloc naturel organique',
    boundingRadius: 0.85,
    primitives: [
      bpPrim('boulder-1', 'sphere', 'add', [0, 0.32, 0], [0.58, 0.44, 0.52], [0.44, 0.43, 0.41], {
        blend: 0.18,
        profile: 1,
        ruffle: 0.18,
      }),
      bpPrim('boulder-2', 'sphere', 'add', [0.2, 0.48, -0.05], [0.38, 0.28, 0.36], [0.26, 0.52, 0.29], {
        blend: 0.24,
        profile: 4,
        ruffle: 0.25,
      }),
    ],
  },
  {
    id: 'crystal-lantern',
    name: 'Balise Cristal',
    subtitle: 'Cristal lumineux pulsant (Throb)',
    boundingRadius: 0.8,
    primitives: [
      bpPrim('lan-ped', 'cylinder', 'add', [0, 0.12, 0], [0.28, 0.14, 0.28], [0.34, 0.36, 0.4], {
        blend: 0.05,
        profile: 3,
        waxMetal: 0.8,
        roughness: 0.2,
      }),
      bpPrim('lan-gem', 'capsule', 'add', [0, 0.56, 0], [0.18, 0.34, 0.18], [0.38, 0.92, 0.82], {
        blend: 0.06,
        profile: 3,
        waxMetal: -0.85,
        roughness: 0.15,
        glow: 0.82,
        effect: 5,
        effectAmount: 0.45,
      }),
    ],
  },
  {
    id: 'wind-bush',
    name: 'Buisson Vivant',
    subtitle: 'Feuillage animé par le vent (Wave)',
    boundingRadius: 0.85,
    primitives: [
      bpPrim('bush-1', 'sphere', 'add', [0, 0.34, 0], [0.54, 0.42, 0.52], [0.21, 0.55, 0.29], {
        blend: 0.26,
        profile: 4,
        looseness: 1.18,
        ruffle: 0.34,
        waxMetal: -0.45,
        effect: 1,
        effectAmount: 0.75,
      }),
      bpPrim('bush-2', 'sphere', 'add', [0.24, 0.45, 0.14], [0.36, 0.32, 0.36], [0.42, 0.66, 0.26], {
        blend: 0.28,
        profile: 2,
        looseness: 1.12,
        ruffle: 0.36,
        waxMetal: -0.45,
        effect: 1,
        effectAmount: 0.85,
      }),
    ],
  },
  {
    id: 'ancient-arch',
    name: 'Arche Dorée',
    subtitle: 'Portail métallique traversable',
    boundingRadius: 1.45,
    primitives: [
      bpPrim('arch-ring', 'torus', 'add', [0, 0.95, 0], [0.95, 0.95, 0.95], [0.85, 0.64, 0.34], {
        quaternion: [0.7071, 0, 0, 0.7071],
        blend: 0.08,
        profile: 0,
        waxMetal: 0.88,
        roughness: 0.16,
      }),
      bpPrim('arch-cut-floor', 'box', 'sub', [0, -0.35, 0], [1.3, 0.42, 0.8], [0.3, 0.25, 0.2], {
        blend: 0.04,
      }),
    ],
  },
];

interface CachedBlueprint {
  blueprint: ElementBlueprint;
  sdf: SdfEngine;
  localSplats: Float32Array;
  splatCount: number;
}

/**
 * Manages reusable Element blueprints and lightweight PlacedCloneInstances.
 * Just like Dreams' Graphics Thermometer:
 * - Each blueprint's SDF & splat cloud is evaluated ONCE and cached.
 * - Hundreds of clones (resized, rotated, and Coat-Tinted) share the cached blueprint!
 * - Clones also participate in exact 3D SDF physics collisions & raycasting!
 */
export class AssemblySystem {
  private cache = new Map<ElementCatalogId, CachedBlueprint>();
  private clones: PlacedCloneInstance[] = [];
  public selectedCloneId: string | null = null;

  constructor() {
    this.prewarmCatalog();
  }

  private prewarmCatalog(): void {
    for (const bp of ELEMENT_CATALOG) {
      const sdf = new SdfEngine();
      sdf.setDetail(1.12);
      sdf.setPrimitives(bp.primitives);

      const chunks: SplatBufferChunk[] = Array.from(sdf.getBrickChunks());
      let total = 0;
      for (const c of chunks) total += c.count;

      const merged = new Float32Array(total * SPLAT_STRIDE);
      let offset = 0;
      for (const c of chunks) {
        merged.set(c.data.subarray(0, c.count * SPLAT_STRIDE), offset);
        offset += c.count * SPLAT_STRIDE;
      }

      this.cache.set(bp.id, {
        blueprint: bp,
        sdf,
        localSplats: merged,
        splatCount: total,
      });
    }
  }

  public getClones(): PlacedCloneInstance[] {
    return this.clones;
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

  /** Evaluates exact signed distance to all placed Element clones (for Puppet physics & jumping on platforms!) */
  public evaluateClonesDistance(wx: number, wy: number, wz: number): number {
    let bestD = 1e5;
    for (let i = 0; i < this.clones.length; i++) {
      const inst = this.clones[i];
      const entry = this.cache.get(inst.blueprintId);
      if (!entry) continue;

      const s = Math.max(0.15, inst.scale);
      const dx = wx - inst.position[0];
      const dy = wy - inst.position[1];
      const dz = wz - inst.position[2];

      // Quick bounding sphere cull before entering blueprint SDF
      const boundR = entry.blueprint.boundingRadius * s + 1.2;
      const distCenterSq = dx * dx + dy * dy + dz * dz;
      if (distCenterSq > (boundR + Math.max(0, bestD)) * (boundR + Math.max(0, bestD))) {
        const approx = Math.sqrt(distCenterSq) - entry.blueprint.boundingRadius * s;
        if (approx < bestD) bestD = approx;
        continue;
      }

      const cosY = Math.cos(-inst.rotationY);
      const sinY = Math.sin(-inst.rotationY);
      const lx = (dx * cosY - dz * sinY) / s;
      const ly = dy / s;
      const lz = (dx * sinY + dz * cosY) / s;

      const dLocal = entry.sdf.evaluateDistance(lx, ly, lz) * s;
      if (dLocal < bestD) bestD = dLocal;
    }
    return bestD;
  }

  /** Raycasts against placed clones to select/grab them in Assembly Mode */
  public pickClone(origin: THREE.Vector3, dir: THREE.Vector3): PlacedCloneInstance | null {
    let bestT = Infinity;
    let bestClone: PlacedCloneInstance | null = null;

    for (const inst of this.clones) {
      const entry = this.cache.get(inst.blueprintId);
      if (!entry) continue;
      const s = Math.max(0.15, inst.scale);
      const r = entry.blueprint.boundingRadius * s * 0.92;

      // Center of bounding sphere is slightly above base pivot
      const cx = inst.position[0];
      const cy = inst.position[1] + r * 0.45;
      const cz = inst.position[2];

      const ocx = cx - origin.x;
      const ocy = cy - origin.y;
      const ocz = cz - origin.z;
      const tProj = ocx * dir.x + ocy * dir.y + ocz * dir.z;
      if (tProj < 0.05 || tProj > bestT) continue;

      const perpSq = ocx * ocx + ocy * ocy + ocz * ocz - tProj * tProj;
      if (perpSq <= r * r) {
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
    tintAmount: number
  ): PlacedCloneInstance[] {
    const n = Math.max(1, Math.min(12, Math.round(count)));
    const out: PlacedCloneInstance[] = [];

    if (n === 1 || startPos.distanceToSquared(endPos) < 0.0025) {
      out.push({
        id: `clone-${Date.now()}-${Math.random().toString(36).slice(2, 6)}-0`,
        blueprintId,
        position: [startPos.x, startPos.y, startPos.z],
        rotationY: baseRotationY,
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
    previewClones: PlacedCloneInstance[] | null
  ): number {
    let cursor = startCursor;
    const tintColor = new THREE.Color();

    const emitList = (list: PlacedCloneInstance[], isPreview: boolean) => {
      for (let cIdx = 0; cIdx < list.length; cIdx++) {
        const inst = list[cIdx];
        const entry = this.cache.get(inst.blueprintId);
        if (!entry) continue;

        const src = entry.localSplats;
        const count = entry.splatCount;
        const cosY = Math.cos(inst.rotationY);
        const sinY = Math.sin(inst.rotationY);
        const s = inst.scale;
        const tx = inst.position[0];
        const ty = inst.position[1];
        const tz = inst.position[2];

        const tintW = inst.tintAmount;
        tintColor.set(inst.tintHex);
        const tr = tintColor.r;
        const tg = tintColor.g;
        const tb = tintColor.b;

        const isSelected = !isPreview && inst.id === this.selectedCloneId;
        const opacityFactor = isPreview ? 0.62 : 1.0;

        for (let i = 0; i < count; i++) {
          if (cursor >= maxSplats) return;
          const sOff = i * SPLAT_STRIDE;
          const dOff = cursor * SPLAT_STRIDE;

          const lx = src[sOff] * s;
          const ly = src[sOff + 1] * s;
          const lz = src[sOff + 2] * s;

          targetBuffer[dOff] = tx + lx * cosY - lz * sinY;
          targetBuffer[dOff + 1] = ty + ly;
          targetBuffer[dOff + 2] = tz + lx * sinY + lz * cosY;
          targetBuffer[dOff + 3] = src[sOff + 3] * opacityFactor;

          const ux = src[sOff + 4] * s;
          const uy = src[sOff + 5] * s;
          const uz = src[sOff + 6] * s;
          targetBuffer[dOff + 4] = ux * cosY - uz * sinY;
          targetBuffer[dOff + 5] = uy;
          targetBuffer[dOff + 6] = ux * sinY + uz * cosY;
          targetBuffer[dOff + 7] = src[sOff + 7];

          const vx = src[sOff + 8] * s;
          const vy = src[sOff + 9] * s;
          const vz = src[sOff + 10] * s;
          targetBuffer[dOff + 8] = vx * cosY - vz * sinY;
          targetBuffer[dOff + 9] = vy;
          targetBuffer[dOff + 10] = vx * sinY + vz * cosY;
          targetBuffer[dOff + 11] = src[sOff + 11];

          let cr = src[sOff + 12];
          let cg = src[sOff + 13];
          let cb = src[sOff + 14];
          if (tintW > 0.005) {
            cr = cr * (1 - tintW) + tr * tintW;
            cg = cg * (1 - tintW) + tg * tintW;
            cb = cb * (1 - tintW) + tb * tintW;
          }
          targetBuffer[dOff + 12] = cr;
          targetBuffer[dOff + 13] = cg;
          targetBuffer[dOff + 14] = cb;
          targetBuffer[dOff + 15] = src[sOff + 15];

          // Subtle warm selection pulse on selected clone in Assembly mode
          targetBuffer[dOff + 16] = src[sOff + 16] + (isSelected ? 0.22 : 0);
          targetBuffer[dOff + 17] = src[sOff + 17];
          targetBuffer[dOff + 18] = src[sOff + 18];
          targetBuffer[dOff + 19] = src[sOff + 19];
          targetBuffer[dOff + 20] = src[sOff + 20];
          targetBuffer[dOff + 21] = src[sOff + 21];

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
