import * as THREE from 'three';
import { JOINTS, ANKLE, FOREARM, HIP, SHIN, THIGH, UPPER_ARM } from './puppetModel.ts';

import { HIP_OFFSET, type PuppetMotion } from '../puppetMotion.ts';

/** The controller owns the collision capsule. A separate set of rigid
 * transforms animates the carved pieces without stretching their shape. */
export class PuppetRig {
  readonly bones = JOINTS.map(() => new THREE.Matrix4());
  private readonly base = new THREE.Matrix4();
  private readonly local = new THREE.Matrix4();
  private readonly rotation = new THREE.Euler();
  private readonly ankle = new THREE.Vector3();

  private attach(i: number, parent: THREE.Matrix4, x: number, y: number, z: number,
    pitch = 0, yaw = 0, roll = 0, order: THREE.EulerOrder = 'XYZ'): void {
    this.local.makeRotationFromEuler(this.rotation.set(pitch, yaw, roll, order)).setPosition(x, y, z);
    this.bones[i].multiplyMatrices(parent, this.local);
  }

  pose(motion: PuppetMotion, preview?: THREE.Vector3Like): void {
    const at = preview ?? motion.position;
    const phase = preview ? 0 : motion.walkPhase;
    const air = preview ? 0 : motion.air;
    const land = preview ? 0 : motion.landing;
    const gait = preview ? 0 : motion.stride * (1 - air);
    const rise = preview ? 0 : motion.rise;
    const breath = preview ? 0 : .5 * Math.sin(motion.clock * 2.5) + .5 * Math.sin(motion.clock * 2.1);
    const swing = Math.sin(phase) * gait;
    const turn = preview ? 0 : motion.turn;
    const bob = gait * (.004 - .018 * Math.cos(2 * phase));
    let hip = HIP + bob - .045 * land - .012 * air;
    // Keep a little flex in the knee even at maximum reach. Both soles
    // share the same pelvis, including the ankle locked during a turn.
    if (!preview) for (const foot of motion.feet) {
      const reach = (THIGH + SHIN - .001) ** 2 - foot.side ** 2 - foot.forward ** 2;
      hip = Math.min(hip, ANKLE + foot.lift + Math.sqrt(Math.max(0, reach)));
    }
    this.base.makeRotationY(preview ? 0 : motion.yaw).setPosition(at.x, at.y, at.z);
    const lean = .14 * gait + land * .25 + air * (.10 - rise * .08);
    this.attach(0, this.base, .009 * Math.cos(phase) * gait, hip, 0, 0, -.095 * swing - .085 * turn, .035 * swing);
    this.attach(1, this.bones[0], 0, .126 + .0018 * breath, 0, lean + .013 * breath, .225 * swing + .24 * turn, -.07 * swing - .14 * turn * gait);
    this.attach(2, this.bones[1], 0, .199, -.002, -.6 * lean - .12 * rise * air, -.075 * swing + .3 * turn, .025 * swing + .05 * turn * gait);

    for (let side = 0; side < 2; side++) {
      const sign = side ? 1 : -1;
      const i = 3 + side * 6;
      const arm = sign * swing * .69 - air * (.38 + .62 * rise) + .24 * land;
      this.attach(i, this.bones[1], sign * .109, .122, 0,
        arm + .024 * breath, 0, sign * (.155 + .13 * gait + .82 * air + .13 * land));
      this.attach(i + 1, this.bones[i], 0, -UPPER_ARM, 0, -.075 - .46 * gait - .22 * air, 0, -sign * .08);
      this.attach(i + 2, this.bones[i + 1], 0, -FOREARM, 0, -.04 - .18 * gait, 0, -sign * .26);

      const foot = preview ? undefined : motion.feet[side];
      const forward = (foot?.forward ?? 0) * (1 - air) + air * (sign * .087 + .012);
      const lateral = (foot?.side ?? 0) * (1 - air);
      const height = hip - ANKLE - (foot?.lift ?? 0) * (1 - air) - air * (.049 + sign * .017);
      const down = Math.hypot(height, lateral);
      const distance = Math.min(THIGH + SHIN, Math.hypot(forward, down));
      const knee = Math.acos(THREE.MathUtils.clamp((distance * distance - THIGH * THIGH - SHIN * SHIN) /
        (2 * THIGH * SHIN), -1, 1));
      const thigh = Math.atan2(-forward, down) - Math.atan2(SHIN * Math.sin(knee), THIGH + SHIN * Math.cos(knee));
      this.attach(i + 3, this.base, sign * HIP_OFFSET, hip, 0, thigh, 0, Math.atan2(lateral, height), 'ZXY');
      this.attach(i + 4, this.bones[i + 3], 0, -THIGH, 0, knee);
      this.ankle.set(0, -SHIN, 0).applyMatrix4(this.bones[i + 4]);
      const heading = (preview ? 0 : motion.yaw) + sign * .07 + (foot?.yaw ?? 0) * (1 - air);
      const pitch = .22 * air + (foot?.pitch ?? 0) * (1 - air);
      this.bones[i + 5].makeRotationFromEuler(this.rotation.set(pitch, heading, 0, 'YXZ')).setPosition(this.ankle);
    }
  }
}
