import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix3, PerspectiveCamera, Vector3 } from 'three';
import { AssemblySystem } from '../src/editor/assemblySystem.ts';
import { rotationMatrix } from '../src/editor/instanceRotation.ts';
import { localScale } from '../src/editor/instanceScale.ts';
import { InstanceMotion } from '../src/editor/instanceMotion.ts';
import { buildScanAsset } from '../src/io/scanCollision.ts';
import { Field, SPLAT_STRIDE, INDEX_BITS, INDEX_MASK, PREVIEW_FLAG, POSE_MASK, MUTED_FLAG, MOTION_SLOTS } from '../src/splats/layout.ts';
import { SplatRanges } from '../src/splats/splatRanges.ts';
import { SplatAtlas } from '../src/splats/splatAtlas.ts';
import { ShadowAtlas } from '../src/splats/shadowAtlas.ts';
import { HybridSplatRenderer } from '../src/splats/splatRenderer.ts';
import { DepthSorter } from '../src/splats/depthSorter.ts';
import { SplatBounds, VisibleRanges } from '../src/splats/visibility.ts';

const pose = { id: 'airship', blueprintId: 'scan-airship', position: [1, 1, -2],
  rotationX: .13, rotationY: .38, rotationZ: -.52, scale: 1.1, scaleX: .63, scaleY: 1.7,
  tintHex: '#ff7171', tintAmount: .25 };
const empty = { gadgets: [], wires: [] };

test('playback matrices match the CPU export for scaled axes, casters, collisions and reversible animation', () => {
  const n = 8257;
  const data = new Float32Array(n * SPLAT_STRIDE);
  for (let i = 0; i < n; i++) {
    const p = i * SPLAT_STRIDE;
    data.set([Math.sin(i), Math.cos(i), i / n, 1], p);
    data[p + Field.ux] = data[p + Field.vz] = .01;
    data[p + Field.red] = .6;
    data[p + Field.green] = .1;
  }
  const original = data.slice();
  const assembly = new AssemblySystem();
  assembly.setScans([buildScanAsset({ id: pose.blueprintId, name: 'airship', sourceCount: n, data })]);
  const hidden = { ...pose, id: 'hidden', castShadow: false, blueprintId: 'floating-pad' };
  assembly.setClones([hidden, pose]);
  const size = assembly.totalSplatCost();
  const pack = (reuse) => {
    const result = new Float32Array(size * SPLAT_STRIDE);
    assembly.writeCloneSplatsToBuffer(result, 0, size, null, false, false, reuse);
    return result;
  };
  const live = structuredClone(pose);
  const targets = new Map([[pose.id, live]]);
  const base = pack();
  assembly.setMotionTargets(targets, empty);
  const motion = assembly.motion;
  const run = motion.runs.find(r => r.slot === 1);
  assert.equal(run.start, size - n);
  assert.equal(run.slot, 1);
  assert.ok(run.bounds);
  const fixed = pack({ count: 0, keep: assert.fail });
  assert.deepEqual(fixed, base);
  const ranges = new SplatRanges();
  ranges.place(size + 4096, 0, 0, size);
  ranges.setMotion(motion.runs);
  const shadow = new ShadowAtlas(1);
  const atlas = new SplatAtlas(size + 4096);
  atlas.data.set(fixed, ranges.clones.start * SPLAT_STRIDE);
  shadow.pack(atlas, ranges, assembly);
  assert.equal(shadow.geometry.instanceCount, n);
  const first = shadow.geometry.attributes.aIndex.array[0];
  assert.equal(first >>> INDEX_BITS, 1);
  assert.equal(first & INDEX_MASK, ranges.clones.start + run.start);
  assert.equal(shadow.uniforms.uMotion.value[0], run.transform);
  const actual = new Vector3(), expected = new Vector3();
  for (const t of [.08, .39, .75, 1]) {
    Object.assign(live, { position: [-t, t * 3, -3 - t], rotationX: t * 2, rotationY: -t, rotationZ: .67,
      scale: 1 + t, scaleX: .53, scaleY: 1.05, scaleZ: 1.35 + t });
    assembly.advanceMotion(targets, 1);
    motion.update();
    const baked = pack();
    const kept = [];
    assembly.writeCloneSplatsToBuffer(fixed, 0, size, null, true, false, {
      count: size, keep(start, count) { kept.push([start, count]); },
    });
    assert.deepEqual(kept, [[0, size - n], [size - n, n]]);
    assert.deepEqual(fixed, base);
    for (let i = run.start; i < size; i += 37) {
      const p = i * SPLAT_STRIDE;
      for (const field of [Field.x, Field.ux, Field.vx]) {
        expected.fromArray(baked, p + field);
        actual.fromArray(fixed, p + field);
        if (field === Field.x) actual.applyMatrix4(run.transform);
        else actual.applyMatrix3(run.linear);
        assert.ok(actual.distanceTo(expected) < 2e-6);
      }
    }
    shadow.fitSun(atlas, ranges);
    for (let i = run.start; i < size; i += 91) {
      expected.fromArray(baked, i * SPLAT_STRIDE);
      assert.ok(expected.distanceTo(shadow.center) < shadow.radius);
    }
    assert.ok(assembly.animated.get(pose.id).position.every((v, i) => v === live.position[i]));
  }
  assembly.setMotionTargets();
  assert.equal(assembly.motion, undefined);
  assert.deepEqual(pack(), base);
  assert.deepEqual(data, original);
  shadow.dispose();
  atlas.dispose();
});

test('tint keyframes and overflowing transform slots keep CPU streaming, largest movers take priority', () => {
  const clones = Array.from({ length: MOTION_SLOTS + 4 }, (_, i) => ({ ...pose, id: String(i) }));
  const targets = new Map(clones.map(c => [c.id, c]));
  const motion = new InstanceMotion(clones, targets,
    { gadgets: [{ kind: 'keyframe', cloneId: clones.at(-2).id, pose: { tintAmount: 0 } }], wires: [] },
    c => ({ count: c.id === clones.at(-1).id ? 1 : 100 + Number(c.id), data: new Float32Array(150 * SPLAT_STRIDE) }));
  assert.equal(motion.ids.size, MOTION_SLOTS);
  assert.deepEqual(clones.filter(c => !motion.ids.has(c.id)).map(c => c.id), ['0', '1', clones.at(-2).id, clones.at(-1).id]);
  assert.deepEqual(motion.runs.map(r => r.slot), Array.from({length: MOTION_SLOTS}, (_, i) => MOTION_SLOTS - i));
  assert.ok(motion.runs.every((run, i) => !i || run.start === motion.runs[i-1].start + motion.runs[i-1].count));
});

test('camera culling drops only complete off-screen blocks and retains full-depth ordering', () => {
  const size = 64 * 4 + 7;
  const data = new Float32Array(size * SPLAT_STRIDE);
  for (let i = 0; i < size; i++) {
    const k = Math.floor(i / 64);
    const p = i * SPLAT_STRIDE;
    data.set([[0, 100, 2.10, 22, 0][k], .02, k === 1 ? -76 : -2 - (i % 9) * .001], p);
    data[p + Field.ux] = k === 2 ? .4 : .01;
    data[p + Field.vy] = .01;
    if (k === 3) data[p + Field.effectAmount] = .4;
  }
  const camera = new PerspectiveCamera(90, 1, .1, 120);
  camera.updateMatrixWorld();
  const bounds = new SplatBounds(data);
  assert.equal(new SplatBounds(data).blocks, bounds.blocks);
  const ranges = [{ start: 0, count: size, bounds, slot: 3, muted: true }];
  const visible = new VisibleRanges();
  const reduced = visible.collect(camera, ranges);
  assert.deepEqual(reduced.map(r => [r.start, r.count, r.culled]), [[0, 64, false], [64, 64, true], [128, 135, false]]);
  const sorter = new DepthSorter(size);
  sorter.updateCenters(data, 0, size);
  const forward = camera.getWorldDirection(new Vector3());
  sorter.sort(forward, ranges);
  const reference = sorter.order.filter(id => (id & INDEX_MASK) < 64 || (id & INDEX_MASK) >= 128);
  sorter.sort(forward, reduced);
  assert.deepEqual(sorter.order.slice(0, size - 64), reference);
  assert.ok(reference.every(id => (id >>> INDEX_BITS & POSE_MASK) === 3 && id & MUTED_FLAG));
  camera.position.x = 90;
  camera.updateMatrixWorld();
  assert.ok(visible.collect(camera, ranges).at(0).culled);
});

test('small static scenery keeps its onscreen edge, distant copy and unbounded effects', () => {
  const count = 128;
  const data = new Float32Array(count * SPLAT_STRIDE);
  for (let i = 0; i < count; i++) {
    const p = i * SPLAT_STRIDE;
    data.set([i < 64 ? 0 : 3, 0, 0, 1], p);
    data[p + Field.ux] = data[p + Field.vy] = .15;
  }
  const fixed = { ...pose, rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scale: 1 };
  const copies = [
    { ...fixed, id: 'near', position: [5.09, 0, -5] },
    { ...fixed, id: 'far', position: [50.9, 0, -50], scale: 10 },
    { ...fixed, id: 'drift', position: [100, 0, -5] },
  ];
  const effects = data.slice();
  effects[Field.effect] = 4;
  effects[Field.effectAmount] = 1;
  const motion = new InstanceMotion(copies, new Map(), empty, c => ({ count, data: c.id === 'drift' ? effects : data }));
  const painted = values => new InstanceMotion([{ ...copies[0], surfaceStrokes: [{ values, samples: [] }] }], new Map(), empty,
    () => ({ count, data }));
  assert.equal(painted({ profile: 0 }).runs.length, 0);
  assert.equal(painted({ comb: { alignment: .7, spread: 5 } }).runs.length, 0);
  const tinted = painted({ color: [1, .6, .2], roughness: .4, glow: .1, waxMetal: .2 });
  assert.equal(tinted.runs[0].bounds.blocks, motion.runs[0].bounds.blocks);
  const camera = new PerspectiveCamera(90, 1, .1, 100);
  const visible = new VisibleRanges();
  const spans = x => {
    camera.position.x = x;
    camera.updateMatrixWorld();
    return visible.collect(camera, motion.runs).map(r => r.culled ? -r.count : r.count);
  };
  assert.deepEqual(spans(0), [64, -64, 64, -64, 64, -64]);
  assert.deepEqual(spans(-4), [-128, -128, 64, -64]);
  assert.deepEqual(spans(0), [64, -64, 64, -64, 64, -64]);
});

test('editor visibility follows the packed pose, preserves selections and keeps every record for export', () => {
  const assembly = new AssemblySystem();
  const renderer = new HybridSplatRenderer();
  const camera = new PerspectiveCamera(90, 1, .1, 120);
  const copy = (id, x) => ({ ...pose, id, blueprintId: 'floating-pad', scale: .2, position: [x, 0, -4] });
  assembly.setClones([copy('a', 0), copy('b', 40)]);
  const count = assembly.totalSplatCost(), size = count / 2;
  const write = (buf, start, end, kept) => assembly.writeCloneSplatsToBuffer(buf, start, end, null, false, false, kept);
  const sync = () => {
    renderer.syncSplats([].values(), [], null, write, count);
    renderer.setContext(false, false, assembly.displayMarks(false, undefined, true));
  };
  const draw = preview => {
    renderer.update(camera, 0, preview);
    return renderer.mesh.geometry.instanceCount;
  };
  sync();
  assert.equal(draw(), size);
  assert.equal(renderer.mesh.material.uniforms.uPlay.value, false);
  assert.equal(renderer.sceneCount, count);
  const full = new Float32Array(count * SPLAT_STRIDE);
  write(full, 0, count);
  const saved = renderer.captureScene(write).data;
  assert.equal(saved.length, full.length);
  assert.ok(saved.every((v, i) => v === full[i]));
  assert.equal(draw({ delta: new Vector3(-40, 0, 0), runs: [{ start: size, count: size }] }), count);
  assert.equal(draw(), size);
  const b = assembly.getClones()[1];
  b.position[0] = 1;
  sync();
  assert.equal(draw(), count);
  b.position[0] = 40;
  sync();
  assert.equal(draw(), size);
  camera.position.x = 40;
  assert.equal(draw(), size);
  assert.ok(renderer.mesh.geometry.attributes.aIndex.array[0] >= renderer.ranges.clones.start + size);
  camera.position.x = 0;
  renderer.setContext(false, false, assembly.displayMarks(false, b, true));
  assert.equal(draw(), count);
  renderer.dispose();
});

test('rotated scan copies sharing a source keep every visible patch through a full orbit', () => {
  // Offset into a padded atlas. The final partial block also moves in and out.
  const count = 64 * 130 + 7, start = 289, data = new Float32Array(count * SPLAT_STRIDE);
  for (let i = 0; i < count; i++) {
    const p = i * SPLAT_STRIDE, angle = Math.floor(i / 64) * .19;
    data.set([Math.cos(angle) * 5, .005 * (i % 64) - .15, Math.sin(angle) * 5], p);
    data[p + Field.ux] = .03;
    data[p + Field.vy] = .05;
  }
  const copies = [pose, { ...pose, id: 'copy' }];
  const live = copies.map(c => ({ ...c }));
  const m = new InstanceMotion(copies, new Map(live.map(c => [c.id, c])), empty,
    () => ({ count, data }));
  const runs = m.runs.map(r => ({ ...r, start: r.start + start }));
  assert.equal(runs[0].bounds.blocks, runs[1].bounds.blocks);
  assert.notEqual(runs[0].bounds.world, runs[1].bounds.world);
  const view = new PerspectiveCamera(46, 1.35, .1, 18);
  const visible = new VisibleRanges(), point = new Vector3();
  const offsets = [[0, 0], [-.03, -.05], [-.03, .05], [.03, -.05], [.03, .05]];
  let kept = 0, omitted = 0;
  for (let frame = 0; frame < 20; frame++) {
    const a = 2 * Math.PI * frame / 20;
    view.position.set(6 * Math.cos(a), 3, 6 * Math.sin(a));
    view.lookAt(0, 0, 0);
    view.updateMatrixWorld();
    live[0].rotationY = a * .35;
    live[1].position = [Math.cos(a) * 4, 2, 3];
    live[1].scaleX = .45 + .7 * Math.abs(Math.sin(a));
    m.update();
    const expected = live.map(c => rotationMatrix(c).scale(localScale(c)).setPosition(...c.position));
    let cursor = start;
    for (const span of visible.collect(view, runs)) {
      assert.equal(span.start, cursor);
      const run = runs[span.slot - 1];
      assert.ok(span.start + span.count <= run.start + count);
      cursor += span.count;
      if (!span.culled) { kept += span.count; continue; }
      omitted += span.count;
      for (let i = span.start - run.start; i < cursor - run.start; i++) {
        const offset = i * SPLAT_STRIDE;
        for (const [x, y] of offsets) {
          point.fromArray(data, offset);
          point.x += x;
          point.y += y;
          point.applyMatrix4(expected[span.slot - 1]).project(view);
          assert.ok(Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) > 1);
        }
      }
    }
    assert.equal(cursor, start + 2 * count);
  }
  assert.ok(kept > count && omitted > count);
});

test('changing the number of visible spans keeps stable order, motion slots and preview flags', () => {
  const n = 243;
  const data = new Float32Array(n * SPLAT_STRIDE);
  for (let i = 0; i < n; i++) data[i * SPLAT_STRIDE + Field.z] = i % 13;
  const sorter = new DepthSorter(n);
  sorter.updateCenters(data, 0, n);
  const forward = new Vector3(0, 0, 1);
  for (const spans of [3, 81, 5, 0, 41]) {
    const expected = [], ranges = [];
    for (let i = 0; i < spans; i++) {
      const start = i * 3;
      const hidden = i % 4 === 1;
      const muted = i % 3 === 1;
      const slot = i % (MOTION_SLOTS + 1);
      const translation = new Vector3(0, 0, i % 5);
      ranges.push({ start, count: 3, slot, translation, muted, culled: hidden });
      if (hidden) continue;
      const flag = (slot ? slot << INDEX_BITS : PREVIEW_FLAG) | (muted ? MUTED_FLAG : 0);
      for (let id = start; id < start + 3; id++) {
        expected.push({ depth: id % 13 + translation.z, index: (id | flag) >>> 0 });
      }
    }
    sorter.sort(forward, ranges);
    expected.sort((a, b) => b.depth - a.depth);
    assert.deepEqual(Array.from(sorter.order.subarray(0, expected.length)), expected.map(e => e.index));
  }
});

test('isolation, floor substitution, selection transforms and avatar stay in separate draw ranges', () => {
  const r = new SplatRanges();
  r.place(8192, 4, 3, 12);
  r.setSculptRuns([r.sculpt]);
  r.avatar.count = 2;
  const model = { start: 2, count: 8 };
  const raw = r.preview({ delta: new Vector3(.1, 0, 0), linear: new Matrix3(), runs: [model] });
  const marked = r.decorate(raw, [{ start: 0, count: 3, muted: true }, { start: 4, count: 4, floor: pose }], true);
  assert.equal(marked.at(-1), r.avatar);
  const atlas = new SplatAtlas(8192);
  const direction = new Vector3(0, 0, -1);
  atlas.update(direction, marked);
  const list = atlas.geometry.attributes.aIndex.array.slice(0, atlas.geometry.instanceCount);
  assert.equal(list.length, 17);
  for (const id of list) {
    const at = (id & INDEX_MASK) - r.clones.start;
    assert.ok(at < 4 || at >= 8);
    assert.equal((id & PREVIEW_FLAG) === PREVIEW_FLAG, at >= 2 && at < 10);
    assert.equal(!!(id & MUTED_FLAG), at < 3);
  }
  assert.ok(atlas.update(direction, raw));
  assert.equal(atlas.geometry.instanceCount, 21);
  assert.ok(atlas.geometry.attributes.aIndex.array.slice(0, 21).every(id => !(id & MUTED_FLAG)));
  atlas.dispose();
});

test('the cached scenery sort stays identical to a full sort across motion, occlusion and edits', () => {
  const prefix = 70_001, n = prefix + 250;
  const data = new Float32Array(n * SPLAT_STRIDE);
  for (let i = 0; i < n; i++) {
    data.set([Math.sin(i * .066), 0, i % 153 / 100], i * SPLAT_STRIDE);
  }
  data[Field.z] = -80;
  data[SPLAT_STRIDE + Field.z] = 20;
  const sorter = new DepthSorter(n);
  sorter.updateCenters(data, 0, n);
  const fixed = { start: 0, count: prefix };
  const delta = new Vector3();
  const mover = { start: prefix, count: 150, translation: delta, slot: MOTION_SLOTS };
  const end = { start: prefix + 150, count: 100 };
  const ranges = [fixed, mover, end];
  const direction = new Vector3(0, 0, 1);
  const check = () => {
    sorter.sort(direction, ranges);
    // A fresh sort cannot reuse the previous frame's bucket boundaries.
    const fresh = new DepthSorter(n);
    fresh.updateCenters(data, 0, n);
    fresh.sort(direction, ranges);
    const draw = ranges.reduce((sum, r) => sum + (r.culled ? 0 : r.count), 0);
    assert.deepEqual(sorter.order.subarray(0, draw), fresh.order.subarray(0, draw));
  };
  check();
  delta.z = 1;
  check();
  assert.equal(sorter.saved, true);
  mover.culled = true;
  check();
  mover.culled = false;
  mover.muted = true;
  delta.z = 0; // Exact ties with records in the static prefix.
  check();
  delta.z = -100; // Past the original depth interval, still the same scenery.
  check();
  assert.equal(sorter.saved, true);
  delta.z = 2;
  check();
  check();
  assert.equal(sorter.saved, true);
  fixed.muted = true;
  check();
  check();
  direction.set(.21, .04, .78).normalize();
  check();
  check();
  data[2 * SPLAT_STRIDE] = 115;
  assert.equal(sorter.updateCenters(data, 2, 1), true);
  check();
  check();
  ranges.splice(0, 1, { start: 0, count: 70, culled: true }, { start: 70, count: prefix - 70 });
  check();
  check();
  delta.z = -4;
  check();
});

test('a moving depth extreme never reshuffles translucent scenery, with or without reuse', () => {
  const direction = new Vector3(0, 0, 1);
  for (const count of [4096, 70_000]) {
    const sorter = new DepthSorter(count + 2);
    const data = new Float32Array((count + 2) * SPLAT_STRIDE);
    // Overlapping marks on a trim, mixed with points on the opposite side.
    for (let i = 0; i < count; i++) data[i * SPLAT_STRIDE + Field.z] = Math.sin(i * .123) * .002;
    data[Field.z] = 1;
    data[SPLAT_STRIDE + Field.z] = -1;
    sorter.updateCenters(data, 0, count + 2);
    const front = { start: count, count: 1, slot: 1, translation: new Vector3() };
    const back = { start: count + 1, count: 1, slot: 2, translation: new Vector3() };
    const ranges = [{ start: 0, count }, front, back];
    sorter.sort(direction, ranges);
    const fixed = sorter.order.filter(id => !(id & PREVIEW_FLAG));
    assert.equal(fixed.length, count);
    for (const z of [1.05, -2, 4.37, -8, 100, -3, 0]) {
      front.translation.z = z;
      back.translation.z = -z;
      assert.equal(sorter.sort(direction, ranges), count + 2);
      assert.deepEqual(sorter.order.filter(id => !(id & PREVIEW_FLAG)), fixed);
      if (z) {
        assert.equal(sorter.order[0] & INDEX_MASK, z > 0 ? front.start : back.start);
        assert.equal(sorter.order[count + 1] & INDEX_MASK, z > 0 ? back.start : front.start);
      }
      assert.equal(sorter.saved, count >= 65_536);
    }
  }
});

test('streamed poses and particles outside the scene keep their own depth order without changing the grid', () => {
  const atlas = new SplatAtlas(10);
  const ranges = [{ start: 0, count: 3 }, { start: 3, count: 1, floor: pose, culled: true },
    { start: 4, count: 2 }, { start: 7, count: 3 }];
  const direction = new Vector3(0, 0, 1);
  // Physical gap (6), floor (3) and dynamic tail (7+) must not set the initial precision.
  for (const [i, z] of [0, .0001, .0002, 1000, .1, -.1, -500, 6, 10, -8].entries()) {
    atlas.data[i * SPLAT_STRIDE + Field.z] = z;
  }
  atlas.changed(0, 10);
  atlas.preparePlayback(ranges, 7);
  const check = expected => {
    assert.ok(atlas.update(direction, ranges));
    assert.equal(atlas.geometry.instanceCount, expected.length);
    assert.deepEqual(Array.from(atlas.sorter.order.subarray(0, expected.length)), expected);
  };
  check([8, 7, 4, 2, 1, 0, 5, 9]);
  // A streamed clone crosses the entire scene. The late particles change count.
  atlas.data[4 * SPLAT_STRIDE + Field.z] = -90;
  atlas.data[5 * SPLAT_STRIDE + Field.z] = -60;
  atlas.changed(4, 2);
  ranges[3].count = 1;
  check([7, 2, 1, 0, 5, 4]);
  atlas.data[7 * SPLAT_STRIDE + Field.z] = -120;
  atlas.changed(7, 1);
  check([2, 1, 0, 5, 4, 7]);
  // A new play session must take the new authored positions into account.
  atlas.preparePlayback(ranges, 7);
  check([0, 1, 2, 5, 4, 7]);
  atlas.dispose();
});

test('hidden centres preserve exact depth buckets across partial spans, moving poses and edits', () => {
  const n = 11_309, data = new Float32Array(n * SPLAT_STRIDE);
  const sorter = new DepthSorter(n);
  const full = new DepthSorter(n);
  for (let i = 0; i < n; i++) {
    const t = i * .037;
    data.set([Math.sin(t), Math.cos(.2 * t), Math.sin(1.6 * t) * .13], i * SPLAT_STRIDE);
  }
  const spans = [
    { start: 0, count: 2_359 },
    { start: 2_359, count: 5_001, culled: true, translation: new Vector3(), slot: 3 },
    { start: 7_360, count: 3_123 },
    { start: 10_483, count: n - 10_483, culled: true },
  ];
  const check = (first, count) => {
    sorter.updateCenters(data, first, count);
    full.updateCenters(data, first, count);
    for (let i = 0; i < 20; i++) {
      spans[1].translation.set(Math.sin(i), Math.cos(i), i % 3 - 1);
      const dir = new Vector3(Math.cos(i), Math.sin(i), Math.cos(.37 * i)).normalize();
      const visible = sorter.sort(dir, spans);
      full.sort(dir, spans.map(span => ({ ...span, culled: false })));
      const expected = full.order.filter(id => id < 2_359 || (id >= 7_360 && id < 10_483));
      assert.equal(visible, expected.length);
      assert.deepEqual(sorter.order.subarray(0, visible), expected);
    }
  };
  check(0, n);
  // A single edit at a block boundary can change the scene's depth extent.
  data[4_096 * SPLAT_STRIDE + Field.z] = -300;
  check(4_096, 1);
  data[4_096 * SPLAT_STRIDE + Field.z] = 0;
  data[4_095 * SPLAT_STRIDE + Field.x] = 96;
  check(4_095, 2);
  data[(n - 1) * SPLAT_STRIDE + Field.y] = -110;
  check(n - 1, 1);
});

test('local edits, holes and the end of playback invalidate the correct depth bounds', () => {
  const n = 1536, data = new Float32Array(n * SPLAT_STRIDE);
  const sorter = new DepthSorter(n), dir = new Vector3(0, 0, 1);
  const ranges = [{ start: 0, count: 515 }, { start: 540, count: 470 }, { start: 1030, count: 400 }];
  for (let i = 0; i < n; i++) data[i * SPLAT_STRIDE + Field.z] = Math.sin(i) * .07;
  data[520 * SPLAT_STRIDE + Field.z] = 3000; // stale padding between occupied rows
  sorter.updateCenters(data, 0, n);
  const check = () => {
    const fresh = new DepthSorter(n);
    fresh.updateCenters(data, 0, n);
    const size = fresh.sort(dir, ranges);
    assert.equal(sorter.sort(dir, ranges), size);
    assert.deepEqual(sorter.order.subarray(0, size), fresh.order.subarray(0, size));
  };
  check();
  for (const i of [511, 512, 514, 540, 1009, 1030]) {
    const offset = i * SPLAT_STRIDE + Field.z;
    const z = data[offset];
    data[offset] = 80;
    sorter.updateCenters(data, i, 1);
    check();
    data[offset] = z;
    sorter.updateCenters(data, i, 1);
    check();
  }
  ranges[0].count = 521;
  check();
  ranges[0].count = 515;
  check();
  sorter.preparePlayback(n);
  sorter.sort(dir, ranges);
  data[1100 * SPLAT_STRIDE + Field.z] = -90;
  sorter.updateCenters(data, 1100, 1);
  sorter.sort(dir, ranges);
  sorter.preparePlayback();
  check();
});

test('a removed hidden tail invalidates depth limits even at constant visible count', () => {
  const atlas = new SplatAtlas(4);
  const ranges = [{ start: 0, count: 3 }, { start: 3, count: 1, culled: true }];
  const direction = new Vector3(0, 0, 1);
  for (const [i, z] of [0, .02, .1, 512].entries()) atlas.data[i * SPLAT_STRIDE + Field.z] = z;
  atlas.changed(0, 4);
  assert.ok(atlas.update(direction, ranges));
  const ids = () => Array.from(atlas.geometry.attributes.aIndex.array.slice(0, 3));
  assert.deepEqual(ids(), [2, 1, 0]);
  atlas.data[3 * SPLAT_STRIDE + Field.z] = 1024;
  atlas.changed(3, 1);
  assert.ok(atlas.update(direction, ranges));
  assert.deepEqual(ids(), [1, 2, 0]);
  ranges.pop();
  assert.ok(atlas.update(direction, ranges));
  assert.deepEqual(ids(), [2, 1, 0]);
  assert.equal(atlas.update(direction, ranges), false);
  atlas.dispose();
});

test('static order survives interleaved movers, clipped spans and exact ties in a repeated model', () => {
  const n = 96_807, data = new Float32Array(n * SPLAT_STRIDE);
  for (let i = 0; i < n; i++) {
    data[i * SPLAT_STRIDE + Field.x] = i % 9;
    data[i * SPLAT_STRIDE + Field.z] = (i % 41) / 10;
  }
  const sorter = new DepthSorter(n);
  const a = { start: 0, count: 800, slot: 1, translation: new Vector3() };
  const b = { start: 46_000, count: 800, slot: MOTION_SLOTS, translation: new Vector3() };
  const c = { start: 95_000, count: n - 95_000, translation: new Vector3() };
  const ranges = [a, { start: 800, count: 45_200, muted: true }, b, { start: 46_800, count: 48_200 }, c];
  const dir = new Vector3(0, 0, 1);
  data[801 * SPLAT_STRIDE + Field.z] = -12;
  data[900 * SPLAT_STRIDE + Field.z] = 13;
  sorter.updateCenters(data, 0, n);
  const check = reuse => {
    const actual = sorter.sort(dir, ranges);
    const full = new DepthSorter(n);
    full.updateCenters(data, 0, n);
    const expected = full.sort(dir, ranges);
    assert.equal(sorter.saved, reuse);
    assert.equal(actual, expected);
    assert.deepEqual(sorter.order.subarray(0, actual), full.order.subarray(0, expected));
  };
  check(false);
  check(true);
  b.translation.z = .8;
  a.translation.z = 1;
  c.translation.z = -.8;
  check(true);
  // The mover splits, but no static interval has changed.
  ranges.splice(2, 1, { ...b, count: 384, culled: true }, { ...b, start: 46_384, count: 416 });
  check(true);
  ranges.splice(2, 2, b);
  check(true);
  c.translation.z = -30;
  check(true);
  c.translation.z = 0;
  check(true);
  check(true);
  // Reordering fixed spans invalidates the ID tie-break.
  [ranges[1], ranges[3]] = [ranges[3], ranges[1]];
  check(false);
  check(false);
});
