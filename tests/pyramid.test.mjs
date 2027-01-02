import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera } from 'three';
import { PYRAMID } from '../src/catalog/scenes/pyramid.ts';
import { GRAND_HUBLOT } from '../src/catalog/scenes/grandHublot.ts';
import { BLANK_STUDIO, SCENE_PRESETS } from '../src/editor/presets.ts';
import { PuppetController } from '../src/editor/puppetController.ts';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { parseScene, serializeScene } from '../src/io/sceneFile.ts';
import { LogicEngine, TICK } from '../src/logic/logicEngine.ts';

test('the first demo is a standalone editable scene with five complete, disjoint branches', () => {
  assert.deepEqual(SCENE_PRESETS.map(s => s.id), [PYRAMID.id, GRAND_HUBLOT.id, BLANK_STUDIO.id]);
  const project = new SceneProject();
  project.load(PYRAMID);
  const cost = project.assembly.totalSplatCost();
  assert.ok(cost > 500_000 && cost < 800_000, cost);
  const copy = parseScene(serializeScene(project.document({ graph: PYRAMID.logic })));
  assert.deepEqual(copy.view, PYRAMID.view);
  assert.deepEqual(copy.atmosphere, PYRAMID.atmosphere);
  assert.deepEqual(copy.logic, PYRAMID.logic);
  assert.deepEqual(copy.scans, []);
  assert.deepEqual(copy.groups, PYRAMID.groups);
  const groups = new Map(copy.groups.map(g => [g.id, g]));
  const leaves = new Set(copy.clones.map(c => c.id));
  const seen = new Set();
  function visit(id) {
    assert.ok(!seen.has(id), 'duplicate member ' + id);
    seen.add(id);
    const group = groups.get(id);
    if (!group) return assert.ok(leaves.has(id), 'missing object ' + id);
    assert.ok(group.name.trim() && group.members.length >= 2 && group.members.length <= 20, id);
    group.members.forEach(visit);
  }
  ['pyramide', 'allee', 'oasis', 'bosquet', 'desert'].forEach(visit);
  assert.equal(seen.size, copy.groups.length + copy.clones.length);
  assert.ok(groups.get('pyramide').members.includes('salle'));
  assert.ok(groups.get('salle').members.includes('sarcophage'));
  assert.ok(groups.get('sarcophage').members.includes('masque'));
  const placed = new Set(copy.clones.map(c => c.blueprintId));
  for (const source of copy.objects) {
    assert.ok(placed.has(source.id) && (source.sculptEdits.length || source.paintStrokes.length), source.name);
  }
});

test('the four braziers share animated fire and each illuminates its own surroundings', () => {
  const fire = PYRAMID.objects.find(o => o.id === 'object-sun-flame');
  assert.ok(fire.paintStrokes.some(s => s.effect && s.effectAmount > 0));
  const flames = PYRAMID.clones.filter(c => c.blueprintId === fire.id);
  assert.equal(flames.length, 4);
  for (const flame of flames) {
    const id = flame.id.slice('flamme-'.length);
    const group = PYRAMID.groups.find(g => g.id === 'brasero-' + id);
    assert.deepEqual(group.members, ['coupe-' + id, flame.id]);
    const light = PYRAMID.logic.gadgets.find(g => g.id === 'lueur-' + id);
    assert.ok(light.kind === 'light' && light.enabled && light.type === 'point' && light.intensity > 0);
    const [x, y, z] = flame.position;
    assert.ok(light.position[0] === x && light.position[2] === z);
    assert.ok(light.position[1] > y && light.position[1] < y + .6);
  }
});

test('walk and sprint through the actual doorway, recover daylight on exit and reset the door on replay', () => {
  const scene = new SceneProject();
  scene.load(PYRAMID);
  const { assembly } = scene;
  const distance = (x, y, z) => assembly.contactDistance(x, y, z);
  const { view, spawnPoint, logic, clones, atmosphere } = PYRAMID;
  for (const sprint of [false, true]) {
    const camera = new PerspectiveCamera(46, 1.5, .08, view.far);
    camera.position.set(...view.position);
    camera.lookAt(...view.target);
    const player = new PuppetController(), pos = player.position;
    player.setSpawnPoint(...spawnPoint);
    player.enterPossession(camera);
    const engine = new LogicEngine(logic, clones, atmosphere);
    assembly.setMotionTargets(engine.targets, logic);
    const tick = () => {
      engine.stepLogic([pos.x, pos.y + .45, pos.z]);
      player.update(TICK, distance, camera, (dt, grounded) =>
        assembly.advanceMotion(engine.targets, dt, grounded ? pos : undefined, Infinity));
      const { x, y, z } = camera.position;
      assert.ok(distance(x, y, z) > .1, 'wall at ' + camera.position.toArray());
    };
    const advance = (direction, end) => {
      player.stick.y = direction;
      for (let i = 0; i < 720 && direction * (pos.z - end) > 0; i++) tick();
      assert.ok(Math.abs(pos.z - end) < .15, 'blocked at ' + pos.toArray());
    };
    for (let i = 0; i < 40; i++) tick();
    assert.ok(distance(0, 1, 2.6) < 0);
    player.running = sprint;
    advance(1, 9);
    assert.equal(engine.value('lever'), 0);
    if (!sprint) {
      player.stick.y = 0;
      for (let i = 0; i <= 240; i++) {
        player.camYaw = i * Math.PI / 120;
        tick();
        assert.ok(Math.abs(camera.position.x) < 2, 'camera looked through the gallery wall');
      }
      player.camYaw = 0;
    }
    advance(1, -.85);
    assert.ok(player.isGrounded);
    assert.ok(distance(0, 1, 2.6) > .25);
    assert.ok(engine.value('penombre') > .99);
    assert.ok(Math.abs(engine.sky.sunIntensity - .36) < 1e-5);
    advance(-1, 35);
    assert.equal(engine.value('penombre'), 0);
    assert.deepEqual(engine.sky, atmosphere);
    assembly.setMotionTargets();
  }
});
