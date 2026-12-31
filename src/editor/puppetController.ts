import * as THREE from 'three';
import { PuppetMotion } from './puppetMotion.ts';
import { DEAD_ZONE, playPad, type PadList } from './gamepads.ts';
import { writePuppetSplats } from '../splats/puppetSplats.ts';

export type WorldDistanceFn = (x: number, y: number, z: number) => number;

const CAPSULE = [
  { yOff: .21, r: .21, isFoot: true },
  { yOff: .46, r: .23, isFoot: false },
  { yOff: .72, r: .19, isFoot: false },
];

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
 * Capsule movement and motion state for the articulated puppet.
 * - Pose and effects are transient, independent of the authored scene.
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

  private readonly aim = new THREE.Vector3();
  private readonly boom = new THREE.Vector3();
  private readonly follow = new THREE.Vector3();
  private reach = Infinity;

  private coyoteTimer = 0;
  private jumpsRemaining = 2;
  private jumpBuffer = 0;
  readonly motion = new PuppetMotion(this.position);
  private readonly normal = new THREE.Vector3();
  private puffs: DustPuff[] = [];

  private keys = new Set<string>();
  private jumpedThisStep = false;
  private readonly padMove = new THREE.Vector2();
  private readonly padLook = new THREE.Vector2();
  private padRunning = false;
  private padMapping?: Gamepad['mapping'];
  private moveReady = false;
  private lookReady = false;
  private prevGamepadJump = true;
  private prevGamepadExit = true;
  private prevGamepadPause = true;

  private onUnpossessCallback?: () => void;
  public onPauseToggle?: () => void;
  public onSound?: (effect: 'step' | 'jump') => void;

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
    this.paused = false;
    this.releaseInput();

    // Align 3rd-person camera yaw smoothly from current editor camera azimuth
    const offset = camera.position.clone().sub(this.spawnPoint);
    this.camYaw = Math.atan2(offset.x, offset.z);
    this.camPitch = THREE.MathUtils.clamp(-Math.asin(camera.getWorldDirection(this.aim).y), -.16, .34);
    this.respawn();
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
    this.jumpBuffer = 0;
    this.jumpedThisStep = false;
    this.jumpsRemaining = 2;
    this.yaw = this.camYaw + Math.PI;
    this.motion.reset(this.yaw);
    this.reach = Infinity;
    this.spawnBurst(this.position.x, this.position.y + 0.2, this.position.z, [0.98, 0.76, 0.38], 10);
  }

  public releaseInput(): void {
    this.keys.clear();
    this.jumpBuffer = 0;
    this.jumpedThisStep = false;
    this.stick.set(0, 0);
    this.running = false;
    this.releaseGamepad();
  }

  private releaseGamepad(): void {
    this.padMapping = undefined;
    this.padMove.set(0, 0);
    this.padLook.set(0, 0);
    this.padRunning = this.moveReady = this.lookReady = false;
    // A button already held when we enter, resume or reconnect is not a press.
    this.prevGamepadJump = this.prevGamepadExit = this.prevGamepadPause = true;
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

  /** Sample once per displayed frame, even during a pause. A short press
   * between two physics ticks must count once, including at 120 Hz. */
  public pollGamepad(pads: PadList): void {
    if (!this.isPossessed) return;
    const pad = playPad(pads);
    if (!pad) {
      this.releaseGamepad();
      return;
    }
    // Unplugging the controller may leave only an accessory. Its resting
    // axes and buttons may mean something entirely different.
    if (pad.mapping !== this.padMapping) {
      this.releaseGamepad();
      this.padMapping = pad.mapping;
    }
    const pause = !!pad.buttons[9]?.pressed;
    const jump = !!pad.buttons[0]?.pressed;
    const exit = !!pad.buttons[1]?.pressed;
    const toggle = pause && !this.prevGamepadPause;
    const jumped = jump && !this.prevGamepadJump;
    const exited = exit && !this.prevGamepadExit;
    this.prevGamepadPause = pause;
    this.prevGamepadJump = jump;
    this.prevGamepadExit = exit;
    if (toggle) this.onPauseToggle?.();
    if (this.paused) return;

    // Keep the existing per-axis dead zone. A stick carried over from the
    // editor or a pause must centre before it can drive the puppet.
    const [lx = 0, ly = 0, rx = 0, ry = 0] = pad.axes;
    this.moveReady ||= Math.abs(lx) <= DEAD_ZONE && Math.abs(ly) <= DEAD_ZONE;
    this.lookReady ||= Math.abs(rx) <= DEAD_ZONE && Math.abs(ry) <= DEAD_ZONE;
    this.padMove.set(this.moveReady && Math.abs(lx) > DEAD_ZONE ? lx : 0,
      this.moveReady && Math.abs(ly) > DEAD_ZONE ? ly : 0);
    this.padLook.set(this.lookReady && Math.abs(rx) > DEAD_ZONE ? rx : 0,
      this.lookReady && Math.abs(ry) > DEAD_ZONE ? ry : 0);
    this.padRunning = !!(pad.buttons[5]?.pressed || pad.buttons[7]?.pressed);
    if (toggle) return;
    if (jumped) this.triggerJump();
    if (exited) this.onUnpossessCallback?.();
  }

  public handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  public handlePointerDrag(movementX: number, movementY: number): void {
    if (!this.isPossessed || this.paused) return;
    this.camYaw -= movementX * 0.0055;
    this.camPitch = Math.max(-.16, Math.min(1.22, this.camPitch + movementY * 0.0045));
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
    this.jumpBuffer = 0;
    if (this.isGrounded || this.coyoteTimer > 0) {
      this.onSound?.('jump');
      this.velocity.y = 6.9;
      this.isGrounded = false;
      this.coyoteTimer = 0;
      this.jumpsRemaining = 1;
      this.motion.landing = 0;
      this.spawnBurst(this.position.x, this.position.y + 0.05, this.position.z, [0.88, 0.84, 0.76], 7);
    } else if (this.jumpsRemaining > 0) {
      this.onSound?.('jump');
      // Double Jump with glowing golden Imp burst!
      this.velocity.y = 6.3;
      this.jumpsRemaining = 0;
      this.motion.landing = 0;
      this.spawnBurst(this.position.x, this.position.y + 0.12, this.position.z, [0.98, 0.72, 0.32], 10);
    } else if (this.velocity.y <= 0) {
      // Retain an early tap just before landing, even at 30 fps.
      this.jumpBuffer = .12;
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
    // Symmetric samples keep a horizontal edge from kicking the player
    // sideways when two corners of a tetrahedral stencil straddle a stair.
    const e = .007;
    const nx = distFn(x + e, y, z) - distFn(x - e, y, z);
    const ny = distFn(x, y + e, z) - distFn(x, y - e, z);
    const nz = distFn(x, y, z + e) - distFn(x, y, z - e);
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-6) return out.set(0, 1, 0);
    return out.set(nx / len, ny / len, nz / len);
  }

  public update(
    dt: number, distFn: WorldDistanceFn, camera: THREE.PerspectiveCamera,
    movePlatforms?: (fraction: number, grounded: boolean) => void
  ): void {
    if (!this.isPossessed || this.paused || !(dt > 0)) return;
    const clampedDt = Math.min(0.05, dt);

    // Read Keyboard (WASD + ZQSD via physical KeyW/KeyA/KeyS/KeyD codes! In browser event.code, physical W/Z on AZERTY is KeyW, physical A/Q is KeyA!)
    // Also support literal Arrow keys
    let moveRight = this.stick.x + this.padMove.x;
    let moveForward = this.stick.y - this.padMove.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

    const sprinting = this.running || this.padRunning || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    this.camYaw -= this.padLook.x * clampedDt * 2.6;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + this.padLook.y * clampedDt * 2, -.16, 1.22);

    this.jumpedThisStep = false;

    // Camera-relative movement direction on XZ plane
    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);

    const wishX = fwdX * moveForward + rightX * moveRight;
    const wishZ = fwdZ * moveForward + rightZ * moveRight;
    const wishLen = Math.hypot(wishX, wishZ);

    const walking = wishLen > .025;
    const wasGrounded = this.isGrounded;
    if (walking) {
      const target = Math.atan2(wishX, wishZ);
      const delta = target - this.yaw;
      let angle = Math.atan2(Math.sin(delta), Math.cos(delta));
      // Keep the chosen side on an almost exact U-turn with a noisy stick.
      if (Math.abs(angle) > 3.04 && Math.abs(this.motion.turn) > .1) {
        angle = Math.sign(this.motion.turn) * Math.abs(angle);
      }
      const turn = Math.min(Math.abs(angle), 14 * clampedDt, Math.abs(angle) * (1 - Math.exp(-23 * clampedDt)));
      this.yaw += Math.sign(angle) * turn;
      if (Math.abs(angle) - turn < .003) this.yaw += Math.sign(angle) * (Math.abs(angle) - turn);
      // Brake, plant and pivot before accelerating into a reversal. A
      // small steering correction keeps most of the forward momentum.
      const remaining = Math.abs(angle) - turn;
      const drive = wasGrounded ? THREE.MathUtils.smoothstep(Math.cos(remaining), .38, .94) : 1;
      const speed = (sprinting ? 6.4 : 4.2) * drive;
      const blend = wasGrounded ? 1 - Math.exp(-(drive < .5 ? 75 : 34) * clampedDt) : 1 - Math.exp(-14 * clampedDt);
      const direction = wasGrounded ? this.yaw + .42 * Math.sign(angle) * remaining : target;
      const magnitude = speed * Math.min(1, wishLen);
      this.velocity.x += (Math.sin(direction) * magnitude - this.velocity.x) * blend;
      this.velocity.z += (Math.cos(direction) * magnitude - this.velocity.z) * blend;
    } else {
      const coast = wasGrounded ? 0 : Math.exp(-14 * clampedDt);
      this.velocity.x *= coast;
      this.velocity.z *= coast;
    }

    const subSteps = 3;
    const subDt = clampedDt / subSteps;
    const nVec = this.normal;
    let touchedGround = wasGrounded;
    let dx = 0, dz = 0;
    for (let s = 0; s < subSteps; s++) {
      movePlatforms?.(1 / (subSteps - s), touchedGround);
      const x = this.position.x, z = this.position.z;
      const supported = touchedGround;
      touchedGround = false;
      this.velocity.y -= 18.2 * subDt;
      this.position.x += this.velocity.x * subDt;
      this.position.y += this.velocity.y * subDt;
      this.position.z += this.velocity.z * subDt;

      for (const sph of CAPSULE) {
        const sx = this.position.x;
        const sy = this.position.y + sph.yOff;
        const sz = this.position.z;
        const d = distFn(sx, sy, sz);
        const down = sph.isFoot && this.velocity.y <= 0;
        const snap = down && supported ? Math.min(.045, .002 + Math.hypot(sx - x, sz - z) * 1.4) : 0;
        if (d >= sph.r + snap) continue;
        this.evalGradient(distFn, sx, sy, sz, nVec);
        const pen = sph.r - d;
        const smallStep = down && supported && pen > 0 && nVec.y >= 0 && nVec.y < .5 &&
          this.velocity.dot(nVec) < 0 && distFn(sx, sy + .135, sz) >= sph.r;
        if (down && (nVec.y >= .5 || smallStep)) {
          // Resolve a walkable slope vertically. Sliding the capsule along
          // its normal would convert gravity into a sideways push every tick.
          if (smallStep) {
            // Locate the lip rather than launching off a near-vertical face.
            let low = 0, high = .135;
            for (let i = 0; i < 6; i++) {
              const lift = (low + high) / 2;
              if (distFn(sx, sy + lift, sz) < sph.r) low = lift;
              else high = lift;
            }
            this.position.y += high;
          } else {
            this.position.y += pen / nVec.y;
          }
          this.velocity.y = 0;
          touchedGround = true;
          if (!walking) this.velocity.x = this.velocity.z = 0;
        } else if (pen > 0) {
          this.position.addScaledVector(nVec, pen);
          const vn = this.velocity.dot(nVec);
          if (vn < 0) this.velocity.addScaledVector(nVec, -vn);
        }
      }
      dx += this.position.x - x;
      dz += this.position.z - z;
    }

    if (!wasGrounded && touchedGround && this.velocity.y <= 0.5) {
      this.motion.landing = 1;
    }

    this.isGrounded = touchedGround;
    if (this.isGrounded) {
      this.coyoteTimer = 0.12;
      this.jumpsRemaining = 2;
      if (this.jumpBuffer > 0) this.triggerJump();
    } else {
      this.jumpBuffer = Math.max(0, this.jumpBuffer - clampedDt);
      this.coyoteTimer = Math.max(0, this.coyoteTimer - clampedDt);
    }

    // Auto-respawn if fallen off the floating island into the void
    if (this.position.y < Math.min(-7.5, this.spawnPoint.y - 7.5)) {
      this.respawn();
    }

    // Update procedural animation states
    if (this.motion.advance(clampedDt, this.yaw, dx, dz, this.isGrounded, this.velocity.y)) {
      this.onSound?.('step');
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

    this.followPlayer(clampedDt, distFn, camera);
  }

  /** Probe from the body towards the camera. Keep the unconstrained orbit
   * separate, so a wall can shorten the boom without trapping the next turn
   * or changing the zoom selected by the player. */
  private followPlayer(dt: number, distance: WorldDistanceFn, camera: THREE.PerspectiveCamera): void {
    const aim = this.aim.copy(this.position);
    aim.y += .68;
    const lift = .56 * (1 - THREE.MathUtils.smoothstep(this.camPitch, -.025, .34));
    const horizontal = Math.cos(this.camPitch) * this.camDistance;
    const boom = this.boom.set(Math.sin(this.camYaw) * horizontal, Math.sin(this.camPitch) * this.camDistance + lift,
      Math.cos(this.camYaw) * horizontal).add(aim);
    this.follow.lerp(boom, this.reach === Infinity ? 1 : Math.min(1, 12 * dt));
    boom.subVectors(this.follow, aim);
    const length = boom.length();
    if (length < .001) return;
    boom.multiplyScalar(1 / length);

    // The contact field is capped at 30 cm. This also bounds the stride
    // across a thin wall. Leave room for the corners of the near plane.
    const radius = Math.max(.15, camera.near * 1.7);
    let free = length;
    for (let s = .06; s <= length; ) {
      const d = distance(aim.x + s * boom.x, aim.y + s * boom.y, aim.z + s * boom.z);
      if (d <= radius) {
        free = Math.max(.05, s - .07);
        break;
      }
      if (s === length) break;
      s = Math.min(length, s + (d >= .3 ? .26 : Math.max(.03, d - radius)));
    }
    this.reach = Math.min(free, this.reach + 7 * dt);
    camera.position.copy(aim).addScaledVector(boom, this.reach);
    aim.y += lift * this.reach / length;
    camera.lookAt(aim);
  }

  public writePuppetSplatsToBuffer(
    buf: Float32Array,
    startCursor: number,
    maxSplats: number,
    preview?: THREE.Vector3Like,
  ): number {
    return writePuppetSplats(buf, startCursor, maxSplats, {
      isPossessed: this.isPossessed,
      spawnPoint: preview ?? this.spawnPoint,
      puffs: this.puffs,
    });
  }
}
