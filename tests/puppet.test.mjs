import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { PuppetController } from '../src/editor/puppetController.ts';
import { writePuppetSplats } from '../src/splats/puppetSplats.ts';
import { MAX_SPLATS, SCENE_SPLATS, SPLAT_STRIDE } from '../src/types.ts';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' ≠ ' + b);
const slot = (data, i) => data.subarray(i * SPLAT_STRIDE, (i + 1) * SPLAT_STRIDE);
const capacity = MAX_SPLATS - SCENE_SPLATS;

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
  assert.equal(puppet.writePuppetSplatsToBuffer(active, 0, capacity), 41);
  close(slot(active, 0)[0], 2 - 0.11);
  close(slot(active, 0)[1], 1 + 0.55 + 0.09 + 0.03);
  close(slot(active, 22)[1], 1 + 0.55 + 0.68 * 1.18 + 0.24);
  close(slot(active, 25)[1], 1 + 0.55 + 0.42);
  close(slot(active, 31)[1], 1 + 0.55 + 0.2);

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
  assert.equal(puppet.writePuppetSplatsToBuffer(points, 0, capacity, preview), 12 + 25);
  close(slot(points, 0)[1], preview.y + .04);
  close(slot(points, 12)[0], preview.x - .11);
  close(slot(points, 12)[2], preview.z);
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

test('a static pose produces repeatable body, scarf and fading particle records', () => {
  const position = { x: 0, y: 2, z: 3 };
  const pose = {
    isPossessed: true, spawnPoint: position, position, yaw: Math.PI / 2, isGrounded: true,
    walkPhase: Math.PI / 2, squashStretch: 1,
    scarfTrail: [{ x: -1, y: 2, z: 1 }],
    puffs: [{ x: -2, y: 1, z: 0, life: 0.5, color: [0.5, 1, 0.25] }],
  };
  const original = structuredClone(pose);
  const output = new Float32Array(capacity * SPLAT_STRIDE);
  assert.equal(writePuppetSplats(output, 0, capacity, pose), 27);
  close(slot(output, 0)[0], 0.14);
  close(slot(output, 1)[0], -0.14);
  assert.deepEqual([...slot(output, 25).slice(0, 3)], [-1, 2, 1]);
  assert.deepEqual([...slot(output, 26).slice(12, 15)], [0.5, 1, 0.25]);
  close(slot(output, 26)[3], 0.425);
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
