import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Ray, Vector3 } from 'three';
import { AVATAR_SPLATS, SCENE_SPLATS, SPLAT_STRIDE } from '../src/types.ts';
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

test('the maximum allocation fits within the WebGL 2 minimum texture size', () => {
  const capacity = 2 ** Math.ceil(Math.log2(SCENE_SPLATS + AVATAR_SPLATS));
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
