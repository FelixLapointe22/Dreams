import { MathUtils, type Vector3Like } from 'three';

const PI = Math.PI;
export const HIP_OFFSET = .053;

function foot() {
  return { side: 0, forward: 0, lift: 0, yaw: 0, pitch: 0, planted: false, toeOff: false };
}

/** Driven by fixed physics ticks, not by how often the iPad draws a frame.
 * Foot offsets are local to the hips. A moving platform carries the whole
 * pose without taking a step or making a footstep sound. */
export class PuppetMotion {
  readonly position: Vector3Like;
  readonly feet = [foot(), foot()];
  yaw = 0;
  walkPhase = 0;
  stride = 0;
  turn = 0;
  air = 0;
  landing = 0;
  rise = 0;
  clock = 0;
  private still = 0;

  constructor(position: Vector3Like) { this.position = position; }

  reset(yaw: number): void {
    this.yaw = yaw;
    this.air = 1;
    this.still = 0;
    this.walkPhase = this.stride = this.turn = this.landing = this.rise = this.clock = 0;
    for (const f of this.feet) Object.assign(f, foot());
  }

  advance(dt: number, yaw: number, dx: number, dz: number, grounded: boolean, vy: number): boolean {
    const angle = yaw - this.yaw;
    this.yaw = yaw;
    this.clock += dt;
    this.air = MathUtils.damp(this.air, grounded ? 0 : 1, 24, dt);
    this.rise = MathUtils.clamp(vy / 6, -1, 1);
    this.landing *= Math.exp(-13 * dt);
    const distance = grounded ? Math.hypot(dx, dz) : 0;
    const pivot = grounded ? Math.abs(angle) * .085 : 0;
    const speed = distance / dt;
    const travel = Math.max(distance, pivot);
    const moving = travel > dt * .025;
    this.still = moving ? 0 : this.still + dt;
    this.turn = MathUtils.damp(this.turn, MathUtils.clamp(angle / (dt * 12), -1, 1), 19, dt);
    this.stride = MathUtils.damp(this.stride, moving ? Math.min(1, .16 + speed * .21) : 0, 21, dt);

    // At walking speed each foot supports one half-cycle. At running speed
    // the same short legs need a flight phase between shorter contacts.
    const length = Math.min(.96, .13 + speed * .13);
    const reach = Math.min(.108, length * .5);
    const contact = PI * reach / length;
    if (moving) this.walkPhase += PI * travel / length;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const across = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    const along = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    let step = false;
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i];
      const sign = i ? 1 : -1;
      const phase = (this.walkPhase + i * PI + PI) % (2 * PI) - PI;
      if (Math.abs(phase) > contact || !moving) f.toeOff = false;
      let stance = moving && Math.abs(phase) <= contact && !f.toeOff;
      if (stance && f.planted) {
        // Invert only the travel relative to the supporting surface. Keep
        // both the position and the heading of the sole until toe-off.
        const x = sign * HIP_OFFSET + f.side;
        const side = cos * x - sin * f.forward - across - sign * HIP_OFFSET;
        const forward = sin * x + cos * f.forward - along;
        if (Math.hypot(forward, side) < .143 && Math.abs(f.yaw - angle) < 1.35) {
          f.side = side;
          f.forward = forward;
          f.yaw -= angle;
          continue;
        }
        // A sharp pivot may exhaust the leg's reach before the nominal
        // contact ends. Release it once instead of snapping to a new anchor.
        f.toeOff = true;
        stance = false;
      }
      if (!moving) {
        if (grounded && f.planted && this.still < .085) continue;
        const settle = Math.exp(-25 * dt);
        const closing = Math.min(1, Math.hypot(f.forward, f.side) / .09);
        f.forward *= settle;
        f.side *= settle;
        f.yaw *= settle;
        f.pitch *= settle;
        f.lift = Math.max(f.lift * settle, grounded ? .026 * closing * closing : 0);
        f.planted = false;
        continue;
      }
      const push = distance / travel;
      const swing = ((phase < 0 ? phase + 2 * PI : phase) - contact) / (2 * PI - 2 * contact);
      const lift = f.toeOff ? .5 : stance ? 0 : Math.sin(PI * swing);
      const wave = stance ? -phase / contact : -Math.cos(PI * swing);
      const settle = stance ? 0 : Math.exp(-32 * dt) * (1 - MathUtils.smoothstep(swing, .1, .55));
      f.forward = f.forward * settle + push * reach * wave * (1 - settle);
      f.side *= settle;
      f.yaw *= settle;
      f.lift = lift * lift * (.036 + .053 * Math.min(1, speed / 4.2));
      f.pitch = lift * (.08 - .45 * wave) * push;
      if (stance && !f.planted && distance > dt * .15) step = true;
      f.planted = stance;
    }
    return step;
  }
}
