import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera } from 'three';
import { GRAND_HUBLOT as SCENE } from '../src/catalog/scenes/grandHublot.ts';
import { PuppetController } from '../src/editor/puppetController.ts';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { parseScene, serializeScene } from '../src/io/sceneFile.ts';
import { LogicEngine, TICK } from '../src/logic/logicEngine.ts';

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
  /** Steer towards a waypoint with the stick, the way a player would. */
  const walk = (x, z) => {
    for (let i = 0; i < 900 && Math.hypot(x - pos.x, z - pos.z) > .15; i++) {
      const d = Math.hypot(x - pos.x, z - pos.z);
      player.camYaw = 0;
      player.stick.x = (x - pos.x) / d;
      player.stick.y = (pos.z - z) / d;
      tick();
    }
    player.stick.x = player.stick.y = 0;
    assert.ok(Math.hypot(x - pos.x, z - pos.z) < .2, `blocked at ${pos.toArray()} on the way to ${[x, z]}`);
    assert.ok(pos.y > -.2, 'fell at ' + pos.toArray());
  };
  tick(40);
  return { engine, player, pos, tick, walk, sounds, at: id => engine.targets.get(id).position, stop: () => assembly.setMotionTargets() };
}

test('the station holds about 1.5 million points in five complete branches', () => {
  const cost = project.assembly.totalSplatCost();
  assert.ok(cost > 1_400_000 && cost < 1_600_000, cost);
  const groups = new Map(SCENE.groups.map(g => [g.id, g])), clones = new Set(SCENE.clones.map(c => c.id)), seen = new Set();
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
  ['station', 'baie', 'laboratoire', 'atelier', 'ocean'].forEach(visit);
  assert.equal(seen.size, groups.size + clones.size);
  const placed = new Set(SCENE.clones.map(c => c.blueprintId));
  for (const source of SCENE.objects) assert.ok(placed.has(source.id), source.name);
});

test('the project survives a round trip with its shots, mists, lamps and reflections', () => {
  const copy = parseScene(serializeScene(project.document({ graph: SCENE.logic })));
  for (const key of ['logic', 'view', 'atmosphere', 'groups', 'visuals']) assert.deepEqual(copy[key], SCENE[key], key);
  assert.deepEqual(copy.clones.filter(c => c.reflections).map(c => c.id), SCENE.clones.filter(c => c.reflections).map(c => c.id));
  assert.deepEqual(copy.clones.filter(c => c.tag).map(c => c.id), ['levier']);
  const lamps = SCENE.logic.gadgets.filter(g => g.kind === 'light');
  assert.equal(lamps.length, 6);
  const { fog, plans, opening } = SCENE.visuals;
  for (const { source } of fog) assert.ok(!source || source === 'sun' || lamps.some(l => l.id === source && l.type === 'spot' && l.shadows), source);
  assert.ok(plans.length === 8 && plans.some(p => p.id === opening));
});

test('the bay is sealed when play starts and a brief touch opens it once for the whales', () => {
  const { engine, tick, walk, sounds, at, stop } = play();
  for (const leaf of ['volet-haut', 'volet-bas']) assert.equal(at(leaf)[1], 3.2);
  assert.ok(at('baleine-corps')[0] < -14 && at('baleineau-corps')[0] < -14);
  assert.equal(engine.value('reflet-marin'), 0);
  tick(300);
  assert.equal(engine.value('contact-bas'), 0);
  walk(.3, 4.9);
  walk(.3, 6.6);
  assert.equal(engine.value('approche'), 0);
  assert.equal(engine.value('contact-bas'), 1);
  tick(150);
  assert.ok(at('volet-haut')[1] > 6.3 && at('volet-bas')[1] < .1);
  assert.equal(engine.value('reflet-marin'), 1);
  let middle = false;
  for (let i = 0; i < 960; i++) {
    tick();
    middle ||= Math.abs(at('baleine-corps')[0]) < .1;
    // The swimming parts stay attached to the body throughout the crossing.
    const [x, y] = at('baleine-corps'), rest = id => SCENE.clones.find(c => c.id === id).position;
    for (const part of ['queue', 'gauche', 'droite']) {
      const p = at('baleine-' + part), a = rest('baleine-' + part), c = rest('baleine-corps');
      assert.ok(Math.abs(p[0] - x - a[0] + c[0]) < 1e-6 && Math.abs(p[1] - y - a[1] + c[1]) < 1e-6, part);
    }
  }
  assert.ok(middle && at('baleine-corps')[0] > 14.9 && at('baleineau-corps')[0] > 11);
  walk(.3, 4.9);
  tick(60);
  assert.ok(at('baleine-corps')[0] > 14.9);
  assert.deepEqual(sounds, ['chant-de-l-eau', 'accord']);
  stop();
});

test('both wings can be visited on foot before the lever is touched', () => {
  const { engine, pos, walk, at, stop } = play();
  const bell = at('cloche')[1];
  for (const s of [-1, 1]) {
    walk(0, 10.45);
    walk(s * 8.4, 10.45);
    walk(s * 9.9, 8.4);
    walk(s * 9.9, 6.65);
    walk(s * 5.4, 6.65);
    walk(0, 6.65);
    assert.ok(Math.abs(pos.y) < .2);
  }
  assert.equal(engine.value('contact-bas'), 0);
  walk(.3, 4.9);
  for (let i = 0; i < 160; i++) engine.stepLogic([0, .45, 6.6]);
  assert.ok(at('cloche')[1] < bell - .44 && at('cloche')[1] - 1.15 > .5);
  stop();
});
