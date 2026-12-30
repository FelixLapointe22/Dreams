import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Ray, Vector3 } from 'three';
import { BLANK_STUDIO } from '../src/catalog/scenes/blankStudio.ts';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { EditorCursor } from '../src/editor/viewport/editorCursor.ts';
import { FreeCamera } from '../src/editor/viewport/freeCamera.ts';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' ≠ ' + b);

test('the nearest solid wins over the terrain even with brush snapping disabled', () => {
  const project = new SceneProject();
  project.load(BLANK_STUDIO);
  project.guides.surfaceSnap = false;
  const cursor = new EditorCursor(project);
  const ray = new Ray(new Vector3(0, 6, 0), new Vector3(0, -1, 0));
  const ground = cursor.solidHit(ray, 10);
  assert.ok(ground.y > 0 && Math.abs(project.sdf.evaluateDistance(...ground.toArray())) < .01);
  const pad = { id: 'pad', blueprintId: 'floating-pad', position: [0, 2, 0],
    rotationY: 0, scale: 1, tintHex: '#444444', tintAmount: 0 };
  project.assembly.setClones([pad]);
  assert.ok(cursor.solidHit(ray, 10).y > 2);
  assert.equal(cursor.solidHit(ray, 1), null);
  project.assembly.setClones([{ ...pad, position: [0, -2, 0] }]);
  assert.ok(cursor.solidHit(ray, 10).equals(ground));
  ray.direction.y = 1;
  assert.equal(cursor.solidHit(ray, 10), null);
});

test('flight follows the lens, turns in place without rolling, and climbs on world Y', () => {
  const camera = new PerspectiveCamera();
  camera.position.set(2, 7, 5);
  camera.lookAt(0, 0, 0);
  const start = camera.position.clone();
  const flight = new FreeCamera(camera);
  flight.turn(120, -40);
  assert.ok(camera.position.equals(start));
  const forward = camera.getWorldDirection(new Vector3());
  assert.equal(flight.keyDown('KeyP'), false);
  flight.keyDown('KeyZ');
  flight.update(.05);
  flight.keyUp('KeyZ');
  flight.advance(.8);
  close(camera.position.distanceTo(start.clone().add(forward)), 0);
  const before = camera.position.clone();
  flight.keyDown('KeyE');
  flight.update(.05);
  close(camera.position.distanceTo(before.add(new Vector3(0, .2, 0))), 0);
  flight.turn(0, -10000);
  const up = camera.getWorldDirection(forward).y;
  assert.ok(up > .99 && up < 1);
  close(new Vector3(1, 0, 0).applyQuaternion(camera.quaternion).y, 0);
});

test('flight caps diagonal speed and releases keyboard and multi-touch input together', () => {
  const camera = new PerspectiveCamera();
  const flight = new FreeCamera(camera);
  for (const code of ['KeyD', 'KeyW', 'ShiftLeft']) flight.keyDown(code);
  flight.update(.05);
  close(camera.position.length(), .6);
  flight.release();
  const before = camera.position.clone();
  flight.stick.set(0, 1);
  flight.descending = true;
  flight.update(.05);
  assert.ok(camera.position.y < before.y && camera.position.z < before.z);
  close(camera.position.distanceTo(before), .2);
  const last = camera.position.clone();
  flight.release();
  flight.update(.05);
  assert.ok(camera.position.equals(last));
});
