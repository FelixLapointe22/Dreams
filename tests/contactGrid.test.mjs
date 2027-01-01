import assert from 'node:assert/strict';
import test from 'node:test';
import { Ray, Vector3 } from 'three';
import { BLANK_STUDIO } from '../src/catalog/scenes/blankStudio.ts';
import { AssemblySystem } from '../src/editor/assemblySystem.ts';
import { ContactGrid } from '../src/editor/contactGrid.ts';

const graph = { gadgets: [], wires: [] };
const floor = (id, x, z, scale = .125) => ({ ...BLANK_STUDIO.clones[0], id, position: [x, 0, z], scale });

test('closed cell edges, negative coordinates and global colliders preserve authored order', () => {
  const objects = [floor('a', -5, -5), floor('large', 0, 0), floor('b', -3, -3),
    floor('moving', 90, 0), floor('paint', 0, 0), floor('c', 6, 6)];
  const grid = new ContactGrid(objects, c => ({ a: 2, large: 100, b: 1, moving: Infinity, c: 1 })[c.id]);
  assert.deepEqual(grid.candidates(-3, -3), [0, 1, 2, 3]);
  assert.deepEqual(grid.candidates(-3.001, -3.001), [0, 1, 2, 3]);
  assert.deepEqual(grid.candidates(6, 6), [1, 3, 5]);
  assert.deepEqual(grid.candidates(-300, 200), [1, 3]);
  assert.deepEqual(grid.candidates(-3, -3), [0, 1, 2, 3]);
});

test('playback contacts match the full scan across cells, moving platforms and non-uniform scales', () => {
  const clones = [
    floor('first', -3, 0), floor('lift', -3, 0), floor('ground', 0, 0, 2),
    ...Array.from({ length: 84 }, (_, i) => ({
      ...floor('pad-' + i, (i % 12 - 6) * 4, (Math.floor(i / 12) - 3) * 4),
      blueprintId: i % 2 ? 'floating-pad' : 'studio-floor',
      rotationY: i / 11, rotationX: i * .04, scaleX: 1 + i % 3, scaleZ: .6,
    })),
  ];
  const indexed = new AssemblySystem(), direct = new AssemblySystem();
  const lift = structuredClone(clones[1]);
  const targets = new Map([[lift.id, lift]]);
  for (const assembly of [indexed, direct]) {
    assembly.setClones(clones);
    assembly.setMotionTargets(targets, assembly === indexed ? graph : undefined);
  }
  assert.ok(indexed.contacts.candidates(0, 0).length < clones.length / 2);
  const sample = (x, y, z) => {
    const actual = { id: '' }, expected = { id: '' };
    assert.equal(indexed.contactDistance(x, y, z, actual), direct.contactDistance(x, y, z, expected));
    assert.equal(actual.id, expected.id);
    return actual.id;
  };
  assert.equal(sample(-3, 0, 0), 'first');
  for (const x of [-19, -.01, 0, 6, 40]) {
    lift.position = [x, 2, -3];
    indexed.advanceMotion(targets, 1);
    direct.advanceMotion(targets, 1);
    assert.equal(sample(x, 2, -3), 'lift');
    for (let i = 0; i < 180; i++) {
      const px = (i % 17 - 8) * 3 + (i % 3 - 1) * 1e-7;
      const z = (i % 11 - 5) * 3 + Math.cos(i);
      sample(px, (i % 7 - 2) * .072, z);
    }
  }
  // Long-range queries and the editor must never depend on the contact cells.
  assert.equal(indexed.evaluateClonesDistance(44, 0, 3), direct.evaluateClonesDistance(44, 0, 3));
  indexed.setMotionTargets();
  assert.equal(indexed.contacts, undefined);
  indexed.getClones()[0].position = [70, 3, 0];
  assert.equal(indexed.contactDistance(70, 3, 0), 0);
  indexed.setMotionTargets(targets, graph);
  indexed.addClones([floor('added', 80, 0)]);
  assert.equal(indexed.contactDistance(80, 0, 0), 0);
});

test('brush rays retain their full scene step sequence across gaps, scaled copies and missing assets', () => {
  const a = new AssemblySystem();
  const clones = Array.from({ length: 147 }, (_, i) => ({
    ...floor('tile-' + i, (i % 13 - 6) * 3, 1.3 * Math.floor(i / 13)),
    blueprintId: i === 5 ? 'missing' : i % 5 ? 'floating-pad' : 'studio-floor',
    rotationY: .1 * i, rotationZ: i / 13, scaleY: i % 3 + .1,
  }));
  a.setClones(clones);
  const ignore = new Set(['tile-31', 'tile-32']);
  const walk = () => Array.from({ length: 168 }, (_, i) => {
    const ray = new Ray(new Vector3((i % 27) - 13, 4, 14 - i / 13),
      new Vector3(Math.sin(i) / 5, -.25 - (i % 17) / 20, -.5).normalize());
    return a.raycastClones(ray, 42, i % 3 ? ignore : undefined)?.toArray();
  });
  const full = walk();
  assert.ok(full.some(Boolean) && full.some(p => !p));
  a.beginPaint();
  assert.ok(a.brushTrace);
  assert.deepEqual(walk(), full);
  // A coat gesture may finish tinting a copy before the next pointer event.
  for (const c of a.getClones()) {
    c.tintHex = '#038ee3';
    c.tintAmount = .85;
  }
  assert.deepEqual(walk(), full);
  a.endPaint();
  assert.equal(a.brushTrace, undefined);
  a.beginPaint();
  a.setClones(clones.slice(2));
  assert.equal(a.brushTrace, undefined);
});
