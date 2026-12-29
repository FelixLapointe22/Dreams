import * as THREE from 'three';
import { SPLAT_STRIDE } from '../types';

export type WorldDistanceFn = (x: number, y: number, z: number) => number;

interface DustPuff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  color: [number, number, number];
}

/**
 * Dreams-style "Possess" Splat Puppet Controller:
 * - Renders an expressive little character composed 100% of live 3D Gaussian Splats & Flecks!
 * - Resolves sub-stepped capsule/multi-sphere collisions directly against the sculpted CSG SDF + Multi-Clones!
 * - Supports WASD / ZQSD / Arrows + Space (Jump & Double Jump) + Shift (Sprint) + Mouse 3rd-person orbit + Gamepad API!
 */
export class PuppetController {
  public isPossessed = false;
  public spawnPoint = new THREE.Vector3(0, 1.4, 0.8);

  public readonly position = new THREE.Vector3(0, 1.4, 0.8);
  public readonly velocity = new THREE.Vector3(0, 0, 0);
  public yaw = 0;
  public isGrounded = false;

  // Third-person camera spherical angles
  public camYaw = 0.65;
  public camPitch = 0.36;
  public camDistance = 4.6;

  private coyoteTimer = 0;
  private jumpsRemaining = 2;
  private walkPhase = 0;
  private squashStretch = 1.0;
  private scarfTrail: THREE.Vector3[] = [];
  private puffs: DustPuff[] = [];

  private keys = new Set<string>();
  private prevGamepadJump = false;
  private prevGamepadExit = false;

  private onUnpossessCallback?: () => void;

  constructor() {
    for (let i = 0; i < 6; i++) {
      this.scarfTrail.push(new THREE.Vector3());
    }
  }

  public onUnpossess(cb: () => void): void {
    this.onUnpossessCallback = cb;
  }

  public setSpawnPoint(x: number, y: number, z: number): void {
    this.spawnPoint.set(x, y, z);
    if (!this.isPossessed) {
      this.position.copy(this.spawnPoint);
    }
  }

  public enterPossession(camera: THREE.Camera): void {
    this.isPossessed = true;
    this.keys.clear();
    this.respawn();

    // Align 3rd-person camera yaw smoothly from current editor camera azimuth
    const offset = camera.position.clone().sub(this.position);
    this.camYaw = Math.atan2(offset.x, offset.z);
    this.camPitch = 0.34;
  }

  public exitPossession(): void {
    this.isPossessed = false;
    this.keys.clear();
  }

  public respawn(): void {
    this.position.copy(this.spawnPoint);
    this.position.y += 0.55;
    this.velocity.set(0, 0, 0);
    this.isGrounded = false;
    this.jumpsRemaining = 2;
    this.squashStretch = 1.18;
    for (const pt of this.scarfTrail) {
      pt.copy(this.position).add(new THREE.Vector3(0, 0.42, 0));
    }
    this.spawnBurst(this.position.x, this.position.y + 0.2, this.position.z, [0.98, 0.76, 0.38], 10);
  }

  public handleKeyDown(e: KeyboardEvent): boolean {
    if (!this.isPossessed) return false;
    const code = e.code;
    this.keys.add(code);

    if (code === 'Space') {
      e.preventDefault();
      this.triggerJump();
      return true;
    }
    if (code === 'KeyR') {
      e.preventDefault();
      this.respawn();
      return true;
    }
    if (code === 'Escape') {
      e.preventDefault();
      this.onUnpossessCallback?.();
      return true;
    }
    return false;
  }

  public handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  public handlePointerDrag(movementX: number, movementY: number): void {
    if (!this.isPossessed) return;
    this.camYaw -= movementX * 0.0055;
    this.camPitch = Math.max(0.06, Math.min(1.22, this.camPitch + movementY * 0.0045));
  }

  public handleWheel(deltaY: number): void {
    if (!this.isPossessed) return;
    this.camDistance = Math.max(2.0, Math.min(11.0, this.camDistance + (deltaY > 0 ? 0.42 : -0.42)));
  }

  private triggerJump(): void {
    if (this.isGrounded || this.coyoteTimer > 0) {
      this.velocity.y = 6.9;
      this.isGrounded = false;
      this.coyoteTimer = 0;
      this.jumpsRemaining = 1;
      this.squashStretch = 1.32;
      this.spawnBurst(this.position.x, this.position.y + 0.05, this.position.z, [0.88, 0.84, 0.76], 7);
    } else if (this.jumpsRemaining > 0) {
      // Double Jump with glowing golden Imp burst!
      this.velocity.y = 6.3;
      this.jumpsRemaining = 0;
      this.squashStretch = 1.28;
      this.spawnBurst(this.position.x, this.position.y + 0.12, this.position.z, [0.98, 0.72, 0.32], 10);
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    color: [number, number, number],
    count: number
  ): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 0.8 + Math.random() * 1.4;
      this.puffs.push({
        x,
        y,
        z,
        vx: Math.cos(a) * spd,
        vy: 0.4 + Math.random() * 1.1,
        vz: Math.sin(a) * spd,
        life: 1.0,
        color,
      });
    }
  }

  private evalGradient(distFn: WorldDistanceFn, x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    const e = 0.014;
    const d1 = distFn(x + e, y - e, z - e);
    const d2 = distFn(x - e, y - e, z + e);
    const d3 = distFn(x - e, y + e, z - e);
    const d4 = distFn(x + e, y + e, z + e);

    const nx = d1 - d2 - d3 + d4;
    const ny = -d1 - d2 + d3 + d4;
    const nz = -d1 + d2 - d3 + d4;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-6) return out.set(0, 1, 0);
    return out.set(nx / len, ny / len, nz / len);
  }

  public update(dt: number, distFn: WorldDistanceFn, camera: THREE.PerspectiveCamera): void {
    if (!this.isPossessed) return;
    const clampedDt = Math.min(0.05, dt);

    // Read Keyboard (WASD + ZQSD via physical KeyW/KeyA/KeyS/KeyD codes! In browser event.code, physical W/Z on AZERTY is KeyW, physical A/Q is KeyA!)
    // Also support literal Arrow keys
    let moveRight = 0;
    let moveForward = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

    let sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    // Poll Gamepad API natively (Phase 3 specification)
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad) continue;
      const lx = Math.abs(pad.axes[0] ?? 0) > 0.14 ? pad.axes[0] : 0;
      const ly = Math.abs(pad.axes[1] ?? 0) > 0.14 ? pad.axes[1] : 0;
      const rx = Math.abs(pad.axes[2] ?? 0) > 0.14 ? pad.axes[2] : 0;
      const ry = Math.abs(pad.axes[3] ?? 0) > 0.14 ? pad.axes[3] : 0;

      moveRight += lx;
      moveForward -= ly;
      this.camYaw -= rx * clampedDt * 2.6;
      this.camPitch = Math.max(0.06, Math.min(1.22, this.camPitch + ry * clampedDt * 2.0));

      const jumpPressed = Boolean(pad.buttons[0]?.pressed);
      if (jumpPressed && !this.prevGamepadJump) {
        this.triggerJump();
      }
      this.prevGamepadJump = jumpPressed;

      const exitPressed = Boolean(pad.buttons[1]?.pressed);
      if (exitPressed && !this.prevGamepadExit) {
        this.onUnpossessCallback?.();
      }
      this.prevGamepadExit = exitPressed;

      if (pad.buttons[5]?.pressed || pad.buttons[7]?.pressed) {
        sprinting = true;
      }
      break;
    }

    // Camera-relative movement direction on XZ plane
    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);

    let wishX = fwdX * moveForward + rightX * moveRight;
    let wishZ = fwdZ * moveForward + rightZ * moveRight;
    const wishLen = Math.hypot(wishX, wishZ);
    if (wishLen > 1.0) {
      wishX /= wishLen;
      wishZ /= wishLen;
    }

    const maxSpeed = sprinting ? 6.4 : 4.2;
    const accel = this.isGrounded ? 26.0 : 12.5;
    const targetVx = wishX * maxSpeed;
    const targetVz = wishZ * maxSpeed;

    this.velocity.x += (targetVx - this.velocity.x) * Math.min(1, accel * clampedDt);
    this.velocity.z += (targetVz - this.velocity.z) * Math.min(1, accel * clampedDt);

    if (wishLen > 0.08) {
      const targetYaw = Math.atan2(wishX, wishZ);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, 14.0 * clampedDt);
    }

    // Sub-stepped SDF Capsule Physics (3 substeps for rock-solid collision against thin walls & arches)
    const subSteps = 3;
    const subDt = clampedDt / subSteps;
    const nVec = new THREE.Vector3();
    const wasGrounded = this.isGrounded;
    let touchedGround = false;

    const spheres = [
      { yOff: 0.21, r: 0.21, isFoot: true },
      { yOff: 0.46, r: 0.23, isFoot: false },
      { yOff: 0.72, r: 0.19, isFoot: false },
    ];

    for (let s = 0; s < subSteps; s++) {
      this.velocity.y -= 18.2 * subDt;
      this.position.x += this.velocity.x * subDt;
      this.position.y += this.velocity.y * subDt;
      this.position.z += this.velocity.z * subDt;

      for (const sph of spheres) {
        const sx = this.position.x;
        const sy = this.position.y + sph.yOff;
        const sz = this.position.z;
        const d = distFn(sx, sy, sz);

        if (d < sph.r) {
          this.evalGradient(distFn, sx, sy, sz, nVec);
          const pen = sph.r - d;
          this.position.x += nVec.x * pen;
          this.position.y += nVec.y * pen;
          this.position.z += nVec.z * pen;

          const vn =
            this.velocity.x * nVec.x + this.velocity.y * nVec.y + this.velocity.z * nVec.z;
          if (vn < 0) {
            this.velocity.x -= nVec.x * vn;
            this.velocity.y -= nVec.y * vn;
            this.velocity.z -= nVec.z * vn;
          }

          if (sph.isFoot && nVec.y > 0.5) {
            touchedGround = true;
          }
        }
      }
    }

    if (!wasGrounded && touchedGround && this.velocity.y <= 0.5) {
      this.squashStretch = 0.76; // Soft squash on landing
    }

    this.isGrounded = touchedGround;
    if (this.isGrounded) {
      this.coyoteTimer = 0.12;
      this.jumpsRemaining = 2;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - clampedDt);
    }

    // Auto-respawn if fallen off the floating island into the void
    if (this.position.y < -7.5) {
      this.respawn();
    }

    // Update procedural animation states
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (this.isGrounded && horizSpeed > 0.15) {
      this.walkPhase += horizSpeed * clampedDt * 3.6;
    }
    this.squashStretch += (1.0 - this.squashStretch) * Math.min(1, 14.0 * clampedDt);

    // Update trailing glowing scarf
    const neckPos = new THREE.Vector3(
      this.position.x - Math.sin(this.yaw) * 0.1,
      this.position.y + 0.54,
      this.position.z - Math.cos(this.yaw) * 0.1
    );
    this.scarfTrail[0].copy(neckPos);
    for (let i = 1; i < this.scarfTrail.length; i++) {
      const prev = this.scarfTrail[i - 1];
      const cur = this.scarfTrail[i];
      cur.lerp(
        new THREE.Vector3(
          prev.x - Math.sin(this.yaw) * 0.11,
          prev.y + 0.015,
          prev.z - Math.cos(this.yaw) * 0.11
        ),
        Math.min(1, 18 * clampedDt)
      );
    }

    // Update dust/jump puffs
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      p.z += p.vz * clampedDt;
      p.life -= clampedDt * 2.2;
      if (p.life <= 0) this.puffs.splice(i, 1);
    }

    // Smooth 3rd-person follow camera
    const lookTarget = new THREE.Vector3(
      this.position.x,
      this.position.y + 0.68,
      this.position.z
    );
    const cosP = Math.cos(this.camPitch);
    const desiredCam = new THREE.Vector3(
      lookTarget.x + Math.sin(this.camYaw) * cosP * this.camDistance,
      lookTarget.y + Math.sin(this.camPitch) * this.camDistance,
      lookTarget.z + Math.cos(this.camYaw) * cosP * this.camDistance
    );
    camera.position.lerp(desiredCam, Math.min(1, 12.0 * clampedDt));
    camera.lookAt(lookTarget);
  }

  /**
   * Emits the Splat Puppet (or in Edit Mode, the glowing Spawn Pad indicator) directly into the splat buffer!
   */
  public writePuppetSplatsToBuffer(
    buf: Float32Array,
    startCursor: number,
    maxSplats: number
  ): number {
    let cursor = startCursor;

    const pushSplat = (
      x: number,
      y: number,
      z: number,
      rx: number,
      ry: number,
      nx: number,
      ny: number,
      nz: number,
      r: number,
      g: number,
      b: number,
      opts: {
        opacity?: number;
        profile?: number;
        roughness?: number;
        waxMetal?: number;
        glow?: number;
        effect?: number;
        effectAmt?: number;
        seed?: number;
      } = {}
    ) => {
      if (cursor >= maxSplats) return;
      const nLen = Math.max(1e-5, Math.hypot(nx, ny, nz));
      const nnx = nx / nLen;
      const nny = ny / nLen;
      const nnz = nz / nLen;

      // Build orthonormal tangent frame
      let ux = 1;
      let uy = 0;
      let uz = 0;
      if (Math.abs(nny) < 0.9) {
        ux = nnz;
        uy = 0;
        uz = -nnx;
      } else {
        ux = 1;
        uy = 0;
        uz = 0;
      }
      const uLen = Math.max(1e-5, Math.hypot(ux, uy, uz));
      ux /= uLen;
      uy /= uLen;
      uz /= uLen;

      const vx = nny * uz - nnz * uy;
      const vy = nnz * ux - nnx * uz;
      const vz = nnx * uy - nny * ux;

      const off = cursor * SPLAT_STRIDE;
      buf[off] = x;
      buf[off + 1] = y;
      buf[off + 2] = z;
      buf[off + 3] = opts.opacity ?? 0.98;
      buf[off + 4] = ux * rx;
      buf[off + 5] = uy * rx;
      buf[off + 6] = uz * rx;
      buf[off + 7] = opts.profile ?? 0;
      buf[off + 8] = vx * ry;
      buf[off + 9] = vy * ry;
      buf[off + 10] = vz * ry;
      buf[off + 11] = opts.seed ?? 0.42;
      buf[off + 12] = r;
      buf[off + 13] = g;
      buf[off + 14] = b;
      buf[off + 15] = opts.roughness ?? 0.42;
      buf[off + 16] = opts.glow ?? 0.0;
      buf[off + 17] = 0.65;
      buf[off + 18] = opts.waxMetal ?? -0.45;
      buf[off + 19] = 0.0;
      buf[off + 20] = opts.effect ?? 0;
      buf[off + 21] = opts.effectAmt ?? 0;
      cursor++;
    };

    if (!this.isPossessed) {
      // Edit Mode: subtle glowing golden Puppet Spawn Pad ring on the island
      const sx = this.spawnPoint.x;
      const sy = this.spawnPoint.y + 0.04;
      const sz = this.spawnPoint.z;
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
      return cursor - startCursor;
    }

    // Active Possessed Splat Puppet!
    const px = this.position.x;
    const py = this.position.y;
    const pz = this.position.z;
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const rightX = cosY;
    const rightZ = -sinY;

    const syScale = this.squashStretch;
    const sxzScale = 1 / Math.sqrt(syScale);
    const bob = this.isGrounded ? Math.abs(Math.sin(this.walkPhase)) * 0.045 : 0;

    // 1. Two animated little clay boots
    const strideL = Math.sin(this.walkPhase) * 0.14;
    const liftL = Math.max(0, Math.cos(this.walkPhase)) * (this.isGrounded ? 0.07 : 0.03);
    const strideR = -strideL;
    const liftR = Math.max(0, -Math.cos(this.walkPhase)) * (this.isGrounded ? 0.07 : 0.03);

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

    // 2. Waxy terracotta cloak / torso cluster (layered spherical Gaussian cluster)
    const torsoY = py + (0.36 + bob) * syScale;
    const bodyDirs: Array<[number, number, number]> = [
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
    ];
    for (let i = 0; i < bodyDirs.length; i++) {
      const [dx, dy, dz] = bodyDirs[i];
      const len = Math.hypot(dx, dy, dz);
      const nx = dx / len;
      const ny = dy / len;
      const nz = dz / len;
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

    // 3. Ivory clay head + cute Imp tuft antenna
    const headY = py + (0.68 + bob) * syScale;
    for (let i = 0; i < bodyDirs.length; i++) {
      const [dx, dy, dz] = bodyDirs[i];
      const len = Math.hypot(dx, dy, dz);
      const nx = dx / len;
      const ny = dy / len;
      const nz = dz / len;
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

    // Glowing Imp antenna bobble above head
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

    // 4. Expressive glowing eyes facing forward (+yaw)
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

    // 5. Trailing golden scarf ribbon
    for (let i = 0; i < this.scarfTrail.length; i++) {
      const pt = this.scarfTrail[i];
      const t = 1 - i / this.scarfTrail.length;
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

    // 6. Jump / Landing dust & spark puffs
    for (const p of this.puffs) {
      pushSplat(p.x, p.y, p.z, 0.11 * p.life, 0.11 * p.life, 0, 1, 0, p.color[0], p.color[1], p.color[2], {
        opacity: p.life * 0.85,
        glow: 0.45,
      });
    }

    return cursor - startCursor;
  }
}
