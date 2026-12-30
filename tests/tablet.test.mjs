import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera } from 'three';
import { InteractionSettings } from '../src/editor/interactionSettings.ts';
import { motionSamples, pressureAt, pressureCurve } from '../src/editor/tools/inputSamples.ts';
import { TouchSequence } from '../src/editor/tools/touchSequence.ts';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { PuppetController } from '../src/editor/puppetController.ts';

test('device choices persist separately from the project and reject transient or invalid values', () => {
  const device = new InteractionSettings();
  assert.equal(device.profile, 'classic');
  assert.equal(device.fingerMode, 'draw');
  device.hasPen = true;
  assert.equal(device.profile, 'classic');
  device.chooseProfile('tablet');
  assert.equal(device.fingerMode, 'view');
  device.paletteFolded = device.constantRadius = true;
  device.sensitivity = 1.45;
  device.touchProfile = 'draw';
  const other = new InteractionSettings();
  other.restore(device.preferences());
  assert.equal(other.profile, 'tablet');
  assert.equal(other.fingerMode, 'draw');
  assert.equal(other.hasPen, false);
  assert.equal(other.sensitivity, 1.45);
  assert.equal(other.paletteFolded, true);
  assert.equal(other.constantRadius, true);
  other.restore('broken');
  other.restore('{"sensitivity":99,"hasPen":true,"touchProfile":"random","profile":false,"paletteFolded":"no"}');
  assert.equal(other.preferences(), device.preferences());
  other.chooseProfile('classic');
  assert.equal(other.fingerMode, 'draw');
});

test('an immobile finger, a pinch, two-to-one handoff and interrupted contacts never restart an edit', () => {
  const fingers = new TouchSequence();
  assert.equal(fingers.down(22, 7, 7, true), 'orbit');
  assert.equal(fingers.move(22, 9, 9), 'hold');
  assert.deepEqual(fingers.move(22, 13, 7), { dx: 6, dy: 0 });
  assert.equal(fingers.down(37, 41, 86, false), 'pinch');
  assert.equal(fingers.move(22, 7, 7), 'pinch');
  fingers.up(22, false);
  assert.equal(fingers.move(37, 43, 87), 'hold');
  assert.deepEqual(fingers.move(37, 47, 85), { dx: 6, dy: -1 });
  assert.equal(fingers.down(38, 100, 70, true), 'pinch');
  assert.equal(fingers.down(39, 81, 42, true), 'hold');
  fingers.up(38, false);
  assert.equal(fingers.move(37, 83, 7), 'hold');
  fingers.up(39, false);
  assert.equal(fingers.move(37, 13, 7), 'hold');
  fingers.up(37, false);
  assert.equal(fingers.navigating, false);
  assert.equal(fingers.down(77, 100, 72, false), 'tool');
  fingers.down(78, 120, 90, false);
  fingers.up(78, true);
  assert.equal(fingers.move(77, 111, 74), 'hold');
  fingers.clear();
  assert.equal(fingers.move(77, 13, 7), 'hold');
  assert.equal(fingers.down(3, 4, 6, false), 'tool');
});

test('Pencil sensitivity is sampled once, retains last pressure at lift and never alters mouse or touch', () => {
  const device = new InteractionSettings();
  const neutral = pressureCurve(device, 'pen');
  assert.equal(pressureAt(.5, neutral), .5);
  assert.equal(pressureAt(.02, neutral), .15);
  device.sensitivity = 2;
  assert.equal(pressureAt(.25, pressureCurve(device, 'pen')), .5);
  assert.equal(pressureAt(.25, neutral), .25);
  assert.equal(pressureAt(0, neutral, .23), .23);
  assert.equal(pressureAt(0, neutral), 1);
  for (const kind of ['touch', 'mouse', '']) assert.equal(pressureAt(.3, pressureCurve(device, kind)), 1);
  device.constantRadius = true;
  assert.equal(pressureAt(.3, pressureCurve(device, 'pen')), 1);
});

test('coalescing preserves measured bends, avoids duplicate tips and appends a missing endpoint', () => {
  const a = { clientX: 12, clientY: 6, pressure: .37 };
  const b = { clientX: 21, clientY: 9, pressure: .41 };
  const end = { ...b, getCoalescedEvents: () => [a, b] };
  assert.deepEqual(motionSamples(a), [a]);
  assert.deepEqual(motionSamples(end), [a, b]);
  end.pressure = .72;
  assert.deepEqual(motionSamples(end), [a, b, end]);
  end.getCoalescedEvents = () => [];
  assert.deepEqual(motionSamples(end), [end]);
});

test('saved marker follows history and survives cancelled gestures, full history and forked edits', () => {
  const scene = new SceneProject();
  const logic = { graph: { gadgets: [], wires: [] }, selectedId: null, load() {}, select() {} };
  scene.load({ id: 'test', name: 'Test', description: '', sculptureDetail: 1, sculptEdits: [], paintStrokes: [] });
  scene.markSaved(logic);
  for (let i = 1; i <= 40; i++) scene.setSpawnPoint([i, 1, 0], logic);
  scene.markSaved(logic);
  assert.equal(scene.dirty, false);
  assert.ok(scene.stepHistory('undo', logic));
  scene.beginGesture();
  scene.checkpoint(logic);
  scene.spawnPoint[0] = -15;
  scene.endGesture('cancel', logic);
  assert.equal(scene.dirty, true);
  assert.ok(scene.stepHistory('redo', logic));
  assert.equal(scene.dirty, false);
  for (let i = 0; i < 40; i++) assert.ok(scene.stepHistory('undo', logic));
  assert.equal(scene.stepHistory('undo', logic), false);
  for (let i = 0; i < 39; i++) assert.ok(scene.stepHistory('redo', logic));
  scene.setSpawnPoint([99, 1, 0], logic);
  assert.equal(scene.dirty, true);
  assert.equal(scene.stepHistory('redo', logic), false);
  scene.markSaved(logic);
  scene.forgetSavedCopy();
  assert.equal(scene.dirty, true);
});

test('touch and gamepad jump share one edge per step, camera distance is bounded and exit clears inputs', () => {
  const puppet = new PuppetController();
  const camera = new PerspectiveCamera();
  let jumps = 0;
  puppet.onSound = sound => { if (sound === 'jump') jumps++; };
  puppet.enterPossession(camera);
  puppet.isGrounded = true;
  puppet.stick.set(1, 0);
  puppet.running = true;
  for (let i = 0; i < 35; i++) puppet.handleWheel(-1);
  assert.equal(puppet.camDistance, 2);
  for (let i = 0; i < 35; i++) puppet.handleWheel(1);
  assert.equal(puppet.camDistance, 11);
  const previous = Object.getOwnPropertyDescriptor(navigator, 'getGamepads');
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [{ axes: [1, 0], buttons: [{ pressed: true }] }] });
  try {
    puppet.triggerJump();
    puppet.update(1 / 60, () => 10, camera);
    assert.equal(jumps, 1);
    puppet.triggerJump();
    puppet.update(1 / 60, () => 10, camera);
    assert.equal(jumps, 2);
    for (let i = 0; i < 25; i++) puppet.update(1 / 60, () => 10, camera);
    assert.equal(jumps, 2);
    assert.ok(Math.hypot(puppet.velocity.x, puppet.velocity.z) <= 6.40001);
  } finally {
    if (previous) Object.defineProperty(navigator, 'getGamepads', previous);
    else delete navigator.getGamepads;
    puppet.exitPossession();
  }
  assert.equal(puppet.stick.length(), 0);
  assert.equal(puppet.running, false);
});
