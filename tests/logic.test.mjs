import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Ray, Vector3 } from 'three';
import { LogicEngine, LogicClock, TICK, combineSignals, zoneSignal } from '../src/logic/logicEngine.ts';
import { createGadget, canConnect } from '../src/logic/logicTypes.ts';
import { frequency } from '../src/audio/webAudioEngine.ts';
import { SdfEngine } from '../src/sdf/sdfEngine.ts';
import { AssemblySystem } from '../src/editor/assemblySystem.ts';
import { PuppetController } from '../src/editor/puppetController.ts';
import { SCENE_PRESETS } from '../src/editor/presets.ts';

const pad = { id: 'pad', blueprintId: 'floating-pad', position: [0, 0, 0], rotationY: 0,
  scale: 1, tintHex: '#444444', tintAmount: 0, tag: 'lift' };
const sky = { theme: 'dusk', sunIntensity: 1, sunElevation: 25, fogDensity: 0.2, windStrength: 0, sunAzimuth: 70 };
const origin = [0, 0, 0];
const away = [10, 10, 10];
const gadget = (kind, props = {}) => ({ ...createGadget(kind, [...origin], pad.id), ...props });
const wire = (from, to, output = 'signal') => ({ from: from.id, to: to.id, output, input: 'power', weight: 1 });
const session = (gadgets, wires = []) => new LogicEngine({ gadgets, wires }, [pad], sky);
function close(actual, expected, epsilon = 1e-6) {
  assert.ok(Math.abs(actual - expected) < epsilon, actual + ' ≠ ' + expected);
}

test('fixed updates are independent of render cadence and discard tab suspension', () => {
  for (const fps of [24, 30, 60, 90, 144]) {
    const clock = new LogicClock();
    let count = 0;
    for (let i = 0; i < fps * 2; i++) clock.advance(1 / fps, () => count++);
    assert.equal(count, 120);
    clock.advance(10, () => count++);
    assert.equal(count, 135);
  }
});

test('sphere and box use the core, falloff, hard edge and tagged clone position', () => {
  const g = gadget('trigger', { radii: [1, 2, 3], falloff: 0.5 });
  close(zoneSignal(g, [1, 0, 0]), 1);
  close(zoneSignal(g, [1.25, 0, 0]), 0.5);
  close(zoneSignal(g, [0, 0, 2]), 0);
  g.shape = 'box';
  close(zoneSignal(g, [1, 2, 3]), 1);
  close(zoneSignal(g, [1, 2, 3.25]), 0.5);
  g.falloff = 0;
  close(zoneSignal(g, [0, 2.001, 0]), 0);
  g.tag = 'lift';
  const e = session([g]);
  e.stepLogic(away);
  assert.equal(e.value(g.id), 1);
});

test('normalized inputs combine by maximum, multiplication and weight', () => {
  const wires = [{ weight: 1, value: 0.2 }, { weight: 3, value: 0.8 }];
  const read = w => w.value;
  close(combineSignals('overwrite', wires, read), 0.8);
  close(combineSignals('modulate', wires, read), 0.16);
  close(combineSignals('blend', wires, read), 0.65);
  close(combineSignals('blend', [{ weight: 0, value: 1 }], read), 0);
  close(combineSignals('overwrite', wires, () => 8), 1);
});

test('ports reject duplicate wires and cycles, including implicit prize feedback', () => {
  const a = gadget('trigger'), b = gadget('timer'), c = gadget('prize'), d = gadget('keyframe');
  const graph = { gadgets: [a, b, c, d], wires: [wire(a, b)] };
  assert.equal(canConnect(graph, a, b), false);
  assert.equal(canConnect(graph, b, a), false);
  assert.equal(canConnect(graph, c, c), false);
  assert.equal(canConnect(graph, c, b), false);
  assert.equal(canConnect(graph, c, d), true);
});

test('four timers emit bounded signals and reset on loss of power', () => {
  const zone = gadget('trigger');
  for (const [mode, half, end] of [['up', 0.5, 1], ['down', 0.5, 0], ['loop', 0.5, 0], ['pingpong', 1, 0]]) {
    const timer = gadget('timer', { mode, seconds: 1 });
    const e = session([timer, zone], [wire(zone, timer)]);
    for (let i = 1; i <= 60; i++) {
      e.stepLogic(origin);
      if (i === 30) close(e.value(timer.id), half);
    }
    close(e.value(timer.id), end);
    e.stepLogic(away);
    close(e.value(timer.id), 0);
    e.stepLogic(origin);
    const first = e.value(timer.id);
    e.stepLogic(away);
    e.stepLogic(origin);
    close(e.value(timer.id), first);
  }
});

test('keyframe blends pose, tint and sky without drift, then releases or holds within the session', () => {
  const zone = gadget('trigger', { radii: [1, 1, 1], falloff: 1 });
  const k = gadget('keyframe', { pose: { position: [4, 2, 0], rotationX: .6, rotationY: Math.PI, rotationZ: -.9, scale: 2,
    scaleX: 1.5, scaleY: .8, scaleZ: 3,
    tintAmount: 0.8, tintHex: '#ff0000' }, sky: { sunIntensity: 1.8, theme: 'dawn' } });
  const e = session([k, zone], [wire(zone, k)]);
  const result = e.targets.get('pad');
  for (let i = 0; i < 120; i++) e.stepLogic([1.5, 0, 0]);
  assert.deepEqual(result.position, [2, 1, 0]);
  close(result.rotationX, .3);
  close(result.rotationY, Math.PI / 2);
  close(result.rotationZ, -.45);
  close(result.scale, 1.5);
  close(result.scaleX, 1.25);
  close(result.scaleY, .9);
  close(result.scaleZ, 2);
  close(result.tintAmount, 0.4);
  assert.equal(result.tintHex, '#ff0000');
  close(e.sky.sunIntensity, 1.4);
  e.stepLogic(away);
  assert.deepEqual(result, pad);
  assert.deepEqual(e.sky, sky);
  const hold = { ...k, keepChanges: true };
  const kept = session([zone, hold], [wire(zone, hold)]);
  kept.stepLogic(origin);
  kept.stepLogic(away);
  assert.equal(kept.sky.theme, 'dawn');
  assert.deepEqual(kept.targets.get('pad').position, [4, 2, 0]);
  assert.equal(sky.theme, 'dusk');
  assert.deepEqual(pad.position, origin);
});

test('sound triggers on rising edges only and scale degrees repeat at the octave', () => {
  const a = gadget('trigger'), b = gadget('sound');
  const e = session([b, a], [wire(a, b)]);
  assert.equal(e.stepLogic(away).length, 0);
  assert.equal(e.stepLogic(origin)[0].kind, 'sound');
  assert.equal(e.stepLogic(origin).length, 0);
  e.stepLogic(away);
  assert.equal(e.stepLogic(origin).length, 1);
  for (const [scale, length] of [['major', 7], ['dorian', 7], ['pentatonic', 5]]) {
    close(frequency(scale, length), frequency(scale, 0) * 2);
  }
  close(frequency('major', 5), 440);
});

test('demo can collect either orb first, activate the checkpoint, open the gate and restart', () => {
  const scene = SCENE_PRESETS.find(s => s.id === 'jardin-des-orbes');
  const snapshot = JSON.stringify(scene);
  for (const order of [['prize-a', 'prize-b'], ['prize-b', 'prize-a']]) {
    const e = new LogicEngine(scene.logic, scene.clones, scene.atmosphere);
    const at = id => scene.logic.gadgets.find(g => g.id === id).position;
    assert.equal(e.collected.size, 0);
    e.stepLogic(at(order[0]));
    e.stepLogic(at(order[0]));
    assert.equal(e.collected.size, 1);
    assert.equal(e.value('open'), 0);
    assert.ok(e.stepLogic(at('checkpoint')).some(event => event.kind === 'checkpoint'));
    assert.equal(e.checkpoint, 'checkpoint');
    assert.equal(e.stepLogic(at('checkpoint')).length, 0);
    e.stepLogic(at(order[1]));
    assert.equal(e.collected.size, 2);
    assert.equal(e.value('open'), 1);
    assert.ok(e.targets.get('gate').position[1] < 0);
    assert.equal(e.sky.theme, 'dawn');
  }
  assert.equal(JSON.stringify(scene), snapshot);
});

test('stretch respects a local pivot, surface distances and the rider’s contact point', () => {
  const assembly = new AssemblySystem();
  const flat = { ...pad, scale: 1.25, scaleX: .2, scaleY: 2, scaleZ: 3.5 };
  assembly.setClones([pad]);
  const down = new Vector3(0, -1, 0);
  const top = assembly.raycastClones(new Ray(new Vector3(0, 4, 0), down), 5).y;
  // Ray picking stops a few millimetres above the surface. Put the feet
  // on the actual surface before scaling that small gap as well.
  const local = new Vector3(.17, top, .01);
  for (let i = 0; i < 4; i++) local.y -= assembly.evaluateClonesDistance(local.x, local.y, local.z);
  assembly.setClones([flat]);
  const height = top * flat.scale * flat.scaleY;
  const hit = assembly.raycastClones(new Ray(new Vector3(0, 10, 0), down), 11);
  close(hit.y, height, .02);
  close(assembly.evaluateClonesDistance(0, height + .21, 0), .21, .02);
  const rider = local.clone().multiply(new Vector3(flat.scaleX, flat.scaleY, flat.scaleZ)).multiplyScalar(flat.scale);
  const target = { ...pad, position: [.5, 1, .1], scaleX: 1.5, scaleY: .75, scaleZ: .52, rotationY: .56, rotationZ: .1 };
  const targets = new Map([[pad.id, target]]);
  assembly.setMotionTargets(targets);
  for (let i = 12; i > 0; i--) assembly.advanceMotion(targets, 1 / i, rider);
  const expected = local.multiply(new Vector3(target.scaleX, target.scaleY, target.scaleZ))
    .applyAxisAngle(new Vector3(0, 0, 1), target.rotationZ).applyAxisAngle(new Vector3(0, 1, 0), -target.rotationY)
    .add(new Vector3(...target.position));
  close(rider.distanceTo(expected), 0);
  assembly.setMotionTargets();
  assert.deepEqual(assembly.getClones()[0], flat);
});

test('real SDF substeps carry a standing rider through translation, descent and rotation, and release on jump', () => {
  const assembly = new AssemblySystem();
  assembly.setClones([pad]);
  const timer = gadget('timer', { seconds: 2 });
  const mover = gadget('mover', { offset: [1, 0.65, 0], degrees: 90 });
  const e = session([mover, timer], [wire(timer, mover)]);
  assembly.setMotionTargets(e.targets);
  const down = new Ray(new Vector3(0, 3, 0), new Vector3(0, -1, 0));
  const surface = assembly.raycastClones(down, 4);
  assert.ok(surface.y > 0.1 && surface.y < 0.3);
  assert.equal(assembly.raycastClones(down, 1), null);
  const puppet = new PuppetController();
  const camera = new PerspectiveCamera();
  puppet.setSpawnPoint(0.16, 0.2, 0);
  puppet.enterPossession(camera);
  const distance = (x, y, z) => assembly.evaluateClonesDistance(x, y, z);
  for (let i = 0; i < 60; i++) puppet.update(TICK, distance, camera);
  const start = puppet.position.clone();
  assert.equal(puppet.isGrounded, true);
  function tick() {
    e.stepLogic(away);
    puppet.update(TICK, distance, camera, (fraction, grounded) =>
      assembly.advanceMotion(e.targets, fraction, grounded ? puppet.position : undefined));
  }
  for (let i = 1; i <= 120; i++) {
    tick();
    assert.equal(puppet.isGrounded, true, 'rider detached at tick ' + i);
    if (i === 60) {
      close(puppet.position.x, 1, 0.015);
      close(puppet.position.z, start.x, 0.015);
      close(puppet.position.y, start.y + 0.65, 0.015);
    }
  }
  assert.ok(puppet.position.distanceTo(start) < 0.02);
  puppet.handleKeyDown({ code: 'Space', preventDefault() {} });
  for (let i = 0; i < 20; i++) tick();
  assert.equal(puppet.isGrounded, false);
  close(puppet.position.x, start.x, 0.02);
  const otherFloor = new Vector3(...start.toArray());
  assembly.advanceMotion(new Map([['pad', { ...pad, position: [3, 0, 0] }]]), 1, otherFloor, 0);
  assert.deepEqual(otherFloor, start);
  assembly.setMotionTargets();
  assert.deepEqual(assembly.getClones()[0], pad);
});

test('the demo is traversable on foot through the unlocked arch', () => {
  const scene = SCENE_PRESETS.find(s => s.id === 'jardin-des-orbes');
  const sdf = new SdfEngine();
  sdf.setPrimitives(scene.sculptEdits);
  const assembly = new AssemblySystem();
  assembly.setClones(scene.clones);
  const e = new LogicEngine(scene.logic, scene.clones, scene.atmosphere);
  assembly.setMotionTargets(e.targets);
  const camera = new PerspectiveCamera();
  camera.position.set(5.6, 3.7, 6.6);
  const puppet = new PuppetController();
  puppet.setSpawnPoint(...scene.spawnPoint);
  puppet.enterPossession(camera);
  const pos = puppet.position;
  const distance = (x, y, z) => Math.min(sdf.evaluateDistance(x, y, z), assembly.evaluateClonesDistance(x, y, z));
  for (let frame = 0; frame < 130; frame++) {
    if (frame === 30) puppet.handleKeyDown({ code: 'KeyW' });
    if (frame === 108) puppet.handleKeyUp({ code: 'KeyW' });
    for (const event of e.stepLogic([pos.x, pos.y + 0.45, pos.z])) {
      if (event.kind === 'checkpoint') {
        const [x, y, z] = event.position;
        puppet.setSpawnPoint(x, y - 0.45, z);
      }
    }
    puppet.update(TICK, distance, camera, (fraction, grounded) => {
      assembly.advanceMotion(e.targets, fraction, grounded ? pos : undefined,
        sdf.evaluateDistance(pos.x, pos.y + 0.21, pos.z));
    });
  }
  assert.equal(e.collected.size, 2);
  assert.equal(e.checkpoint, 'checkpoint');
  assert.ok(pos.z < -2.4 && puppet.isGrounded);
  pos.y = -10;
  puppet.update(TICK, distance, camera);
  close(pos.x, puppet.spawnPoint.x);
  close(pos.z, puppet.spawnPoint.z);
  assert.equal(e.collected.size, 2);
});

test('continuous motion advances by elapsed time and tagged sensors see the prior resolved position', () => {
  const move = gadget('mover', { offset: [1, 0, 0], degrees: 60, continuous: true });
  const zone = gadget('trigger', { position: [1, 0, 0], tag: 'lift', radii: [0.01, 0.01, 0.01], falloff: 0 });
  const e = session([move, zone]);
  for (let i = 0; i < 60; i++) e.stepLogic(away);
  close(e.targets.get('pad').position[0], 1);
  close(e.targets.get('pad').rotationY, Math.PI / 3);
  assert.equal(e.value(zone.id), 0);
  e.stepLogic(away);
  assert.equal(e.value(zone.id), 1);
  e.stepLogic(away);
  assert.equal(e.value(zone.id), 0);
});
