import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera } from 'three';
import { BALLOONS } from '../src/catalog/mill/festival.ts';
import { MOULIN_NUAGES as SCENE } from '../src/catalog/scenes/moulinNuages.ts';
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
  const engine = new LogicEngine(logic, clones, atmosphere), sounds = [];
  assembly.setMotionTargets(engine.targets, logic);
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) {
      for (const e of engine.stepLogic([pos.x, pos.y + .45, pos.z])) {
        if (e.kind === 'sound') sounds.push(e.gadget.id);
        if (e.kind === 'checkpoint') player.setSpawnPoint(e.position[0], e.position[1] - .45, e.position[2]);
      }
      player.update(TICK, distance, camera, (dt, grounded) =>
        assembly.advanceMotion(engine.targets, dt, grounded ? pos : undefined, Infinity));
    }
  };
  const until = (ready, limit = 1500) => {
    for (let i = 0; i < limit && !ready(); i++) tick();
    assert.ok(ready(), 'timed out at ' + pos.toArray());
  };
  /** Steer with the stick and press the jump key once when asked. */
  const walk = (x, z, jump = false) => {
    for (let i = 0; i < 700 && Math.hypot(x - pos.x, z - pos.z) > .15; i++) {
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
  const level = y => assert.ok(Math.abs(pos.y - y) < .12, `${pos.y} instead of ${y} at ${pos.x}, ${pos.z}`);
  tick(40);
  return { engine, pos, tick, until, walk, level, sounds, at: id => engine.targets.get(id).position, stop: () => assembly.setMotionTargets() };
}

/** One plain jump per gap, from the barn to the mill island. */
function cross({ engine, pos, until, tick, walk, level, at }) {
  walk(0, 6.1);
  walk(0, 3.5, true);
  level(.15);
  walk(.1, 2.85);
  until(() => engine.value('cycle-b') < .02);
  walk(.3, .6, true);
  until(() => engine.value('cycle-b') > .98);
  level(.75);
  walk(.4, -.1);
  walk(.5, -2.7, true);
  level(.75);
  assert.equal(engine.checkpoint, 'relais');
  walk(.5, -3.6);
  until(() => engine.value('cycle-c') < .01);
  walk(.5, -6, true);
  const gap = pos.z - at('navette')[2];
  until(() => engine.value('cycle-c') > .98);
  assert.ok(Math.abs(pos.z - at('navette')[2] - gap) < .06, 'the shuttle carries its passenger');
  walk(.5, -10.7);
  walk(.5, -12.9, true);
  level(.8);
  tick(20);
}

test('the archipelago holds about 1.5 million finite points in complete groups', () => {
  const cost = project.assembly.totalSplatCost();
  assert.ok(cost > 1_400_000 && cost < 1_600_000, cost);
  // A single NaN would spoil the depth order of the whole scene.
  for (const { name, paintStrokes } of SCENE.objects) for (const { id, samples } of paintStrokes) for (const s of samples) {
    if (!(s.radius > 0 && Number.isFinite(s.radius + s.opacity + s.position[0] + s.position[1] + s.position[2] + s.normal[0] + s.normal[1] + s.normal[2] + s.tangent[0] + s.tangent[1] + s.tangent[2]))) assert.fail(`${name}, ${id}`);
  }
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
  assert.deepEqual(copy.clones.filter(c => c.tag).map(c => c.id), ['signal-vent', 'signal-bac']);
  assert.ok(SCENE.logic.gadgets.filter(g => g.kind === 'light').length <= 6);
  const { plans, opening } = SCENE.visuals;
  assert.ok(plans.length === 8 && plans.some(p => p.id === opening));
});

test('five single jumps reach the mill, whose door wakes the wind once', () => {
  const game = play(), { engine, pos, tick, walk, sounds, at, stop } = game;
  assert.ok(at('mongolfiere-1')[1] < -14 && engine.targets.get('arc-en-ciel').scale < .1);
  assert.ok(engine.sky.sunElevation < 14);
  cross(game);
  assert.ok(!sounds.includes('carillon'));
  walk(2.2, -15.2);
  walk(3.4, -16.6);
  tick(800);
  for (const { id, at: [, y], size } of BALLOONS) assert.ok(at(id)[1] >= y - .01 && Math.abs(engine.targets.get(id).scale - size) < .01, id);
  assert.ok(engine.targets.get('arc-en-ciel').scale > .99 && engine.sky.sunElevation > 23.9);
  // Leaving the door keeps the festival going.
  walk(1, -14);
  tick(120);
  assert.ok(at('mongolfiere-1')[1] > 5);
  assert.deepEqual(sounds.filter(id => id !== 'chant-du-ruisseau'), ['carillon', 'accord-du-matin', 'bourrasque']);
  // The lookout stands beyond the stream.
  walk(-1.8, -15.3);
  walk(-5.4, -17.3);
  assert.ok(sounds.includes('chant-du-ruisseau'));
  // A fall after the relay returns there.
  pos.set(-12, 0, -12);
  tick(150);
  assert.ok(Math.hypot(pos.x - .5, pos.z + 2.7) < .5, pos.toArray().join());
  stop();
});

test('the ferry waits for its passenger and closes the loop', () => {
  const game = play(), { engine, pos, tick, until, walk, level, at, stop } = game;
  cross(game);
  walk(1.3, -14.3);
  walk(4.6, -15);
  walk(8, -16.5);
  walk(10.2, -17);
  walk(12.4, -16.9);
  level(.8);
  walk(14, -16.2);
  walk(13.9, -13);
  tick(60);
  assert.equal(engine.value('cycle-bac'), 0);
  walk(13.85, -10.6, true);
  until(() => engine.value('cycle-bac') > .99);
  level(0);
  assert.ok(Math.abs(pos.z - 4.95) < .5, pos.z);
  walk(13.9, 6.2);
  walk(13.9, 8.2, true);
  level(0);
  walk(13.3, 10.2);
  walk(9.6, 10.4);
  walk(5, 10.4);
  walk(1, 10);
  level(0);
  until(() => engine.value('cycle-bac') < .01);
  assert.ok(Math.abs(at('bac')[2] + 10.55) < .2);
  stop();
});

test('the quarter turn of the sails closes on itself', () => {
  const sails = SCENE.objects.find(o => o.id === 'object-sun-mill-rotor');
  for (const { id, samples } of sails.paintStrokes.filter(s => s.id === 'Toile vermillon')) {
    const quarter = samples.length / 4;
    assert.ok(Number.isInteger(quarter), id);
    for (let i = 0; i < quarter; i += 97) {
      const [x, y, z] = samples[i].position, p = samples[i + quarter].position;
      assert.ok(Math.hypot(p[0] + y, p[1] - x, p[2] - z) < 1e-6);
      assert.deepEqual(samples[i].color, samples[i + quarter].color);
    }
  }
});
