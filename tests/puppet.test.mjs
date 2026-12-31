import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { puppetModel, ANKLE, JOINTS, THIGH, SHIN } from '../src/editor/viewport/puppetModel.ts';
import { PuppetRig } from '../src/editor/viewport/puppetRig.ts';
import { WoodenPuppet } from '../src/editor/viewport/woodenPuppet.ts';
import { createFinishLighting } from '../src/splats/splatRenderer.ts';
import { PuppetController } from '../src/editor/puppetController.ts';
import { writePuppetSplats } from '../src/splats/puppetSplats.ts';
import { AVATAR_SPLATS, SPLAT_STRIDE } from '../src/types.ts';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' ≠ ' + b);
const slot = (data, i) => data.subarray(i * SPLAT_STRIDE, (i + 1) * SPLAT_STRIDE);
const capacity = AVATAR_SPLATS;

test('edit mode draws a twelve-point ring at the spawn point and restores it on exit', () => {
  const puppet = new PuppetController();
  puppet.setSpawnPoint(2, 1, -4);
  const ring = new Float32Array(capacity * SPLAT_STRIDE);
  assert.equal(puppet.writePuppetSplatsToBuffer(ring, 0, capacity), 12);
  for (let i = 0; i < 12; i++) {
    const splat = slot(ring, i);
    close(Math.hypot(splat[0] - 2, splat[2] + 4), 0.28);
    close(splat[1], 1.04);
    close(splat[11], i / 12);
    assert.equal(splat[20], 5);
  }

  puppet.enterPossession(new PerspectiveCamera());
  const active = new Float32Array(ring.length);
  assert.equal(puppet.writePuppetSplatsToBuffer(active, 0, capacity), 10);
  close(slot(active, 0)[1], 1 + .55 + .2);
  assert.equal(puppet.motion.position, puppet.position);

  puppet.position.set(12, 10, 0);
  puppet.exitPossession();
  active.fill(0);
  assert.equal(puppet.writePuppetSplatsToBuffer(active, 0, capacity), 12);
  assert.deepEqual(active, ring);
});

test('the placement preview draws the puppet on its ring without moving the live character', () => {
  const puppet = new PuppetController();
  puppet.setSpawnPoint(2, 1, -4);
  const points = new Float32Array(capacity * SPLAT_STRIDE);
  const preview = { x: -4, y: 3, z: -1 };
  assert.equal(puppet.writePuppetSplatsToBuffer(points, 0, capacity, preview), 12);
  close(slot(points, 0)[1], preview.y + .04);
  const lighting = createFinishLighting();
  const body = new WoodenPuppet(lighting);
  body.sync(puppet.motion, preview);
  assert.ok(body.root.visible);
  assert.equal(body.root.children.length, 1);
  close(lighting.uPlayer.value.x, preview.x);
  close(lighting.uPlayer.value.z, preview.z);
  close(lighting.uLeftFoot.value.y, preview.y);
  body.sync(undefined);
  assert.equal(body.root.visible, false);
  assert.equal(lighting.uPlayer.value.w, 0);
  body.dispose();
  assert.deepEqual(puppet.spawnPoint.toArray(), [2, 1, -4]);
  assert.ok(puppet.position.equals(puppet.spawnPoint));
  assert.equal(puppet.writePuppetSplatsToBuffer(points, 0, capacity), 12);
});

test('a platform below the original void threshold can be a start and still supports respawn', () => {
  const puppet = new PuppetController();
  const camera = new PerspectiveCamera();
  puppet.setSpawnPoint(8, -12, 1);
  puppet.enterPossession(camera);
  const ground = (x, y) => y + 12;
  for (let i = 0; i < 60; i++) puppet.update(1 / 60, ground, camera);
  assert.ok(puppet.isGrounded);
  assert.ok(Math.abs(puppet.position.y + 12) < .05);
  puppet.position.set(0, -21, 0);
  puppet.update(1 / 60, () => 50, camera);
  assert.deepEqual(puppet.position.toArray(), [8, -11.45, 1]);
});

test('a static effect state produces repeatable fading particles without consuming scene slots', () => {
  const pose = {
    isPossessed: true, spawnPoint: { x: 0, y: 2, z: 3 },
    puffs: [{ x: -2, y: 1, z: 0, life: 0.5, color: [0.5, 1, 0.25] }],
  };
  const original = structuredClone(pose);
  const output = new Float32Array(capacity * SPLAT_STRIDE);
  assert.equal(writePuppetSplats(output, 0, capacity, pose), 1);
  assert.deepEqual([...slot(output, 0).slice(0, 3)], [-2, 1, 0]);
  assert.deepEqual([...slot(output, 0).slice(12, 15)], [0.5, 1, 0.25]);
  close(slot(output, 0)[3], 0.425);
  assert.deepEqual(pose, original);
  const next = new Float32Array(output.length);
  writePuppetSplats(next, 0, capacity, pose);
  assert.deepEqual(next, output);
});

test('the puppet respects the exclusive end cursor even during an oversized burst', () => {
  const puppet = new PuppetController();
  puppet.enterPossession(new PerspectiveCamera());
  puppet.spawnBurst(0, 2, 1, [0.8, 0.2, 0.3], capacity * 2);
  const start = 3;
  const end = start + capacity;
  const buffer = new Float32Array((end + 1) * SPLAT_STRIDE).fill(-7);
  assert.equal(puppet.writePuppetSplatsToBuffer(buffer, start, start), 0);
  assert.ok(buffer.every(v => v === -7));
  assert.equal(puppet.writePuppetSplatsToBuffer(buffer, start, end), capacity);
  assert.ok(buffer.subarray(0, start * SPLAT_STRIDE).every(v => v === -7));
  assert.ok(slot(buffer, end).every(v => v === -7));
  assert.deepEqual([...slot(buffer, end - 1).slice(0, 3)], [0, 2, 1]);
});

test('the carved pieces keep their length and the planted foot stays on the ground', () => {
  const rig = new PuppetRig();
  const puppet = new PuppetController();
  const pos = name => new Vector3().setFromMatrixPosition(rig.bones[JOINTS.indexOf(name)]);
  for (let i = 0; i < 64; i++) {
    const phase = i * Math.PI / 32;
    for (const air of [0, .5, 1]) {
      rig.pose({ ...puppet.motion, walkPhase: phase, stride: 1, yaw: phase, air, rise: Math.sin(phase) });
      for (const side of ['left', 'right']) {
        close(pos(side + 'Thigh').distanceTo(pos(side + 'Shin')), THIGH);
        close(pos(side + 'Shin').distanceTo(pos(side + 'Foot')), SHIN);
      }
      const lower = Math.min(pos('leftFoot').y, pos('rightFoot').y) - puppet.position.y - ANKLE;
      if (!air) close(lower, 0);
      else assert.ok(lower >= -1e-6);
      for (const matrix of rig.bones) close(matrix.determinant(), 1);
    }
  }
});

test('the wooden figure has one indexed mesh with stable surfaces and UV coordinates', () => {
  const geometry = puppetModel();
  const { position, uv, normal, piece } = geometry.attributes;
  const names = geometry.userData.parts;
  assert.equal(new Set(names).size, names.length);
  assert.ok(names.includes('head') && names.includes('leftHand') && names.includes('rightKnee'));
  assert.ok(geometry.index.count > 1000 && position.count < 20000);
  assert.equal(uv.count, position.count);
  for (const a of [position, normal, uv, piece]) assert.ok(a.array.every(Number.isFinite));
  for (let i = 0; i < piece.count; i++) {
    assert.ok(JOINTS[piece.getX(i)]);
    assert.ok(names[piece.getY(i)]);
  }
  geometry.dispose();
});
