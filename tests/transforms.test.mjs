import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Euler, MathUtils, Quaternion, Vector2, Vector3 } from 'three';
import { readRotation, rotationQuaternion } from '../src/editor/instanceRotation.ts';
import { angleDegrees, CloneTransform, parseTransform } from '../src/editor/tools/cloneTransform.ts';

test('exact transforms accept decimal commas, normalize angles and reject invalid sizes', () => {
  for (const [text, value] of [['0,2', .2], ['1.46×', 1.46], [' 3,50 x ', 3.5], ['.72', .72]]) {
    assert.equal(parseTransform(text, 'scale'), value);
  }
  for (const [text, value] of [['-90°', 270], [' 30,6 ° ', 30.6], ['720.4', .4], ['360', 0]]) {
    assert.equal(parseTransform(text, 'rotate'), value);
  }
  for (const [text, value] of [['-37,5°', -37.5], ['-180', -180], ['180', 180], ['270', -90], ['450', 90]]) {
    assert.equal(parseTransform(text, 'rotate', true), value);
  }
  for (const text of ['', ' ', 'NaN', '0', '-1', '0.199', '3.51', '1.2.3', '2°', '1e2']) {
    assert.equal(parseTransform(text, 'scale'), undefined);
  }
  for (const text of ['Infinity', '-', '1×', '2,3,4', '45°°']) {
    assert.equal(parseTransform(text, 'rotate'), undefined);
  }
});

function gesture(kind, angle = 0, camera) {
  const clone = { id: 'a', scale: 1, rotationY: MathUtils.degToRad(angle), position: [0, 1, 0] };
  const grip = kind === 'rotate' ? new Vector2(100, 200) : new Vector2(160, 20);
  return new CloneTransform(kind, clone, new Vector2(100, 100), grip, 10, 10, camera);
}

test('free rotation follows the initial grab offset across zero, can snap and stays provisional', () => {
  const drag = gesture('rotate', 350);
  drag.update(12, 11, false);
  assert.equal(drag.moved, false);
  drag.update(-90, 10, false);
  assert.equal(angleDegrees(drag.preview.rotationY), 47.3);
  assert.equal(angleDegrees(drag.original.rotationY), 350);
  assert.equal(drag.changed, true);
  drag.update(-90, 10, true);
  assert.equal(angleDegrees(drag.preview.rotationY), 45);
  drag.update(-90, 10, false);
  assert.equal(angleDegrees(drag.preview.rotationY), 47.3);
  drag.update(10, 10, false);
  assert.equal(drag.changed, false);
});

test('the virtual ball rolls about the camera axes, combines turns and passes through a pole', () => {
  const camera = new Quaternion().setFromEuler(new Euler(.3, -.8, .1));
  const drag = gesture('rotate', 0, camera);
  const right = new Vector3(1, 0, 0).applyQuaternion(camera);
  const up = new Vector3(0, 1, 0).applyQuaternion(camera);
  const expected = new Quaternion().setFromAxisAngle(right, 1);
  drag.update(10, 110, false);
  assert.ok(expected.angleTo(rotationQuaternion(drag.preview)) < 1e-6);
  expected.premultiply(new Quaternion().setFromAxisAngle(up, .5));
  drag.update(60, 110, false);
  assert.ok(expected.angleTo(rotationQuaternion(drag.preview)) < 1e-6);
  const pole = gesture('rotate');
  for (const angle of [1.5, Math.PI / 2, 1.6, 2.3, Math.PI, 2 * Math.PI]) {
    pole.update(10, 10 + 100 * angle, false);
    const rotation = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), angle);
    assert.ok(rotation.angleTo(rotationQuaternion(pole.preview)) < 1e-6);
    assert.equal(angleDegrees(pole.preview.rotationY), 0);
    assert.equal(angleDegrees(pole.preview.rotationZ), 0);
  }
  assert.equal(pole.changed, false);
});

test('a tilted copy keeps its yaw and roll while crossing either pole', () => {
  for (const sign of [-1, 1]) {
    const pose = { rotationX: 0, rotationY: .47, rotationZ: -.68 };
    for (const degrees of [75, 89.999, 90, 90.001, 100, 174, 180, 182, 267, 270, 300]) {
      const q = rotationQuaternion({ rotationX: sign * MathUtils.degToRad(degrees), rotationY: .47, rotationZ: -.68 });
      readRotation(q, pose);
      assert.ok(q.angleTo(rotationQuaternion(pose)) < 1e-6);
      assert.ok(Math.abs(pose.rotationY - .47) < 1e-6);
      assert.ok(Math.abs(pose.rotationZ + .68) < 1e-6);
    }
  }
});

test('size uses distance along the diagonal, clamps, and returns to the initial value without drift', () => {
  const drag = gesture('scale');
  drag.update(40, -30, false);
  assert.equal(drag.preview.scale, 1.5);
  assert.equal(drag.original.scale, 1);
  drag.update(620, -800, false);
  assert.equal(drag.preview.scale, 3.5);
  drag.update(-200, 350, false);
  assert.equal(drag.preview.scale, .2);
  drag.update(90, 70, false); // perpendicular to the scale axis
  assert.equal(drag.changed, false);
  drag.update(10, 10, false);
  assert.equal(drag.changed, false);
});

test('a constrained grip changes only its local factor, including the first drag on a legacy copy', () => {
  const copy = { id: 'test', position: [0, 0, 0], rotationY: Math.PI / 2, scale: .7 };
  for (const axis of ['scaleX', 'scaleY', 'scaleZ']) {
    const drag = new CloneTransform('scale', copy, new Vector2(), new Vector2(100, 0), 5, 10, undefined, axis);
    drag.update(5, 80, false);
    assert.equal(drag.changed, false);
    drag.update(68, 10, true);
    assert.deepEqual(drag.preview, { ...copy, [axis]: 1.6 });
    drag.update(68, 10, false);
    assert.deepEqual(drag.preview, { ...copy, [axis]: 1.63 });
    assert.equal(drag.changed, true);
    assert.equal(copy[axis], undefined);
    drag.update(5, 10, false);
    assert.equal(drag.changed, false);
  }
  const tilted = { ...copy, scaleX: .3, scaleY: 2, scaleZ: 1.7 };
  const all = new CloneTransform('scale', tilted, new Vector2(), new Vector2(100, 0), 0, 0);
  all.update(50, 0, false);
  assert.deepEqual(all.preview, { ...tilted, scale: 1.05 });
});
