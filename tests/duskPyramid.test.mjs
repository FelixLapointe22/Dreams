import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera } from 'three';
import { DUSK_PYRAMID as SCENE } from '../src/catalog/scenes/duskPyramid.ts';
import { PuppetController } from '../src/editor/puppetController.ts';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { parseScene, serializeScene } from '../src/io/sceneFile.ts';
import { LogicEngine, TICK } from '../src/logic/logicEngine.ts';

const project = new SceneProject();
project.load(SCENE);

test('the sunset valley holds about 2.5 million points in five complete branches', () => {
  const cost = project.assembly.totalSplatCost();
  assert.ok(cost > 2_400_000 && cost < 2_700_000, cost);
  const groups = new Map(SCENE.groups.map(g => [g.id, g]));
  const clones = new Set(SCENE.clones.map(c => c.id)), seen = new Set();
  assert.equal(groups.size, SCENE.groups.length);
  assert.equal(clones.size, SCENE.clones.length);
  function visit(id) {
    assert.ok(!seen.has(id), 'duplicate member ' + id);
    seen.add(id);
    const group = groups.get(id);
    if (!group) return assert.ok(clones.has(id), 'missing object ' + id);
    assert.ok(group.name.trim() && group.members.length >= 2 && group.members.length <= 20, id);
    group.members.forEach(visit);
  }
  ['pyramide', 'eaux', 'gardiens', 'jardins', 'vallee'].forEach(visit);
  assert.equal(seen.size, groups.size + clones.size);
  const placed = new Set(SCENE.clones.map(c => c.blueprintId));
  for (const source of SCENE.objects) assert.ok(placed.has(source.id), source.name);
});

test('the scene survives a round trip with its shots, finishes, lamps and reflections', () => {
  const copy = parseScene(serializeScene(project.document({ graph: SCENE.logic })));
  // A linked lamp is saved where its flame carries it.
  const still = ({ gadgets, wires }) => ({ wires, gadgets: gadgets.map(g => g.link ? { ...g, position: undefined, falloff: undefined } : { ...g, falloff: undefined }) });
  assert.deepEqual(still(copy.logic), still(SCENE.logic));
  for (const key of ['view', 'atmosphere', 'groups', 'visuals']) assert.deepEqual(copy[key], SCENE[key], key);
  assert.deepEqual(copy.scans, []);
  const reflecting = clones => clones.filter(c => c.reflections).map(c => c.id);
  assert.ok(reflecting(SCENE.clones).length > 20);
  assert.deepEqual(reflecting(copy.clones), reflecting(SCENE.clones));
  const strokes = objects => objects.reduce((n, o) => n + (o.surfaceStrokes?.length ?? 0), 0);
  assert.ok(strokes(SCENE.objects) > 20);
  assert.equal(strokes(copy.objects), strokes(SCENE.objects));
  // The renderer draws at most six lamps. Every link must name a real copy.
  const lamps = SCENE.logic.gadgets.filter(g => g.kind === 'light');
  assert.equal(lamps.length, 6);
  for (const { link } of lamps) if (link) assert.ok(SCENE.clones.some(c => c.id === link.cloneId), link.cloneId);
  const { fog, plans, opening } = SCENE.visuals;
  assert.equal(fog.length, 4);
  for (const { source } of fog) assert.ok(source === 'sun' || lamps.some(l => l.id === source && l.type === 'spot'), source);
  assert.ok(plans.length === 8 && plans.some(p => p.id === opening));
});

test('the start of the avenue and the following camera are clear of the dunes', () => {
  const [x, y, z] = SCENE.spawnPoint;
  assert.ok(project.assembly.contactDistance(x, y, z) > .04);
  for (let i = -3; i <= 3; i++) {
    for (let step = 0; step <= 9; step++) {
      const distance = project.assembly.contactDistance(x + i, y + .35, z + step * .5);
      assert.ok(distance > .2, 'blocked behind the player at ' + [x + i, z + step * .5]);
    }
  }
});

test('walk up the causeway, through the door and into the lit chamber', () => {
  const { assembly } = project, { view, spawnPoint, logic, clones, atmosphere } = SCENE;
  const distance = (x, y, z) => assembly.contactDistance(x, y, z);
  const camera = new PerspectiveCamera(view.fov, 1.5, .08, view.far);
  camera.position.set(...view.position);
  camera.lookAt(...view.target);
  const player = new PuppetController(), pos = player.position;
  player.setSpawnPoint(...spawnPoint);
  player.enterPossession(camera);
  player.camYaw = 0;
  const engine = new LogicEngine(logic, clones, atmosphere);
  assembly.setMotionTargets(engine.targets, logic);
  const tick = () => {
    engine.stepLogic([pos.x, pos.y + .45, pos.z]);
    player.update(TICK, distance, camera, (dt, grounded) =>
      assembly.advanceMotion(engine.targets, dt, grounded ? pos : undefined, Infinity));
  };
  for (let i = 0; i < 40; i++) tick();
  assert.ok(player.isGrounded);
  player.stick.y = 1;
  for (let i = 0; i < 1800 && pos.z > -2.5; i++) tick();
  assert.ok(pos.z <= -2.5, 'blocked at ' + pos.toArray());
  assert.ok(Math.abs(pos.x) < 2 && pos.y < 1.2, pos.toArray());
});
