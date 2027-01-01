import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Plane, Ray, Vector3 } from 'three';
import { sculptedStudio } from './fixtures/sculptedStudio.mjs';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { EditorCursor } from '../src/editor/viewport/editorCursor.ts';
import { FreeCamera } from '../src/editor/viewport/freeCamera.ts';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' ≠ ' + b);

test('the nearest solid wins over the terrain even with brush snapping disabled', () => {
  const project = new SceneProject();
  project.load(sculptedStudio);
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

test('air paint keeps the facing direction of its first dab throughout the stroke', () => {
  const project = new SceneProject(), cursor = new EditorCursor(project);
  project.brush.mode = 'paint';
  project.guides.surfaceSnap = false;
  const camera = new PerspectiveCamera(58, 1.4, .08, 160);
  const target = new Vector3(1, 2, 3);
  camera.position.set(0, 1.36, 11);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  const rect = { left: 0, top: 0, width: 700, height: 500 };
  cursor.update(350, 250, rect, camera, target);
  const normal = camera.getWorldDirection(new Vector3()).negate();
  close(cursor.normal.dot(normal), 1);
  const dragPlane = new Plane().setFromNormalAndCoplanarPoint(normal, cursor.position);
  for (const [x, y] of [[220, 195], [233, 301], [435, 188], [510, 304]]) {
    cursor.update(x, y, rect, camera, target, { dragPlane });
    close(cursor.normal.dot(normal), 1);
    close(dragPlane.distanceToPoint(cursor.position), 0);
  }
  project.brush.mode = 'assembly';
  cursor.update(360, 255, rect, camera, target, { dragPlane });
  close(cursor.normal.y, 1);
});
