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

test('a page that may not read gamepads keeps running', () => {
  withPads(() => { throw new Error('SecurityError'); }, () => {
    assert.deepEqual(readGamepads(), []);
    const puppet = new PuppetController();
    puppet.enterPossession(new PerspectiveCamera());
    puppet.pollPause();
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
    puppet.pollPause();
    puppet.enterPossession(new PerspectiveCamera());
    puppet.pollPause();
    assert.equal(toggles, 0); // Held since before the game.
    for (const expected of [1, 2]) {
      pause.pressed = false;
      puppet.pollPause();
      pause.pressed = true;
      puppet.pollPause();
      puppet.pollPause();
      assert.equal(toggles, expected);
    }
    assert.equal(puppet.paused, false);
  });
});
