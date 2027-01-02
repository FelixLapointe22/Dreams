import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera } from 'three';
import { SOMMET_FRAMBOISE as SCENE } from '../src/catalog/scenes/sommetFramboise.ts';
import { PuppetController } from '../src/editor/puppetController.ts';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { parseScene, serializeScene } from '../src/io/sceneFile.ts';
import { LogicEngine, TICK } from '../src/logic/logicEngine.ts';

const key = { code: 'Space', preventDefault() {} };
const project = new SceneProject();
project.load(SCENE);

function play() {
  const { assembly } = project, { view, spawnPoint, logic, clones, atmosphere } = SCENE;
  const distance = (x, y, z) => assembly.contactDistance(x, y, z);
  const camera = new PerspectiveCamera(view.fov, 1.5, .08, view.far);
  camera.position.set(...view.position);
  camera.lookAt(...view.target);
  const player = new PuppetController(), pos = player.position;
  player.setSpawnPoint(...spawnPoint);
  player.enterPossession(camera);
  player.camYaw = 0;
  const engine = new LogicEngine(logic, clones, atmosphere), sounds = [];
  assembly.setMotionTargets(engine.targets, logic);
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) {
      for (const e of engine.stepLogic([pos.x, pos.y + .45, pos.z])) if (e.kind === 'sound') sounds.push(e.gadget.id);
      player.update(TICK, distance, camera, (dt, grounded) =>
        assembly.advanceMotion(engine.targets, dt, grounded ? pos : undefined, Infinity));
    }
  };
  /** Steer with the stick and press the jump key on the way when asked. */
  const walk = (x, z, jump = false) => {
    for (let i = 0; i < 600 && Math.hypot(x - pos.x, z - pos.z) > .15; i++) {
      const d = Math.hypot(x - pos.x, z - pos.z);
      player.camYaw = 0;
      player.stick.x = (x - pos.x) / d;
      player.stick.y = (pos.z - z) / d;
      if (jump && i === 2) player.handleKeyDown(key);
      if (jump && i === 4) player.handleKeyUp(key);
      tick();
    }
    player.stick.x = player.stick.y = 0;
    assert.ok(Math.hypot(x - pos.x, z - pos.z) < .2, `blocked at ${pos.toArray()} on the way to ${[x, z]}`);
    tick(jump ? 30 : 1);
  };
  tick(40);
  return { engine, pos, tick, walk, sounds, at: id => engine.targets.get(id).position, stop: () => assembly.setMotionTargets() };
}

test('the picnic holds about 1.5 million points in complete groups', () => {
  const cost = project.assembly.totalSplatCost();
  assert.ok(cost > 1_400_000 && cost < 1_600_000, cost);
  const groups = new Map(SCENE.groups.map(g => [g.id, g])), clones = new Set(SCENE.clones.map(c => c.id)), seen = new Set();
  assert.equal(groups.size, SCENE.groups.length);
  assert.equal(clones.size, SCENE.clones.length);
  const nested = new Set(SCENE.groups.flatMap(g => g.members));
  function visit(id) {
    assert.ok(!seen.has(id), 'duplicate member ' + id);
    seen.add(id);
    const group = groups.get(id);
    if (!group) return assert.ok(clones.has(id), 'missing object ' + id);
    assert.ok(group.name.trim() && group.members.length >= 2 && group.members.length <= 20, id);
    group.members.forEach(visit);
  }
  SCENE.groups.filter(g => !nested.has(g.id)).forEach(g => visit(g.id));
  assert.equal(seen.size, groups.size + clones.size);
  const placed = new Set(SCENE.clones.map(c => c.blueprintId));
  for (const source of SCENE.objects) assert.ok(placed.has(source.id), source.name);
});

test('the project survives a round trip with its shots, mists, lamps and reflections', () => {
  const copy = parseScene(serializeScene(project.document({ graph: SCENE.logic })));
  for (const key of ['logic', 'view', 'atmosphere', 'groups', 'visuals']) assert.deepEqual(copy[key], SCENE[key], key);
  assert.deepEqual(copy.clones.filter(c => c.reflections).map(c => c.id), SCENE.clones.filter(c => c.reflections).map(c => c.id));
  assert.deepEqual(copy.clones.filter(c => c.tag).map(c => c.id), ['voeu', 'nuit']);
  assert.ok(SCENE.logic.gadgets.filter(g => g.kind === 'light').length <= 6);
  const { plans, opening } = SCENE.visuals;
  assert.ok(plans.length === 8 && plans.some(p => p.id === opening));
});

test('the spoon lifts the player to the cake, and the third orb starts the evening once', () => {
  const { engine, pos, tick, walk, sounds, at, stop } = play();
  assert.ok(at('flamme')[1] < 1, 'the candle starts unlit');
  for (let i = 0; i < 900 && engine.value('cycle-cuillere') > .01; i++) tick();
  walk(0, 5.7);
  for (let i = 0; i < 900 && pos.y < 1.6; i++) tick();
  assert.ok(pos.y >= 1.6);
  walk(.2, 2.8, true);
  assert.ok(Math.abs(pos.y - 1.8) < .1, pos.y);
  walk(1.35, 2);
  walk(1.35, .9, true);
  assert.ok(Math.abs(pos.y - 2.55) < .1, pos.y);
  assert.ok(at('flamme')[1] < 1 && !sounds.length);
  walk(.55, -1.4, true);
  assert.ok(Math.abs(pos.y - 3.25) < .1, pos.y);
  tick(20);
  assert.ok(at('flamme')[1] > 4 && at('lucioles')[1] < -40);
  tick(600);
  assert.ok(engine.sky.theme === 'dusk' && at('lucioles')[1] > -4);
  assert.deepEqual(sounds, ['carillon-du-voeu', 'accord-du-soir']);
  // The napkin is a continuous ramp back to the table.
  let last = pos.y;
  for (const [x, z] of [[.3, -2.95], [1.65, -4.3], [3.2, -4.85], [4.8, -4.55], [6.95, -2.7], [7.9, .25], [7.1, 3.5], [5.5, 6.45], [3.9, 8.3]]) {
    walk(x, z);
    assert.ok(pos.y < last + .05 && pos.y > last - 1, `left the napkin at ${pos.toArray()}`);
    last = pos.y;
  }
  assert.ok(Math.abs(pos.y) < .1);
  stop();
});

test('sugar steps lead to the saucer', () => {
  const { pos, walk, stop } = play();
  walk(-8.4, 7.5);
  for (const [z, y] of [[5.75, .35], [4.45, .7], [3.15, 1.05]]) {
    walk(-8.4, z, true);
    assert.ok(Math.abs(pos.y - y) < .1, `${pos.y} at ${z}`);
  }
  walk(-7.8, 1.6, true);
  assert.ok(Math.abs(pos.y - 1.05) < .1, pos.y);
  stop();
});
