import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { LogicClock, TICK } from '../src/logic/logicEngine.ts';
import { SCENE_PRESETS } from '../src/editor/presets.ts';
import { AssemblySystem } from '../src/editor/assemblySystem.ts';
import { PuppetController } from '../src/editor/puppetController.ts';
import { PuppetRig } from '../src/editor/viewport/puppetRig.ts';
import { SdfSurface } from '../src/sdf/surface.ts';
import { compilePrimitive } from '../src/sdf/field.ts';

function start(distance, spawn = [0, 0, 0]) {
  const player = new PuppetController();
  const camera = new PerspectiveCamera();
  camera.position.set(0, 2, 7);
  player.setSpawnPoint(...spawn);
  player.enterPossession(camera);
  player.camYaw = 0;
  const tick = (count = 1) => {
    for (let i = 0; i < count; i++) player.update(TICK, distance, camera);
  };
  tick(60);
  return { player, tick, pos: player.position };
}

test('no hands on the stick means no sideways drift in every demo, even on a rounded island', () => {
  const assembly = new AssemblySystem();
  for (const scene of SCENE_PRESETS) {
    const terrain = new SdfSurface(scene.sculptEdits.map(compilePrimitive));
    assembly.setObjects(scene.objects ?? []);
    assembly.setClones(scene.clones);
    const distance = (x, y, z) => Math.min(terrain.contactDistance(x, y, z), assembly.contactDistance(x, y, z));
    const { player, tick, pos } = start(distance, scene.spawnPoint);
    const atRest = pos.clone();
    tick(540);
    assert.ok(player.isGrounded, scene.id);
    assert.equal(pos.x, scene.spawnPoint[0], scene.id);
    assert.equal(pos.z, scene.spawnPoint[2], scene.id);
    assert.ok(atRest.distanceTo(pos) < 1e-5, scene.id);
    assert.equal(player.velocity.length(), 0);
    if (scene.id !== 'horloge-des-marees') continue;

    // The very flat mouldings of the distant towers used to trap the
    // head or the torso in empty air above the flat mosaic.
    assert.ok(Math.abs(pos.y - .232) < .003);
    for (let i = 0; i < 16; i++) {
      player.respawn();
      tick(60);
      const a = i * Math.PI / 8;
      player.yaw = player.motion.yaw = a;
      player.stick.set(Math.sin(a), -Math.cos(a));
      tick(26);
      player.stick.set(0, 0);
      tick(36);
      assert.ok(player.isGrounded, 'floor ' + i);
      const y = pos.y;
      player.triggerJump();
      tick(14);
      assert.ok(pos.y - y > .75, 'jump ' + i);
    }
  }
});

test('braking, planted turns and stride length follow real motion at 30, 60 and 120 frames/s', () => {
  const run = rate => {
    const { player, pos, tick } = start((x, y) => y);
    const clock = new LogicClock(), rig = new PuppetRig();
    const feet = [null, null];
    let contacts = 0;
    for (const [x, y] of [[0, 1], [0, -1], [1, 0], [-1, 0], [0, .25], [0, 0]]) {
      const entry = pos.clone();
      player.stick.set(x, y);
      for (let frame = 0; frame < rate / 2; frame++) {
        clock.advance(1 / rate, () => {
          const yaw = player.yaw;
          tick();
          assert.ok(Math.abs(player.yaw - yaw) < .24);
          rig.pose(player.motion);
          for (const side of [0, 1]) {
            const shoe = new Vector3(0, -.049, .023).applyMatrix4(rig.bones[8 + side * 6]);
            if (!player.motion.feet[side].planted) { feet[side] = null; continue; }
            if (feet[side]) {
              assert.ok(feet[side].distanceTo(shoe) < 1e-5, 'support foot moved');
              contacts++;
            }
            feet[side] = shoe;
          }
        });
      }
      if (y === -1) {
        assert.ok(Math.abs(pos.x - entry.x) < .11);
        assert.ok(pos.z > entry.z + 1);
      }
      if (!x && !y) assert.ok(pos.distanceTo(entry) < 1e-6);
    }
    assert.ok(contacts > 30);
    return [pos.toArray(), player.yaw, player.motion.walkPhase];
  };
  const reference = run(60);
  assert.deepEqual(run(30), reference);
  assert.deepEqual(run(120), reference);
});

test('a low step, a wall or a tap just before landing cannot lock jumping', () => {
  const { player, tick, pos } = start((x, y, z) => Math.min(y, z + 2, Math.max(z + .9, y - .1)));
  player.stick.set(0, 1);
  tick(60);
  assert.ok(player.isGrounded && pos.y > .09 && pos.z < -1.7);
  const contact = pos.clone();
  tick(60);
  assert.ok(pos.distanceTo(contact) < .001);
  assert.ok(player.motion.stride < .001);
  player.triggerJump();
  tick(12);
  assert.ok(pos.y > 1);
  player.triggerJump();
  tick(12);
  assert.ok(pos.y > 1.8);
  for (let i = 0; i < 60 && pos.y > .46; i++) tick();
  assert.ok(!player.isGrounded && player.velocity.y < 0);
  player.triggerJump();
  assert.ok(player.velocity.y < 0, 'no third jump in the air');
  tick(8);
  assert.ok(player.velocity.y > 4 && pos.y > .45, 'the early tap launches once supported');
  tick(60);
  assert.ok(player.isGrounded);
});
