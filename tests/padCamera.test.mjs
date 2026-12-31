import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { FreeCamera } from '../src/editor/viewport/freeCamera.ts';
import { PadCamera } from '../src/editor/viewport/padCamera.ts';

const DT = 1 / 60;
const pad = (axes = [0, 0, 0, 0], held = {}, mapping = 'standard') => ({
  mapping, axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: !!held[i], value: held[i] ?? 0 })),
});

function studio() {
  const camera = new PerspectiveCamera();
  camera.position.set(0, 3, 8);
  const controls = new OrbitControls(camera);
  controls.domElement = { clientHeight: 900 };
  controls.minDistance = .8;
  controls.maxDistance = 36;
  controls.update();
  const view = new PadCamera();
  view.update(DT, [pad()], controls);
  const run = (state, frames = 20) => { for (let i = 0; i < frames; i++) view.update(DT, [state], controls); };
  return { camera, controls, view, run };
}

test('the right stick orbits, the left one slides the view and the triggers zoom', () => {
  const { camera, controls, run } = studio();
  const distance = camera.position.length();
  run(pad([0, 0, 1, 0]));
  assert.ok(camera.position.x < -1);
  assert.ok(Math.abs(camera.position.length() - distance) < 1e-6);
  assert.equal(controls.target.length(), 0);
  const height = camera.position.y;
  run(pad([0, 0, 0, 1]));
  assert.ok(camera.position.y > height);
  run(pad(undefined, { 7: 1 }));
  const near = camera.position.length();
  assert.ok(near < distance * .8);
  run(pad(undefined, { 6: 1 }));
  assert.ok(camera.position.length() > near);
  const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
  const offset = camera.position.clone().sub(controls.target);
  run(pad([1, 0, 0, 0]));
  assert.ok(controls.target.dot(right) > .5);
  assert.ok(camera.position.clone().sub(controls.target).distanceTo(offset) < 1e-6);
  const before = controls.target.y;
  run(pad([0, -1, 0, 0]));
  assert.ok(controls.target.y > before);
});

test('stick drift, face buttons, the D-pad and unknown layouts leave the view alone', () => {
  const { camera, run } = studio();
  const before = camera.position.clone();
  run(pad([.09, -.1, .09, .1], { 6: .1 }));
  run(pad(undefined, Object.fromEntries([0, 1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13, 14, 15, 16].map(i => [i, 1]))));
  run(pad([0, 0, -1, -1], {}, ''));
  assert.ok(camera.position.equals(before));
});

test('a stick held through a suspension or a reconnection waits for its return to rest', () => {
  const { camera, controls, view, run } = studio();
  const before = camera.position.clone();
  const held = pad([1, 0, 1, 0], { 7: 1 });
  view.suspend();
  run(held);
  assert.ok(camera.position.equals(before));
  run(pad(), 1);
  view.update(DT, [null], controls);
  run(held);
  assert.ok(camera.position.equals(before));
  run(pad(), 1);
  run(held, 1);
  assert.ok(!camera.position.equals(before));
});

test('free flight uses both sticks and the triggers without moving the orbit pivot', () => {
  const { controls, view } = studio();
  const camera = new PerspectiveCamera();
  const flight = new FreeCamera(camera);
  const step = state => { view.update(DT, [state], controls, flight); flight.update(DT); };
  step(pad());
  step(pad([0, -1, 0, 0]));
  assert.ok(camera.position.z < 0 && !camera.position.x);
  step(pad(undefined, { 7: 1 }));
  assert.ok(camera.position.y > 0);
  step(pad([0, 0, 1, 0]));
  assert.ok(camera.getWorldDirection(new Vector3()).x > 0);
  step(pad([1, 0, 0, 0]));
  const last = camera.position.clone();
  view.update(DT, [], controls, flight);
  flight.update(DT);
  assert.ok(camera.position.equals(last));
  assert.equal(controls.target.length(), 0);
});

test('a worn stick that never centres does not lock the other controls', () => {
  const { camera, controls, view, run } = studio();
  view.suspend();
  run(pad([.3, 0, 0, 0]));
  assert.equal(controls.target.length(), 0);
  const before = camera.position.clone();
  run(pad([.3, 0, 1, 0]));
  assert.ok(!camera.position.equals(before));
  assert.equal(controls.target.length(), 0);
});
