import * as THREE from 'three';
import {
  type CoatChannels,
  type PrimitiveType,
  type SculptPrimitive,
  type SplatBufferChunk,
  type SplatEffectId,
  type SplatProfileId,
  SPLAT_STRIDE,
} from '../types';

const TYPE_TO_CODE: Record<PrimitiveType, number> = {
  sphere: 0,
  box: 1,
  cylinder: 2,
  capsule: 3,
  torus: 4,
};

interface CompiledPrimitive {
  typeCode: number;
  isSub: boolean;
  px: number;
  py: number;
  pz: number;
  m00: number;
  m01: number;
  m02: number;
  m10: number;
  m11: number;
  m12: number;
  m20: number;
  m21: number;
  m22: number;
  sx: number;
  sy: number;
  sz: number;
  minScale: number;
  blend: number;
  r: number;
  g: number;
  b: number;
  profile: SplatProfileId;
  looseness: number;
  ruffle: number;
  roughness: number;
  waxMetal: number;
  glow: number;
  effect: SplatEffectId;
  effectAmount: number;
  hueCycle: number;
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
}

export interface SdfSampleResult {
  distance: number;
  r: number;
  g: number;
  b: number;
  profile: SplatProfileId;
  looseness: number;
  ruffle: number;
  roughness: number;
  waxMetal: number;
  glow: number;
  effect: SplatEffectId;
  effectAmount: number;
  hueCycle: number;
}

export interface RaycastHit {
  hit: boolean;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  distance: number;
}

const BRICK_SIZE = 1.6;

function hash31(x: number, y: number, z: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export class SdfEngine {
  private primitives: SculptPrimitive[] = [];
  private compiled: CompiledPrimitive[] = [];
  private bricks = new Map<string, SplatBufferChunk>();
  private baseStep = 0.115;

  private worldBounds = {
    minX: -6,
    minY: -4,
    minZ: -6,
    maxX: 6,
    maxY: 6,
    maxZ: 6,
  };

  public setDetail(detailMultiplier: number): boolean {
    const nextStep = 0.125 / Math.max(0.55, Math.min(1.75, detailMultiplier));
    if (Math.abs(nextStep - this.baseStep) < 1e-4) return false;
    this.baseStep = nextStep;
    this.rebuildAllBricks();
    return true;
  }

  public getPrimitives(): SculptPrimitive[] {
    return this.primitives;
  }

  public getBrickChunks(): IterableIterator<SplatBufferChunk> {
    return this.bricks.values();
  }

  public getActiveBrickCount(): number {
    return this.bricks.size;
  }

  public setPrimitives(next: SculptPrimitive[]): void {
    this.primitives = next.map((p) => structuredClone(p));
    this.recompileAll();
    this.rebuildAllBricks();
  }

  public appendPrimitives(added: SculptPrimitive[]): void {
    if (added.length === 0) return;
    let dirtyMinX = Infinity;
    let dirtyMinY = Infinity;
    let dirtyMinZ = Infinity;
    let dirtyMaxX = -Infinity;
    let dirtyMaxY = -Infinity;
    let dirtyMaxZ = -Infinity;

    for (const prim of added) {
      const copy = structuredClone(prim);
      this.primitives.push(copy);
      const comp = this.compileOne(copy);
      this.compiled.push(comp);

      if (comp.minX < dirtyMinX) dirtyMinX = comp.minX;
      if (comp.minY < dirtyMinY) dirtyMinY = comp.minY;
      if (comp.minZ < dirtyMinZ) dirtyMinZ = comp.minZ;
      if (comp.maxX > dirtyMaxX) dirtyMaxX = comp.maxX;
      if (comp.maxY > dirtyMaxY) dirtyMaxY = comp.maxY;
      if (comp.maxZ > dirtyMaxZ) dirtyMaxZ = comp.maxZ;
    }

    this.updateWorldBounds();
    const pad = this.baseStep * 2.0;
    this.rebuildBricksInBounds(
      dirtyMinX - pad,
      dirtyMinY - pad,
      dirtyMinZ - pad,
      dirtyMaxX + pad,
      dirtyMaxY + pad,
      dirtyMaxZ + pad
    );
  }

  /**
   * Non-destructively coats or restyles existing Sculpt primitives overlapping the 3D brush sphere,
   * rebuilding only the affected SDF spatial bricks!
   */
  public applyCoatToPrimitives(
    center: THREE.Vector3,
    brushRadius: number,
    channels: CoatChannels,
    target: {
      color: [number, number, number];
      roughness: number;
      waxMetal: number;
      glow: number;
      profile: SplatProfileId;
      looseness: number;
      ruffle: number;
    },
    strength = 0.55
  ): boolean {
    let touched = false;
    let dirtyMinX = Infinity;
    let dirtyMinY = Infinity;
    let dirtyMinZ = Infinity;
    let dirtyMaxX = -Infinity;
    let dirtyMaxY = -Infinity;
    let dirtyMaxZ = -Infinity;

    for (let i = 0; i < this.primitives.length; i++) {
      const comp = this.compiled[i];
      const d = this.evalPrimitiveDistance(comp, center.x, center.y, center.z);
      if (d > brushRadius) continue;

      const falloff = Math.max(0.18, Math.min(1, 1 - d / Math.max(0.05, brushRadius * 1.35))) * strength;
      const prim = this.primitives[i];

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

      const nextComp = this.compileOne(prim);
      this.compiled[i] = nextComp;
      touched = true;

      if (nextComp.minX < dirtyMinX) dirtyMinX = nextComp.minX;
      if (nextComp.minY < dirtyMinY) dirtyMinY = nextComp.minY;
      if (nextComp.minZ < dirtyMinZ) dirtyMinZ = nextComp.minZ;
      if (nextComp.maxX > dirtyMaxX) dirtyMaxX = nextComp.maxX;
      if (nextComp.maxY > dirtyMaxY) dirtyMaxY = nextComp.maxY;
      if (nextComp.maxZ > dirtyMaxZ) dirtyMaxZ = nextComp.maxZ;
    }

    if (touched) {
      const pad = this.baseStep * 2.0;
      this.rebuildBricksInBounds(
        dirtyMinX - pad,
        dirtyMinY - pad,
        dirtyMinZ - pad,
        dirtyMaxX + pad,
        dirtyMaxY + pad,
        dirtyMaxZ + pad
      );
    }
    return touched;
  }

  /** Applies GPU animation effects & Hue Cycle to existing Sculpt primitives under the brush */
  public applyEffectsToPrimitives(
    center: THREE.Vector3,
    brushRadius: number,
    effect: SplatEffectId,
    effectAmount: number,
    hueCycle: number
  ): boolean {
    let touched = false;
    let dirtyMinX = Infinity;
    let dirtyMinY = Infinity;
    let dirtyMinZ = Infinity;
    let dirtyMaxX = -Infinity;
    let dirtyMaxY = -Infinity;
    let dirtyMaxZ = -Infinity;

    for (let i = 0; i < this.primitives.length; i++) {
      const comp = this.compiled[i];
      if (comp.isSub) continue;
      const d = this.evalPrimitiveDistance(comp, center.x, center.y, center.z);
      if (d > brushRadius) continue;

      const prim = this.primitives[i];
      prim.effect = effect;
      prim.effectAmount = effect === 0 ? 0 : effectAmount;
      prim.hueCycle = hueCycle;

      const nextComp = this.compileOne(prim);
      this.compiled[i] = nextComp;
      touched = true;

      if (nextComp.minX < dirtyMinX) dirtyMinX = nextComp.minX;
      if (nextComp.minY < dirtyMinY) dirtyMinY = nextComp.minY;
      if (nextComp.minZ < dirtyMinZ) dirtyMinZ = nextComp.minZ;
      if (nextComp.maxX > dirtyMaxX) dirtyMaxX = nextComp.maxX;
      if (nextComp.maxY > dirtyMaxY) dirtyMaxY = nextComp.maxY;
      if (nextComp.maxZ > dirtyMaxZ) dirtyMaxZ = nextComp.maxZ;
    }

    if (touched) {
      const pad = this.baseStep * 2.0;
      this.rebuildBricksInBounds(
        dirtyMinX - pad,
        dirtyMinY - pad,
        dirtyMinZ - pad,
        dirtyMaxX + pad,
        dirtyMaxY + pad,
        dirtyMaxZ + pad
      );
    }
    return touched;
  }

  private recompileAll(): void {
    this.compiled = this.primitives.map((p) => this.compileOne(p));
    this.updateWorldBounds();
  }

  private updateWorldBounds(): void {
    if (this.compiled.length === 0) {
      this.worldBounds = { minX: -4, minY: -2, minZ: -4, maxX: 4, maxY: 4, maxZ: 4 };
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let maxZ = -Infinity;
    for (const c of this.compiled) {
      if (c.isSub) continue;
      if (c.minX < minX) minX = c.minX;
      if (c.minY < minY) minY = c.minY;
      if (c.minZ < minZ) minZ = c.minZ;
      if (c.maxX > maxX) maxX = c.maxX;
      if (c.maxY > maxY) maxY = c.maxY;
      if (c.maxZ > maxZ) maxZ = c.maxZ;
    }
    if (!Number.isFinite(minX)) {
      minX = -4;
      minY = -2;
      minZ = -4;
      maxX = 4;
      maxY = 4;
      maxZ = 4;
    }
    this.worldBounds = { minX, minY, minZ, maxX, maxY, maxZ };
  }

  private compileOne(p: SculptPrimitive): CompiledPrimitive {
    const q = new THREE.Quaternion(
      p.quaternion[0],
      p.quaternion[1],
      p.quaternion[2],
      p.quaternion[3]
    ).normalize();
    const qInv = q.clone().invert();
    const mat = new THREE.Matrix4().makeRotationFromQuaternion(qInv);
    const e = mat.elements;

    const sx = Math.max(0.04, p.scale[0]);
    const sy = Math.max(0.04, p.scale[1]);
    const sz = Math.max(0.04, p.scale[2]);
    const maxAxis = Math.max(sx, sy, sz) * 1.45 + p.blend + 0.25;

    return {
      typeCode: TYPE_TO_CODE[p.type],
      isSub: p.op === 'sub',
      px: p.position[0],
      py: p.position[1],
      pz: p.position[2],
      m00: e[0],
      m01: e[4],
      m02: e[8],
      m10: e[1],
      m11: e[5],
      m12: e[9],
      m20: e[2],
      m21: e[6],
      m22: e[10],
      sx,
      sy,
      sz,
      minScale: Math.min(sx, sy, sz),
      blend: Math.max(0.005, p.blend),
      r: p.color[0],
      g: p.color[1],
      b: p.color[2],
      profile: p.profile,
      looseness: p.looseness,
      ruffle: p.ruffle,
      roughness: p.roughness,
      waxMetal: p.waxMetal ?? 0,
      glow: p.glow,
      effect: p.effect ?? 0,
      effectAmount: p.effectAmount ?? 0,
      hueCycle: p.hueCycle ?? 0,
      minX: p.position[0] - maxAxis,
      minY: p.position[1] - maxAxis,
      minZ: p.position[2] - maxAxis,
      maxX: p.position[0] + maxAxis,
      maxY: p.position[1] + maxAxis,
      maxZ: p.position[2] + maxAxis,
    };
  }

  private evalPrimitiveDistance(c: CompiledPrimitive, wx: number, wy: number, wz: number): number {
    const dx = wx - c.px;
    const dy = wy - c.py;
    const dz = wz - c.pz;

    const lx = (c.m00 * dx + c.m01 * dy + c.m02 * dz) / c.sx;
    const ly = (c.m10 * dx + c.m11 * dy + c.m12 * dz) / c.sy;
    const lz = (c.m20 * dx + c.m21 * dy + c.m22 * dz) / c.sz;

    let dLocal = 0;
    switch (c.typeCode) {
      case 0: {
        dLocal = Math.hypot(lx, ly, lz) - 1.0;
        break;
      }
      case 1: {
        const round = 0.14;
        const qx = Math.abs(lx) - (0.82 - round);
        const qy = Math.abs(ly) - (0.82 - round);
        const qz = Math.abs(lz) - (0.82 - round);
        const outDist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0));
        const inDist = Math.min(Math.max(qx, Math.max(qy, qz)), 0);
        dLocal = outDist + inDist - round;
        break;
      }
      case 2: {
        const round = 0.08;
        const dr = Math.hypot(lx, lz) - (0.82 - round);
        const dh = Math.abs(ly) - (0.85 - round);
        const outDist = Math.hypot(Math.max(dr, 0), Math.max(dh, 0));
        const inDist = Math.min(Math.max(dr, dh), 0);
        dLocal = outDist + inDist - round;
        break;
      }
      case 3: {
        const clampedY = Math.max(-0.55, Math.min(0.55, ly));
        dLocal = Math.hypot(lx, ly - clampedY, lz) - 0.58;
        break;
      }
      case 4: {
        const qxz = Math.hypot(lx, lz) - 0.72;
        dLocal = Math.hypot(qxz, ly) - 0.28;
        break;
      }
    }
    return dLocal * c.minScale;
  }

  public evaluateDistance(wx: number, wy: number, wz: number): number {
    const list = this.compiled;
    const len = list.length;
    if (len === 0) return 1e5;

    let d = 1e5;
    for (let i = 0; i < len; i++) {
      const c = list[i];
      const pd = this.evalPrimitiveDistance(c, wx, wy, wz);
      const k = c.blend;

      if (!c.isSub) {
        if (d > 9e4) {
          d = pd;
        } else {
          const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (pd - d)) / k));
          d = pd * (1 - h) + d * h - k * h * (1 - h);
        }
      } else {
        if (d > 9e4) continue;
        const h = Math.max(0, Math.min(1, 0.5 - (0.5 * (d + pd)) / k));
        d = d * (1 - h) + -pd * h + k * h * (1 - h);
      }
    }
    return d;
  }

  public evaluateFull(wx: number, wy: number, wz: number, out: SdfSampleResult): SdfSampleResult {
    const list = this.compiled;
    const len = list.length;
    if (len === 0) {
      out.distance = 1e5;
      return out;
    }

    let d = 1e5;
    let r = 0.8;
    let g = 0.75;
    let b = 0.7;
    let profile: SplatProfileId = 0;
    let looseness = 1.0;
    let ruffle = 0.1;
    let roughness = 0.65;
    let waxMetal = 0.0;
    let glow = 0.0;
    let effect: SplatEffectId = 0;
    let effectAmount = 0.0;
    let hueCycle = 0.0;

    for (let i = 0; i < len; i++) {
      const c = list[i];
      const pd = this.evalPrimitiveDistance(c, wx, wy, wz);
      const k = c.blend;

      if (!c.isSub) {
        if (d > 9e4) {
          d = pd;
          r = c.r;
          g = c.g;
          b = c.b;
          profile = c.profile;
          looseness = c.looseness;
          ruffle = c.ruffle;
          roughness = c.roughness;
          waxMetal = c.waxMetal;
          glow = c.glow;
          effect = c.effect;
          effectAmount = c.effectAmount;
          hueCycle = c.hueCycle;
        } else {
          const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (pd - d)) / k));
          d = pd * (1 - h) + d * h - k * h * (1 - h);
          const wNew = 1 - h;
          if (wNew > 0.001) {
            r = r * h + c.r * wNew;
            g = g * h + c.g * wNew;
            b = b * h + c.b * wNew;
            looseness = looseness * h + c.looseness * wNew;
            ruffle = ruffle * h + c.ruffle * wNew;
            roughness = roughness * h + c.roughness * wNew;
            waxMetal = waxMetal * h + c.waxMetal * wNew;
            glow = glow * h + c.glow * wNew;
            effectAmount = effectAmount * h + c.effectAmount * wNew;
            hueCycle = hueCycle * h + c.hueCycle * wNew;
            if (wNew >= 0.5) {
              profile = c.profile;
              effect = c.effect;
            }
          }
        }
      } else {
        if (d > 9e4) continue;
        const h = Math.max(0, Math.min(1, 0.5 - (0.5 * (d + pd)) / k));
        d = d * (1 - h) + -pd * h + k * h * (1 - h);
        if (h > 0.02) {
          const tintW = Math.min(0.88, h * 0.92);
          const keep = 1 - tintW;
          r = r * keep + c.r * tintW;
          g = g * keep + c.g * tintW;
          b = b * keep + c.b * tintW;
          roughness = roughness * keep + c.roughness * tintW;
          waxMetal = waxMetal * keep + c.waxMetal * tintW;
          glow = glow * keep + c.glow * tintW;
          if (h > 0.45) {
            profile = c.profile;
            effect = c.effect;
            effectAmount = c.effectAmount;
            hueCycle = c.hueCycle;
          }
        }
      }
    }

    out.distance = d;
    out.r = r;
    out.g = g;
    out.b = b;
    out.profile = profile;
    out.looseness = looseness;
    out.ruffle = ruffle;
    out.roughness = roughness;
    out.waxMetal = waxMetal;
    out.glow = glow;
    out.effect = effect;
    out.effectAmount = effectAmount;
    out.hueCycle = hueCycle;
    return out;
  }

  public evaluateNormal(wx: number, wy: number, wz: number, outNormal: THREE.Vector3): THREE.Vector3 {
    const e = 0.012;
    const d1 = this.evaluateDistance(wx + e, wy - e, wz - e);
    const d2 = this.evaluateDistance(wx - e, wy - e, wz + e);
    const d3 = this.evaluateDistance(wx - e, wy + e, wz - e);
    const d4 = this.evaluateDistance(wx + e, wy + e, wz + e);

    const nx = d1 - d2 - d3 + d4;
    const ny = -d1 - d2 + d3 + d4;
    const nz = -d1 + d2 - d3 + d4;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-7) {
      return outNormal.set(0, 1, 0);
    }
    return outNormal.set(nx / len, ny / len, nz / len);
  }

  public raycast(origin: THREE.Vector3, direction: THREE.Vector3, maxDist = 45): RaycastHit {
    const result: RaycastHit = {
      hit: false,
      point: new THREE.Vector3(),
      normal: new THREE.Vector3(0, 1, 0),
      distance: 0,
    };
    if (this.compiled.length === 0) return result;

    let t = 0.05;
    for (let step = 0; step < 84; step++) {
      const px = origin.x + direction.x * t;
      const py = origin.y + direction.y * t;
      const pz = origin.z + direction.z * t;
      const d = this.evaluateDistance(px, py, pz);
      if (d < 0.008) {
        result.hit = true;
        result.distance = t;
        result.point.set(px, py, pz);
        this.evaluateNormal(px, py, pz, result.normal);
        return result;
      }
      t += Math.max(0.015, d * 0.88);
      if (t > maxDist) break;
    }
    return result;
  }

  public rebuildAllBricks(): void {
    this.bricks.clear();
    if (this.compiled.length === 0) return;
    const b = this.worldBounds;
    this.rebuildBricksInBounds(b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ);
  }

  private rebuildBricksInBounds(
    minX: number,
    minY: number,
    minZ: number,
    maxX: number,
    maxY: number,
    maxZ: number
  ): void {
    const ix0 = Math.floor(minX / BRICK_SIZE);
    const iy0 = Math.floor(minY / BRICK_SIZE);
    const iz0 = Math.floor(minZ / BRICK_SIZE);
    const ix1 = Math.floor(maxX / BRICK_SIZE);
    const iy1 = Math.floor(maxY / BRICK_SIZE);
    const iz1 = Math.floor(maxZ / BRICK_SIZE);

    for (let ix = ix0; ix <= ix1; ix++) {
      for (let iy = iy0; iy <= iy1; iy++) {
        for (let iz = iz0; iz <= iz1; iz++) {
          const key = `${ix},${iy},${iz}`;
          if (this.compiled.length === 0) {
            this.bricks.delete(key);
            continue;
          }
          const chunk = this.sampleSingleBrick(ix, iy, iz);
          if (chunk && chunk.count > 0) {
            this.bricks.set(key, chunk);
          } else {
            this.bricks.delete(key);
          }
        }
      }
    }
  }

  private sampleSingleBrick(ix: number, iy: number, iz: number): SplatBufferChunk | null {
    const bx0 = ix * BRICK_SIZE;
    const by0 = iy * BRICK_SIZE;
    const bz0 = iz * BRICK_SIZE;
    const cx = bx0 + BRICK_SIZE * 0.5;
    const cy = by0 + BRICK_SIZE * 0.5;
    const cz = bz0 + BRICK_SIZE * 0.5;

    const brickRadius = BRICK_SIZE * 0.87 + this.baseStep * 1.5;
    const centerDist = this.evaluateDistance(cx, cy, cz);
    if (Math.abs(centerDist) > brickRadius) {
      return null;
    }

    const step = this.baseStep;
    const stepsPerAxis = Math.max(2, Math.round(BRICK_SIZE / step));
    const cellStep = BRICK_SIZE / stepsPerAxis;
    const captureBand = cellStep * 0.86;

    const tempFloats: number[] = [];
    const nVec = new THREE.Vector3();
    const uVec = new THREE.Vector3();
    const vVec = new THREE.Vector3();
    const upRef = new THREE.Vector3(0, 1, 0);
    const altRef = new THREE.Vector3(1, 0, 0);
    const sampleOut: SdfSampleResult = {
      distance: 0,
      r: 0,
      g: 0,
      b: 0,
      profile: 0,
      looseness: 1,
      ruffle: 0,
      roughness: 0.6,
      waxMetal: 0,
      glow: 0,
      effect: 0,
      effectAmount: 0,
      hueCycle: 0,
    };

    for (let gx = 0; gx < stepsPerAxis; gx++) {
      const worldCellX = Math.round((bx0 + gx * cellStep) / cellStep);
      for (let gy = 0; gy < stepsPerAxis; gy++) {
        const worldCellY = Math.round((by0 + gy * cellStep) / cellStep);
        for (let gz = 0; gz < stepsPerAxis; gz++) {
          const worldCellZ = Math.round((bz0 + gz * cellStep) / cellStep);

          const h1 = hash31(worldCellX, worldCellY, worldCellZ);
          const h2 = hash31(worldCellX + 19, worldCellY + 47, worldCellZ + 101);
          const h3 = hash31(worldCellX + 73, worldCellY + 131, worldCellZ + 17);

          let px = bx0 + (gx + 0.18 + 0.64 * h1) * cellStep;
          let py = by0 + (gy + 0.18 + 0.64 * h2) * cellStep;
          let pz = bz0 + (gz + 0.18 + 0.64 * h3) * cellStep;

          let d = this.evaluateDistance(px, py, pz);
          if (Math.abs(d) > captureBand) continue;

          for (let iter = 0; iter < 2; iter++) {
            this.evaluateNormal(px, py, pz, nVec);
            px -= d * nVec.x;
            py -= d * nVec.y;
            pz -= d * nVec.z;
            d = this.evaluateDistance(px, py, pz);
          }

          if (Math.abs(d) > cellStep * 0.35) continue;

          if (
            px < bx0 - cellStep * 0.15 ||
            px >= bx0 + BRICK_SIZE + cellStep * 0.15 ||
            py < by0 - cellStep * 0.15 ||
            py >= by0 + BRICK_SIZE + cellStep * 0.15 ||
            pz < bz0 - cellStep * 0.15 ||
            pz >= bz0 + BRICK_SIZE + cellStep * 0.15
          ) {
            continue;
          }

          this.evaluateNormal(px, py, pz, nVec);
          this.evaluateFull(px, py, pz, sampleOut);

          if (sampleOut.looseness > 1.12) {
            const keepProb = Math.max(0.22, 1.0 / Math.pow(sampleOut.looseness, 1.35));
            if (h3 > keepProb) continue;
          }

          const ref = Math.abs(nVec.y) < 0.92 ? upRef : altRef;
          uVec.crossVectors(ref, nVec).normalize();
          vVec.crossVectors(nVec, uVec).normalize();

          // Keep Flow (effect === 3) and Streaky (profile === 2) aligned along natural slope/up axis!
          const keepDirectional = sampleOut.profile === 2 || sampleOut.effect === 3;
          const spinAngle = keepDirectional
            ? (h1 - 0.5) * 0.38
            : h1 * Math.PI * 2.0;
          const cosA = Math.cos(spinAngle);
          const sinA = Math.sin(spinAngle);

          const tux = uVec.x * cosA + vVec.x * sinA;
          const tuy = uVec.y * cosA + vVec.y * sinA;
          const tuz = uVec.z * cosA + vVec.z * sinA;

          let tvx = -uVec.x * sinA + vVec.x * cosA;
          let tvy = -uVec.y * sinA + vVec.y * cosA;
          let tvz = -uVec.z * sinA + vVec.z * cosA;

          const ruffleAmt = sampleOut.ruffle * (h2 - 0.35) * 0.85;
          if (Math.abs(ruffleAmt) > 0.005) {
            tvx = tvx + nVec.x * ruffleAmt;
            tvy = tvy + nVec.y * ruffleAmt;
            tvz = tvz + nVec.z * ruffleAmt;
            const invLen = 1 / Math.max(1e-5, Math.hypot(tvx, tvy, tvz));
            tvx *= invLen;
            tvy *= invLen;
            tvz *= invLen;
          }

          const baseRadius = cellStep * 1.12 * sampleOut.looseness;
          let rx = baseRadius;
          let ry = baseRadius;
          let thickness = 0.38;
          let opacity = 0.97;

          if (sampleOut.profile === 0) {
            rx = baseRadius * 1.38;
            ry = baseRadius * 1.38;
            thickness = 0.48;
            opacity = 0.96;
          } else if (sampleOut.profile === 1) {
            rx = baseRadius * 1.32;
            ry = baseRadius * 0.96;
            thickness = 0.34;
            opacity = 0.98;
          } else if (sampleOut.profile === 2) {
            rx = baseRadius * 0.56;
            ry = baseRadius * 2.15;
            thickness = 0.28;
            opacity = 0.96;
          } else if (sampleOut.profile === 3) {
            rx = baseRadius * 0.92;
            ry = baseRadius * 0.92;
            thickness = 0.25;
            opacity = 0.99;
          } else if (sampleOut.profile === 4) {
            rx = baseRadius * 1.35;
            ry = baseRadius * 1.25;
            thickness = 0.4;
            opacity = 0.96;
          }

          const shadeJitter = 1.0 + (h2 - 0.5) * 0.08;
          const cr = Math.min(1, Math.max(0, sampleOut.r * shadeJitter));
          const cg = Math.min(1, Math.max(0, sampleOut.g * shadeJitter));
          const cb = Math.min(1, Math.max(0, sampleOut.b * shadeJitter));

          tempFloats.push(
            px,
            py,
            pz,
            opacity,
            tux * rx,
            tuy * rx,
            tuz * rx,
            sampleOut.profile,
            tvx * ry,
            tvy * ry,
            tvz * ry,
            h1,
            cr,
            cg,
            cb,
            sampleOut.roughness,
            sampleOut.glow,
            thickness,
            sampleOut.waxMetal,
            sampleOut.hueCycle,
            sampleOut.effect,
            sampleOut.effectAmount
          );
        }
      }
    }

    const count = tempFloats.length / SPLAT_STRIDE;
    if (count === 0) return null;
    return {
      count,
      data: new Float32Array(tempFloats),
    };
  }
}
