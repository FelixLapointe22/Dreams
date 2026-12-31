import type { Vector3Like } from 'three';
import { Field } from './layout.ts';
import { SPLAT_STRIDE, type SplatEffectId, type SplatProfileId } from '../types.ts';

interface Puff extends Vector3Like {
  readonly life: number;
  readonly color: readonly [number, number, number];
}

/** The rigid character is a depth-writing mesh. Only transient particles
 * and the editor's start marker live in the reserved splat tail. */
export interface PuppetEffects {
  readonly isPossessed: boolean;
  readonly spawnPoint: Vector3Like;
  readonly puffs: readonly Puff[];
}

interface Appearance {
  opacity?: number;
  profile?: SplatProfileId;
  roughness?: number;
  waxMetal?: number;
  glow?: number;
  effect?: SplatEffectId;
  effectAmt?: number;
  seed?: number;
}

type PushSplat = (
  x: number, y: number, z: number,
  rx: number, ry: number,
  nx: number, ny: number, nz: number,
  r: number, g: number, b: number,
  opts?: Appearance
) => void;

/** Append to the dynamic tail. Both cursor arguments and the result count splats, not floats. */
export function writePuppetSplats(
  buf: Float32Array,
  startCursor: number,
  maxSplats: number,
  pose: PuppetEffects
): number {
  let cursor = startCursor;
  const pushSplat: PushSplat = (x, y, z, rx, ry, nx, ny, nz, r, g, b, opts = {}) => {
    if (cursor >= maxSplats) return;
    const nLen = Math.max(1e-5, Math.hypot(nx, ny, nz));
    const nnx = nx / nLen;
    const nny = ny / nLen;
    const nnz = nz / nLen;

    // Build orthonormal tangent frame
    const useUp = Math.abs(nny) < 0.9;
    let ux = useUp ? nnz : 1;
    let uy = 0;
    let uz = useUp ? -nnx : 0;
    const uLen = Math.max(1e-5, Math.hypot(ux, uy, uz));
    ux /= uLen;
    uy /= uLen;
    uz /= uLen;

    const vx = nny * uz - nnz * uy;
    const vy = nnz * ux - nnx * uz;
    const vz = nnx * uy - nny * ux;

    const off = cursor * SPLAT_STRIDE;
    buf[off + Field.x] = x;
    buf[off + Field.y] = y;
    buf[off + Field.z] = z;
    buf[off + Field.opacity] = opts.opacity ?? 0.98;
    buf[off + Field.ux] = ux * rx;
    buf[off + Field.uy] = uy * rx;
    buf[off + Field.uz] = uz * rx;
    buf[off + Field.profile] = opts.profile ?? 0;
    buf[off + Field.vx] = vx * ry;
    buf[off + Field.vy] = vy * ry;
    buf[off + Field.vz] = vz * ry;
    buf[off + Field.seed] = opts.seed ?? 0.42;
    buf[off + Field.red] = r;
    buf[off + Field.green] = g;
    buf[off + Field.blue] = b;
    buf[off + Field.roughness] = opts.roughness ?? 0.42;
    buf[off + Field.glow] = opts.glow ?? 0.0;
    buf[off + Field.thickness] = 0.65;
    buf[off + Field.waxMetal] = opts.waxMetal ?? -0.45;
    buf[off + Field.hueCycle] = 0.0;
    buf[off + Field.effect] = opts.effect ?? 0;
    buf[off + Field.effectAmount] = opts.effectAmt ?? 0;
    cursor++;
  };

  if (pose.isPossessed) drawParticles(pushSplat, pose);
  else drawSpawnPad(pushSplat, pose.spawnPoint);
  return cursor - startCursor;
}

function drawSpawnPad(pushSplat: PushSplat, spawn: Vector3Like): void {
  const sx = spawn.x;
  const sy = spawn.y + 0.04;
  const sz = spawn.z;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    pushSplat(
      sx + Math.cos(a) * 0.28,
      sy,
      sz + Math.sin(a) * 0.28,
      0.075,
      0.075,
      0,
      1,
      0,
      0.98,
      0.74,
      0.32,
      { opacity: 0.72, glow: 0.65, effect: 5, effectAmt: 0.4, seed: i / 12 }
    );
  }
}

function drawParticles(pushSplat: PushSplat, pose: PuppetEffects): void {
  for (const p of pose.puffs) {
    pushSplat(p.x, p.y, p.z, 0.11 * p.life, 0.11 * p.life, 0, 1, 0, p.color[0], p.color[1], p.color[2], {
      opacity: p.life * 0.85,
      glow: 0.45,
    });
  }
}
