import * as THREE from 'three';
import { playPad, readGamepads, type PadList } from './gamepads.ts';
import { writePuppetSplats } from '../splats/puppetSplats.ts';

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
 * - Updates the pose, scarf and particles consumed by the splat renderer.
 * - Resolves sub-stepped capsule/multi-sphere collisions directly against the sculpted CSG SDF + Multi-Clones!
 * - Supports WASD / ZQSD / Arrows + Space (Jump & Double Jump) + Shift (Sprint) + Mouse 3rd-person orbit + Gamepad API!
 */
export class PuppetController {
  public isPossessed = false;
  public paused = false;
  public readonly stick = new THREE.Vector2();
  public running = false;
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
  private jumpedThisStep = false;
  private prevGamepadJump = false;
  private prevGamepadExit = false;
  private prevGamepadPause = true;

  private onUnpossessCallback?: () => void;
  public onPauseToggle?: () => void;
  public onSound?: (effect: 'step' | 'jump') => void;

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
    // A button already held is not a press.
    this.prevGamepadJump = this.prevGamepadExit = this.prevGamepadPause = true;
    this.paused = false;
    this.releaseInput();
    this.respawn();

    // Align 3rd-person camera yaw smoothly from current editor camera azimuth
    const offset = camera.position.clone().sub(this.position);
    this.camYaw = Math.atan2(offset.x, offset.z);
    this.camPitch = 0.34;
  }

  public exitPossession(): void {
    this.isPossessed = false;
    this.paused = false;
    this.releaseInput();
    this.puffs.length = 0;
  }

  public respawn(): void {
    this.position.copy(this.spawnPoint);
    this.position.y += 0.55;
    this.velocity.set(0, 0, 0);
    this.isGrounded = false;
    this.coyoteTimer = 0;
    this.jumpsRemaining = 2;
    this.squashStretch = 1.18;
    for (const pt of this.scarfTrail) {
      pt.copy(this.position).add(new THREE.Vector3(0, 0.42, 0));
    }
    this.spawnBurst(this.position.x, this.position.y + 0.2, this.position.z, [0.98, 0.76, 0.38], 10);
  }

  public releaseInput(): void {
    this.keys.clear();
    this.jumpedThisStep = false;
    this.stick.set(0, 0);
    this.running = false;
  }

  public handleKeyDown(e: KeyboardEvent): boolean {
    if (!this.isPossessed) return false;
    const code = e.code;
    if (this.paused && code !== 'Escape') return false;
    this.keys.add(code);

    if (code === 'Space') {
      e.preventDefault();
      if (!e.repeat) this.triggerJump();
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

  /** The simulation stops during a pause, so this runs once per frame. It lets
   * a controller resume after the iPad has left and reopened the page. */
  public pollPause(pads: PadList): void {
    if (!this.isPossessed) return;
    const pad = playPad(pads);
    if (!pad) {
      this.prevGamepadPause = true;
      return;
    }
    if (this.paused) {
      // Pressed during the pause, so neither a jump nor an exit on return.
      this.prevGamepadJump = Boolean(pad.buttons[0]?.pressed);
      this.prevGamepadExit = Boolean(pad.buttons[1]?.pressed);
    }
    const pressed = Boolean(pad.buttons[9]?.pressed);
    const edge = pressed && !this.prevGamepadPause;
    this.prevGamepadPause = pressed;
    if (edge) this.onPauseToggle?.();
  }

  public handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  public handlePointerDrag(movementX: number, movementY: number): void {
    if (!this.isPossessed || this.paused) return;
    this.camYaw -= movementX * 0.0055;
    this.camPitch = Math.max(0.06, Math.min(1.22, this.camPitch + movementY * 0.0045));
  }

  public handleWheel(deltaY: number): void {
    if (!this.isPossessed || this.paused) return;
    this.camDistance = Math.max(2.0, Math.min(11.0, this.camDistance + (deltaY > 0 ? 0.42 : -0.42)));
  }

  public triggerJump(): void {
    // A simultaneous button edge on a controller and on screen must
    // not consume the second jump before the character leaves the ground.
    if (!this.isPossessed || this.paused || this.jumpedThisStep) return;
    this.jumpedThisStep = true;
    if (this.isGrounded || this.coyoteTimer > 0) {
      this.onSound?.('jump');
      this.velocity.y = 6.9;
      this.isGrounded = false;
      this.coyoteTimer = 0;
      this.jumpsRemaining = 1;
      this.squashStretch = 1.32;
      this.spawnBurst(this.position.x, this.position.y + 0.05, this.position.z, [0.88, 0.84, 0.76], 7);
    } else if (this.jumpsRemaining > 0) {
      this.onSound?.('jump');
      // Double Jump with glowing golden Imp burst!
      this.velocity.y = 6.3;
      this.jumpsRemaining = 0;
      this.squashStretch = 1.28;
      this.spawnBurst(this.position.x, this.position.y + 0.12, this.position.z, [0.98, 0.72, 0.32], 10);
    }
  }

  public spawnBurst(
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

  public update(
    dt: number, distFn: WorldDistanceFn, camera: THREE.PerspectiveCamera,
    movePlatforms?: (fraction: number, grounded: boolean) => void
  ): void {
    if (!this.isPossessed) return;
    const clampedDt = Math.min(0.05, dt);

    // Read Keyboard (WASD + ZQSD via physical KeyW/KeyA/KeyS/KeyD codes! In browser event.code, physical W/Z on AZERTY is KeyW, physical A/Q is KeyA!)
    // Also support literal Arrow keys
    let moveRight = this.stick.x;
    let moveForward = this.stick.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

    let sprinting = this.running || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    // Poll Gamepad API natively (Phase 3 specification)
    const pad = playPad(readGamepads());
    if (pad) {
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
        return;
      }
      this.prevGamepadExit = exitPressed;

      if (pad.buttons[5]?.pressed || pad.buttons[7]?.pressed) {
        sprinting = true;
      }
    }

    this.jumpedThisStep = false;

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
    let touchedGround = wasGrounded;

    const spheres = [
      { yOff: 0.21, r: 0.21, isFoot: true },
      { yOff: 0.46, r: 0.23, isFoot: false },
      { yOff: 0.72, r: 0.19, isFoot: false },
    ];

    for (let s = 0; s < subSteps; s++) {
      movePlatforms?.(1 / (subSteps - s), touchedGround);
      touchedGround = false;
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
    if (this.position.y < Math.min(-7.5, this.spawnPoint.y - 7.5)) {
      this.respawn();
    }

    // Update procedural animation states
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (this.isGrounded && horizSpeed > 0.15) {
      const step = Math.floor(this.walkPhase / Math.PI);
      this.walkPhase += horizSpeed * clampedDt * 3.6;
      if (Math.floor(this.walkPhase / Math.PI) !== step) this.onSound?.('step');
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

  public writePuppetSplatsToBuffer(
    buf: Float32Array,
    startCursor: number,
    maxSplats: number,
    preview?: THREE.Vector3Like,
  ): number {
    return writePuppetSplats(buf, startCursor, maxSplats, {
      isPossessed: this.isPossessed,
      preview: !!preview,
      spawnPoint: preview ?? this.spawnPoint,
      position: preview ?? this.position,
      yaw: preview ? 0 : this.yaw,
      isGrounded: this.isGrounded,
      walkPhase: preview ? 0 : this.walkPhase,
      squashStretch: preview ? 1 : this.squashStretch,
      scarfTrail: this.scarfTrail,
      puffs: this.puffs,
    });
  }
}
