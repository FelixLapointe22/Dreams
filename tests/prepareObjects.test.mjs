import assert from 'node:assert/strict';
import test from 'node:test';
import { scenePrimitive } from '../src/catalog/primitives.ts';
import { compileObject } from '../src/editor/objectGeometry.ts';
import { prepareObjects } from '../src/editor/prepareObjects.ts';
import { AssemblySystem } from '../src/editor/assemblySystem.ts';
import { workbench } from './fixtures/workbench.mjs';

const models = Array.from({ length: 8 }, (_, i) => ({
  id: 'object-model-' + i, name: 'Model ' + i, sculptureDetail: .4 + i * .02,
  sculptEdits: Array.from({ length: 16 }, (_, j) =>
    scenePrimitive('bead-' + j, 'sphere', 'add', [j * .024, i * .01, .1], [.08, .1, .08], [.4, .2, .1])),
  paintStrokes: workbench.paintStrokes.slice(0, 1),
}));

test('parallel models keep the same packed splats, bounds, source order and collision fields', async t => {
  const globals = { Worker: globalThis.Worker, self: globalThis.self };
  t.after(() => {
    for (const [key, value] of Object.entries(globals)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });
  globalThis.self = {};
  await import('../src/editor/objectWorker.ts');
  let active = 0, sent = 0;
  globalThis.Worker = class {
    constructor() { active++; }
    postMessage(message) {
      const data = structuredClone(message);
      sent++;
      queueMicrotask(() => {
        if (this.closed) return;
        self.postMessage = (response, options) => this.onmessage({ data: structuredClone(response, options) });
        self.onmessage({ data });
      });
    }
    terminate() { active--; this.closed = true; }
  };
  assert.equal(await prepareObjects(models.slice(0, 1)), undefined);
  assert.equal(sent, 0);
  const original = structuredClone(models);
  const projected = await prepareObjects(models);
  assert.equal(active, 0);
  assert.equal(sent, models.length);
  assert.equal(projected.size, models.length);
  assert.deepEqual(original, models);
  const assembly = new AssemblySystem();
  assembly.setObjects(models, undefined, projected);
  assert.deepEqual(assembly.objects.map(o => o.id), models.map(o => o.id));
  for (const source of models) {
    const expected = compileObject(source), actual = assembly.object(source.id);
    assert.equal(actual.localSplats, projected.get(source).localSplats);
    assert.deepEqual(actual.localSplats, expected.localSplats);
    assert.deepEqual(actual.bounds, expected.bounds);
    assert.deepEqual(actual.blueprint, expected.blueprint);
    assert.equal(actual.sculptCount, expected.sculptCount);
    for (const x of [-1, .1, .25, .7]) {
      assert.equal(actual.sdf.evaluateDistance(x, .2, .15), expected.sdf.evaluateDistance(x, .2, .15));
    }
  }
  const abort = new AbortController();
  const pending = prepareObjects(models, abort.signal);
  abort.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(active, 0);
  globalThis.Worker = class { constructor() { throw Error('Worker unavailable'); } };
  const fallback = await prepareObjects(models);
  assembly.setObjects(original, undefined, fallback);
  assert.deepEqual(assembly.object(original[0].id).localSplats, projected.get(models[0]).localSplats);
});
