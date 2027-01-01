import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { AVATAR_SPLATS, SPLAT_STRIDE } from '../src/types.ts';
import { Field, SCAN_ENCODING, SPLATS_PER_ROW, PREVIEW_FLAG } from '../src/splats/layout.ts';
import { SplatAtlas } from '../src/splats/splatAtlas.ts';
import { DepthSorter } from '../src/splats/depthSorter.ts';
import { writePaintSplats } from '../src/splats/paintSplats.ts';
import { HybridSplatRenderer } from '../src/splats/splatRenderer.ts';
import { compilePrimitive, createSample, primitiveDistance } from '../src/sdf/field.ts';
import { SdfEngine } from '../src/sdf/sdfEngine.ts';

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, actual + ' ≠ ' + expected);
const record = (data, i) => data.subarray(i * SPLAT_STRIDE, (i + 1) * SPLAT_STRIDE);

function drawnRecord(renderer, instance) {
  const index = renderer.mesh.geometry.getAttribute('aIndex').getX(instance);
  const texture = renderer.mesh.material.uniforms.uSplats.value;
  return record(texture.image.data, index);
}

test('the v1 stored scan layout fits whole pairs into rows within the WebGL2 texture limit', () => {
  const fields = [
    'x', 'y', 'z', 'opacity', 'ux', 'uy', 'uz', 'profile', 'vx', 'vy', 'vz', 'seed',
    'red', 'green', 'blue', 'roughness', 'glow', 'thickness', 'waxMetal', 'hueCycle', 'effect', 'effectAmount',
  ];
  assert.equal(SCAN_ENCODING, 'splatshaper-f32-v1');
  assert.equal(SPLAT_STRIDE, fields.length);
  fields.forEach((name, offset) => assert.equal(Field[name], offset, name));
  assert.equal(SPLAT_STRIDE * 2, 11 * 4);
  assert.equal(SPLATS_PER_ROW % 2, 0);
  assert.ok(SPLATS_PER_ROW * SPLAT_STRIDE / 4 <= 2048);
  assert.ok(Math.ceil((500_000 + AVATAR_SPLATS) / SPLATS_PER_ROW) <= 2048);
});

test('depth sort keeps complete records, stable ties and the authored source across camera changes', () => {
  const sort = new DepthSorter(4);
  const data = Float32Array.from({ length: 4 * SPLAT_STRIDE }, (_, i) => i);
  const direction = new Vector3(0, 0, -1);
  [-2, -4, -4, -1].forEach((z, i) => { record(data, i)[2] = z; });
  const original = data.slice();
  assert.equal(sort.updateCenters(data, 0, 4), true);
  sort.sort(direction, [{ start: 0, count: 4 }]);
  [1, 2, 0, 3].forEach((index, i) => assert.deepEqual(record(data, sort.order[i]), record(original, index)));
  sort.sort(direction.negate(), [{ start: 0, count: 3 }]);
  [0, 1, 2].forEach((index, i) => assert.deepEqual(record(data, sort.order[i]), record(original, index)));
  assert.deepEqual(data, original);
});

test('paint builds a frame even for a parallel tangent and respects the active stroke budget', () => {
  const point = {
    position: [1, 2, 3], tangent: [0, 1, 0], normal: [0, 1, 0],
    radius: 0.25, opacity: 0.75, color: [1, 0.5, 0],
  };
  const stroke = {
    samples: [point], profile: 2, anisotropy: 2, looseness: 1, ruffle: 0,
    roughness: 0.1, glow: 0.5, waxMetal: -0.25, hueCycle: 0.3, effect: 3, effectAmount: 0.8,
  };
  const active = { ...stroke, samples: [{ ...point, position: [5, 6, 7] }, point] };
  const data = new Float32Array(SPLAT_STRIDE * 4).fill(-1);
  assert.equal(writePaintSplats(data, 1, 3, [stroke], active), 2);
  const expected = [
    1, 2, 3, 0.75, 0.5, 0, 0, 2, 0, 0, -0.4875, 0,
    1, 0.5, 0, 0.1, 0.5, 0.32, -0.25, 0.3, 3, 0.8
  ];
  expected.forEach((value, i) => close(record(data, 1)[i], value));
  assert.equal(record(data, 2)[0], 5);
  close(record(data, 2)[11], 0.7919);
  for (const i of [0, 3]) assert.ok(record(data, i).every(v => v === -1));
});

test('renderer addresses complete texture records in depth order and exports only the authored scene', () => {
  const renderer = new HybridSplatRenderer();
  const sculpt = Float32Array.from({ length: SPLAT_STRIDE }, (_, i) => i + 1);
  sculpt[2] = -5;
  const append = z => (data, start) => {
    record(data, start)[2] = z;
    return 1;
  };
  renderer.syncSplats([{ data: sculpt, count: 1 }].values(), [], null, append(-3));
  renderer.updateDynamicTail(append(-6));
  renderer.update(new PerspectiveCamera(), 0);
  const geometry = renderer.mesh.geometry;
  assert.equal(geometry.instanceCount, 3);
  assert.deepEqual([0, 1, 2].map(i => drawnRecord(renderer, i)[Field.z]), [-6, -5, -3]);
  assert.deepEqual(drawnRecord(renderer, 1), sculpt);
  const snapshot = renderer.captureScene(append(-7));
  assert.equal(snapshot.count, 2);
  assert.deepEqual(record(snapshot.data, 0), sculpt);
  assert.equal(record(snapshot.data, 1)[2], -7);
  assert.equal(record(renderer.captureScene(() => {}).data, 1)[2], -3);
  renderer.syncSplats([].values(), [], null);
  renderer.update(new PerspectiveCamera(), 0);
  assert.equal(geometry.instanceCount, 0);
});

function sphere(id, x, overrides = {}) {
  return {
    id, type: 'sphere', op: 'add', position: [x, 0, 0], quaternion: [0, 0, 0, 1],
    scale: [0.5, 0.5, 0.5], blend: 0.1, color: [1, 0, 0],
    profile: 0, looseness: 1, ruffle: 0, roughness: 0.5, glow: 0, ...overrides,
  };
}

test('play filters padded sculpture and paint, keeps animated margins, and restores an editable scene', () => {
  const renderer = new HybridSplatRenderer();
  const camera = new PerspectiveCamera(90, 1, .1, 40);
  const chunk = (x, effect = 0, r = .01) => {
    const data = new Float32Array(512 * SPLAT_STRIDE);
    for (let p = 0; p < data.length; p += SPLAT_STRIDE) {
      data.set([x, 0, -4, .96], p);
      data[p + Field.ux] = data[p + Field.vy] = r;
      data[p + Field.effect] = effect;
      data[p + Field.effectAmount] = effect ? 1 : 0;
    }
    return { data, count: 512, revision: 1 };
  };
  const chunks = Array.from({ length: 28 }, (_, i) => chunk(i % 2 ? 12 : 0));
  // The centres are off screen, but a wave, current, throb or boil can
  // bring the tips across the edge. Evaporation has world-space drift.
  for (const effect of [1, 2, 3, 4, 5]) chunks.push(chunk(effect === 4 ? 12 : 4.36, effect, .1));
  const samples = Array.from({ length: 512 }, (_, i) => ({
    position: [i < 256 ? 12 : 0, 0, -4], normal: [0, 0, 1], tangent: [1, 0, 0],
    radius: .02, opacity: .9, color: [1, .2, .3],
  }));
  const paint = [{ ...sphere('paint', 1), samples, anisotropy: 1 }];
  const sync = motion => renderer.syncSplats(chunks.values(), paint, null, undefined, 0, motion);
  const draw = time => { renderer.update(camera, time); return renderer.mesh.geometry.instanceCount; };
  const total = 34 * 512, visible = 19 * 512 + 256;
  sync();
  assert.equal(draw(0), total);
  const full = renderer.captureScene(() => {});
  sync([]);
  assert.equal(draw(1), visible);
  const geometry = renderer.mesh.geometry;
  const version = geometry.attributes.aIndex.version;
  assert.equal(draw(2), visible);
  assert.equal(geometry.attributes.aIndex.version, version);
  assert.equal(renderer.mesh.material.uniforms.uTime.value, 2);
  assert.deepEqual(renderer.captureScene(() => {}), full);
  assert.equal(renderer.sceneCount, total);
  renderer.updateDynamicTail((_, start) => 3);
  assert.equal(draw(3), visible + 3);
  renderer.updateDynamicTail(() => 0);
  assert.equal(draw(4), visible);
  camera.position.x = 12;
  assert.equal(draw(5), 15 * 512 + 256);
  camera.fov = 160;
  camera.updateProjectionMatrix();
  assert.equal(draw(6), total);
  camera.fov = 90;
  camera.updateProjectionMatrix();
  camera.position.x = 0;
  assert.equal(draw(7), visible);
  renderer.mesh.material.uniforms.uWindStrength.value = 3;
  assert.equal(draw(8), total);
  renderer.mesh.material.uniforms.uWindStrength.value = 1;
  assert.equal(draw(9), visible);
  sync();
  assert.equal(draw(10), total);
  assert.deepEqual(renderer.captureScene(() => {}), full);
  chunks[1] = chunk(0);
  sync([]);
  assert.equal(draw(11), visible + 512);
  renderer.dispose();
});

test('renderer grows beyond 120k without reserving the full scene up front or losing the avatar', () => {
  const renderer = new HybridSplatRenderer();
  const initial = renderer.mesh.geometry;
  assert.ok(initial.getAttribute('aIndex').count < 120_000);
  const count = 134_500;
  const cloneCount = 1024;
  const data = new Float32Array(count * SPLAT_STRIDE);
  data[(count - 1) * SPLAT_STRIDE + Field.red] = 0.75;
  renderer.syncSplats([{ data, count }].values(), [], null, (out, start, limit) => {
    assert.ok(limit >= start + cloneCount && limit === out.length / SPLAT_STRIDE - AVATAR_SPLATS);
    out[(start + cloneCount - 1) * SPLAT_STRIDE] = 17;
    return cloneCount;
  }, cloneCount);
  renderer.updateDynamicTail((_, start, end) => {
    assert.ok(end - start >= AVATAR_SPLATS);
    return AVATAR_SPLATS;
  });
  renderer.update(new PerspectiveCamera(), 0);
  assert.notEqual(renderer.mesh.geometry, initial);
  assert.equal(renderer.mesh.geometry.instanceCount, count + cloneCount + AVATAR_SPLATS);
  const snapshot = renderer.captureScene(() => {});
  assert.equal(snapshot.count, count + cloneCount);
  assert.equal(record(snapshot.data, count - 1)[Field.red], 0.75);
  assert.equal(record(snapshot.data, snapshot.count - 1)[Field.x], 17);
});

test('tint, finish, flow and density replay the original blends without projecting the surface again', () => {
  const field = new SdfEngine();
  field.setPrimitives([
    sphere('red', -0.22), sphere('blue', 0.22, { color: [0, 0, 1], blend: 0.4 }),
    sphere('cut', 0.3, { op: 'sub', scale: [0.22, 0.33, 0.4] }),
  ]);
  const chunks = () => Array.from(field.getBrickChunks(), ({ count, data }) => data.slice(0, count * SPLAT_STRIDE));
  const initial = chunks();
  const original = structuredClone(field.getPrimitives());
  const buffers = [...field.getBrickChunks()].map(c => c.data);
  field.evaluateNormal = () => assert.fail('appearance-only edit recomputed a normal');
  const center = new Vector3(-0.3, 0, 0);
  const channels = { applyTint: true, applyFinish: true, applyStyle: true };
  for (const looseness of [1.8, 0.9]) {
    field.applyCoatToPrimitives(center, 0.25, channels, {
      color: [0, 1, 0], roughness: 0.3, glow: 0.5, waxMetal: -0.4, profile: 4, looseness, ruffle: 0.4,
    }, 1);
    field.applyEffectsToPrimitives(center, 0.25, 3, 0.7, 0.1);
    assert.equal(field.applyEffectsToPrimitives(center, 0.25, 3, 0.7, 0.1), false);
    assert.ok([...field.getBrickChunks()].every((c, i) => c.data === buffers[i]));
    const reference = new SdfEngine();
    reference.setPrimitives(field.getPrimitives());
    assert.notDeepEqual(chunks(), initial);
    assert.deepEqual(chunks(), Array.from(reference.getBrickChunks(), ({ count, data }) => data.slice(0, count * SPLAT_STRIDE)));
  }
  field.setPrimitives(original);
  assert.deepEqual(chunks(), initial);
});

test('successive coats preserve the full projection, including blends, local strokes and polished highlights', () => {
  const field = new SdfEngine();
  const recipe = { secondary: 2, mix: .25, size: .12, value: .38, impasto: .1, seed: 193 };
  const shapes = [
    sphere('red', -.25, { roughness: .77, ruffle: .32, recipe }),
    sphere('blue', .25, { color: [0, 0, 1], roughness: .68, blend: .41, ruffle: .4 }),
    sphere('cut', .35, { op: 'sub', scale: [.2, .24, .3], roughness: .7 }),
  ];
  // A full-strength contact inside all three shapes is idempotent.
  const center = new Vector3(.2, 0, 0);
  const marks = [{ id: 'local', action: 'apply', hardness: .6, values: { glow: .88 },
    samples: [{ anchor: 'red', position: [-.75, 0, 0], normal: [-1, 0, 0], radius: .2, strength: 1 }] }];
  const coat = (roughness, color, style = false) => field.applyCoatToPrimitives(center, 1.3,
    { applyTint: true, applyFinish: true, applyStyle: style },
    { color, roughness, glow: .24, waxMetal: -.16, profile: 2, looseness: 1.6, ruffle: .4 }, 1);
  const verify = (strokes = []) => {
    const full = new SdfEngine();
    full.setPrimitives(structuredClone(field.getPrimitives()));
    if (strokes.length) full.setSurfaceStrokes(strokes);
    const data = sdf => Array.from(sdf.getBrickChunks(), c => c.data.slice(0, c.count * SPLAT_STRIDE));
    assert.deepEqual(data(field), data(full));
  };
  field.setPrimitives(shapes);
  const color = [.12, .81, .37];
  coat(.81, color);
  verify();
  const revisions = () => Array.from(field.getBrickChunks(), c => c.revision);
  const before = revisions();
  coat(.81, color);
  assert.deepEqual(revisions(), before);
  coat(.03, [.5, .4, .3]);
  verify();
  coat(.92, color);
  verify();
  assert.ok(field.setSurfaceStrokes(marks));
  coat(.8, [.1, .6, .3]);
  verify(marks);
  field.setSurfaceStrokes([]);
  field.applyEffectsToPrimitives(center, 1.3, 3, .7, .1);
  coat(.89, color);
  verify();
  coat(.84, color, true);
  coat(.91, [.08, .32, .44]);
  verify();
  coat(.75, color);
  verify();
  field.setPrimitives(shapes);
  verify();
});

test('smooth static tips curve their highlights without changing the scan stride or animation seeds', () => {
  const field = new SdfEngine();
  const seeds = () => [...field.getBrickChunks()].flatMap(chunk =>
    Array.from({ length: chunk.count }, (_, i) => record(chunk.data, i)[Field.seed]));
  for (const scale of [[.5, .5, .5], [.4, .12, .55]]) {
    const polished = sphere('metal', 0, { scale, waxMetal: 1, roughness: 0 });
    field.setPrimitives([polished]);
    const curved = seeds();
    assert.ok(curved.length > 200);
    assert.ok(curved.every(k => k < 0 && k >= -.401));
    const original = structuredClone(field.getPrimitives());
    field.applyEffectsToPrimitives(new Vector3(), 1, 1, .8, .3);
    assert.ok(seeds().every(seed => seed >= 0 && seed <= 1));
    field.setPrimitives(original);
    assert.deepEqual(seeds(), curved);
    field.setPrimitives([{ ...polished, roughness: 1 }]);
    assert.ok(seeds().every(seed => seed >= 0 && seed <= 1));
  }
});

test('primitive compilation preserves shape radii, inverse orientation and nonuniform scale', () => {
  for (const [type, radius] of Object.entries({ sphere: 1, box: 0.82, cylinder: 0.82, capsule: 0.58, torus: 1 })) {
    const primitive = compilePrimitive(sphere(type, 2, {
      type, scale: [2, 0.5, 1], quaternion: [0, 0, Math.SQRT1_2, Math.SQRT1_2],
    }));
    close(primitiveDistance(primitive, 2, radius * 2, 0), 0);
    close(primitiveDistance(primitive, 2, (radius + 1) * 2, 0), 0.5);
  }
});

test('worker rotation rows match the inverse Three.js transform for arbitrary quaternions', () => {
  for (const quaternion of [[0, 0, 0, 0], [1, -3, 0.2, 4], [0.17, 0.8, -0.6, -0.38], [0, 0.4, 0, 0.3]]) {
    const shape = compilePrimitive(sphere('test', 0, { quaternion }));
    const inv = new Quaternion(...quaternion).normalize().invert();
    const rotation = new Matrix4().makeRotationFromQuaternion(inv);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        assert.equal(shape['m' + row + col], rotation.elements[4 * col + row]);
      }
    }
  }
});

test('surface sampling and collisions agree on smooth unions and subtractive cuts', () => {
  const field = new SdfEngine();
  const sample = createSample();
  field.setPrimitives([sphere('red', -0.25), sphere('blue', 0.25, { color: [0, 0, 1], profile: 3 })]);
  field.evaluateFull(0, 0, 0, sample);
  close(sample.distance, -0.275);
  assert.equal(sample.distance, field.evaluateDistance(0, 0, 0));
  assert.deepEqual([sample.r, sample.g, sample.b, sample.profile], [0.5, 0, 0.5, 3]);
  field.appendPrimitives([sphere('cut', 0, { op: 'sub', scale: [0.12, 0.12, 0.12], profile: 4 })]);
  field.evaluateFull(0, 0, 0, sample);
  close(sample.distance, 0.12);
  assert.equal(sample.distance, field.evaluateDistance(0, 0, 0));
  assert.equal(sample.profile, 4);
  field.applyEffectsToPrimitives(new Vector3(), 0.3, 3, 0.9, 0.2);
  assert.deepEqual(field.getPrimitives().map(p => p.effect ?? 0), [3, 3, 0]);
});

test('local brush edits keep unrelated bricks and match a complete resample', () => {
  const field = new SdfEngine();
  const right = () => [...field.getBrickChunks()].filter(chunk => chunk.data[0] > 0);
  field.setPrimitives([sphere('left', -3), sphere('right', 3)]);
  const unchanged = right();
  assert.ok(unchanged.length);
  assert.equal(field.applyEffectsToPrimitives(new Vector3(), 0.1, 1, 0.4, 1), false);
  assert.ok(field.applyCoatToPrimitives(new Vector3(-3, 0, 0), 0.3,
    { applyTint: true, applyFinish: false, applyStyle: false },
    { color: [0, 1, 0] }, 1));
  assert.deepEqual(field.getPrimitives().map(p => p.color), [[0, 1, 0], [1, 0, 0]]);
  const afterEdit = right();
  assert.ok(unchanged.every((chunk, i) => chunk === afterEdit[i]));
  const incremental = [...field.getBrickChunks()];
  field.rebuildAllBricks();
  assert.deepEqual([...field.getBrickChunks()], incremental);
  field.setPrimitives([]);
  assert.equal(field.getActiveBrickCount(), 0);
});

test('cached paint tracks sculpt offsets, active tails, replacement strokes and buffer growth', () => {
  const renderer = new HybridSplatRenderer();
  const sample = x => ({
    position: [x, 0, 0], normal: [0, 1, 0], tangent: [1, 0, 0],
    radius: 0.25, opacity: 0.6, color: [0.4, 0.6, 0.8],
  });
  const original = { ...sphere('s', 1), samples: [sample(1), sample(2)], anisotropy: 1 };
  const active = { ...original, samples: [sample(3)] };
  const check = (count, strokes, current = null) => {
    const sculpt = new Float32Array(count * SPLAT_STRIDE).fill(0.4);
    renderer.syncSplats([{ count, data: sculpt }].values(), strokes, current);
    const expected = new Float32Array(12 * SPLAT_STRIDE);
    const n = writePaintSplats(expected, 0, 12, strokes, current);
    const snapshot = renderer.captureScene(() => {});
    assert.deepEqual(snapshot.data.subarray(count * SPLAT_STRIDE), expected.subarray(0, n * SPLAT_STRIDE));
  };
  check(0, [original], active);
  active.samples.push(sample(4));
  check(1, [original], active);
  check(40000, [original, active]);
  check(39999, [original, active]);
  check(0, [{ ...original, effect: 3 }, active]);
  check(0, [original]);
});

test('symmetry edits in one frame shade a shared tile only once', () => {
  const sdf = new SdfEngine();
  sdf.setPrimitives([sphere('a', 0)]);
  const tile = [...sdf.getBrickChunks()][0];
  const shade = tile.shade.bind(tile);
  let calls = 0;
  tile.shade = primitives => { calls++; shade(primitives); };
  for (const x of [-0.3, 0, 0.3]) {
    sdf.applyEffectsToPrimitives(new Vector3(x, 0, 0), 0.5, 3, x + 0.5, 0.2);
  }
  assert.equal(calls, 0);
  assert.ok([...sdf.getBrickChunks()].includes(tile));
  assert.equal(calls, 1);
  assert.ok([...sdf.getBrickChunks()].includes(tile));
  assert.equal(calls, 1);
});

test('shifting paint and stationary clones preserves both ranges without re-transforming clones', () => {
  const renderer = new HybridSplatRenderer();
  const cloneData = Float32Array.from({ length: 6 * SPLAT_STRIDE }, (_, i) => 100 + i);
  let writes = 0;
  const write = (data, start, limit, retained) => {
    if (retained.count === 6) return 6;
    writes++;
    data.set(cloneData, start * SPLAT_STRIDE);
    return 6;
  };
  const stroke = {
    ...sphere('paint', 0), anisotropy: 1, samples: Array.from({ length: 8 }, (_, x) => ({
      position: [x, x, x], normal: [0, 1, 0], tangent: [1, 0, 0],
      radius: 1, opacity: 1, color: [1, 0, 0],
    })),
  };
  const expected = new Float32Array(8 * SPLAT_STRIDE);
  writePaintSplats(expected, 0, 8, [stroke], null);
  const pack = count => {
    const sculpt = { count, data: new Float32Array(count * SPLAT_STRIDE).fill(13) };
    renderer.syncSplats([sculpt].values(), [stroke], null, write, 6);
    const snapshot = renderer.captureScene(() => {});
    assert.equal(snapshot.count, count + 14);
    assert.deepEqual(snapshot.data.subarray(count * SPLAT_STRIDE, (count + 8) * SPLAT_STRIDE), expected);
    assert.deepEqual(snapshot.data.subarray((count + 8) * SPLAT_STRIDE), cloneData);
  };
  pack(20);
  for (const n of [21, 18, 40000, 40001, 4]) pack(n);
  assert.equal(writes, 1);
  renderer.syncSplats([].values(), [], null);
  pack(4);
  assert.equal(writes, 2);
});

test('the depth cache keeps material changes in order and rejects displaced geometry', () => {
  const sorter = new DepthSorter(5);
  const raw = new Float32Array(SPLAT_STRIDE * 5);
  const direction = new Vector3(0, 0, -1);
  for (const [i, z] of [-3, -6, -2, -7, -1].entries()) record(raw, i)[Field.z] = z;
  sorter.updateCenters(raw, 0, 5);
  sorter.sort(direction, [{ start: 0, count: 5 }]);
  record(raw, 0)[Field.green] = 0.75;
  record(raw, 4)[Field.effect] = 2;
  assert.equal(sorter.updateCenters(raw, 0, 1), false);
  assert.equal(sorter.updateCenters(raw, 4, 1), false);
  assert.deepEqual([...sorter.order], [3, 1, 0, 2, 4]);
  record(raw, 0)[Field.z] = -10;
  assert.equal(sorter.updateCenters(raw, 0, 1), true);
  sorter.sort(direction, [{ start: 0, count: 5 }]);
  assert.equal(record(raw, sorter.order[0])[Field.z], -10);
});

test('a drag sorts disjoint runs in preview space without moving the sculpture, avatar or stored centres', () => {
  const renderer = new HybridSplatRenderer();
  const camera = new PerspectiveCamera();
  const stone = new Float32Array(SPLAT_STRIDE);
  stone[Field.z] = -6;
  let base, avatar;
  renderer.syncSplats([{ count: 1, data: stone }].values(), [], null, (raw, start) => {
    base = start;
    for (const [i, z] of [-5, -4, -3, -2].entries()) {
      const part = record(raw, start + i);
      part[Field.z] = z;
      part[Field.ux] = part[Field.vy] = .05;
    }
    return 4;
  }, 4);
  renderer.updateDynamicTail((raw, start) => {
    avatar = start;
    record(raw, start)[Field.z] = -1;
    return 1;
  });
  renderer.update(camera, 0);
  const attribute = renderer.mesh.geometry.getAttribute('aIndex');
  const texture = renderer.mesh.material.uniforms.uSplats.value;
  const order = () => Array.from(attribute.array.slice(0, 6));
  const initial = order(), version = texture.version;
  assert.deepEqual(initial, [0, base, base + 1, base + 2, base + 3, avatar]);
  const move = { delta: new Vector3(0, 0, -4), runs: [{ start: 0, count: 1 }, { start: 2, count: 1 }] };
  renderer.update(camera, 1, move);
  const marked = i => (base + i) | PREVIEW_FLAG;
  assert.deepEqual(order(), [marked(0), marked(2), 0, base + 1, base + 3, avatar]);
  const sequence = attribute.version, coverage = renderer.coverage;
  move.delta.x = 100;
  renderer.update(camera, 2, move);
  assert.equal(attribute.version, sequence);
  assert.ok(renderer.coverage < coverage);
  assert.deepEqual(renderer.mesh.material.uniforms.uTranslation.value, move.delta);
  move.delta.z = 0;
  renderer.update(camera, 3, move);
  assert.deepEqual(order(), [0, marked(0), base + 1, marked(2), base + 3, avatar]);
  assert.equal(texture.version, version);
  assert.equal(record(renderer.captureScene(() => {}).data, 1)[Field.z], -5);
  renderer.update(camera, 4);
  assert.deepEqual(order(), initial);
  assert.equal(texture.version, version);
  renderer.dispose();
});

test('camera movement and a changed clone transform invalidate the retained depth order', () => {
  const renderer = new HybridSplatRenderer();
  const camera = new PerspectiveCamera();
  const shape = new Float32Array(SPLAT_STRIDE);
  shape[Field.z] = -4;
  const draw = (z, keep) => {
    renderer.syncSplats([{ count: 1, data: shape }].values(), [], null, (raw, index, limit, reuse) => {
      if (keep) {
        assert.equal(reuse.count, 1);
        reuse.keep(index, 1);
      } else record(raw, index)[Field.z] = z;
      return 1;
    }, 1);
    renderer.update(camera, 0);
  };
  draw(-6, false);
  assert.equal(drawnRecord(renderer, 0)[Field.z], -6);
  shape[Field.red] = 0.75;
  draw(-6, true);
  assert.equal(drawnRecord(renderer, 1)[Field.red], 0.75);
  camera.rotateY(Math.PI);
  draw(-6, true);
  assert.equal(drawnRecord(renderer, 0)[Field.z], -4);
  draw(-1, false);
  assert.equal(drawnRecord(renderer, 0)[Field.z], -1);
});

test('atlas uploads only touched texels, including an odd record that crosses a row with its neighbour', () => {
  const atlas = new SplatAtlas(2 * SPLATS_PER_ROW);
  const { texture } = atlas;
  const row = SPLATS_PER_ROW * SPLAT_STRIDE;
  // The first draw uploads the complete texture. Subsequent changes can
  // touch the two halves shared by even/odd records on each affected row.
  atlas.changed(0, 10);
  assert.deepEqual(texture.updateRanges, []);
  texture.onUpdate(texture);
  atlas.changed(SPLATS_PER_ROW - 1, 2);
  assert.deepEqual(texture.updateRanges, [
    { start: row - 24, count: 24 }, { start: row, count: 24 },
  ]);
  atlas.changed(4, 1);
  assert.deepEqual(texture.updateRanges.at(-1), { start: 4 * SPLAT_STRIDE, count: 24 });
  atlas.changed(0, SPLATS_PER_ROW + 1);
  atlas.changed(5, 1);
  assert.deepEqual(texture.updateRanges, []);
  atlas.dispose();
});

test('streamed sculpture groups dirty rows without uploading the whole view or losing a texel', () => {
  const atlas = new SplatAtlas(16 * SPLATS_PER_ROW);
  const { texture, data } = atlas;
  const row = SPLATS_PER_ROW * SPLAT_STRIDE;
  const gpu = data.slice();
  const copies = [];
  const renderer = {
    copyTextureToTexture(source, target, region, { x, y }) {
      assert.equal(target, texture);
      assert.equal(region, null);
      const { data: view, width, height } = source.image;
      assert.equal(view.length, width * height * 4);
      assert.equal(view.buffer, data.buffer);
      assert.ok(x + width <= row / 4 && y + height <= 16);
      gpu.set(view, y * row + 4 * x);
      copies.push({ x, y, width, height });
    },
  };
  const edit = (start, count, value) => {
    data.fill(value, start * SPLAT_STRIDE, (start + count) * SPLAT_STRIDE);
    atlas.changed(start, count);
  };
  atlas.upload(renderer);
  texture.onUpdate(texture);
  const version = texture.version;
  edit(12 * SPLATS_PER_ROW + 1, 1, .8);
  edit(3 * SPLATS_PER_ROW - 2, 5, .25);
  edit(5 * SPLATS_PER_ROW + 4, 25, 1);
  edit(3 * SPLATS_PER_ROW, 9, .1);
  atlas.upload(renderer);
  atlas.upload(renderer);
  assert.equal(texture.version, version);
  assert.deepEqual(copies, [
    { x: 0, y: 2, width: row / 4, height: 4 },
    { x: 5, y: 12, width: 6, height: 1 },
  ]);
  assert.deepEqual(texture.updateRanges, []);
  assert.deepEqual(gpu, data);
  // A full refresh after a large change still initializes the next draw.
  edit(0, SPLATS_PER_ROW * 9, .65);
  atlas.upload(renderer);
  assert.equal(copies.length, 2);
  assert.equal(texture.version, version + 1);
  gpu.set(data);
  texture.onUpdate(texture);
  edit(16 * SPLATS_PER_ROW - 1, 1, 1);
  atlas.upload(renderer);
  assert.deepEqual(gpu, data);
  assert.equal(copies.length, 3);
  atlas.dispose();
});

test('an orbit uploads just the order, a tint just the changed brick, and a pan neither', () => {
  const renderer = new HybridSplatRenderer();
  const camera = new PerspectiveCamera();
  const a = { count: 2, data: new Float32Array(2 * SPLAT_STRIDE), revision: 1 };
  const b = { count: 2, data: new Float32Array(2 * SPLAT_STRIDE), revision: 1 };
  const pack = () => {
    renderer.syncSplats([a, b].values(), [], null);
    renderer.update(camera, 0);
  };
  pack();
  const texture = renderer.mesh.material.uniforms.uSplats.value;
  const order = renderer.mesh.geometry.getAttribute('aIndex');
  const first = order.version;
  texture.onUpdate(texture);
  const version = texture.version;
  pack();
  camera.position.z++;
  renderer.update(camera, 1);
  assert.equal(order.version, first);
  assert.equal(texture.version, version);
  camera.rotateY(0.1);
  renderer.update(camera, 2);
  assert.equal(order.version, first + 1);
  assert.equal(texture.version, version);
  b.data[Field.red] = 1;
  b.revision++;
  pack();
  assert.equal(order.version, first + 1);
  assert.deepEqual(texture.updateRanges, [{ start: 2 * SPLAT_STRIDE, count: 2 * SPLAT_STRIDE }]);
  assert.equal(drawnRecord(renderer, 2)[Field.red], 1);
  renderer.dispose();
});

test('over a million scene records and the separate avatar remain addressable, then release the large atlas', () => {
  const count = 1_000_087;
  const renderer = new HybridSplatRenderer();
  const camera = new PerspectiveCamera();
  const data = new Float32Array(count * SPLAT_STRIDE);
  record(data, count - 1)[Field.red] = 0.75;
  renderer.syncSplats([{ data, count }].values(), [], null);
  renderer.updateDynamicTail((target, start, limit) => {
    assert.ok(start >= count);
    assert.equal(limit, start + AVATAR_SPLATS);
    record(target, limit - 1)[Field.z] = -10;
    return AVATAR_SPLATS;
  });
  renderer.update(camera, 0);
  const geometry = renderer.mesh.geometry;
  assert.equal(geometry.instanceCount, count + AVATAR_SPLATS);
  assert.ok(geometry.getAttribute('aIndex').array.length >= geometry.instanceCount);
  assert.equal(drawnRecord(renderer, 0)[Field.z], -10);
  assert.equal(drawnRecord(renderer, count)[Field.red], 0.75);
  assert.equal(renderer.captureScene(() => {}).count, count);
  const large = renderer.mesh.material.uniforms.uSplats.value;
  assert.ok(large.image.width <= 4096 && large.image.height <= 4096);
  renderer.syncSplats([].values(), [], null);
  renderer.update(camera, 0);
  assert.equal(renderer.mesh.geometry.instanceCount, 0);
  assert.ok(renderer.mesh.material.uniforms.uSplats.value.image.data.length < large.image.data.length / 8);
  renderer.dispose();
});
