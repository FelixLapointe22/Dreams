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
  for (const used of [tilted, pressing]) {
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
    puppet.pollPause(readGamepads());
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
    puppet.pollPause([pad]);
    puppet.enterPossession(new PerspectiveCamera());
    puppet.pollPause([pad]);
    assert.equal(toggles, 0); // Held since before the game.
    for (const expected of [1, 2]) {
      pause.pressed = false;
      puppet.pollPause([pad]);
      pause.pressed = true;
      puppet.pollPause([pad]);
      puppet.pollPause([pad]);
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
    const step = () => puppet.update(1 / 60, () => 10, camera);
    puppet.enterPossession(camera);
    step();
    assert.deepEqual([jumps, exits], [0, 0]);
    pad.buttons = [{ pressed: false }, { pressed: false }];
    step();
    puppet.paused = true;
    pad.buttons = [{ pressed: true }, { pressed: true }];
    puppet.pollPause([pad]);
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
