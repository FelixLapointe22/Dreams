import { workbench } from './fixtures/workbench.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { AssemblySystem } from '../src/editor/assemblySystem.ts';
import { PuppetController } from '../src/editor/puppetController.ts';
import { parseScene } from '../src/io/sceneFile.ts';
import { TICK } from '../src/logic/logicEngine.ts';
import { compilePrimitive } from '../src/sdf/field.ts';
import { SdfSurface } from '../src/sdf/surface.ts';
import { Field, SPLAT_STRIDE } from '../src/splats/layout.ts';

test('ornaments follow the moving lift, keep its collider and leave existing plain pads unchanged', () => {
  const assembly = new AssemblySystem();
  const lift = workbench.clones.find(c => c.id === 'lift');
  const { decorated, ...plain } = lift;
  assert.equal(decorated, true);
  const base = assembly.splatCost(lift.blueprintId);
  const count = assembly.splatCost(lift.blueprintId, true);
  assert.ok(count > base);
  const pack = () => {
    const expected = assembly.totalSplatCost();
    const output = new Float32Array(expected * SPLAT_STRIDE);
    assert.equal(assembly.writeCloneSplatsToBuffer(output, 0, expected, null), expected);
    return output;
  };
  assembly.setClones([plain]);
  const original = pack();
  const distance = assembly.evaluateClonesDistance(...plain.position);
  assembly.setClones([lift]);
  assert.equal(assembly.evaluateClonesDistance(...lift.position), distance);
  const still = pack();
  assert.equal(still.length, count * SPLAT_STRIDE);
  assert.deepEqual(still.subarray(0, base * SPLAT_STRIDE), original);
  const [x, y, z] = lift.position;
  const targets = new Map([[lift.id, { ...lift, position: [x, y + 1, z] }]]);
  assembly.setMotionTargets(targets);
  assembly.advanceMotion(targets, 1);
  const moved = pack();
  for (let i = base * SPLAT_STRIDE + Field.y; i < moved.length; i += SPLAT_STRIDE) {
    assert.ok(Math.abs(moved[i] - still[i] - 1) < 1e-6);
  }
  assembly.setMotionTargets();
  assert.deepEqual(pack(), still);
});

test('ornaments are optional in saved scenes and require a boolean value', () => {
  const preset = { ...workbench, version: 4 };
  const scene = parseScene(JSON.stringify(preset));
  assert.deepEqual(scene.clones, workbench.clones);
  const broken = { ...preset, clones: [{ ...workbench.clones[0], decorated: 'false' }] };
  assert.throws(() => parseScene(JSON.stringify(broken)), /clone/);
});

for (const side of [-1, 1]) {
  const preset = {
    spawnPoint: [0, .56, 0],
    sculptEdits: workbench.sculptEdits.slice(0, 3),
    clones: [0, 1, 2].map(i => ({
      ...workbench.clones.find(c => c.id === 'lift'), id: 'pad-' + i,
      position: [side * (i % 2 ? -1 : 1), .7 + .25 * i, -3.5 - 1.8 * i],
    })),
  };
  test('staggered pads on side ' + side + ' can be traversed in order with one jump per platform', () => {
    const camera = new PerspectiveCamera();
    const assembly = new AssemblySystem();
    assembly.setClones(preset.clones);
    const terrain = new SdfSurface(preset.sculptEdits.map(compilePrimitive));
    const distance = (x, y, z) => Math.min(terrain.contactDistance(x, y, z), assembly.contactDistance(x, y, z));
    const player = new PuppetController();
    player.setSpawnPoint(...preset.spawnPoint);
    player.enterPossession(camera);
    player.camYaw = 0;
    const advance = () => player.update(TICK, distance, camera);
    for (let i = 0; i < 60; i++) advance();
    assert.ok(player.isGrounded);

    function reach(x, z) {
      for (let i = 0; i < 68; i++) {
        player.stick.set(x - player.position.x, player.position.z - z).multiplyScalar(1.8).clampLength(0, 1);
        advance();
      }
      player.stick.set(0, 0);
      for (let i = 0; i < 12; i++) advance();
      assert.ok(player.isGrounded);
      assert.ok(Math.hypot(player.position.x - x, player.position.z - z) < 0.5);
    }
    reach(0, -1.4);
    const pads = preset.clones.filter(c => c.blueprintId === 'floating-pad');
    assert.ok(pads.length > 0);
    for (const pad of pads) {
      const [x, y, z] = pad.position;
      player.triggerJump();
      reach(x, z);
      assert.ok(player.position.y > y && player.position.y < y + 0.56, pad.id);
    }
  });
}
