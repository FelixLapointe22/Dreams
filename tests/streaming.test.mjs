import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Ray, Vector3 } from 'three';
import { AVATAR_SPLATS, SPLAT_STRIDE } from '../src/types.ts';
import { Field, SPLATS_PER_ROW } from '../src/splats/layout.ts';
import { HybridSplatRenderer } from '../src/splats/splatRenderer.ts';
import { writePaintSplats } from '../src/splats/paintSplats.ts';
import { paintBounds } from '../src/splats/paintBounds.ts';
import { screenCoverage } from '../src/splats/coverage.ts';
import { drawingRatio } from '../src/editor/viewport/resolution.ts';

function brick(id, count = 64) {
  const data = new Float32Array(count * SPLAT_STRIDE);
  for (let i = 0; i < count; i++) {
    data[i * SPLAT_STRIDE] = id;
    data[i * SPLAT_STRIDE + Field.red] = i / 100;
  }
  return { data, count, revision: 0 };
}

function paint(id, count) {
  return {
    profile: 0, anisotropy: 1, looseness: 1, ruffle: 0, glow: 0, roughness: 0.5,
    samples: Array.from({ length: count }, (_, i) => ({
      position: [id, i, 0], tangent: [1, 0, 0], normal: [0, 1, 0],
      radius: 0.25, opacity: 0.85, color: [0.2, 0.5, 0.8],
    })),
  };
}

// Simulate a completed upload. Everything written since the preceding draw
// must be covered by the pending row spans. Also check all authored ties.
function draw(renderer, expected, previous) {
  renderer.update(new PerspectiveCamera(), 0);
  const geometry = renderer.mesh.geometry;
  const texture = renderer.mesh.material.uniforms.uSplats.value;
  const data = texture.image.data;
  const order = geometry.getAttribute('aIndex').array;
  let gpu = previous?.buffer;
  const changed = texture !== previous?.texture || texture.version !== previous?.version;
  if (changed && !texture.updateRanges.length) gpu = data.slice();
  else if (changed) for (const { start, count } of texture.updateRanges) {
    assert.equal(start % 4, 0);
    assert.equal(count % 4, 0);
    assert.ok(start % (texture.image.width * 4) + count <= texture.image.width * 4);
    gpu.set(data.subarray(start, start + count), start);
  }
  texture.clearUpdateRanges();
  texture.onUpdate(texture);
  const visible = new Float32Array(expected.length);
  assert.equal(geometry.instanceCount, expected.length / SPLAT_STRIDE);
  for (let i = 0; i < geometry.instanceCount; i++) {
    const offset = order[i] * SPLAT_STRIDE;
    visible.set(gpu.subarray(offset, offset + SPLAT_STRIDE), i * SPLAT_STRIDE);
  }
  assert.deepEqual(visible, expected);
  assert.deepEqual(renderer.captureScene(() => {}).data, expected);
  return { buffer: gpu, texture, version: texture.version };
}

test('the baseline 500k allocation fits within the WebGL 2 minimum texture size', () => {
  const capacity = 2 ** Math.ceil(Math.log2(500_000 + AVATAR_SPLATS));
  const width = SPLATS_PER_ROW * SPLAT_STRIDE / 4;
  assert.ok(Number.isInteger(width) && width <= 2048);
  assert.ok(Math.ceil(capacity / SPLATS_PER_ROW) <= 2048);
});

test('an append writer without a reservation never overwrites the last padded sculpt brick', () => {
  const renderer = new HybridSplatRenderer();
  const bricks = [brick(7, 512), brick(8, 89)];
  const clone = brick(9, 60);
  renderer.syncSplats(bricks.values(), [], null, (data, start) => {
    data.set(clone.data, start * SPLAT_STRIDE);
    return clone.count;
  });
  const expected = new Float32Array((512 + 89 + clone.count) * SPLAT_STRIDE);
  expected.set(bricks[0].data);
  expected.set(bricks[1].data, 512 * SPLAT_STRIDE);
  expected.set(clone.data, (512 + 89) * SPLAT_STRIDE);
  draw(renderer, expected);
  renderer.dispose();
});

test('a local edit preserves remote bricks, stroke seeds and clone data through undo and relocation', () => {
  const renderer = new HybridSplatRenderer();
  const bricks = Array.from({ length: 80 }, (_, i) => brick(i));
  const original = bricks[0];
  const strokes = [paint(200, 4), paint(201, 90), paint(202, 42)];
  const cloned = brick(333, 1024);
  let gpu;
  function pack() {
    const count = bricks.reduce((sum, b) => sum + b.count, 0);
    const samples = strokes.reduce((sum, s) => sum + s.samples.length, 0);
    const expected = new Float32Array((count + samples + cloned.count) * SPLAT_STRIDE);
    let offset = 0;
    for (const b of bricks) {
      expected.set(b.data, offset);
      offset += b.data.length;
    }
    writePaintSplats(expected, count, count + samples, strokes, null);
    expected.set(cloned.data, (count + samples) * SPLAT_STRIDE);
    renderer.syncSplats(bricks.values(), strokes, null, (data, start, limit, reuse) => {
      if (reuse.count === cloned.count) reuse.keep(start, cloned.count);
      else data.set(cloned.data, start * SPLAT_STRIDE);
      return cloned.count;
    }, cloned.count);
    return expected;
  }
  gpu = draw(renderer, pack());
  const texture = renderer.mesh.material.uniforms.uSplats.value;
  const last = renderer.mesh.geometry.getAttribute('aIndex').getX(5119);
  bricks[0] = brick(99, 66);
  const changed = pack();
  const floats = texture.updateRanges.reduce((sum, r) => sum + r.count, 0);
  assert.ok(floats > 0 && floats < 600 * SPLAT_STRIDE, 'only the first group should move');
  gpu = draw(renderer, changed, gpu);
  assert.equal(renderer.mesh.geometry.getAttribute('aIndex').getX(5121), last);
  bricks[0] = original;
  gpu = draw(renderer, pack(), gpu);
  strokes[0] = paint(888, 4);
  const tinted = pack();
  const paintOffset = renderer.mesh.geometry.getAttribute('aIndex').getX(5120) * SPLAT_STRIDE;
  // Four records, and only the shared endpoint texels if the stroke starts
  // halfway through an RGBA pixel.
  const alignedSize = 4 * SPLAT_STRIDE + (paintOffset % 4 === 0 ? 0 : 4);
  assert.equal(texture.updateRanges.reduce((sum, r) => sum + r.count, 0), alignedSize);
  gpu = draw(renderer, tinted, gpu);
  // A new dab can arrive before the preceding texture update has been drawn.
  bricks[2] = brick(444, 221);
  pack();
  strokes[1] = paint(222, 8);
  gpu = draw(renderer, pack(), gpu);
  bricks.unshift(brick(999, 33_000));
  gpu = draw(renderer, pack(), gpu);
  bricks.shift();
  draw(renderer, pack(), gpu);
  renderer.dispose();
});

test('a resized atlas leaves room for the next stroke without moving the new backdrop', () => {
  const renderer = new HybridSplatRenderer(1024);
  const strokes = [paint(2, 20)];
  function pack(clay, clones) {
    const chunk = brick(1, clay);
    const backdrop = brick(3, clones);
    const expected = new Float32Array((clay + 20 + clones) * SPLAT_STRIDE);
    expected.set(chunk.data);
    writePaintSplats(expected, clay, clay + 20, strokes, null);
    expected.set(backdrop.data, (clay + 20) * SPLAT_STRIDE);
    renderer.syncSplats([chunk].values(), strokes, null, (data, start, limit, reuse) => {
      if (reuse.count === clones) reuse.keep(start, clones);
      else data.set(backdrop.data, start * SPLAT_STRIDE);
      return clones;
    }, clones);
    return expected;
  }

  let gpu = draw(renderer, pack(760, 90));
  gpu = draw(renderer, pack(760, 20_000), gpu);
  const { paint: marks, clones } = renderer.ranges;
  const starts = [marks.start, clones.start];
  const next = pack(824, 20_000);
  assert.deepEqual([marks.start, clones.start], starts);
  const dirty = gpu.texture.updateRanges.reduce((n, r) => n + r.count, 0);
  assert.ok(dirty > 0 && dirty <= 824 * SPLAT_STRIDE);
  draw(renderer, next, gpu);
  renderer.dispose();
});

test('paint picking includes the sample radius and follows an append without touching history', () => {
  const original = paint(0, 1);
  const ray = new Ray(new Vector3(0.54, 0, 1), new Vector3(0, 0, -1));
  assert.ok(ray.intersectsBox(paintBounds(original)));
  const active = { ...original, samples: original.samples.slice() };
  assert.ok(!paintBounds(active).containsPoint(new Vector3(12, 0, 0)));
  active.samples.push(paint(12, 1).samples[0]);
  assert.ok(paintBounds(active).containsPoint(new Vector3(12, 0, 0)));
  assert.ok(!paintBounds(original).containsPoint(new Vector3(12, 0, 0)));
});

test('the viewport budget reacts to projected coverage and leaves small Retina projects sharp', () => {
  const camera = new PerspectiveCamera(46, 1.6, 0.08, 160);
  const data = brick(0, 2).data;
  data[Field.ux] = data[Field.vy] = 0.1;
  data[Field.z] = -4;
  data[SPLAT_STRIDE + Field.z] = 4;
  const view = () => screenCoverage(camera, data, [{ start: 0, count: 2 }], 2);
  const far = view();
  data[Field.z] *= 0.5;
  assert.ok(Math.abs(view() - far * 4) < 1e-6);
  data[Field.x] = 100;
  assert.equal(view(), 0);
  const ratio = (n, coverage) => drawingRatio(1440, 900, 2, n, coverage);
  assert.equal(ratio(30_000, 32), 2);
  assert.ok(ratio(500_000, 850) < ratio(500_000, 50));
  assert.ok(ratio(500_000, 850) > 0);
});

test('a growing ribbon keeps the exact full depth order and uploads only the changed suffix', () => {
  const renderer = new HybridSplatRenderer(), full = new HybridSplatRenderer();
  const camera = new PerspectiveCamera();
  const clay = [brick(3, 2048)];
  const scene = brick(4, 3271);
  for (let i = 0; i < scene.count; i++) scene.data[i * SPLAT_STRIDE + 2] = -(i % 87);
  const prior = [paint(8, 4)], active = paint(4, 1);
  active.samples[0].position[2] = -7;
  const sync = r => {
    r.syncSplats(clay.values(), prior, active, (data, start) => {
      data.set(scene.data, start * SPLAT_STRIDE);
      return scene.count;
    }, scene.count);
    r.setContext(false, false, []);
  };
  const gpu = new Uint32Array(renderer.atlas.sorter.order.length);
  const check = () => {
    sync(full);
    renderer.update(camera, 0);
    full.update(camera, 0);
    const index = renderer.mesh.geometry.getAttribute('aIndex');
    const n = renderer.mesh.geometry.instanceCount;
    const first = index.updateRanges[0]?.start;
    for (const { start, count } of index.updateRanges) gpu.set(index.array.subarray(start, start + count), start);
    index.clearUpdateRanges();
    assert.equal(n, full.mesh.geometry.instanceCount);
    assert.deepEqual(gpu.subarray(0, n), full.atlas.sorter.order.subarray(0, n));
    assert.deepEqual(renderer.captureScene(() => {}).data, full.captureScene(() => {}).data);
    return first;
  };
  sync(renderer);
  assert.equal(check(), 0);
  let furthest = -86;
  for (const depth of [-7, -3, -7, -.5, -75, -50, -3, -9, -90, -90, -7]) {
    const sample = paint(1, 1).samples[0];
    sample.position[2] = depth;
    active.samples.push(sample, sample);
    assert.ok(renderer.extendPaint(prior, active));
    const first = check();
    if (depth >= furthest) assert.ok(first > 0, 'a stable prefix was not retained');
    else assert.equal(first, 0);
    furthest = Math.min(depth, furthest);
  }
  camera.rotateY(.4);
  active.samples.push(...paint(3, 2).samples);
  assert.ok(renderer.extendPaint(prior, active));
  assert.equal(check(), 0);
  active.samples.push(...paint(2, 77).samples);
  assert.ok(renderer.extendPaint(prior, active));
  assert.equal(check(), 0);
  assert.equal(renderer.extendPaint(prior, paint(8, 1)), false);
  active.samples.push(...paint(4, 20_000).samples);
  assert.equal(renderer.extendPaint(prior, active), false);
  renderer.dispose(); full.dispose();
});

test('append keeps the stroke seeds and the first untouched sample across several surface gaps', () => {
  const renderer = new HybridSplatRenderer();
  const prior = [paint(1, 3), paint(2, 4)], first = paint(3, 3), last = paint(6, 3);
  renderer.syncSplats([].values(), prior, first);
  first.samples.push(...paint(3, 2).samples);
  prior.push(first, paint(4, 4), paint(5, 1));
  const compare = active => {
    assert.ok(renderer.extendPaint(prior, active));
    const expected = new Float32Array(renderer.sceneCount * SPLAT_STRIDE);
    writePaintSplats(expected, 0, renderer.sceneCount, prior, active);
    assert.deepEqual(renderer.captureScene(() => {}).data, expected);
  };
  compare(last);
  last.samples.push(...paint(6, 24).samples);
  prior.push(last);
  compare(null);
  compare(paint(7, 11));
  renderer.dispose();
});

test('a first brush mark never writes into a gap occupied by the last sculpt brick', () => {
  const renderer = new HybridSplatRenderer();
  const clay = [brick(2, 512), brick(3, 256)];
  renderer.syncSplats(clay.values(), [], null);
  const before = renderer.captureScene(() => {}).data;
  assert.equal(renderer.extendPaint([], paint(4, 2)), false);
  assert.deepEqual(renderer.captureScene(() => {}).data, before);
  renderer.dispose();
});

test('a background of direct paint protects small marks and grows the live, unfiltered ribbon', () => {
  const renderer = new HybridSplatRenderer(), camera = new PerspectiveCamera();
  const n = 131_072, unit = paint(0, 1), active = paint(0, 1);
  unit.samples[0].position = [0, 0, -40];
  unit.samples[0].radius = .009;
  const mural = { ...unit, samples: Array(n).fill(unit.samples[0]) };
  active.samples[0].position = [0, 0, -4];
  const past = [mural, unit];
  const draw = (amount = 1, protect = 0) => {
    renderer.update(camera, 0, undefined, amount ? { amount, focal: 600, protect } : undefined);
    return renderer.mesh.geometry.instanceCount;
  };
  const sync = () => {
    renderer.syncSplats([].values(), past, active);
    renderer.setContext(false, false, []);
  };
  sync();
  assert.equal(draw(), n / 2 + 2);
  active.samples.push(...Array(42).fill(unit.samples[0]));
  assert.ok(renderer.extendPaint(past, active));
  assert.equal(draw(), n / 2 + 44);
  assert.equal(draw(1, 41), n + 44);
  assert.equal(draw(), n / 2 + 44);
  assert.equal(draw(0), n + 44);
  assert.equal(renderer.sceneCount, n + 44);
  const side = { ...unit.samples[0], position: [800, 0, -40] };
  past[0] = { ...mural, samples: Array(n).fill(side) };
  sync();
  assert.equal(draw(), 44);
  past[0] = mural;
  sync();
  assert.equal(draw(), n / 2 + 44);
  renderer.dispose();
});

test('a changed sculpture refreshes just its affected visibility bounds without moving the brush', () => {
  const renderer = new HybridSplatRenderer(), camera = new PerspectiveCamera();
  const chunks = [brick(0, 65_536), brick(0, 65_536)];
  for (const c of chunks) {
    for (let j = 0; j < c.count; j++) c.data[j * SPLAT_STRIDE + 2] = -45;
  }
  const sync = () => {
    renderer.syncSplats(chunks.values(), [], null);
    renderer.setContext(false, false, []);
    renderer.update(camera, 0, undefined, { amount: 1, focal: 800, protect: 3 });
    return renderer.mesh.geometry.instanceCount;
  };
  assert.equal(sync(), 32_768);
  for (let j = 0; j < chunks[0].count; j++) chunks[0].data[j * SPLAT_STRIDE + 2] = -2;
  chunks[0].revision++;
  assert.equal(sync(), 81_920);
  for (let j = 0; j < chunks[0].count; j++) chunks[0].data[j * SPLAT_STRIDE] = 35;
  chunks[0].revision++;
  assert.equal(sync(), 16_384);
  assert.equal(renderer.sceneCount, 131_072);
  renderer.dispose();
});
