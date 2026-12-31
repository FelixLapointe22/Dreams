import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, OrthographicCamera, PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { BLANK_STUDIO } from '../src/catalog/scenes/blankStudio.ts';
import { floorSplats } from '../src/catalog/studioFloor.ts';
import { GroundRenderer } from '../src/splats/groundRenderer.ts';
import { Field, SPLAT_STRIDE, SURFACE_PROFILE } from '../src/splats/layout.ts';
import { FloorOcclusion } from '../src/splats/occlusion.ts';
import { SplatBounds, VisibleRanges } from '../src/splats/visibility.ts';

function ground() {
  const renderer = new GroundRenderer({});
  const data = floorSplats();
  const pose = { ...BLANK_STUDIO.clones[0], scale: .08 };
  const update = (...discs) => renderer.update(discs.map(floor => ({ floor, start: 0 })), data, discs.length);
  update(pose);
  return { renderer, pose, update };
}

function layer(points) {
  const count = 64 * points.length;
  const data = new Float32Array(count * SPLAT_STRIDE);
  for (let i = 0; i < count; i++) {
    const p = i * SPLAT_STRIDE;
    const [x, y, z, r = .01, effect = 0] = points[i >> 6];
    data.set([x, y, z, .96], p);
    data[p + Field.ux] = data[p + Field.vy] = r;
    data[p + Field.effect] = effect;
    data[p + Field.effectAmount] = effect ? 1 : 0;
  }
  return { start: 37, count, bounds: new SplatBounds(data) };
}

test('only blocks entirely behind an opaque cap leave the draw, including after a floor moves or disappears', () => {
  const { renderer, pose, update } = ground();
  const camera = new PerspectiveCamera(76, 1.5, .08, 60);
  const range = layer([
    [0, 1, 0], [0, -2, 0], [1.6, -2, 0], [1.92, -2, 0], [2.4, -2, 0],
    [0, -.01, 0, .2], [0, -2, 0, .01, 4],
  ]);
  const visible = new VisibleRanges();
  const collect = () => visible.collect(camera, [range], renderer.occluders)
    .flatMap(s => Array(s.count / 64).fill(s.culled));
  const above = [false, true, true, false, false, false, false];
  const all = above.map(() => false);
  camera.position.set(0, 4, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  assert.deepEqual(collect(), above);
  update({ ...pose, position: [12, 0, 0] });
  assert.deepEqual(collect(), all);
  update(pose);
  assert.deepEqual(collect(), above);
  update();
  assert.deepEqual(collect(), all);
  update(pose);
  camera.position.y = -5;
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  assert.deepEqual(collect(), [true, false, false, false, false, false, false]);
  renderer.dispose();
});

test('a near plane cutting the disc, a camera inside it and an orthographic view retain all candidates', () => {
  const { renderer, pose, update } = ground();
  update({ ...pose, scale: 1 });
  const occlusion = new FloorOcclusion();
  const camera = new PerspectiveCamera(62, 1.3, .08, 200);
  for (const y of [.06, .001, -.2, -.25]) {
    camera.position.y = y;
    camera.updateMatrixWorld();
    assert.equal(occlusion.update(camera, renderer.occluders), false);
  }
  assert.equal(occlusion.update(new OrthographicCamera(), renderer.occluders), false);
  renderer.dispose();
});

test('every rejected sphere is covered by the real rotated, stretched and duplicated floor meshes', () => {
  const { renderer, pose, update } = ground();
  const occlusion = new FloorOcclusion();
  const camera = new PerspectiveCamera(62, 1.3, .08, 200);
  const ray = new Raycaster(), world = new Matrix4(), point = new Vector3(), dir = new Vector3();
  let rejected = 0, accepted = 0;
  for (let frame = 0; frame < 18; frame++) {
    const a = frame * .41;
    camera.position.set(4 * Math.sin(a), 3 * Math.cos(2 * a), 4 * Math.cos(a));
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    world.makeRotationY(a).scale(new Vector3(.91, 1.3, .4));
    update({ ...pose, position: [-1, 0, .3], scaleX: 1.8, scaleZ: 1.5, rotationZ: a, rotationY: a * .6 },
      { ...pose, position: [1, 0, -.6], scaleX: 1.9, scaleZ: .82, rotationX: -.7 * a });
    const mesh = renderer.occluders;
    // Raycaster caches the aggregate bounds of an InstancedMesh.
    mesh.computeBoundingSphere();
    occlusion.update(camera, mesh);
    for (let x = -2; x <= 2; x += .5) for (let y = -2; y <= 2; y += .5) {
      const z = Math.cos(4 * x + 3 * y + a);
      if (!occlusion.hides(world, x, y, z, .052)) { accepted++; continue; }
      rejected++;
      for (const [dx, dy, dz] of [[0, 0, 0], [.04, 0, 0], [-.04, 0, 0], [0, .04, 0],
        [0, -.04, 0], [0, 0, .04], [0, 0, -.04]]) {
        point.set(x + dx, y + dy, z + dz).applyMatrix4(world);
        dir.subVectors(point, camera.position);
        ray.far = dir.length();
        ray.near = camera.near;
        ray.set(camera.position, dir.normalize());
        assert.ok(ray.intersectObject(mesh).length > 0);
      }
    }
  }
  assert.ok(accepted > 200 && rejected > 200);
  renderer.dispose();
});

test('thin rows outside a side plane are rejected without losing dabs straddling that plane', () => {
  const camera = new PerspectiveCamera(90, 1, .08, 40);
  const data = new Float32Array(4 * 64 * SPLAT_STRIDE);
  // At z = -5 the right side of the view is x = 5. A sphere around
  // these tall rows would incorrectly keep all four batches in the draw.
  for (let i = 0; i < 4 * 64; i++) {
    const p = i * SPLAT_STRIDE;
    const batch = i >> 6;
    data.set([batch % 2 ? 5.05 : 5.45, (i % 64 - 32) * .12, -5, 1], p);
    data[p + Field.ux] = data[p + Field.vy] = .1;
    data[p + Field.thickness] = .22;
    if (batch >= 2) data[p + Field.profile] = SURFACE_PROFILE;
  }
  const ranges = [{ start: 0, count: 256, bounds: new SplatBounds(data) }];
  const result = new VisibleRanges().collect(camera, ranges);
  assert.deepEqual(result.map(r => r.culled ? -r.count : r.count), [-64, 64, -64, 64]);
});
