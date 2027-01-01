import assert from 'node:assert/strict';
import test from 'node:test';
import { Frustum, Matrix4, PerspectiveCamera, Plane, Vector3 } from 'three';
import { EditPreview } from '../src/editor/viewport/editPreview.ts';
import { HybridSplatRenderer } from '../src/splats/splatRenderer.ts';
import { SplatBounds } from '../src/splats/visibility.ts';
import { SplatAtlas } from '../src/splats/splatAtlas.ts';
import { FADING_DETAIL, Field, INDEX_BITS, INDEX_MASK, RIBBON_DETAIL, SPLAT_STRIDE } from '../src/splats/layout.ts';

const sample = (n = 257) => {
  const data = new Float32Array(n * SPLAT_STRIDE);
  for (let i = 0; i < n; ++i) {
    const k = SPLAT_STRIDE * i;
    data[k] = (i % 16 - 7.5) * .02;
    data[k + 1] = (Math.floor(i / 16) - 7.5) * .02;
    data[k + 2] = (i % 9 - 4) * .002;
    data[k + Field.ux] = .025;
    data[k + Field.vy] = .025;
    data[k + Field.opacity] = 1;
  }
  return data;
};

test('editing settles gradually, stays precise at the brush and stops immediately for playback', () => {
  const view = new PerspectiveCamera();
  const state = new EditPreview();
  const tick = (ms, enabled = true, point) => state.update(view, 800, 1_100_000, ms, enabled ? 'auto' : 'full', point)?.amount ?? 0;
  assert.equal(tick(0), 0);
  for (let i = 1; i <= 10; i++) {
    view.position.x += .1;
    assert.ok(tick(i * 16) > 0);
  }
  assert.equal(tick(170), 1);
  const brush = new Vector3(1, 0, -12);
  assert.equal(tick(220, true, brush), 1);
  const depth = state.protect;
  assert.ok(depth > 12);
  tick(240, true, brush.setZ(-4));
  assert.equal(state.protect, depth);
  assert.equal(tick(350), 1);
  assert.ok(tick(390) < 1 && state.amount > 0);
  for (let t = 410; t <= 600; t += 20) tick(t);
  assert.equal(state.amount, 0);
  view.zoom = 2;
  view.updateProjectionMatrix();
  assert.ok(tick(620) > 0);
  assert.equal(tick(640, false), 0);
  assert.equal(tick(660), 0);
  assert.equal(state.update(view, 800, 50_000, 680, 'fast', brush), undefined);
  assert.equal(state.update(view, 800, 350_000, 740, 'auto', brush), undefined);
  assert.ok(state.update(view, 800, 350_000, 760, 'fast', brush));
  assert.equal(state.update(view, 800, 350_000, 780, 'full', brush), undefined);
});

test('freehand detail follows the drawing plane across the screen without protecting the whole foreground', () => {
  const camera = new PerspectiveCamera(), state = new EditPreview();
  const plane = new Plane(new Vector3(0, 0, 1), 45);
  const point = new Vector3(0, 0, -45);
  const step = ms => state.update(camera, 666, 2_500_000, ms, 'auto', point, false, plane);
  step(0);
  step(50);
  step(100);
  assert.equal(state.amount, 1);
  assert.equal(state.protectFrom, 44);
  assert.equal(state.protect, 46);
  point.x = 24;
  step(125);
  assert.equal(state.protectFrom, 44);
  assert.equal(state.protect, 46);

  const data = sample(320);
  const depths = [1, 20, 43.95, 46.05, 75];
  for (let i = 0; i < 320; ++i) data[i * SPLAT_STRIDE + 2] -= depths[Math.floor(i / 64)];
  const bounds = new SplatBounds(data);
  // The third and fourth blocks overlap the working plane at their edges.
  assert.deepEqual(bounds.project(camera.projectionMatrix, new Frustum(), 320, undefined, state), [64, 64, 128, 64]);
  assert.deepEqual(bounds.detailBySpan, [0, 2, 0, 2]);
  state.update(camera, 666, 2_500_000, 150, 'auto');
  state.update(camera, 666, 2_500_000, 175, 'auto', point);
  assert.equal(state.protectFrom, 0);
  assert.ok(state.protect > 46);
});

test('the same footprint gets the same detail, preserving the brush and small objects', () => {
  const view = new PerspectiveCamera();
  const region = { amount: 1, focal: 750, protect: 0 };
  const data = sample();
  const level = (distance, scale, size = 257) => {
    const bounds = new SplatBounds(data);
    bounds.world.makeScale(scale, scale, scale).setPosition(0, 0, -distance);
    const m = new Matrix4().multiplyMatrices(view.projectionMatrix, bounds.world);
    bounds.project(m, new Frustum(), size, undefined, region);
    return bounds.detailBySpan[0];
  };
  assert.equal(level(1, 1), 0);
  assert.equal(level(50, 1), 2);
  assert.equal(level(50, 1, 39), 0);
  for (const z of [1, 2.8, 4.5, 8, 12, 20, 50]) assert.equal(level(z, 1), level(z * 10, 10));
  region.protect = 51;
  assert.equal(level(50, 1), 0);
});

test('the editor thins nested subsets without changing depth ties, including partial blocks', () => {
  const atlas = new SplatAtlas(2048), forward = new Vector3(0, 0, -1);
  const offset = 59, n = 263;
  atlas.data.set(sample(n), offset * SPLAT_STRIDE);
  atlas.changed(offset, n);
  const order = (detail, cut = 0) => {
    atlas.update(forward, [{ start: offset, count: cut, culled: true },
      { start: offset + cut, count: n - cut, detail }]);
    return Array.from(atlas.geometry.getAttribute('aIndex').array.slice(0, atlas.geometry.instanceCount));
  };
  const ids = a => a.map(v => v & INDEX_MASK);
  const full = order(0), half = order(1), quarter = order(2), eighth = order(3);
  assert.equal(half.length, 135);
  assert.equal(quarter.length, 71);
  assert.deepEqual(ids(half), full.filter(id => ids(half).includes(id)));
  assert.deepEqual(ids(quarter), ids(half).filter(id => ids(quarter).includes(id)));
  assert.equal(eighth.length, 39);
  assert.deepEqual(ids(eighth), ids(quarter).filter(id => ids(eighth).includes(id)));
  for (const level of [1, 2, 3]) {
    const steady = order(level);
    const transition = order(-level);
    assert.deepEqual(ids(transition), full);
    assert.deepEqual(transition.filter(v => v >>> INDEX_BITS !== FADING_DETAIL), steady);
    assert.deepEqual(order(level, 64), steady.filter(v => (v & INDEX_MASK) >= offset + 64));
  }
  assert.deepEqual(order(0), full);
  atlas.dispose();
});

test('the renderer keeps live paint, saved records and playback independent of editor detail', () => {
  const renderer = new HybridSplatRenderer(), camera = new PerspectiveCamera();
  const data = sample(256);
  const write = (dst, start) => {
    dst.set(data, start * SPLAT_STRIDE);
    for (let i = start; i < start + 256; ++i) dst[i * SPLAT_STRIDE + 2] -= 30;
    return 256;
  };
  const bounds = new SplatBounds(data);
  bounds.world.makeTranslation(0, 0, -30);
  const context = () => renderer.setContext(false, false, [{ start: 0, count: 256, bounds }]);
  const draw = detail => {
    renderer.update(camera, 0, undefined, detail);
    return renderer.mesh.geometry.instanceCount;
  };
  const detail = { amount: 1, focal: 750, protect: 0 };
  renderer.syncSplats([].values(), [], null, write, 256);
  context();
  assert.equal(draw(), 256);
  const full = renderer.captureScene(write);
  assert.equal(draw(detail), 64);
  assert.deepEqual(renderer.captureScene(write), full);
  assert.equal(draw({ ...detail, protect: 31 }), 256);
  assert.equal(draw({ ...detail, protect: 46 }), 256);
  assert.equal(draw({ ...detail, protect: 46, protectFrom: 44 }), 64);
  assert.equal(draw({ ...detail, protect: 46 }), 256);
  assert.equal(draw(detail), 64);
  assert.equal(draw(), 256);
  renderer.syncSplats([].values(), [], null, write, 256, []);
  context();
  assert.equal(draw(detail), 256);
  assert.equal(renderer.mesh.material.uniforms.uEditPreview.value, 0);
  renderer.dispose();
});

test('one model can cross the working surface and extend into the distance', () => {
  const data = sample(192), camera = new PerspectiveCamera(), view = camera.projectionMatrix;
  for (let i = 0; i < 192; i++) data[i * SPLAT_STRIDE + 2] -= i < 64 ? 3 : i < 128 ? 6 : 75;
  const bounds = new SplatBounds(data), lens = new Frustum();
  const detail = { amount: 1, focal: 750, protect: 5, fast: true };
  const spans = bounds.project(view, lens, 192, undefined, detail);
  assert.deepEqual(spans, [64, 64, 64]);
  assert.deepEqual(bounds.detailBySpan, [0, 2, 3]);
  assert.deepEqual(bounds.project(view, lens, 192), [192]);
  assert.deepEqual(bounds.detailBySpan, [0]);
});

test('ribbons keep uniform spacing during the fade and skip isolated or transverse accents', () => {
  const data = sample(192);
  for (let i = 0; i < 192; i++) {
    const k = i * SPLAT_STRIDE;
    data[k] = i < 64 ? (i - 32) * .02 : 0;
    data[k + 1] = i < 64 ? 0 : i < 128 ? (i - 96) * .02 : (i % 2) * .3;
    data[k + 2] = -40;
  }
  const view = new PerspectiveCamera(), lens = new Frustum(), bounds = new SplatBounds(data, true);
  assert.deepEqual(bounds.project(view.projectionMatrix, lens, 192, undefined,
    { amount: 1, focal: 700, protect: 0, fast: true }), [64, 128]);
  assert.deepEqual(bounds.detailBySpan, [RIBBON_DETAIL, 0]);
  const atlas = new SplatAtlas(2048);
  atlas.data.set(data); atlas.changed(0, 192);
  const draw = detail => {
    atlas.update(new Vector3(0, 0, -1), [{ start: 0, count: 64, detail }, { start: 64, count: 128 }]);
    return Array.from(atlas.geometry.getAttribute('aIndex').array.slice(0, atlas.geometry.instanceCount));
  };
  const full = draw(0), reduced = draw(RIBBON_DETAIL);
  assert.deepEqual(reduced.map(v => v & INDEX_MASK), full.filter(id => id >= 64 || id % 2 === 0));
  assert.deepEqual(draw(-RIBBON_DETAIL).filter(v => v >>> INDEX_BITS !== FADING_DETAIL), reduced);
  assert.deepEqual(draw(0), full);
  atlas.dispose();
});
