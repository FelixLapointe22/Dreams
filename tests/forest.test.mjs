import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera } from 'three';
import { FOREST } from '../src/catalog/scenes/forest.ts';
import { banks, spur, trail } from '../src/catalog/forest/paths.ts';
import { linkedPosition } from '../src/editor/lightLink.ts';
import { PuppetController } from '../src/editor/puppetController.ts';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { combineMood, presets } from '../src/io/moods.ts';
import { parseScene, serializeScene } from '../src/io/sceneFile.ts';
import { LogicEngine, TICK } from '../src/logic/logicEngine.ts';
import { MAX_LIGHTS, PORTS } from '../src/logic/logicTypes.ts';

const { logic, clones, atmosphere, view, spawnPoint } = FOREST;
const start = () => new LogicEngine(logic, clones, atmosphere);
const gadget = id => logic.gadgets.find(g => g.id === id);
const placed = id => clones.find(c => c.id === id);
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' ≠ ' + b);

test('the forest mood transfers its light and grade, leaving the local mist, camera and optional wind alone', () => {
  const night = presets.find(p => p.id === FOREST.id);
  const local = { plans: [], fog: [] };
  const selected = new Set(night.groups);
  selected.delete('movement');
  const result = combineMood(night, selected, { ...presets[0].sky, windStrength: 0.9 }, local);
  assert.deepEqual(result.sky, { ...atmosphere, windStrength: 0.9 });
  const { grade, bloom, contact, bounce } = FOREST.visuals;
  assert.deepEqual(result.effects, { ...local, grade, bloom, contact, bounce });
  assert.deepEqual(combineMood(night, new Set(night.groups), presets[0].sky, {}).sky, atmosphere);
});

test('the forest travels as one editable v5 scene with all seven capabilities and a disjoint tree', () => {
  const project = new SceneProject();
  project.load(FOREST);
  const cost = project.assembly.totalSplatCost();
  assert.ok(cost > 500_000 && cost <= 570_000, cost);
  const json = serializeScene(project.document({ graph: logic }));
  const scene = parseScene(json);
  assert.equal(scene.version, 5);
  assert.deepEqual(
    new Set(scene.requiredCapabilities),
    new Set(['edges', 'textures', 'surface', 'lighting', 'plans', 'fog', 'image'])
  );
  assert.deepEqual(scene.scans, []);
  for (const key of ['logic', 'clones', 'groups', 'atmosphere', 'view', 'spawnPoint', 'visuals']) {
    assert.deepEqual(scene[key], FOREST[key], key);
  }
  assert.equal(JSON.stringify(scene.objects) === JSON.stringify(FOREST.objects), true);
  assert.ok(scene.genealogy.ancestors.includes(FOREST.id));
  const { plans, opening } = scene.visuals;
  const { position, target, fov, far } = plans.find(p => p.id === opening);
  assert.deepEqual({ position, target, fov, far }, view);
  assert.ok(plans.some(p => p.focus?.enabled));
  assert.ok(placed('bassin').reflections && placed('bassin').reflectionIntensity > 0);
  const sources = new Set(scene.clones.map(c => c.blueprintId));
  for (const source of scene.objects) {
    assert.ok(sources.has(source.id) && (source.sculptEdits.length || source.paintStrokes.length), source.name);
  }
  const groups = new Map(scene.groups.map(g => [g.id, g])),
    visited = new Set();
  function visit(id) {
    assert.ok(!visited.has(id), 'duplicate member ' + id);
    visited.add(id);
    const group = groups.get(id);
    if (!group) return assert.ok(placed(id), id);
    assert.ok(group.name.trim() && group.members.length >= 2 && group.members.length <= 20, id);
    group.members.forEach(visit);
  }
  ['chemin', 'veilleuses', 'spores', 'sous-bois', 'clairiere', 'ruisseau', 'pepiniere'].forEach(visit);
  assert.equal(visited.size, scene.groups.length + scene.clones.length);
  for (const part of ['chapeau', 'pied', 'lamelles']) {
    const source = placed(part + '-a').blueprintId;
    assert.deepEqual(
      clones.filter(c => c.blueprintId === source).map(c => c.id),
      [...'abc'].map(letter => part + '-' + letter)
    );
    for (const letter of 'abc') assert.ok(groups.get('veilleuse-' + letter).members.includes(part + '-' + letter));
  }
  assert.equal(
    scene.objects.find(o => o.id === placed('lamelles-a').blueprintId).paintStrokes.filter(s => s.id.startsWith('Lamelle '))
      .length,
    16
  );
  assert.deepEqual(new Set(logic.gadgets.map(g => g.kind)), new Set(Object.keys(PORTS)));
  assert.equal(logic.gadgets.filter(g => g.kind === 'light').length, MAX_LIGHTS);
  for (const letter of 'abc') assert.equal(gadget('lampe-' + letter).link.cloneId, 'lamelles-' + letter);
});

test('overlapping pools of light chime on entry, respond to the nursery shortcut and return to night', () => {
  const e = start();
  const step = (x, z) =>
    e
      .stepLogic([x, 0.48, z])
      .filter(ev => ev.kind === 'sound')
      .map(ev => ev.gadget.id);
  const lights = () => ['lampe-a', 'lampe-b', 'lampe-c', 'lueur-rose', 'ambre-volante'].map(id => e.value(id));
  assert.deepEqual(step(0, 10), []);
  assert.deepEqual(lights(), [1, 0, 0, 0, 0]);
  assert.deepEqual(step(0, 6), ['carillon-b']);
  assert.deepEqual(lights(), [1, 1, 0, 0, 0]);
  assert.ok(e.targets.get('lamelles-b').tintAmount > 0);
  // Even at the high point of the hovering cycle the dormant moth must
  // stay outside the falloff of the lamp and its rising-edge chime.
  for (let i = 0; i < 240; i++) {
    assert.deepEqual(step(0, 6), []);
    assert.equal(e.value('envol'), 0);
  }
  assert.deepEqual(step(1.2, 0), ['carillon-c']);
  assert.deepEqual(lights(), [1, 1, 1, 0, 0]);
  assert.deepEqual(step(7, 3.5), []);
  assert.deepEqual(lights(), [1, 0, 0, 1, 0]);
  assert.equal(e.targets.get('lamelles-b').tintAmount, 0);
  assert.ok(e.targets.get('veilleuse-rose').tintAmount > placed('veilleuse-rose').tintAmount);
  step(5.7, -2.1);
  assert.deepEqual(step(0.48, -2.5), ['carillon-c']);
  assert.deepEqual(lights(), [1, 0, 1, 0, 0]);
  assert.deepEqual(e.targets.get('veilleuse-rose'), placed('veilleuse-rose'));
  assert.deepEqual(step(0, -8), ['cascade']);
  for (let i = 1; i < 36; i++) assert.deepEqual(step(0, -8), []);
  close(e.value('aube'), 0.5);
  close(e.sky.fogDensity, 0.185);
  for (let i = 36; i < 72; i++) assert.deepEqual(step(0, -8), []);
  close(e.sky.fogDensity, 0.1);
  close(e.sky.ambient, 0.32);
  assert.equal(e.value('ambre-volante'), 0);
  assert.deepEqual(step(0, 6), ['carillon-b']);
  assert.deepEqual(e.sky, atmosphere);
  assert.equal(e.value('aube'), 0);
});

test('all six pickup orders awaken the moth only at the pool, keep its hinges and lamp together and reset on replay', () => {
  const orbs = logic.gadgets.filter(g => g.kind === 'prize');
  assert.equal(orbs.length, 3);
  const lamp = gadget('ambre-volante'),
    point = gadget('relais-du-pont').position;
  for (const first of orbs)
    for (const next of orbs) {
      if (first === next) continue;
      const e = start();
      assert.equal(e.collected.size, 0);
      assert.equal(e.checkpoint, null);
      const order = [first, next, orbs.find(g => g !== first && g !== next)];
      for (const [i, orb] of order.entries()) {
        const [x, , z] = orb.position;
        assert.equal(e.stepLogic([x, 0.48, z]).filter(ev => ev.kind === 'prize').length, 1);
        assert.equal(e.collected.size, i + 1);
        for (const { id } of orbs) {
          const pearl = id.replace('orbe-', 'perle-');
          const held = e.collected.has(id);
          assert.equal(e.targets.get(pearl).scale, held ? 1.19 : placed(pearl).scale);
          assert.equal(e.targets.get(pearl).tintAmount > 0, held);
        }
        assert.equal(e.value(lamp.id), 0);
        assert.deepEqual(e.stepLogic([x, 0.48, z]), []);
        if (i < 2) {
          for (let t = 0; t < 85; t++) e.stepLogic([0, 0.48, -8]);
          assert.equal(e.value(lamp.id), 0);
          assert.equal(e.targets.get('fileuse').scale, placed('fileuse').scale);
        }
      }
      assert.equal(e.stepLogic(point).filter(ev => ev.kind === 'checkpoint').length, 1);
      assert.equal(e.checkpoint, 'relais-du-pont');
      assert.equal(e.collected.size, 3);
      const angles = [];
      let calls = 0;
      for (let i = 0; i < 216; i++) {
        calls += e.stepLogic([0, 0.48, -8]).filter(ev => ev.gadget?.id === 'chant-de-soie').length;
        const body = e.targets.get('fileuse'),
          left = e.targets.get('aile-gauche'),
          right = e.targets.get('aile-droite');
        for (const wing of [left, right]) {
          assert.deepEqual(wing.position, body.position);
          close(wing.scale, body.scale);
        }
        close((left.rotationY + right.rotationY - Math.PI) / 2, body.rotationY);
        angles.push(left.rotationY - body.rotationY);
        if (i > 72) {
          assert.equal(e.value(lamp.id), 1);
          assert.ok(body.position[1] > 1 && body.scale > 1);
          assert.ok(e.targets.get('lotus-de-soie').scale > 1);
          linkedPosition(body, lamp.link.offset).forEach((coord, axis) => close(coord, body.position[axis]));
        }
      }
      assert.equal(calls, 1);
      assert.ok(Math.max(...angles) - Math.min(...angles) > 0.9);
      for (let t = 0; t < 3; t++) e.stepLogic(point);
      assert.equal(e.value(lamp.id), 0);
      assert.equal(e.collected.size, 3);
      assert.equal(e.targets.get('fileuse').scale, placed('fileuse').scale);
      assert.deepEqual(e.sky, atmosphere);
    }
});

// Follow the surveyed centrelines with a real stick. Turn the camera at a
// finite rate through each corner so its boom also crosses the doorways.
function traverse(assembly, stops, sprint, { river = false, complete = false } = {}) {
  const camera = new PerspectiveCamera(46, 1.48, 0.08, view.far);
  camera.position.set(...view.position);
  camera.lookAt(...view.target);
  const player = new PuppetController(),
    p = player.position;
  player.setSpawnPoint(stops[0][0], spawnPoint[1], stops[0][1]);
  player.enterPossession(camera);
  const engine = start();
  assembly.setMotionTargets(engine.targets, logic);
  const distance = (x, y, z) => assembly.contactDistance(x, y, z);
  let frames = 0,
    lowest = Infinity;
  const tick = () => {
    engine.stepLogic([p.x, p.y + 0.45, p.z]);
    player.update(TICK, distance, camera, (dt, grounded) =>
      assembly.advanceMotion(engine.targets, dt, grounded ? p : undefined, Infinity)
    );
    if (++frames < 48) return;
    assert.ok(p.y > -0.14 && p.y < (river ? 0.28 : 0.06), 'lost footing at ' + p.toArray());
    lowest = Math.min(lowest, p.y);
    const { x, y, z } = camera.position;
    assert.ok(distance(x, y, z) > 0.1, 'camera obstructed at ' + camera.position.toArray());
    assert.ok(camera.position.distanceTo(p) > 1.7, 'camera crowded at ' + p.toArray());
  };
  try {
    for (let i = 0; i < 52; i++) tick();
    if (complete) {
      const atRest = p.clone();
      for (let i = 0; i < 600; i++) tick();
      assert.ok(p.distanceTo(atRest) < 0.001, 'the pawn drifts before the first input');
    }
    player.running = sprint;
    for (const [x, z] of stops.slice(1)) {
      for (let i = 0; ; i++) {
        const dx = x - p.x,
          dz = z - p.z,
          len = Math.hypot(dx, dz);
        if (len < 0.15) break;
        assert.ok(i < 190, 'blocked at ' + p.toArray() + ' going to ' + [x, z]);
        const angle = Math.atan2(-dx, -dz) - player.camYaw;
        player.camYaw += Math.max(-0.085, Math.min(0.085, Math.atan2(Math.sin(angle), Math.cos(angle))));
        const c = Math.cos(player.camYaw),
          s = Math.sin(player.camYaw);
        player.stick.set((dx * c - dz * s) / len, (-dx * s - dz * c) / len);
        tick();
      }
    }
    if (complete) {
      player.stick.set(0, 0);
      for (let i = 0; i < 90; i++) tick();
      assert.equal(engine.checkpoint, 'relais-du-pont');
      assert.equal(engine.collected.size, 3);
      assert.equal(engine.value('ambre-volante'), 1);
      assert.ok(engine.targets.get('fileuse').position[1] > 1);
    }
    if (river) assert.ok(lowest < -0.09 && p.y > -0.01, 'must leave the bridge and come back up the bank');
    return engine;
  } finally {
    assembly.setMotionTargets();
  }
}

test('walk and sprint all three routes both ways without jumping, then recover a missed bridge', { timeout: 90_000 }, () => {
  const project = new SceneProject();
  project.load(FOREST);
  const easternLoop = [...trail.slice(0, 2), ...spur.slice(1), ...trail.slice(-2)];
  for (const sprint of [false, true])
    for (const route of [trail, easternLoop, banks]) {
      for (const stops of [route, [...route].reverse()]) {
        const engine = traverse(project.assembly, stops, sprint);
        if (route === banks) {
          assert.ok(engine.collected.has('orbe-azur'));
          assert.equal(engine.checkpoint, 'relais-du-pont');
        } else {
          assert.ok(engine.collected.has('orbe-ambre'));
          if (route === easternLoop) assert.ok(engine.collected.has('orbe-rose'));
        }
      }
    }
  // One continuous playthrough, including a first visit to the pool
  // before the third prize and a second one with the full collection.
  traverse(project.assembly, [...easternLoop, ...banks.slice(1), ...trail.slice(1)], false, { complete: true });
  traverse(
    project.assembly,
    [
      [-8.25, 3],
      [-6, 3],
      [-6, 1.4],
      [-7.77, 1.4],
    ],
    false,
    { river: true }
  );
});
