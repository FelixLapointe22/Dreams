import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { FacingFilter, turnedAway } from '../src/splats/facing.ts';
import { SplatAtlas } from '../src/splats/splatAtlas.ts';
import { DepthSorter } from '../src/splats/depthSorter.ts';
import { Field, INDEX_BITS, MOTION_SLOTS, SPLAT_STRIDE, SURFACE_PROFILE } from '../src/splats/layout.ts';

const size = 131_072;

test('CPU rejection implies a back-facing projected quad even with grazing, skew, quantisation and camera drift', () => {
  const data = new Float32Array(size * SPLAT_STRIDE);
  let seed = 839;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1);
  for (let i = 0; i < data.length; i += SPLAT_STRIDE) {
    data.set([rand(), rand(), rand()], i + Field.ux);
    data.set([rand(), rand(), rand()], i + Field.vx);
    data[i + Field.thickness] = rand() > 0 ? .85 : .50;
  }
  const filter = FacingFilter.build(data, size, [{ start: 0, count: size }]);
  const eye = new Vector3(), right = new Vector3(), up = new Vector3(), pole = new Vector3(0, 1, 0);
  const u = new Vector3(), v = new Vector3(), n = new Vector3(), actual = new Vector3();
  let skipped = 0;
  for (let id = 0; id < size; id++) {
    const i = id * SPLAT_STRIDE;
    eye.set(rand(), rand(), rand()).normalize().multiplyScalar(10 ** (rand() * 2));
    if (!turnedAway(filter.planes[id], eye.x, eye.y, eye.z)) continue;
    skipped++;
    actual.set(rand(), rand(), rand()).setLength(.01).add(eye).normalize();
    u.fromArray(data, i + Field.ux).normalize();
    v.fromArray(data, i + Field.vx).normalize();
    const facing = n.crossVectors(u, v).normalize().dot(actual);
    const g = (1 - Math.abs(facing)) ** 2.2 * data[i + Field.thickness];
    right.crossVectors(pole, actual).normalize();
    up.crossVectors(actual, right);
    u.lerp(right.multiplyScalar(.82), g);
    v.lerp(up.multiplyScalar(.82), g);
    assert.ok(n.crossVectors(u, v).dot(actual) < 0);
  }
  assert.ok(skipped > size / 10);
});

test('the final bucket omits only hidden dabs and keeps cached order, pose flags and depth limits', () => {
  const n = size + 256;
  const atlas = new SplatAtlas(n);
  const { data } = atlas;
  const base = { start: 0, count: size };
  const mover = { start: size, count: 256, slot: MOTION_SLOTS, translation: new Vector3() };
  const ranges = [base, mover];
  const eye = new Vector3(0, 0, 6), direction = new Vector3(0, 0, -1);
  for (let id = 0; id < n; id++) {
    const p = id * SPLAT_STRIDE;
    data[p + Field.z] = Math.sin(id * .013);
    data[p + Field.ux] = .02;
    data[p + Field.vy] = id % 2 ? -.02 : .02;
    data[p + Field.thickness] = .48;
  }
  // The far end of the sort interval is deliberately back-facing.
  data[1 * SPLAT_STRIDE + Field.z] = -16;
  data[2 * SPLAT_STRIDE + Field.z] = 3;
  data[3 * SPLAT_STRIDE + Field.profile] = SURFACE_PROFILE;
  data[5 * SPLAT_STRIDE + Field.effectAmount] = 1;
  data[5 * SPLAT_STRIDE + Field.effect] = 1;
  data[7 * SPLAT_STRIDE + Field.ux] = 1e-7;
  atlas.changed(0, n);
  atlas.preparePlayback(ranges);
  const reference = new DepthSorter(n);
  reference.updateCenters(data, 0, n);
  const check = (keep) => {
    atlas.update(direction, ranges, eye);
    reference.sort(direction, ranges);
    const expected = reference.order.filter(id => (id >>> INDEX_BITS) === MOTION_SLOTS || keep(id));
    const geometry = atlas.geometry;
    assert.equal(geometry.instanceCount, expected.length);
    assert.deepEqual(geometry.attributes.aIndex.array.subarray(0, expected.length), expected);
  };
  const front = id => !(id % 2) || [3, 5, 7].includes(id);
  check(front);
  mover.translation.z = .12;
  check(front);
  assert.ok(atlas.sorter.saved);
  mover.translation.z = -.27;
  check(front);
  assert.equal(atlas.update(direction, ranges, eye), false);
  // A streamed pose can change only the axes, with the same centre.
  data[9 * SPLAT_STRIDE + Field.vy] = .02;
  atlas.changed(9, 1);
  check(id => front(id) || id === 9);
  // Without a perspective eye (e.g. orthographic), keep both sides.
  assert.equal(atlas.update(direction, ranges), true);
  assert.equal(atlas.geometry.instanceCount, n);
  check(id => front(id) || id === 9);
  eye.z = -20;
  check(id => id % 2);
  atlas.preparePlayback();
  check(() => true);
  atlas.dispose();
});
