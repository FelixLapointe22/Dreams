import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, PerspectiveCamera } from 'three';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { SelectionTransform, selectionCenter } from '../src/editor/tools/selectionTransform.ts';
import { rotationMatrix, rotationQuaternion } from '../src/editor/instanceRotation.ts';
import { localScale } from '../src/editor/instanceScale.ts';
import { parseScene, serializeScene } from '../src/io/sceneFile.ts';
import { ORB_GARDEN } from '../src/catalog/scenes/orbGarden.ts';
import { HybridSplatRenderer } from '../src/splats/splatRenderer.ts';
import { Field, PREVIEW_FLAG, SPLAT_STRIDE } from '../src/splats/layout.ts';

function setup() {
  const scene = new SceneProject();
  const poses = ORB_GARDEN.clones.map((c, i) => ({
    ...c, scaleX: 1.3, scaleZ: .9, rotationX: i ? .12 * i : Math.PI / 2, rotationZ: .6 - i,
  }));
  const logic = {
    graph: structuredClone(ORB_GARDEN.logic), selectedId: null, authoredSpawn: ORB_GARDEN.spawnPoint,
    load(graph) { this.graph = graph; }, select(id) { this.selectedId = id; },
  };
  scene.load({ ...ORB_GARDEN, clones: poses, sculptEdits: [], paintStrokes: [] });
  scene.markSaved(logic);
  const a = scene.assembly;
  const save = () => serializeScene(scene.document(logic));
  const checkpoint = () => scene.checkpoint(logic);
  const step = direction => scene.stepHistory(direction, logic);
  return { scene, logic, poses, a, save, checkpoint, step };
}

function close(actual, expected, epsilon = 1e-7) {
  assert.ok(actual.distanceTo(expected) < epsilon, actual.toArray() + ' ≠ ' + expected.toArray());
}

test('a common pivot transforms world positions and local orientations, not stretch, models, unselected poses or links', () => {
  const { a, poses, scene, logic, save, checkpoint, step } = setup();
  a.selectClones(['gate', 'lift', 'lookout', 'light']);
  const before = save();
  const start = a.selectedClones.map(c => structuredClone(c));
  const pivot = selectionCenter(start);
  const edit = new SelectionTransform(a);
  const motion = { scale: 1.35, position: [2, 4, .75], rotationX: -.45, rotationY: 1.27, rotationZ: .36 };
  for (let i = 0; i < 80; i++) edit.update({ ...motion, scale: 1 + i / 200 });
  edit.update(motion);
  assert.equal(save(), before);
  assert.equal(scene.hasUnsavedChanges(logic), false);
  const q = rotationQuaternion(motion);
  assert.equal(edit.commit(a, checkpoint), true);
  assert.equal(edit.commit(a, checkpoint), false);
  const result = save();
  close(selectionCenter(a.selectedClones), new Vector3(...motion.position));
  for (const [i, clone] of a.getClones().entries()) {
    const original = poses[i];
    if (!a.selection.ids.has(clone.id)) {
      assert.deepEqual(clone, original);
      continue;
    }
    const p = new Vector3(...original.position).sub(pivot).multiplyScalar(motion.scale).applyQuaternion(q);
    close(new Vector3(...clone.position), p.add(new Vector3(...motion.position)));
    const orientation = rotationQuaternion(original).premultiply(q);
    assert.ok(rotationQuaternion(clone).angleTo(orientation) < 1e-6);
    assert.equal(clone.scale, original.scale * motion.scale);
    assert.deepEqual([clone.scaleX, clone.scaleY, clone.scaleZ], [original.scaleX, undefined, original.scaleZ]);
    const axis = new Vector3(.5, .7, -.4);
    const basis = c => rotationMatrix(c).scale(localScale(c));
    close(axis.clone().applyMatrix4(basis(clone)), axis.applyMatrix4(basis(original)).applyQuaternion(q).multiplyScalar(motion.scale));
  }
  assert.deepEqual(parseScene(result).logic, ORB_GARDEN.logic);
  assert.ok(step('undo'));
  assert.equal(save(), before);
  assert.equal(scene.canUndo, false);
  assert.ok(step('redo'));
  assert.equal(save(), result);
  assert.equal(edit.commit(a, checkpoint), false);
});

test('a selection clamps as a whole, preserves spacing and rejects a stale or neutral draft', () => {
  const { a, save, checkpoint, scene } = setup();
  a.selectClones(['light', 'lookout']);
  const [first, last] = a.selectedClones;
  first.scale = .25;
  last.scale = 2.5;
  const before = save();
  const edit = new SelectionTransform(a);
  assert.equal(edit.update({ ...edit.original, scale: 3 }), 1.4);
  assert.equal(edit.update({ ...edit.original, scale: .2 }), .8);
  edit.update(edit.original);
  assert.equal(edit.commit(a, checkpoint), false);
  assert.equal(scene.canUndo, false);
  edit.update({ ...edit.original, scale: 1.05 });
  a.toggleClone('arch');
  assert.equal(edit.commit(a, checkpoint), false);
  assert.equal(save(), before);
  assert.equal(scene.canUndo, false);
  first.scale = .2;
  last.scale = 3.5;
  const locked = new SelectionTransform(a);
  assert.equal(locked.update({ ...locked.original, scale: 1.2 }), 1);
  assert.equal(locked.changed, false);
});

test('names, nested groups, current level and selection follow undo. Only groups persist on disk', () => {
  const { a, checkpoint, save, scene, step, poses, logic } = setup();
  const initial = save();
  a.selectClones(['gate', 'arch']);
  checkpoint();
  a.groupSelection();
  const inner = a.selectedGroup.id;
  checkpoint();
  a.renameGroup('  Portail  ');
  a.toggleClone('exit');
  checkpoint();
  a.groupSelection();
  const outer = a.selectedGroup.id;
  const grouped = save();
  assert.deepEqual(parseScene(grouped).groups, [
    { id: inner, name: 'Portail', members: ['gate', 'arch'] },
    { id: outer, name: 'Groupe 1', members: [inner, 'exit'] },
  ]);
  assert.deepEqual(a.getClones(), poses);
  a.selectedCloneId = 'arch';
  assert.equal(a.selectedGroup.id, outer);
  assert.equal(a.getSelectedClone(), null);
  a.enterGroup();
  assert.equal(a.groups.scope.id, outer);
  a.selectAllClones();
  assert.equal(a.groups.canGroup(a.selection), false);
  a.selectedCloneId = 'gate';
  assert.equal(a.selectedGroup.id, inner);
  a.enterGroup();
  assert.equal(a.groups.scope.id, inner);
  a.selectedCloneId = 'light';
  assert.equal(a.selection.ids.size, 0);
  a.selectedCloneId = 'gate';
  assert.equal(a.selectedCloneId, 'gate');
  assert.equal(save(), grouped);
  scene.beginObject({ kind: 'one' }, logic);
  scene.finishObject(false);
  assert.equal(a.groups.scope.id, inner);
  assert.equal(a.selectedCloneId, 'gate');
  checkpoint();
  a.getSelectedClone().position = [-4, -3, -2];
  const changed = save();
  a.leaveGroup();
  a.leaveGroup();
  assert.equal(a.selectedGroup.id, outer);
  assert.ok(step('undo'));
  assert.equal(save(), grouped);
  assert.equal(a.groups.scope.id, inner);
  assert.ok(step('redo'));
  assert.equal(save(), changed);
  const loaded = parseScene(changed);
  scene.load(loaded);
  assert.equal(save(), changed);
  assert.equal(a.groups.scope, undefined);
  assert.equal(a.selection.ids.size, 0);
  a.selectedCloneId = 'exit';
  assert.equal(a.selectedGroup.id, outer);
  a.ungroupSelection();
  assert.equal(a.selection.units.size, 2);
  assert.deepEqual([...a.selection.ids], ['gate', 'arch', 'exit']);
  scene.load(parseScene(initial));
  assert.equal(a.groups.records.length, 0);
  assert.equal(save(), initial);
});

test('duplicating a tree remaps each node once, preserves linked sources and never copies logic', () => {
  const { a, scene, logic, save, step, checkpoint } = setup();
  scene.beginObject({ kind: 'new', position: [1, 0, 0] }, logic);
  const draft = scene.objectDraft;
  draft.name = 'Pierre';
  scene.sdf.setPrimitives([ORB_GARDEN.sculptEdits[4]], 1);
  scene.finishObject(true);
  const model = a.getSelectedClone();
  a.toggleClone('lift');
  a.groupSelection();
  const inside = a.selectedGroup.id;
  a.toggleClone('gate');
  a.groupSelection();
  const root = a.selectedGroup.id;
  const before = save();
  const originals = a.selectedClones;
  const offset = new Vector3(2.5, 0, -3);
  checkpoint();
  a.duplicateSelection(offset);
  const copies = a.selectedClones;
  assert.equal(copies.length, 3);
  for (const [i, copy] of copies.entries()) {
    const old = originals[i];
    assert.notEqual(copy.id, old.id);
    assert.deepEqual({ ...copy, id: old.id, position: old.position }, old);
    close(new Vector3(...copy.position).sub(new Vector3(...old.position)), offset);
  }
  assert.equal(a.object(model.blueprintId).source, a.objects[0]);
  assert.equal(a.objects.length, 1);
  assert.notEqual(a.selectedGroup.id, root);
  assert.equal(a.groups.records.length, 4);
  const after = save();
  assert.deepEqual(parseScene(after).logic, parseScene(before).logic);
  a.enterGroup();
  a.selectedCloneId = copies[1].id;
  assert.notEqual(a.selectedGroup.id, inside);
  assert.equal(a.selection.ids.size, 2);
  assert.ok(step('undo'));
  assert.equal(save(), before);
  assert.equal(a.selectedGroup.id, root);
  assert.ok(step('redo'));
  assert.equal(save(), after);
  a.leaveGroup();
  a.deleteSelection();
  assert.equal(save(), before);
});

test('removal, new placements and detaching inside groups promote survivors without leaving dangling groups', () => {
  const { a, save, poses, scene, logic } = setup();
  a.selectClones(['gate', 'arch']);
  a.groupSelection();
  const inner = a.selectedGroup.id;
  a.toggleClone('light');
  a.groupSelection();
  const outer = a.selectedGroup.id;
  a.enterGroup();
  a.selectedCloneId = 'gate';
  a.enterGroup();
  a.addClones([{ ...poses[4], id: 'new' }]);
  assert.ok(a.groups.scope.members.includes('new'));
  a.releaseSelection();
  assert.equal(a.groups.scope.id, outer);
  assert.deepEqual(a.groups.scope.members, [inner, 'light', 'new']);
  assert.equal(a.selectedCloneId, 'new');
  a.selectedCloneId = inner;
  a.enterGroup();
  a.selectedCloneId = 'gate';
  assert.ok(a.deleteSelectedClone());
  assert.equal(a.groups.scope.id, outer);
  assert.equal(a.groups.byId.has(inner), false);
  assert.deepEqual(a.groups.scope.members, ['arch', 'light', 'new']);
  a.selectedCloneId = 'new';
  a.releaseSelection();
  assert.equal(a.groups.scope, undefined);
  assert.deepEqual(a.groups.byId.get(outer).members, ['arch', 'light']);
  a.selectedCloneId = outer;
  a.enterGroup();
  a.selectedCloneId = 'arch';
  a.releaseSelection();
  assert.equal(a.groups.records.length, 0);
  assert.equal(a.selectedCloneId, 'arch');
  // The controller is responsible for detaching logic on deletion.
  logic.graph = { gadgets: [], wires: [] };
  scene.load(parseScene(save()));
  assert.ok(!a.groups.records.length);
});

test('scene loading rejects ambiguous membership, unknown references, cycles and invalid names', () => {
  const { save } = setup();
  const source = JSON.parse(save());
  const group = { id: 'g', members: ['arch', 'light'], name: 'Test' };
  const other = { id: 'child', members: ['lift', 'gate'], name: 'Autre' };
  const invalid = [null, {}, [null], [{ ...group, members: ['gate'] }], [{ ...group, name: '   ' }],
    [{ ...group, id: 'arch' }], [{ ...group, members: ['gate', 'missing'] }], [group, group],
    [{ ...group, members: ['gate', 'gate'] }], [{ ...group, members: ['g', 'arch'] }],
    [group, { ...other, members: ['light', 'exit'] }],
    [{ ...group, members: ['child', 'light'] }, { ...other, members: ['g', 'gate'] }]];
  for (const groups of invalid) assert.throws(() => parseScene(JSON.stringify({ ...source, groups })), /groupe/);
  assert.equal(parseScene(JSON.stringify({ ...source, version: 3 })).groups, undefined);
  assert.deepEqual(parseScene(JSON.stringify({ ...source, groups: [other, group] })).groups, [other, group]);
});

test('a collective GPU preview orders selected splats by their transformed depths and leaves the stored atlas intact', () => {
  const { a, checkpoint } = setup();
  a.selectClones(['gate', 'exit', 'lift', 'stone']);
  const motion = new SelectionTransform(a);
  const renderer = new HybridSplatRenderer();
  const camera = new PerspectiveCamera();
  const sync = () => renderer.syncSplats([].values(), [], null, (buf, start, end, keep) =>
    a.writeCloneSplatsToBuffer(buf, start, end, null, false, true, keep), a.totalSplatCost());
  sync();
  renderer.update(camera, 0);
  const mesh = renderer.mesh;
  const indices = mesh.geometry.getAttribute('aIndex');
  const texture = mesh.material.uniforms.uSplats.value;
  const data = texture.image.data;
  const original = data.slice();
  const initial = indices.version;
  motion.update({ ...motion.original, rotationY: .8, rotationX: -.35, scale: 1.4 });
  renderer.update(camera, 1, motion.preview);
  const { linear, delta } = motion.preview;
  const p = new Vector3();
  const moved = [];
  let depth = -Infinity;
  for (const index of indices.array.subarray(0, mesh.geometry.instanceCount)) {
    const offset = (index & ~PREVIEW_FLAG) * SPLAT_STRIDE;
    p.fromArray(data, offset);
    if (index & PREVIEW_FLAG) {
      p.applyMatrix3(linear).add(delta);
      moved.push(offset);
    }
    assert.ok(p.z >= depth - .01);
    depth = Math.max(depth, p.z);
  }
  assert.equal(moved.length, a.selectedRuns().reduce((s, r) => s + r.count, 0));
  assert.ok(indices.version > initial);
  const current = indices.version;
  motion.update({ ...motion.original, rotationY: -.8, rotationX: .35, scale: .92 });
  renderer.update(camera, 2, motion.preview);
  assert.ok(indices.version > current);
  assert.deepEqual(data, original);
  assert.ok(motion.commit(a, checkpoint));
  sync();
  renderer.update(camera, 3);
  for (const offset of moved) {
    close(p.fromArray(original, offset).applyMatrix3(linear).add(delta), new Vector3().fromArray(data, offset), 2e-6);
    for (const field of [Field.ux, Field.vx]) {
      close(p.fromArray(original, offset + field).applyMatrix3(linear), new Vector3().fromArray(data, offset + field), 2e-6);
    }
  }
  renderer.dispose();
});
