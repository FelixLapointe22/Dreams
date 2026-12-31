import test from 'node:test';
import assert from 'node:assert/strict';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { BLANK_STUDIO } from '../src/catalog/scenes/blankStudio.ts';
import { LogicEngine } from '../src/logic/logicEngine.ts';
import { MAX_LIGHTS, createGadget } from '../src/logic/logicTypes.ts';
import { parseScene, serializeScene } from '../src/io/sceneFile.ts';
import { SceneLighting } from '../src/splats/sceneLighting.ts';
import { createFinishLighting } from '../src/splats/splatRenderer.ts';

const lamp = (props = {}) => ({ ...createGadget('light', [0, 3, 0], ''), ...props });
const wire = (from, to) => ({ from: from.id, to: to.id, output: 'signal', input: 'power', weight: 1 });

test('light power is continuous, optional, invertible and switches off independently of the signal', () => {
  const source = createGadget('trigger', [0, 0, 0], '');
  const a = lamp(), b = lamp({ invert: true }), off = lamp({ enabled: false }), free = lamp({ type: 'point' });
  const graph = { gadgets: [a, b, free, off, source], wires: [wire(source, a), wire(source, b), wire(source, off)] };
  const light = new LogicEngine(graph, [], BLANK_STUDIO.atmosphere);
  for (const x of [0, 1.13, 2]) {
    light.stepLogic([x, 0, 0]);
    assert.equal(light.value(a.id), light.value(source.id));
    assert.equal(light.value(b.id), 1 - light.value(source.id));
    assert.equal(light.value(off.id), 0);
    assert.equal(light.value(free.id), 1);
  }
});

test('editable lighting round trips, legacy skies do not inherit new parameters and invalid fields are rejected', () => {
  const project = new SceneProject();
  const graph = { gadgets: [lamp(), lamp({ type: 'point' })], wires: [] };
  project.load({ ...BLANK_STUDIO, atmosphere: { ...BLANK_STUDIO.atmosphere, ambient: 0, sunShadows: true } });
  const doc = project.document({ graph });
  const saved = parseScene(serializeScene(doc));
  assert.deepEqual(saved.logic, graph);
  assert.equal(saved.atmosphere.ambient, 0);
  assert.equal(saved.atmosphere.sunShadows, true);
  const read = patch => parseScene(JSON.stringify({ ...saved, ...patch }));
  for (const opts of [{ type: 'bad' }, { pattern: 'bad' }, { color: 'green' }, { intensity: -1 },
    { pitch: 180 }, { yaw: -190 }, { angle: 0 }, { range: 0 }, { softness: 2 }, { shadows: 1 }]) {
    assert.throws(() => read({ logic: { gadgets: [lamp(opts)], wires: [] } }), /lumière/);
  }
  assert.throws(() => read({ logic: { gadgets: Array.from({ length: MAX_LIGHTS + 1 }, () => lamp()), wires: [] } }), /lumières/);
  assert.throws(() => read({ atmosphere: { ...saved.atmosphere, ambient: -1 } }), /ambiante/);
  project.load(BLANK_STUDIO);
  assert.equal(project.atmosphere.ambient, undefined);
  assert.equal(project.atmosphere.sunShadows, undefined);
});

test('the depth pass omits hidden padding, non-casters and the spawn preview, with a bounded cache', () => {
  const u = createFinishLighting(), rig = new SceneLighting(u);
  const casts = [];
  const renderer = {
    getRenderTarget: () => null, setRenderTarget() {}, clearDepth() {}, autoClear: true,
    render({ geometry }) { casts.push([...geometry.attributes.aIndex.array.slice(0, geometry.instanceCount)]); },
  };
  const buffer = { texture: {}, data: new Float32Array(22 * 20), upload() {} };
  const scene = {
    lights: [lamp(), lamp({ type: 'point' })], engine: null,
  };
  const clones = { start: 10, count: 7 };
  const avatar = { start: 18, count: 1 };
  const ranges = { clones, avatar, sceneCount: 9, matrices: [], get posed() { return this.drawOrder; }, drawOrder: [{ start: 2, count: 1 }, { start: 6, count: 1 }, clones, avatar] };
  const assembly = { getClones: () => [{ castShadow: false }, {}], splatCost: () => 3 };
  const render = (time, busy = false, force = false) => rig.update(renderer, buffer, ranges, assembly, scene, busy, force, time);
  render(0);
  assert.equal(casts.length, 1);
  render(16);
  assert.deepEqual(casts, Array(3).fill([2, 6, 13, 14, 15]));
  assert.equal(renderer.autoClear, true);
  assert.equal(u.uShadowGrid.value, 2);
  const [first, second] = scene.lights;
  first.color = '#0000ff';
  first.softness = .84;
  first.pattern = 'blinds';
  first.intensity = 1.4;
  second.intensity = 0;
  render(32);
  second.intensity = 2;
  render(48);
  assert.equal(casts.length, 3);
  rig.invalidate();
  render(100, true);
  render(260, true);
  render(459);
  assert.equal(casts.length, 3);
  assert.deepEqual([...u.uLampTile.value.slice(0, 2)], [0, 1]);
  render(460);
  assert.equal(casts.length, 4);
  render(480);
  assert.equal(casts.length, 6);
  first.position[1]++;
  render(510);
  assert.equal(casts.length, 7);
  rig.invalidate();
  render(520, true);
  render(521, false, true);
  assert.equal(casts.length, 10, 'a gallery cover flushes all pending maps');
  scene.lights.length = 0;
  render(600);
  assert.equal(u.uLampCount.value, 0);
  assert.equal(u.uShadowDepth.value, null);
  rig.dispose();
});
