import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { SdfEngine } from '../src/sdf/sdfEngine.ts';
import { ProjectionQueue } from '../src/sdf/projectionQueue.ts';
import { compilePrimitive, createSample, evaluateField, sampleMaterial } from '../src/sdf/field.ts';
import { sampleBrick, samplingGrid } from '../src/sdf/brickSampler.ts';
import { projectBricks } from '../src/sdf/projection.ts';
import { Field, vectorLength } from '../src/splats/layout.ts';
import { SPLAT_STRIDE } from '../src/types.ts';

function sphere(x, overrides = {}) {
  return {
    type: 'sphere', id: String(x), op: 'add', position: [x, 0, 0], scale: [0.46, 0.46, 0.46],
    quaternion: [0, 0, 0, 1], blend: 0.24, color: [0.7, 0.3, 0.05],
    profile: 0, roughness: 0.6, looseness: 1, glow: 0, ruffle: 0.12, ...overrides,
  };
}

// Incremental tiles need not be inserted in the same order as a new scene.
function tiles(sdf) {
  return Array.from(sdf.getBrickChunks(), c => c.data.slice(0, c.count * SPLAT_STRIDE))
    .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
}

function reference(sdf, detail) {
  const fresh = new SdfEngine();
  fresh.setPrimitives(sdf.getPrimitives(), detail);
  return tiles(fresh);
}

test('1× projects smaller splats and roughly six times as many points on a standard round brush', () => {
  const shapes = [sphere(0)];
  const sdf = new SdfEngine();
  sdf.setPrimitives(shapes);
  const measure = () => {
    const chunks = Array.from(sdf.getBrickChunks());
    return {
      count: chunks.reduce((total, chunk) => total + chunk.count, 0),
      width: vectorLength(chunks[0].data, Field.ux),
    };
  };
  const normal = measure();
  assert.equal(sdf.setDetail(1), false);
  sdf.setDetail(0.4);
  const coarse = measure();
  const oldGrid = projectBricks(shapes.map(compilePrimitive), 0.125);
  const oldCount = Array.from(oldGrid.values()).reduce((n, tile) => n + tile.weights.offsets.length - 1, 0);
  assert.equal(coarse.count, oldCount);
  assert.ok(normal.count > 5 * coarse.count && normal.count < 7 * coarse.count);
  assert.ok(Math.abs(normal.width / coarse.width - 13 / 32) < 1e-6);
  sdf.setDetail(1.55);
  assert.ok(measure().count > 2 * normal.count);
  sdf.setDetail(1);
  assert.deepEqual(measure(), normal);
  assert.deepEqual(sdf.getPrimitives(), shapes);
});

test('a flattened cylinder has a single, continuous rim at its true radius', () => {
  const shape = sphere(0, { type: 'cylinder', scale: [1.35, 0.22, 1.35] });
  const sdf = new SdfEngine();
  sdf.setPrimitives([shape]);
  const sectors = new Set();
  for (const { count, data } of sdf.getBrickChunks()) {
    for (let i = 0; i < count * SPLAT_STRIDE; i += SPLAT_STRIDE) {
      // Ignore the rounded transition to the caps.
      if (Math.abs(data[i + Field.y]) > 0.12) continue;
      const x = data[i + Field.x], z = data[i + Field.z];
      assert.ok(Math.abs(Math.hypot(x, z) - 0.82 * shape.scale[0]) < 0.001);
      sectors.add(Math.floor((Math.atan2(z, x) / (2 * Math.PI) + 0.5) * 32) % 32);
    }
  }
  assert.equal(sectors.size, 32);
});

test('group culling preserves sample order, normals and materials on both sides of tile seams', () => {
  let points = 0;
  for (const type of ['pyramid', 'cone', 'box']) {
    const base = [
      sphere(0, { type, scale: [1.3, .25, .72], quaternion: [.1, .25, -.4, .91] }),
      sphere(.22, { type: 'sphere', op: 'sub', blend: .07, scale: [.16, .16, .16] }),
    ].map(compilePrimitive);
    // Extra sources switch on grouped projection. They cannot change the field here.
    const crowded = [...base, ...Array.from({ length: 7 }, (_, i) => compilePrimitive(sphere(i + 6)))];
    const indices = new Map(crowded.map((p, i) => [p, i]));
    for (const detail of [.4, 1, 1.55]) {
      const grid = samplingGrid(.05 / detail);
      for (let x = -2; x < 2; x++) for (let y = -1; y <= 0; y++) for (let z = -1; z <= 0; z++) {
        const expected = sampleBrick(base, indices, grid, x, y, z);
        const actual = sampleBrick(crowded, indices, grid, x, y, z);
        assert.deepEqual(actual, expected);
        if (actual) points += actual.samples.length / 9;
      }
    }
  }
  assert.ok(points > 5000);
});

test('local lists preserve the exact field throughout a neighborhood of mixed solids and cuts', () => {
  const list = Array.from({ length: 48 }, (_, i) => compilePrimitive(sphere(0.12 * i - 2.4, {
    type: ['sphere', 'capsule', 'torus', 'box', 'cylinder', 'cone', 'pyramid'][i % 7],
    op: i % 4 ? 'add' : 'sub', quaternion: [0.2, 0.4, 0.3, 0.8], scale: [0.26, 0.48, 0.6],
  })));
  const subset = [];
  for (const x of [-2, -0.45, 0, 0.91, 2.2]) {
    const d = evaluateField(list, x, 0, 0, undefined, undefined, subset, 0.25);
    assert.equal(d, evaluateField(list, x, 0, 0));
    assert.ok(subset.length < list.length);
    for (let i = 0; i < 120; i++) {
      const p = [x + 0.2 * Math.cos(i), 0.2 * Math.sin(i), 0.14 * Math.cos(3 * i)];
      assert.equal(evaluateField(subset, ...p), evaluateField(list, ...p));
    }
  }
});

test('material contributions keep their global indices when a tile drops distant shapes', () => {
  const shapes = [
    sphere(-12, { color: [0.8, 1, 0.1] }),
    sphere(-0.3, { color: [0.9, 0.1, 0.2] }),
    sphere(15, { glow: 0.7 }),
    sphere(0.28, { color: [0.2, 0.75, 0.4], profile: 2 }),
    sphere(0, { op: 'sub', position: [0, 0.38, 0], color: [0.15, 0.4, 0.9], profile: 3 }),
  ].map(compilePrimitive);
  const sources = new Set();
  const actual = createSample(), expected = createSample();
  for (const tile of projectBricks(shapes, 0.11).values()) {
    if (!tile) continue;
    const { samples, weights } = tile;
    for (const index of weights.sources) sources.add(index);
    const stride = samples.length / (weights.offsets.length - 1);
    for (let i = 0, offset = 0; offset < samples.length; i++, offset += stride) {
      sampleMaterial(weights, i, shapes, actual);
      evaluateField(shapes, samples[offset], samples[offset + 1], samples[offset + 2], expected);
      assert.deepEqual(actual, expected);
    }
  }
  assert.equal(sources.size, shapes.length);
});

test('parallel tile batches agree with a single projection, including a stationary tip while busy', async t => {
  const previous = globalThis.self;
  t.after(() => {
    if (previous === undefined) delete globalThis.self;
    else globalThis.self = previous;
  });
  const workers = [];
  // Isolated worker modules have their own compiled geometry, as in WebKit.
  for (let i = 0; i < 3; i++) {
    globalThis.self = {};
    await import('../src/sdf/projectionWorker.ts?lane=' + i);
    const run = self.onmessage;
    workers.push({
      postMessage(request) {
        const data = structuredClone(request);
        assert.equal(data.lane, i);
        assert.equal(data.lanes, 3);
        this.send = () => {
          self.postMessage = patch => this.onmessage({ data: patch });
          run({ data });
        };
      },
      terminate() {},
    });
  }
  let next = 0, updates = 0;
  const queue = new ProjectionQueue(() => updates++, () => workers[next++], 3);
  const sdf = new SdfEngine();
  sdf.useProjectionQueue(queue);
  const base = sphere(0, { scale: [.6,.6,.6] });
  const tip = sphere(.57, { scale: [.32,.031,.32], fineAxes: true, blend: .015 });
  const edits = [base, tip];
  sdf.appendPrimitives(edits);
  workers[2].send();
  assert.equal(sdf.getActiveBrickCount(), 0);
  const ready = queue.whenReady();
  for (const h of [.09, .19, .27]) {
    edits[1] = sphere(.57, { scale: [.32,h,.32], blend: h * .4 });
    sdf.replaceLastDab([edits[1]]);
  }
  workers[0].send();
  assert.equal(updates, 0);
  workers[1].send();
  assert.equal(queue.previewFrom, 1);
  assert.equal(updates, 1);
  const finish = () => { for (const i of [1, 2, 0]) workers[i].send(); };
  finish();
  await ready;
  assert.equal(updates, 2);
  assert.equal(sdf.pending, false);
  assert.deepEqual(tiles(sdf), reference(sdf));
  const cut = sphere(-.4, { op: 'sub' });
  sdf.appendPrimitives([cut]);
  finish();
  assert.deepEqual(tiles(sdf), reference(sdf));
  // A full scene rebuild must retain serial key order even for empty tiles.
  sdf.setDetail(.8);
  finish();
  const serial = new SdfEngine();
  serial.setPrimitives(sdf.getPrimitives(), .8);
  const ordered = engine => Array.from(engine.getBrickChunks(), chunk => chunk.data);
  assert.deepEqual(ordered(sdf), ordered(serial));
  queue.dispose();
});

test('a busy projection worker batches dabs, transfers weights and respects newer materials', async t => {
  const previous = globalThis.self;
  t.after(() => {
    if (previous === undefined) delete globalThis.self;
    else globalThis.self = previous;
  });
  globalThis.self = {};
  await import('../src/sdf/projectionWorker.ts');
  const pending = [];
  const sent = [];
  const worker = {
    postMessage(request) {
      const data = structuredClone(request);
      sent.push([data.from, data.edits.length]);
      pending.push(() => {
        self.postMessage = (response, options) => {
          const copy = structuredClone(response, options);
          assert.ok(options.transfer.length > 0);
          assert.ok(options.transfer.every(buffer => buffer.byteLength === 0));
          this.onmessage({ data: copy });
        };
        self.onmessage({ data });
      });
    },
    terminate() {},
  };
  let updates = 0;
  const queue = new ProjectionQueue(() => updates++, () => worker);
  const sdf = new SdfEngine();
  sdf.setPrimitives([sphere(-0.5)]);
  sdf.useProjectionQueue(queue);
  const initial = tiles(sdf);
  const stroke = sdf.beginStroke();
  for (let i = 0; i < 22; i++) {
    sdf.appendPrimitives([sphere(i * 0.14, { op: i % 7 === 6 ? 'sub' : 'add' })]);
  }
  assert.deepEqual(tiles(sdf), initial);
  assert.ok(stroke.evaluateDistance(2.9, 0, 0) > 2);
  assert.ok(sdf.evaluateDistance(2.9, 0, 0) < 0);
  assert.equal(queue.previewFrom, 1);
  assert.deepEqual(sent, [[1, 2]]);
  const ready = queue.whenReady();
  pending.shift()();
  assert.ok(sdf.pending);
  assert.equal(queue.previewFrom, 2);
  assert.deepEqual(sent, [[1, 2], [2, 21]]);
  sdf.applyEffectsToPrimitives(new Vector3(1.2, 0, 0), 1.5, 3, 0.8, 0.2);
  pending.shift()();
  await ready;
  assert.equal(updates, 2);
  assert.equal(sdf.pending, false);
  assert.deepEqual(tiles(sdf), reference(sdf));
  // A later batch must send only its own geometry, even after an effect edit.
  sdf.appendPrimitives([sphere(2.6, { op: 'sub', scale: [0.65, 0.65, 0.65] })]);
  pending.shift()();
  assert.deepEqual(sent.at(-1), [23, 1]);
  assert.deepEqual(tiles(sdf), reference(sdf));
  queue.reset();
});

test('undo, detail and scene changes discard outstanding jobs and reuse the previous projection', async () => {
  const requests = [];
  let stopped = 0;
  const queue = new ProjectionQueue(() => {}, () => ({
    postMessage() { requests.push(this.onmessage); },
    terminate() { stopped++; },
  }));
  const sdf = new SdfEngine();
  const original = [sphere(0)];
  sdf.setPrimitives(original);
  const initial = tiles(sdf);
  sdf.useProjectionQueue(queue);
  sdf.beginStroke();
  sdf.appendPrimitives([sphere(1)]);
  const done = queue.whenReady();
  sdf.setPrimitives(original);
  await done;
  assert.equal(sdf.pending, false);
  assert.equal(requests.length, 1);
  requests.shift()({ data: new Map([['0,0,0', null]]) });
  assert.deepEqual(tiles(sdf), initial);
  sdf.setDetail(1.45);
  assert.deepEqual(tiles(sdf), initial);
  assert.ok(sdf.pending);
  sdf.setPrimitives([sphere(-1)]);
  requests.shift()({ data: new Map() });
  assert.ok(sdf.pending);
  sdf.setPrimitives([]);
  requests.shift()({ data: new Map() });
  assert.equal(stopped, 3);
  assert.equal(sdf.pending, false);
  assert.deepEqual(tiles(sdf), []);
});

test('an unavailable worker recovers all queued edits, including the new detail level', async () => {
  let worker;
  const queue = new ProjectionQueue(() => {}, () => worker = { postMessage() {}, terminate() {} });
  const sdf = new SdfEngine();
  sdf.useProjectionQueue(queue);
  sdf.appendPrimitives([sphere(-0.25)]);
  assert.equal(queue.previewFrom, 0);
  sdf.appendPrimitives([sphere(0.25)]);
  const ready = queue.whenReady();
  worker.onerror();
  await ready;
  assert.deepEqual(tiles(sdf), reference(sdf));
  sdf.setDetail(0.8);
  assert.deepEqual(tiles(sdf), reference(sdf, 0.8));
  queue.reset();
});

test('a prepared projection has no busy state and reuses the worker across idle resets', async t => {
  const previous = globalThis.self;
  t.after(() => {
    if (previous === undefined) delete globalThis.self;
    else globalThis.self = previous;
  });
  globalThis.self = {};
  await import('../src/sdf/projectionWorker.ts?prepared');
  const requests = [];
  const replies = [];
  let created = 0, terminated = 0;
  const queue = new ProjectionQueue(() => {}, () => {
    created++;
    return {
      postMessage(request) {
        requests.push([request.offset, request.edits.length]);
        self.postMessage = (data, options) => {
          const patch = structuredClone(data, options);
          replies.push(() => this.onmessage({ data: patch }));
        };
        self.onmessage({ data: structuredClone(request) });
      },
      terminate() { terminated++; },
    };
  });
  const sdf = new SdfEngine();
  sdf.setPrimitives([sphere(-0.45)]);
  sdf.useProjectionQueue(queue);
  queue.prepare(sdf.getPrimitives());
  await queue.whenReady();
  assert.equal(queue.previewFrom, undefined);
  assert.equal(replies.length, 0);
  sdf.appendPrimitives([sphere(0.25)]);
  assert.deepEqual(requests, [[0, 1], [1, 1]]);
  replies.shift()();
  assert.deepEqual(tiles(sdf), reference(sdf));
  sdf.setPrimitives([sphere(-2)]);
  assert.deepEqual(requests.at(-1), [0, 1]);
  replies.shift()();
  assert.deepEqual(tiles(sdf), reference(sdf));
  assert.equal(created, 1);
  assert.equal(terminated, 0);
  queue.dispose();
  assert.equal(terminated, 1);
});

test('a rejected preparation falls back to the same surface without blocking future edits', async () => {
  const queue = new ProjectionQueue(() => {}, () => { throw new Error('No worker'); });
  const sdf = new SdfEngine();
  sdf.setPrimitives([sphere(0)]);
  sdf.useProjectionQueue(queue);
  queue.prepare(sdf.getPrimitives());
  sdf.appendPrimitives([sphere(0.5)]);
  await queue.whenReady();
  assert.deepEqual(tiles(sdf), reference(sdf));
  queue.dispose();
});

test('a 0.01 brush resolves all five tips at tile seams without a full-scene density change', () => {
  const position = [1.6, -1.6 / 3, .0006];
  const center = new Vector3(...position);
  for (const type of ['sphere', 'capsule', 'box', 'torus', 'cylinder']) {
    const sdf = new SdfEngine();
    const brush = sphere(0, { type, scale: [.01, .01, .01], position, blend: .00375 });
    for (const detail of [.4, 1, 1.55]) {
      sdf.setPrimitives([brush], detail);
      const points = tiles(sdf);
      let count = 0;
      for (const data of points) {
        for (let i = 0; i < data.length; i += SPLAT_STRIDE) {
          const p = new Vector3().fromArray(data, i + Field.x);
          assert.ok(p.distanceTo(center) < .016, type + ' exceeds brush volume');
          assert.ok(vectorLength(data, i + Field.ux) < .013);
          assert.ok(Math.abs(sdf.evaluateDistance(p.x, p.y, p.z)) < .002);
          count++;
        }
      }
      assert.ok(count >= 12, type + ' produced only ' + count + ' points at ' + detail);
    }
  }
});

test('a fine surface cut is local, stays hollow and has identical incremental and rebuilt samples', () => {
  const sdf = new SdfEngine();
  const floor = sphere(0, { type: 'box', scale: [1, 1, 1] });
  sdf.setPrimitives([floor, sphere(3)]);
  const far = () => tiles(sdf).filter(data => data[0] > 2);
  const original = far();
  const origin = new Vector3(0, 1.1, 0);
  const down = new Vector3(0, -1, 0);
  const top = () => sdf.raycast(origin, down, 1, .0008).point.y;
  const surface = top();
  const cut = sphere(0, { op: 'sub', position: [0, surface, 0], scale: [.01, .01, .01], blend: .00375 });
  sdf.appendPrimitives([cut]);
  assert.ok(Math.abs(top() - (surface - .01)) < .001);
  assert.ok(sdf.evaluateDistance(0, surface - .005, 0) > 0);
  assert.ok(sdf.evaluateDistance(.02, surface - .005, 0) < 0);
  assert.deepEqual(far(), original);
  const actual = tiles(sdf);
  assert.ok(actual.some(data => {
    for (let i = 0; i < data.length; i += SPLAT_STRIDE) {
      const r = Math.hypot(data[i + Field.x], data[i + Field.z]);
      if (r < .008 && Math.abs(data[i + Field.y] - (surface - .01)) < .004) return true;
    }
    return false;
  }));
  assert.deepEqual(actual, reference(sdf, 1));
});

test('discarding distant dabs on a fine line keeps the exact local field, including bends and mixed cuts', () => {
  const edits = Array.from({ length: 90 }, (_, i) => sphere((i - 50) * .01, {
    position: [(i - 50) * .01, .012 * Math.sin(i / 6), 0],
    scale: [.01, .01, .01], blend: .005, op: i === 84 ? 'sub' : 'add',
  }));
  const list = edits.map(compilePrimitive), subset = [];
  for (const [i, { position: [x, y, z] }] of edits.entries()) {
    evaluateField(list, x, y, z, undefined, undefined, subset, .018);
    if (i === 48) assert.ok(subset.length < list.length / 2);
    for (let j = 0; j < 32; j++) {
      const p = [x + .012 * Math.cos(j), y + .012 * Math.sin(j), .01 * Math.cos(j * 4)];
      assert.equal(evaluateField(subset, ...p), evaluateField(list, ...p));
    }
  }
  const sdf = new SdfEngine();
  sdf.setPrimitives(edits.slice(0, 63));
  sdf.appendPrimitives(edits.slice(63));
  assert.deepEqual(tiles(sdf), reference(sdf, 1));
});

test('twisted thin stamps drop only prefixes with no remaining distance or material influence', () => {
  const list = Array.from({ length: 88 }, (_, i) => compilePrimitive(sphere(i, {
    type: ['box', 'cone', 'pyramid', 'capsule'][i % 4], op: i % 9 === 5 ? 'sub' : 'add',
    position: [(i - 41) * .016, .007 * Math.sin(i * .1), 0],
    quaternion: [Math.sin(i * .06), 0, 0, Math.cos(i * .06)],
    scale: [.05, .011, .018], blend: .0011, fineAxes: true,
    color: [i / 100, 1 - i / 100, i % 2], profile: i % 3,
  })));
  const group = [], local = [];
  let removed = 0;
  for (const { px: x, py: y, pz: z } of list) {
    evaluateField(list, x, y, z, undefined, undefined, group, .014);
    evaluateField(list, x, y, z, undefined, undefined, local, .014, true);
    removed += group.length - local.length;
    for (let i = 0; i < 20; i++) {
      const p = [x + .01 * Math.cos(i), y + .01 * Math.sin(i), z + .009 * Math.cos(i * 4)];
      const a = createSample(), b = createSample();
      assert.equal(evaluateField(local, ...p, a), evaluateField(list, ...p, b));
      assert.deepEqual(a, b);
    }
  }
  assert.ok(removed > 0);
});
