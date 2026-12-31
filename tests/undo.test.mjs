import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { SdfEngine } from '../src/sdf/sdfEngine.ts';
import { ProjectionQueue } from '../src/sdf/projectionQueue.ts';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { BLANK_STUDIO } from '../src/catalog/scenes/blankStudio.ts';
import { SPLAT_STRIDE } from '../src/types.ts';

function shape(id, position, overrides = {}) {
  return {
    type: 'sphere', id, op: 'add', position, scale: [.2, .2, .2], quaternion: [0, 0, 0, 1], blend: .05,
    color: [.7, .3, .05], profile: 0, roughness: .6, looseness: 1, glow: 0, ruffle: .12, ...overrides,
  };
}

const body = shape('body', [0, 0, 0], { scale: [.8, .8, .8] });

function randomizer(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

/** Isolated worker modules that only answer on request. */
async function engine(t, lanes, tag) {
  const previous = globalThis.self;
  t.after(() => {
    if (previous === undefined) delete globalThis.self;
    else globalThis.self = previous;
  });
  const jobs = [], sent = [];
  let count = 0;
  const modules = [];
  for (let i = 0; i < lanes; i++) {
    globalThis.self = {};
    await import(`../src/sdf/projectionWorker.ts?${tag}=${i}`);
    modules.push(self.onmessage);
  }
  const queue = new ProjectionQueue(() => {}, () => {
    const run = modules[count++ % lanes];
    let stopped = false;
    return {
      postMessage(request) {
        const data = structuredClone(request);
        sent.push(data);
        jobs.push(() => {
          if (stopped) return;
          self.postMessage = patch => this.onmessage({ data: structuredClone(patch) });
          run({ data });
        });
      },
      terminate() { stopped = true; },
    };
  }, lanes);
  const sdf = new SdfEngine();
  sdf.useProjectionQueue(queue);
  return { sdf, sent, queue, step: () => jobs.shift()?.(), finish: () => { while (jobs.length) jobs.shift()(); } };
}

function points(sdf) {
  return Array.from(sdf.getBrickChunks()).reduce((n, chunk) => n + chunk.count, 0);
}

function tiles(sdf) {
  return Array.from(sdf.getBrickChunks(), c => c.data.slice(0, c.count * SPLAT_STRIDE)).filter(d => d.length)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
}

function matchesRebuild(sdf, detail, message) {
  const fresh = new SdfEngine();
  fresh.setPrimitives(sdf.getPrimitives(), detail, sdf.detailStrokes, sdf.surfaceEdits);
  assert.deepEqual(tiles(sdf), tiles(fresh), message);
}

test('a chain of undos keeps the sculpture visible and projects only the removed strokes', async t => {
  const { sdf, sent, finish } = await engine(t, 3, 'chain');
  const states = [[body]];
  for (let k = 0; k < 6; k++) {
    states.push([...states.at(-1), ...Array.from({ length: 5 }, (_, i) => {
      const a = k + i * .12;
      return shape(`${k}-${i}`, [.8 * Math.cos(a), .1 * k - .2, .8 * Math.sin(a)], { op: k % 3 === 2 ? 'sub' : 'add' });
    })]);
  }
  sdf.setPrimitives(states[0]);
  finish();
  for (let k = 1; k < states.length; k++) {
    sdf.beginStroke();
    sdf.appendPrimitives(states[k].slice(states[k - 1].length));
    finish();
  }
  const steps = [5, 4, 3, 2, 1, 0, 1, 2, 3, 4, 5, 6, 3, 6, 0];
  for (const k of steps) {
    sent.length = 0;
    sdf.setPrimitives(states[k]);
    assert.ok(points(sdf) > 1000, 'the previous surface stays on screen');
    assert.ok(sent.every(request => request.from > 0 && request.edits.length <= 30));
    finish();
    assert.equal(sdf.pending, false);
    matchesRebuild(sdf, 1, 'state ' + k);
  }
});

test('undoing a cut that emptied whole tiles restores the original export order', async t => {
  const solids = [shape('left', [-1, 0, 0]), shape('right', [1, 0, 0])];
  const cut = shape('cut', [-1, 0, 0], { op: 'sub', scale: [.4, .4, .4] });
  const reference = new SdfEngine();
  reference.setPrimitives(solids);
  const packed = sdf => Array.from(sdf.getBrickChunks(), brick => brick.data.slice(0, brick.count * SPLAT_STRIDE));
  const { sdf, finish, sent } = await engine(t, 3, 'order');
  sdf.setPrimitives([...solids, cut]);
  finish();
  const right = [...sdf.getBrickChunks()][0];
  sdf.setPrimitives(solids);
  finish();
  assert.equal(sent.at(-1).from, solids.length);
  assert.ok([...sdf.getBrickChunks()].includes(right), 'the untouched solid was reused');
  assert.deepEqual(packed(sdf), packed(reference));
});

test('undoing local density returns its tiles to the base lattice without a rebuild', async t => {
  const { sdf, sent, finish } = await engine(t, 1, 'density');
  sdf.setPrimitives([body]);
  finish();
  const lists = [[]];
  for (const [level, x] of [[1, .8], [-1, -.8]]) {
    const pending = sdf.prepareDetail({ level, samples: [{ position: [x, 0, 0], normal: [Math.sign(x), 0, 0], radius: .3, anchor: 'body' }] });
    finish();
    (await pending).apply();
    lists.push(sdf.detailStrokes);
  }
  // Two steps at a time, so the single cached surface cannot answer.
  for (const k of [0, 2, 1, 0, 2]) {
    sent.length = 0;
    sdf.setPrimitives([body], 1, lists[k]);
    assert.ok(sent.every(request => request.from === 1));
    finish();
    matchesRebuild(sdf, 1, 'density ' + k);
  }
});

test('undo and redo reproject automatic edges even when the shapes stay the same', async t => {
  const { sdf, finish } = await engine(t, 3, 'edges');
  const steps = Array.from({ length: 3 }, (_, i) => shape('step' + i, [0, .1 * (i + 1), .3 * i],
    { type: 'box', scale: [1, .1 * (i + 1), .15], blend: 0 }));
  const edges = { strength: .6, angle: 40 };
  sdf.setPrimitives(steps);
  finish();
  const base = points(sdf);
  const prepared = sdf.prepareEdges(edges);
  finish();
  (await prepared)();
  const detailed = points(sdf);
  assert.ok(detailed > base);
  for (const settings of [{}, { edges }]) {
    sdf.setPrimitives(steps, 1, [], settings);
    finish();
    assert.equal(points(sdf), settings.edges ? detailed : base);
    matchesRebuild(sdf, 1);
  }
  const cut = shape('cut', [0, .2, 0], { op: 'sub' });
  sdf.setPrimitives([...steps, cut], 1, [], { edges });
  finish();
  matchesRebuild(sdf, 1);
});

test('restoring a surface finish during undo never shades a removed source', async t => {
  const { sdf, finish } = await engine(t, 1, 'finish');
  const finishStroke = {
    id: 'local', action: 'apply', hardness: 1, values: { roughness: .05 },
    samples: [{ position: [.8, 0, 0], normal: [1, 0, 0], radius: .32, anchor: 'body', strength: 1 }],
  };
  sdf.setPrimitives([body, shape('removed', [.9, 0, 0])]);
  finish();
  sdf.setPrimitives([body]);
  assert.ok(sdf.pending);
  sdf.setPrimitives([body], 1, [], { surfaceStrokes: [finishStroke] });
  finish();
  matchesRebuild(sdf, 1);
});

test('changing direction during a projection never leaves a stale tile, index or material', async t => {
  for (const lanes of [1, 3]) for (let seed = 1; seed <= 6; seed++) {
    const random = randomizer(seed * 7919);
    const { sdf, step, finish, queue } = await engine(t, lanes, `fuzz${lanes}-${seed}`);
    let detail = 1, id = 0;
    sdf.setPrimitives([body], detail);
    finish();
    const capture = () => ({ shapes: sdf.getPrimitives().slice(), density: sdf.detailStrokes, detail });
    const history = [capture()];
    let at = 0;
    const record = () => { history.length = at + 1; history.push(capture()); at++; };
    const point = () => {
      const a = random() * 6.3, b = random() * 2 - 1;
      return [.8 * Math.cos(a) * Math.sqrt(1 - b * b), .8 * b, .8 * Math.sin(a) * Math.sqrt(1 - b * b)];
    };
    for (let i = 0; i < 45; i++) {
      const action = random();
      if (action < .3) {
        sdf.beginStroke();
        const p = point(), size = random() < .2 ? .025 : .1 + .15 * random();
        const extra = { op: random() < .35 ? 'sub' : 'add', scale: [size, size * (.5 + random()), size], fineAxes: true,
          roughness: random(), color: [random(), random(), random()], type: ['sphere', 'box', 'torus'][Math.floor(random() * 3)] };
        const pair = mirrored => [shape('s' + id, p, mirrored), shape('m' + id, [-p[0], p[1], p[2]], mirrored)];
        sdf.appendPrimitives(pair(extra));
        if (random() < .4) step();
        // A deeper press replaces the last pair in place.
        if (random() < .5) sdf.replaceLastDab(pair({ ...extra, scale: [size, size * 1.6, size] }));
        id++;
        record();
      } else if (action < .42) {
        sdf.applyCoatToPrimitives(new Vector3(...point()), .3, { applyTint: true, applyFinish: true, applyStyle: true },
          { color: [random(), .5, .2], roughness: .1, waxMetal: .4, glow: .2, profile: 1, looseness: 1.5, ruffle: .3 });
        record();
      } else if (action < .47 && !sdf.pending) {
        const p = point();
        const pending = sdf.prepareDetail({ level: random() < .5 ? 1 : -1, samples: [{ position: p,
          normal: new Vector3(...p).normalize().toArray(), radius: .2, anchor: 'body' }] });
        finish();
        (await pending)?.apply();
        record();
      } else if (action < .5) {
        detail = detail === 1 ? .8 : 1;
        sdf.setDetail(detail);
        record();
      } else if (action < .88) {
        at = Math.max(0, Math.min(history.length - 1, at + (random() < .6 ? -1 : 1) * (random() < .25 ? 3 : 1)));
        const next = history[at];
        detail = next.detail;
        sdf.setPrimitives(next.shapes, detail, next.density);
      } else step();
      sdf.getBrickChunks();
      if (random() < .3) {
        finish();
        assert.equal(sdf.pending, false);
        matchesRebuild(sdf, detail, `lanes ${lanes}, seed ${seed}, action ${i}`);
      }
    }
    finish();
    matchesRebuild(sdf, detail, `lanes ${lanes}, seed ${seed}, end`);
    queue.dispose();
  }
});

test('a strongly blended flat stamp can affect materials beyond its own tiles', async t => {
  const far = shape('far', [3, 0, 0], { scale: [.45, .45, .45] });
  const flat = shape('flat', [0, 0, 0], { scale: [1, .04, 1], blend: .15 });
  const { sdf, finish } = await engine(t, 3, 'stretched');
  sdf.setPrimitives([far, flat]);
  finish();
  sdf.setPrimitives([far]);
  assert.ok(points(sdf));
  finish();
  sdf.applyEffectsToPrimitives(new Vector3(3, 0, 0), 1, 3, .5, .5);
  matchesRebuild(sdf, 1);
  const sync = new SdfEngine();
  sync.setPrimitives([far]);
  sync.setPrimitives([far, flat]);
  matchesRebuild(sync, 1);
});

test('a colour skipped on an outdated tile is applied when the next step keeps that tile', async t => {
  const { sdf, finish } = await engine(t, 1, 'colour');
  const [a, moved, b, c] = [[0, .8, 0], [0, .9, 0], [.8, 0, 0], [-.8, 0, 0]].map((p, i) => shape('s' + i, p));
  sdf.setPrimitives([{ ...body, color: [0, 0, 1] }, a, b]);
  finish();
  sdf.setPrimitives([body, moved, b]);
  sdf.getBrickChunks();
  sdf.setPrimitives([body, a, b, c]);
  finish();
  matchesRebuild(sdf, 1);
});

test('a worker that fails during an undo recovers the whole surface', async () => {
  let worker;
  const queue = new ProjectionQueue(() => {}, () => worker = { postMessage() {}, terminate() {} });
  const sdf = new SdfEngine();
  const states = [[body], [body, shape('a', [.8, 0, 0])], [body, shape('a', [.8, 0, 0]), shape('b', [-.8, 0, 0], { op: 'sub' })]];
  sdf.setPrimitives(states[2]);
  sdf.useProjectionQueue(queue);
  sdf.setPrimitives(states[0]);
  assert.ok(sdf.pending);
  worker.onerror();
  assert.equal(sdf.pending, false);
  matchesRebuild(sdf, 1);
  sdf.setPrimitives(states[1]);
  matchesRebuild(sdf, 1);
});

test('undo restores a deleted object, paint and sculpture together after several edits', () => {
  const project = new SceneProject();
  const logic = { graph: { gadgets: [], wires: [] }, selectedId: null, load() {}, select() {} };
  project.load({ ...BLANK_STUDIO, sculptEdits: [body] });
  const states = [];
  const save = () => states.push(JSON.stringify(project.document(logic)));
  save();
  for (let i = 0; i < 3; i++) {
    project.checkpoint(logic);
    project.sdf.appendPrimitives([shape('d' + i, [.8, i * .2, 0], { op: i === 1 ? 'sub' : 'add' })]);
    save();
  }
  project.checkpoint(logic);
  project.assembly.setClones([]);
  save();
  for (const direction of ['undo', 'redo']) {
    const order = direction === 'undo' ? [3, 2, 1, 0] : [1, 2, 3, 4];
    for (const k of order) {
      assert.ok(project.stepHistory(direction, logic));
      assert.equal(JSON.stringify(project.document(logic)), states[k]);
      matchesRebuild(project.sdf, 1);
    }
  }
});
