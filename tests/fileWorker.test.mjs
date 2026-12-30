import assert from 'node:assert/strict';
import test from 'node:test';
import { runFileTask } from '../src/io/fileTasks.ts';
import { newGenealogy } from '../src/io/sceneFile.ts';
import { SCENE_PRESETS } from '../src/editor/presets.ts';
import { SPLAT_STRIDE } from '../src/types.ts';

// Exercise both ends of the worker protocol with actual structured cloning and
// buffer transfers. Node supplies File and Blob but no browser Worker global.
test('file tasks preserve editable data, transfer disposable buffers and always release workers', async t => {
  const workerGlobals = { Worker: globalThis.Worker, self: globalThis.self };
  t.after(() => {
    for (const [key, value] of Object.entries(workerGlobals)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });
  let terminated = 0;
  globalThis.self = {};
  await import('../src/io/fileWorker.ts');
  globalThis.Worker = class {
    postMessage(message, transfer) {
      const data = structuredClone(message, { transfer });
      self.postMessage = (response, options) => this.onmessage({ data: structuredClone(response, options) });
      self.onmessage({ data });
    }
    terminate() { terminated++; }
  };

  const data = new Float32Array(SPLAT_STRIDE);
  data.set([0, 0, 0, 1, 0.1, 0, 0, 0, 0, 0.1, 0, 0, 0.2, 0.5, 0.9, 0, 0, 0.3]);
  const buffer = await runFileTask('bake', { chunk: { count: 1, data }, format: 'splat' });
  assert.equal(data.byteLength, 0);
  assert.equal(buffer.byteLength, 32);

  const { asset } = await runFileTask('scan', {
    file: new File([buffer], 'point.splat'), format: 'splat',
    options: { budget: 1, fit: false, decimate: false },
  });
  assert.equal(asset.name, 'point.splat');
  assert.equal(asset.grid.distances.length, 32 ** 3);
  const scene = { ...SCENE_PRESETS[0], version: 4, genealogy: newGenealogy(), scans: [asset] };
  const file = await runFileTask('save', { scene });
  assert.equal(file.type, 'application/json');
  assert.equal(asset.data.length, SPLAT_STRIDE);
  const restored = await runFileTask('open', { file });
  assert.deepEqual(restored.scans[0], asset);

  await assert.rejects(runFileTask('open', { file: new Blob(['{']) }), /JSON est illisible/);
  await assert.rejects(runFileTask('save', { scene: { ...scene, invalid: () => {} } }), { name: 'DataCloneError' });
  // A new edit can exceed the same construction budget used on import.
  // Reject it before the caller can replace a previously readable file.
  const oversized = { ...scene.sculptEdits[0], op: 'add', scale: [1000000, 1, 1] };
  await assert.rejects(runFileTask('save', { scene: { ...scene, sculptEdits: [oversized] } }), /volume SDF/);
  assert.deepEqual(await runFileTask('open', { file }), restored);
  assert.equal(terminated, 8);
});
test('cancelling a resolution change terminates the pending worker and skips cancelled jobs', async t => {
  const original = globalThis.Worker;
  t.after(() => {
    if (original) globalThis.Worker = original;
    else delete globalThis.Worker;
  });
  let started = 0, stopped = 0;
  globalThis.Worker = class {
    postMessage() { started++; }
    terminate() { stopped++; }
  };
  const controller = new AbortController();
  const request = { file: new File(['ply'], 'large.ply'), format: 'ply', options: { samples: 50000 } };
  const first = runFileTask('scan', request, controller.signal);
  controller.abort();
  await assert.rejects(first, { name: 'AbortError' });
  await assert.rejects(runFileTask('scan', request, controller.signal), { name: 'AbortError' });
  assert.equal(started, 1);
  assert.equal(stopped, 1);
});
