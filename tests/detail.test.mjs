import test from 'node:test';
import assert from 'node:assert/strict';
import { Ray, Vector3 } from 'three';
import { sculptedStudio } from './fixtures/sculptedStudio.mjs';
import { scenePrimitive } from '../src/catalog/primitives.ts';
import { compileObject, geometryCount } from '../src/editor/objectGeometry.ts';
import { PartSelection, relativeTo } from '../src/editor/objectParts.ts';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { StrokeTool } from '../src/editor/tools/strokeTool.ts';
import { parseScene, serializeScene } from '../src/io/sceneFile.ts';
import { validateObject } from '../src/io/sceneSchema.ts';
import { SdfEngine } from '../src/sdf/sdfEngine.ts';
import { ProjectionQueue } from '../src/sdf/projectionQueue.ts';
import { SPLAT_STRIDE } from '../src/types.ts';

const mark = (level, x = 0, radius = .46, y = .3625, anchor = 'starter-pad') => ({
  level, samples: [{ anchor, position: [x, y, 0], normal: [0, 1, 0], radius }],
});
const count = sdf => geometryCount(sdf, []);
const fresh = (shapes = sculptedStudio.sculptEdits, detail = [], factor = 1) => {
  const sdf = new SdfEngine();
  sdf.setPrimitives(shapes, factor, detail);
  return sdf;
};
const tiles = sdf => Array.from(sdf.getBrickChunks(), c => c.data.slice(0, c.count * SPLAT_STRIDE))
  .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
const points = (sdf, keep) => {
  const result = [];
  for (const tile of tiles(sdf)) for (let i = 0; i < tile.length; i += SPLAT_STRIDE) {
    if (keep(tile[i], tile[i + 1], tile[i + 2])) result.push(tile.slice(i, i + SPLAT_STRIDE));
  }
  return result.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
};

test('density is local, reversible and repeatable, with unchanged distances and no new volumes', async () => {
  const sdf = fresh(), original = tiles(sdf), before = count(sdf);
  const distances = () => Array.from({ length: 401 }, (_, i) => sdf.evaluateDistance(i / 100 - 2, .336, .1));
  const shape = distances(), outside = (x, y, z) => Math.hypot(x, z) > .48 || y < .1;
  const outer = points(sdf, outside);
  for (const level of [1, -1, 0]) {
    const start = count(sdf), proposal = await sdf.prepareDetail(mark(level));
    assert.equal(count(sdf), start);
    proposal.apply();
    assert.equal(count(sdf), start + proposal.delta);
    if (level === 1) assert.ok(count(sdf) > before);
    if (level === -1) assert.ok(count(sdf) < before);
    assert.deepEqual(distances(), shape);
    assert.deepEqual(points(sdf, outside), outer);
    assert.equal(await sdf.prepareDetail(mark(level)), undefined);
    assert.deepEqual(sdf.getPrimitives(), sculptedStudio.sculptEdits);
    assert.deepEqual(tiles(fresh(undefined, sdf.detailStrokes)), tiles(sdf));
  }
  assert.deepEqual(tiles(sdf), original);
});

test('thin forms retain their opposite face, and interrupted input never starts a history entry', async () => {
  const plate = scenePrimitive('wafer', 'box', 'add', [0, 0, 0], [.8, .08, .8], [.9, .6, .4], { blend: .01 });
  const project = new SceneProject();
  project.load({ ...sculptedStudio, sculptEdits: [plate] });
  const { brush, sdf, guides } = project;
  const lower = (x, y) => y < 0;
  const bottom = points(sdf, lower);
  assert.ok(bottom.length > 0);
  brush.detailLevel = -1;
  brush.application = 'stamp';
  guides.mirrorX = true;
  const tool = new StrokeTool(project, () => assert.fail('only the completed projection can checkpoint'));
  const up = new Vector3(0, 1, 0), ray = new Ray(new Vector3(.22, 1, 0), up.clone().negate());
  const p = { position: new Vector3(.22, .0656, 0), normal: up, onSurface: true };
  tool.begin(p, ray, up, false, .1, Infinity);
  assert.deepEqual(tool.detailStroke.samples.map(s => s.position[0]), [.22, -.22]);
  assert.equal(tool.detailStroke.samples[0].radius, brush.radius);
  tool.move({ ...p, onClone: true, position: new Vector3(.5, .07, 0) }, 1);
  tool.move({ ...p, onSurface: false }, 1);
  assert.equal(tool.detailStroke.samples.length, 2);
  const pending = tool.detailStroke;
  tool.abort();
  assert.equal(sdf.detailStrokes.length, 0);
  const proposal = await sdf.prepareDetail(pending);
  assert.ok(proposal.delta < 0);
  proposal.apply();
  assert.deepEqual(points(sdf, lower), bottom);
});

test('mixed levels spanning brick borders survive a subsequent cut, a global change and worker fallback', async () => {
  const sdf = fresh();
  const q = new ProjectionQueue(() => {}, () => { throw new Error('worker stopped'); }, 2);
  sdf.useProjectionQueue(q);
  for (const [level, x] of [[-1, .49], [1, .94], [0, 1.24], [-1, -.75]]) {
    const edit = await sdf.prepareDetail(mark(level, x, .41));
    edit.apply();
    assert.deepEqual(tiles(sdf), tiles(fresh(sdf.getPrimitives(), sdf.detailStrokes)));
  }
  const cut = scenePrimitive('cut', 'sphere', 'sub', [.45, .4, -.08], [.18, .21, .17], [.2, .1, .9]);
  sdf.appendPrimitives([cut]);
  assert.deepEqual(tiles(sdf), tiles(fresh(sdf.getPrimitives(), sdf.detailStrokes)));
  for (const factor of [1.23, .4, 1.55]) {
    sdf.setDetail(factor);
    assert.deepEqual(tiles(sdf), tiles(fresh(sdf.getPrimitives(), sdf.detailStrokes, factor)));
  }
});

test('grouping preserves a local mark on its own shape, a translated object and all saved copies', async () => {
  const scene = new SceneProject();
  scene.load(sculptedStudio);
  const logic = { graph: { gadgets: [], wires: [] }, selectedId: null, load() {}, select() {} };
  const initial = count(scene.sdf);
  const edit = await scene.sdf.prepareDetail(mark(1));
  scene.checkpoint(logic);
  edit.apply();
  const edited = count(scene.sdf);
  const saved = serializeScene(scene.document(logic));
  scene.stepHistory('undo', logic);
  assert.equal(count(scene.sdf), initial);
  scene.stepHistory('redo', logic);
  assert.equal(count(scene.sdf), edited);
  const parts = new PartSelection(scene.sdf, []);
  parts.toggle(parts.parts.find(p => p.sculptEdits[0].id === 'starter-pad'));
  assert.equal(parts.contents(false).detailStrokes, undefined);
  const source = { id: 'object-test', name: 'Disque', sculptureDetail: 1, ...relativeTo(parts.contents(true), [0, .12, 0]) };
  assert.equal(source.detailStrokes[0].samples[0].position[1], .3625 - .12);
  assert.ok(compileObject(source).baseSplatCount > compileObject({ ...source, detailStrokes: [] }).baseSplatCount);
  const data = JSON.parse(saved);
  for (const patch of [{ anchor: 'none' }, { radius: 9 }, { radius: -1 }, { normal: [0, 0, 0] }, { position: [0, 0] }]) {
    const bad = structuredClone(data.detailStrokes);
    Object.assign(bad[0].samples[0], patch);
    assert.throws(() => parseScene(JSON.stringify({ ...data, detailStrokes: bad })), /détail/);
    assert.throws(() => validateObject({ ...source, detailStrokes: bad }), /détail/);
  }
  scene.load(parseScene(saved));
  assert.equal(count(scene.sdf), edited);
});
