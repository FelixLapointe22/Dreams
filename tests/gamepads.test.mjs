import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera } from 'three';
import { playPad, readGamepads, standardPad } from '../src/editor/gamepads.ts';
import { PuppetController } from '../src/editor/puppetController.ts';

function withPads(read, run) {
  const previous = Object.getOwnPropertyDescriptor(navigator, 'getGamepads');
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: read });
  try { run(); } finally {
    if (previous) Object.defineProperty(navigator, 'getGamepads', previous);
    else delete navigator.getGamepads;
  }
}

test('a standard controller wins in any slot, and only the game accepts another layout', () => {
  const remote = { mapping: '', axes: [0, 0], buttons: [] };
  const lost = { mapping: 'standard', connected: false, axes: [], buttons: [] };
  const pad = { mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: [] };
  assert.equal(playPad([remote, null, lost, pad]), pad);
  assert.equal(standardPad([remote, null, lost, pad]), pad);
  assert.equal(playPad([null, remote]), remote);
  assert.equal(standardPad([null, remote]), undefined);
  assert.equal(playPad([null, lost]), undefined);
});

test('with several standard controllers, the one in use leads and an idle first slot does not block it', () => {
  const idle = { mapping: 'standard', axes: [.05, 0, 0, 0], buttons: [{ pressed: false }] };
  const tilted = { mapping: 'standard', axes: [0, 0, .6, 0], buttons: [] };
  const pressing = { mapping: 'standard', axes: [0, 0, 0, 0], buttons: [{ pressed: false }, { pressed: true }] };
  const trigger = { ...idle, buttons: Object.assign([], { 7: { pressed: false, value: .25 } }) };
  for (const used of [tilted, pressing, trigger]) {
    assert.equal(playPad([idle, used]), used);
    assert.equal(standardPad([idle, null, used]), used);
  }
  assert.equal(playPad([idle, { ...idle }]), idle);
});

test('a page that may not read gamepads keeps running', () => {
  withPads(() => { throw new Error('SecurityError'); }, () => {
    assert.deepEqual(readGamepads(), []);
    const puppet = new PuppetController();
    puppet.enterPossession(new PerspectiveCamera());
    puppet.pollGamepad(readGamepads());
    puppet.update(1 / 60, () => 10, new PerspectiveCamera());
  });
});

test('the pause button toggles once per press, also while paused, and never outside the game', () => {
  const pause = { pressed: true };
  const pad = { mapping: 'standard', axes: [0, 0, 0, 0], buttons: Object.assign([], { 9: pause }) };
  withPads(() => [pad], () => {
    const puppet = new PuppetController();
    let toggles = 0;
    puppet.onPauseToggle = () => { toggles++; puppet.paused = !puppet.paused; };
    puppet.pollGamepad([pad]);
    puppet.enterPossession(new PerspectiveCamera());
    puppet.pollGamepad([pad]);
    assert.equal(toggles, 0); // Held since before the game.
    for (const expected of [1, 2]) {
      pause.pressed = false;
      puppet.pollGamepad([pad]);
      pause.pressed = true;
      puppet.pollGamepad([pad]);
      puppet.pollGamepad([pad]);
      assert.equal(toggles, expected);
    }
    assert.equal(puppet.paused, false);
  });
});

test('jump and exit pressed in a pause or before the game are not replayed', () => {
  const pad = { mapping: 'standard', axes: [0, 0, 0, 0], buttons: [{ pressed: true }, { pressed: true }] };
  const camera = new PerspectiveCamera();
  withPads(() => [pad], () => {
    const puppet = new PuppetController();
    let jumps = 0, exits = 0;
    puppet.onSound = sound => { if (sound === 'jump') jumps++; };
    puppet.onUnpossess(() => exits++);
    const step = () => {
      puppet.pollGamepad(readGamepads());
      puppet.update(1 / 60, () => 10, camera);
    };
    puppet.enterPossession(camera);
    step();
    assert.deepEqual([jumps, exits], [0, 0]);
    pad.buttons = [{ pressed: false }, { pressed: false }];
    step();
    puppet.paused = true;
    pad.buttons = [{ pressed: true }, { pressed: true }];
    puppet.pollGamepad([pad]);
    puppet.paused = false;
    step();
    assert.deepEqual([jumps, exits], [0, 0]);
    pad.buttons = [{ pressed: false }, { pressed: false }];
    step();
    pad.buttons = [{ pressed: true }, { pressed: true }];
    step();
    assert.deepEqual([jumps, exits], [1, 1]);
  });
});

test('a brief jump between physics ticks counts once, without polling a second controller state', () => {
  const puppet = new PuppetController();
  const camera = new PerspectiveCamera();
  const pad = { mapping: 'standard', axes: [0, 0, 0, 0], buttons: [{ pressed: false }] };
  let reads = 0, jumps = 0;
  puppet.onSound = sound => { if (sound === 'jump') jumps++; };
  puppet.enterPossession(camera);
  puppet.isGrounded = true;
  withPads(() => { reads++; return [pad]; }, () => {
    for (const pressed of [false, true, false]) {
      pad.buttons[0].pressed = pressed;
      puppet.pollGamepad(readGamepads());
    }
    for (let i = 0; i < 4; i++) puppet.update(1 / 60, () => 10, camera);
    assert.equal(reads, 3);
    assert.equal(jumps, 1);
    assert.ok(puppet.velocity.y > 0);
  });
});

test('sticks held through entry, a pause or reconnection do not move the puppet or rotate its camera', () => {
  const puppet = new PuppetController();
  const camera = new PerspectiveCamera();
  const pad = { mapping: 'standard', axes: [0, -1, 1, 0], buttons: [{ pressed: false }, { pressed: false }] };
  const floor = (_x, y) => y;
  const tick = () => { puppet.pollGamepad([pad]); puppet.update(1 / 60, floor, camera); };
  let exits = 0, jumps = 0;
  puppet.onUnpossess(() => exits++);
  puppet.onSound = sound => { if (sound === 'jump') jumps++; };
  puppet.enterPossession(camera);
  puppet.position.y = 0;
  puppet.isGrounded = true;
  for (const transition of ['enter', 'pause', 'reconnect']) {
    if (transition === 'pause') {
      puppet.releaseInput();
      puppet.paused = true;
      tick();
      puppet.releaseInput();
      puppet.paused = false;
    }
    if (transition === 'reconnect') {
      puppet.pollGamepad([]);
      pad.buttons[0].pressed = pad.buttons[1].pressed = true;
    }
    const point = puppet.position.clone();
    const yaw = puppet.camYaw;
    for (let i = 0; i < 60; i++) tick();
    assert.equal(puppet.position.x, point.x);
    assert.equal(puppet.position.z, point.z);
    assert.equal(puppet.camYaw, yaw);
    assert.deepEqual([jumps, exits], [0, 0]);
    pad.axes = [.08, -.09, .1, .12];
    pad.buttons[0].pressed = pad.buttons[1].pressed = false;
    tick();
    assert.equal(puppet.camYaw, yaw);
    pad.axes = [0, -1, 1, 0];
    for (let i = 0; i < 10; i++) tick();
    assert.ok(puppet.position.distanceTo(point) > .1);
    assert.notEqual(puppet.camYaw, yaw);
  }
});

test('unplugging a standard controller cannot hand motion or exit to a resting accessory', () => {
  const puppet = new PuppetController();
  const camera = new PerspectiveCamera();
  const controller = { mapping: 'standard', axes: [0, 0, 0, 0], buttons: [] };
  // An unrecognised layout can expose a resting trigger as a non-zero axis.
  const remote = { mapping: '', axes: [0, -1, -1, 0], buttons: [{ pressed: false }, { pressed: true }] };
  const floor = (_x, y) => y;
  let exits = 0;
  puppet.onUnpossess(() => exits++);
  puppet.enterPossession(camera);
  puppet.position.y = 0;
  puppet.isGrounded = true;
  const point = puppet.position.clone(), yaw = puppet.camYaw;
  puppet.pollGamepad([remote, controller]);
  for (let i = 0; i < 30; i++) {
    puppet.pollGamepad([remote, null]);
    puppet.update(1 / 60, floor, camera);
  }
  assert.equal(exits, 0);
  assert.equal(puppet.camYaw, yaw);
  assert.ok(puppet.position.distanceTo(point) < 1e-6);
  remote.axes = [0, 0, 0, 0];
  remote.buttons[1].pressed = false;
  puppet.pollGamepad([remote]);
  remote.axes[1] = -1;
  puppet.pollGamepad([remote]);
  puppet.update(1 / 60, floor, camera);
  assert.ok(puppet.position.distanceTo(point) > .001);
});
