import type { Vector3Like } from 'three';
import { Field } from './layout.ts';
import { SPLAT_STRIDE, type SplatEffectId, type SplatProfileId } from '../types.ts';

interface Puff extends Vector3Like {
  readonly life: number;
  readonly color: readonly [number, number, number];
}

/** Only the current pose is needed to draw the puppet. Physics owns the live vectors. */
export interface PuppetPose {
  readonly isPossessed: boolean;
  readonly preview?: boolean;
  readonly spawnPoint: Vector3Like;
  readonly position: Vector3Like;
  readonly yaw: number;
  readonly isGrounded: boolean;
  readonly walkPhase: number;
  readonly squashStretch: number;
  readonly scarfTrail: readonly Vector3Like[];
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

const BODY_NORMALS = [
  [0, 0, 1],
  [0, 0, -1],
  [1, 0, 0],
  [-1, 0, 0],
  [0.7, 0.5, 0.7],
  [-0.7, 0.5, 0.7],
  [0.7, 0.5, -0.7],
  [-0.7, 0.5, -0.7],
  [0, -0.7, 0.6],
  [0, 0.8, 0],
].map(([dx, dy, dz]) => {
  const len = Math.hypot(dx, dy, dz);
  return [dx / len, dy / len, dz / len] as const;
});

/** Append to the dynamic tail. Both cursor arguments and the result count splats, not floats. */
export function writePuppetSplats(
  buf: Float32Array,
  startCursor: number,
  maxSplats: number,
  pose: PuppetPose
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

  if (pose.isPossessed) {
    drawBody(pushSplat, pose);
    drawTrail(pushSplat, pose);
  } else {
    drawSpawnPad(pushSplat, pose.spawnPoint);
    if (pose.preview) drawBody(pushSplat, pose);
  }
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

function drawBody(pushSplat: PushSplat, pose: PuppetPose): void {
  const px = pose.position.x;
  const py = pose.position.y;
  const pz = pose.position.z;
  const sinY = Math.sin(pose.yaw);
  const cosY = Math.cos(pose.yaw);
  const rightX = cosY;
  const rightZ = -sinY;

  const syScale = pose.squashStretch;
  const sxzScale = 1 / Math.sqrt(syScale);
  const bob = pose.isGrounded ? Math.abs(Math.sin(pose.walkPhase)) * 0.045 : 0;

  // Boots
  const strideL = Math.sin(pose.walkPhase) * 0.14;
  const liftL = Math.max(0, Math.cos(pose.walkPhase)) * (pose.isGrounded ? 0.07 : 0.03);
  const strideR = -strideL;
  const liftR = Math.max(0, -Math.cos(pose.walkPhase)) * (pose.isGrounded ? 0.07 : 0.03);

  pushSplat(
    px - rightX * 0.11 + sinY * strideL,
    py + 0.09 + liftL,
    pz - rightZ * 0.11 + cosY * strideL,
    0.11,
    0.12,
    sinY,
    0.5,
    cosY,
    0.34,
    0.23,
    0.19,
    { roughness: 0.6 }
  );
  pushSplat(
    px + rightX * 0.11 + sinY * strideR,
    py + 0.09 + liftR,
    pz + rightZ * 0.11 + cosY * strideR,
    0.11,
    0.12,
    sinY,
    0.5,
    cosY,
    0.34,
    0.23,
    0.19,
    { roughness: 0.6 }
  );

  // Terracotta cloak
  const torsoY = py + (0.36 + bob) * syScale;
  for (let i = 0; i < BODY_NORMALS.length; i++) {
    const [nx, ny, nz] = BODY_NORMALS[i];
    pushSplat(
      px + nx * 0.14 * sxzScale,
      torsoY + ny * 0.17 * syScale,
      pz + nz * 0.14 * sxzScale,
      0.19 * sxzScale,
      0.21 * syScale,
      nx,
      ny,
      nz,
      0.84,
      0.46,
      0.29,
      { waxMetal: -0.55, roughness: 0.45, seed: i * 0.1 }
    );
  }

  // Clay head
  const headY = py + (0.68 + bob) * syScale;
  for (let i = 0; i < BODY_NORMALS.length; i++) {
    const [nx, ny, nz] = BODY_NORMALS[i];
    pushSplat(
      px + nx * 0.12 * sxzScale,
      headY + ny * 0.12 * syScale,
      pz + nz * 0.12 * sxzScale,
      0.16 * sxzScale,
      0.16 * syScale,
      nx,
      ny,
      nz,
      0.95,
      0.89,
      0.8,
      { waxMetal: -0.65, roughness: 0.38, seed: 0.5 + i * 0.08 }
    );
  }

  // Antenna
  pushSplat(
    px - sinY * 0.05,
    headY + 0.24,
    pz - cosY * 0.05,
    0.085,
    0.085,
    sinY,
    0.8,
    cosY,
    1.0,
    0.78,
    0.32,
    { glow: 0.95, roughness: 0.15 }
  );

  // Eyes face forward along the current yaw.
  const eyeY = headY + 0.02;
  const eyeFwd = 0.175 * sxzScale;
  pushSplat(
    px + sinY * eyeFwd - rightX * 0.065,
    eyeY,
    pz + cosY * eyeFwd - rightZ * 0.065,
    0.045,
    0.052,
    sinY,
    0.1,
    cosY,
    0.14,
    0.18,
    0.22,
    { profile: 3, roughness: 0.1 }
  );
  pushSplat(
    px + sinY * eyeFwd + rightX * 0.065,
    eyeY,
    pz + cosY * eyeFwd + rightZ * 0.065,
    0.045,
    0.052,
    sinY,
    0.1,
    cosY,
    0.14,
    0.18,
    0.22,
    { profile: 3, roughness: 0.1 }
  );
}

function drawTrail(pushSplat: PushSplat, pose: PuppetPose): void {
  // Scarf
  for (let i = 0; i < pose.scarfTrail.length; i++) {
    const pt = pose.scarfTrail[i];
    const t = 1 - i / pose.scarfTrail.length;
    pushSplat(
      pt.x,
      pt.y,
      pt.z,
      0.095 * (0.45 + 0.55 * t),
      0.095 * (0.45 + 0.55 * t),
      0,
      1,
      0,
      0.98,
      0.72,
      0.28,
      { opacity: 0.85 * t + 0.15, glow: 0.55, seed: i * 0.17 }
    );
  }

  // Dust and sparks
  for (const p of pose.puffs) {
    pushSplat(p.x, p.y, p.z, 0.11 * p.life, 0.11 * p.life, 0, 1, 0, p.color[0], p.color[1], p.color[2], {
      opacity: p.life * 0.85,
      glow: 0.45,
    });
  }
}
