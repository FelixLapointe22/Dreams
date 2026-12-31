import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { AssemblySystem } from '../src/editor/assemblySystem.ts';
import { SdfEngine } from '../src/sdf/sdfEngine.ts';
import { SdfSurface } from '../src/sdf/surface.ts';
import { compilePrimitive, evaluateField, primitiveDistance } from '../src/sdf/field.ts';
import { fieldNormal, NORMAL_STEP } from '../src/sdf/normal.ts';

const TYPES = ['sphere', 'box', 'cylinder', 'capsule', 'torus', 'cone', 'pyramid'];

function randomizer(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

function shapes(random, count, size = 1, center = [0, 0, 0]) {
  return Array.from({ length: count }, (_, i) => {
    const r = size * (random() < .1 ? .9 : .02 + .15 * random()), round = random() < .3;
    return {
      type: TYPES[Math.floor(random() * 7)], id: 's' + i, op: i && random() < .25 ? 'sub' : 'add',
      position: center.map(v => v + (random() - .5) * 2 * size),
      scale: round ? [r, r, r] : [r, r * (.06 + random()), r * (.2 + random())], fineAxes: random() < .5,
      quaternion: [random() - .5, random() - .5, random() - .5, random()], blend: random() * .2 * size,
      color: [.7, .3, .1], profile: 0, roughness: .5, looseness: 1, glow: 0, ruffle: 0,
    };
  });
}

/** The same march over every shape, without any local list. */
function complete(list, origin, direction, limit, tolerance) {
  const slopeOf = near => {
    let maximum = 0;
    for (const p of near) {
      if (p.sx === p.sy && p.sy === p.sz) return 1;
      const { x, y, z } = direction;
      const a = (p.m00 * x + p.m01 * y + p.m02 * z) / p.sx;
      const b = (p.m10 * x + p.m11 * y + p.m12 * z) / p.sy;
      const c = (p.m20 * x + p.m21 * y + p.m22 * z) / p.sz;
      maximum = Math.max(maximum, (a * a + b * b + c * c) * p.minScale ** 2);
    }
    return maximum > 0 ? Math.sqrt(maximum) : 1;
  };
  const normal = new Vector3(), near = [];
  let t = .05, previous = 0;
  for (let step = 0; step < 144; step++) {
    const x = origin.x + direction.x * t, y = origin.y + direction.y * t, z = origin.z + direction.z * t;
    const span = Math.max(previous * 8, tolerance * 2);
    const d = evaluateField(list, x, y, z, undefined, undefined, near, span);
    if (d < tolerance) {
      const slope = fieldNormal(list, x, y, z, normal, Math.min(NORMAL_STEP, tolerance * 2));
      if (d <= 0 || d < tolerance * Math.max(.01, slope)) return { distance: t, normal: normal.toArray() };
    }
    const safe = step < 12 ? d : Math.min(span, d / slopeOf(near));
    t += Math.max(d * .88, safe * .88);
    previous = d;
    if (t > limit) break;
  }
  return null;
}

function aim(random, size, center = [0, 0, 0]) {
  const at = scale => new Vector3(...center.map(v => v + (random() - .5) * scale * size));
  const origin = at(random() < .15 ? 1 : 8);
  return [origin, at(2.6).sub(origin).normalize()];
}

function check(surface, list, random, size, center, rays = 40) {
  let hits = 0;
  for (let i = 0; i < rays; i++) {
    const [origin, direction] = aim(random, size, center);
    const tolerance = [.008, .001, .0005][i % 3], limit = i % 5 ? 45 : 3 * size;
    const expected = complete(list, origin, direction, limit, tolerance);
    const hit = surface.raycast(origin, direction, limit, tolerance);
    assert.equal(hit.hit, !!expected);
    if (!expected) continue;
    hits++;
    assert.equal(hit.distance, expected.distance);
    assert.deepEqual(hit.normal.toArray(), expected.normal);
  }
  return hits;
}

test('an aligned brush and the same brush turned with its probe give identical distances', () => {
  const [source] = shapes(randomizer(32), 1);
  for (const type of TYPES) {
    const tip = { ...source, type, position: [0, 0, 0], fineAxes: true, scale: [.19, .016, .09] };
    const aligned = compilePrimitive({ ...tip, quaternion: [0, 0, 0, -1] });
    // A third of a turn around (1, 1, 1) cycles the axes exactly.
    const turned = compilePrimitive({ ...tip, quaternion: [.5, .5, .5, .5] });
    for (const [x, y, z] of [[.02, -.004, .05], [-.5, .2, .09], [0, 0, 0]]) {
      assert.equal(primitiveDistance(aligned, x, y, z), primitiveDistance(turned, z, x, y));
    }
  }
});

test('aiming lands on exactly the same point and normal, from tiny details to very large shapes', () => {
  const random = randomizer(41);
  let hits = 0;
  for (const size of [.04, .3, 1.5, 6, 40]) for (let i = 0; i < 8; i++) {
    const list = shapes(random, 128 + Math.floor(random() * 150), size).map(compilePrimitive);
    hits += check(new SdfSurface(list), list, random, size);
  }
  assert.ok(hits > 800);
  // Beyond the cells, the complete list still answers.
  for (const center of [[30000, 0, -30000], [1e6, 0, 0]]) {
    const list = shapes(random, 128, 1, center).map(compilePrimitive);
    check(new SdfSurface(list), list, random, 1, center);
  }
  // A ray parallel to two axes, starting beside every shape.
  const surface = new SdfSurface(shapes(random, 128).map(compilePrimitive));
  for (let i = 0; i < 2; i++) {
    assert.equal(surface.raycast(new Vector3(0, 9, 0), new Vector3(1, 0, 0)).hit, false);
  }
});

test('repeated picks and snapshots stop visiting distant shapes', () => {
  const list = shapes(randomizer(21), 128).map((p, i) => compilePrimitive({
    ...p, op: 'add', type: 'sphere', position: [i ? 20 : 0, 0, 0], scale: [.5, .5, .5],
  }));
  let visits = 0;
  const far = list.at(-1);
  list[list.length - 1] = { ...far, get px() { visits++; return far.px; } };
  const surface = new SdfSurface(list);
  const origin = new Vector3(0, 0, 2), direction = new Vector3(0, 0, -1);
  const initial = surface.raycast(origin, direction);
  assert.ok(initial.hit && visits > 0);
  assert.deepEqual(surface.raycast(origin, direction), initial);
  visits = 0;
  assert.deepEqual(surface.raycast(origin, direction), initial);
  assert.deepEqual(surface.snapshot().raycast(origin, direction), initial);
  assert.equal(visits, 0);
});

test('a parallel ray can hit the blended rim of a stack of flat stamps', () => {
  const list = shapes(randomizer(67), 128).map(p => compilePrimitive({
    ...p, type: 'sphere', op: 'add', position: [0, 0, 0], quaternion: [0, 0, 0, 1],
    scale: [1, .04, 1], fineAxes: false, blend: .15,
  }));
  const surface = new SdfSurface(list);
  const origin = new Vector3(2.5, .8, 0), direction = new Vector3(0, -1, 0);
  const expected = complete(list, origin, direction, 45, .008);
  assert.ok(expected);
  // Cross both the indexed and direct phases of the dense-region fallback.
  for (let i = 0; i < 160; i++) {
    const hit = surface.raycast(origin, direction);
    assert.ok(hit.hit);
    assert.equal(hit.distance, expected.distance);
    assert.deepEqual(hit.normal.toArray(), expected.normal);
  }
});

test('every edit is visible to the next ray, and a stroke keeps aiming at its first surface', () => {
  const random = randomizer(97);
  const sdf = new SdfEngine();
  sdf.setDetail(.4);
  const base = shapes(random, 128).map(p => ({ ...p, fineAxes: false }));
  sdf.setPrimitives(base);
  const now = () => sdf.getPrimitives().map(compilePrimitive);
  const states = [base];
  for (let i = 0; i < 12; i++) {
    check(sdf, now(), random, 1, undefined, 12);
    const before = now();
    const stroke = sdf.beginStroke();
    const [dab] = shapes(random, 1);
    sdf.appendPrimitives([{ ...dab, id: 'dab' + i }]);
    check(sdf, now(), random, 1, undefined, 12);
    // Same number of shapes, another size.
    sdf.replaceLastDab([{ ...dab, id: 'dab' + i, scale: dab.scale.map(v => v * 2.5) }]);
    check(sdf, now(), random, 1, undefined, 12);
    check(stroke, before, random, 1, undefined, 12);
    sdf.applyEffectsToPrimitives(new Vector3(), 1, 3, .5, 0);
    check(sdf, now(), random, 1, undefined, 6);
    states.push(sdf.getPrimitives().slice());
    if (i % 3 === 2) {
      sdf.setPrimitives(states.at(-3));
      states.length -= 2;
      check(sdf, now(), random, 1, undefined, 12);
    }
  }
});

test('a placed model is aimed at in its current pose after it moves, turns, stretches or goes away', () => {
  const random = randomizer(7);
  const source = {
    id: 'object-essai', name: 'Essai', sculptureDetail: .4, paintStrokes: [],
    sculptEdits: shapes(random, 128, .5).map(s => ({ ...s, op: 'add', fineAxes: false })),
  };
  const build = clones => {
    const assembly = new AssemblySystem();
    assembly.setObjects([source]);
    assembly.setClones(clones);
    return assembly;
  };
  const clone = (id, position, extra = {}) => ({ id, blueprintId: source.id, position, rotationY: 0, scale: 1,
    tintHex: '#ffffff', tintAmount: 0, ...extra });
  const live = build([clone('a', [0, 0, 0]), clone('b', [2, 0, 0])]);
  const poses = [
    [clone('a', [0, 0, 0]), clone('b', [2, 0, 0])],
    [clone('a', [0, 1, 0], { rotationY: 1 }), clone('b', [2, 0, 0], { scale: 2.5 })],
    [clone('a', [0, 1, 0], { scale: .2 }), clone('b', [-1, 0, 0], { scaleX: 3, rotationZ: .7 })],
    [clone('b', [0, 0, 0])],
  ];
  let picked = 0;
  for (const pose of poses) {
    live.setClones(pose);
    const fresh = build(pose);
    for (let i = 0; i < 60; i++) {
      const [origin] = aim(random, 1), target = pose[i % pose.length].position;
      const direction = new Vector3(...target.map(v => v + (random() - .5) * .8)).sub(origin).normalize();
      const id = live.pickClone(origin, direction)?.id;
      assert.equal(id, fresh.pickClone(origin, direction)?.id);
      if (id) picked++;
    }
    assert.equal(live.pickClone(new Vector3(0, 40, 0), new Vector3(0, 1, 0)), null);
  }
  assert.ok(picked > 60);
  // An animation overrides the pose without touching the model.
  live.setClones([clone('a', [0, 0, 0])]);
  live.setMotionTargets(new Map([['a', clone('a', [5, 0, 0])]]));
  live.advanceMotion(new Map([['a', clone('a', [5, 0, 0])]]), 1);
  const down = new Vector3(0, -1, 0);
  assert.equal(live.pickClone(new Vector3(0, 4, 0), down), null);
  assert.equal(live.pickClone(new Vector3(5, 4, 0), down)?.id, 'a');
});
