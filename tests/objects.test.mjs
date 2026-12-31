import assert from 'node:assert/strict';
import test from 'node:test';
import { Ray, Vector3 } from 'three';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { SCENE_PRESETS } from '../src/editor/presets.ts';
import { StrokeTool } from '../src/editor/tools/strokeTool.ts';
import { PartSelection } from '../src/editor/objectParts.ts';
import { parseScene, serializeScene } from '../src/io/sceneFile.ts';
const FORMER_LIMIT = 500_000;

const blank = { id: 'empty', name: 'Vide', description: '', sculptureDetail: 1, sculptEdits: [], paintStrokes: [] };
const down = new Vector3(0, -1, 0);
const up = new Vector3(0, 1, 0);
const rayAt = (x, z = 0) => new Ray(new Vector3(x, 6, z), down);
const point = (x, y, z) => ({ position: new Vector3(x, y, z), normal: up });

function studio(preset = blank) {
  const scene = new SceneProject();
  const logic = {
    graph: structuredClone(preset.logic ?? { gadgets: [], wires: [] }),
    selectedId: null,
    load(graph) { this.graph = graph; }, select(id) { this.selectedId = id; },
  };
  scene.load(preset);
  scene.markSaved(logic);
  const tools = new StrokeTool(scene, () => scene.checkpoint(logic));
  const stroke = (x, y, z, mode = 'sculpt', end) => {
    scene.brush.mode = mode;
    tools.begin(point(x, y, z), rayAt(x, z), up, false, 1, FORMER_LIMIT);
    if (end !== undefined) tools.move(point(end, y, z), 1);
    tools.finish();
  };
  const begin = (kind = 'new', options = {}) => {
    scene.brush.mode = 'assembly';
    scene.beginObject({ kind, position: [0, 0, 0], ...options }, logic);
  };
  const save = () => serializeScene(scene.document(logic));
  const step = direction => scene.stepHistory(direction, logic);
  const selection = () => new PartSelection(scene.sdf, scene.paintStrokes);
  return { scene, assembly: scene.assembly, logic, stroke, begin, save, step, selection };
}

test('cancelling a workshop restores the precise original surface, history, selection and redo branch', () => {
  const { scene, assembly, logic, stroke, begin, save, step } = studio(SCENE_PRESETS[0]);
  const surface = scene.sdf;
  const initial = save();
  stroke(1, 3, 0);
  const changed = save();
  step('undo');
  const selected = assembly.getClones()[0].id;
  assembly.selectedCloneId = selected;
  begin();
  assert.notEqual(scene.sdf, surface);
  assert.equal(assembly.getClones().length, 0);
  assert.equal(scene.canUndo || scene.canRedo, false);
  assert.equal(scene.hasUnsavedChanges(logic), true);
  assert.throws(save, /Terminez/);
  assert.throws(() => scene.load(blank), /Terminez/);
  stroke(0, 0, 0);
  step('undo');
  assert.equal(scene.sdf.getPrimitives().length, 0);
  step('redo');
  scene.finishObject(false);
  assert.equal(scene.sdf, surface);
  assert.equal(assembly.selectedCloneId, selected);
  assert.equal(save(), initial);
  assert.equal(scene.hasUnsavedChanges(logic), false);
  assert.ok(step('redo'));
  assert.equal(save(), changed);
});

test('grouping keeps whole gestures, CSG order, local paint coordinates and unselected terrain', () => {
  const { scene, assembly, stroke, begin, save, selection, step } = studio();
  stroke(-2, .6, 0);
  stroke(1, .6, 0, 'sculpt', 1.8);
  scene.brush.op = 'sub';
  scene.brush.radius = .19;
  stroke(1.3, 1.03, 0);
  stroke(1.4, 1.3, .1, 'paint');
  const before = parseScene(save());
  const parts = selection();
  assert.equal(parts.parts.length, 4);
  assert.ok(parts.parts[1].sculptEdits.length > 1);
  assert.equal(parts.pick(rayAt(1)), parts.parts[1]);
  assert.equal(parts.pick(rayAt(1.4, .1)), parts.parts[3]);
  for (const i of [3, 2, 1]) parts.toggle(parts.parts[i]);
  begin('group', { selection: parts });
  assert.equal(scene.sdf.getPrimitives().at(-1).op, 'sub');
  const result = scene.finishObject(true);
  const { source } = result.compiled;
  const clone = assembly.getSelectedClone();
  assert.deepEqual(scene.sdf.getPrimitives(), before.sculptEdits.slice(0, 1));
  assert.equal(scene.paintStrokes.length, 0);
  const world = p => new Vector3(...p.position).add(new Vector3(...clone.position));
  for (const [i, local] of source.sculptEdits.entries()) {
    const original = before.sculptEdits[i + 1];
    assert.equal(local.id, original.id);
    assert.ok(world(local).distanceTo(new Vector3(...original.position)) < 1e-9);
  }
  const sample = source.paintStrokes[0].samples[0];
  const original = before.paintStrokes[0].samples[0];
  assert.ok(world(sample).distanceTo(new Vector3(...original.position)) < 1e-9);
  assert.deepEqual(sample.tangent, original.tangent);
  assert.ok(assembly.evaluateClonesDistance(1.3, 1, 0) > 0);
  assert.ok(assembly.evaluateClonesDistance(1.3, .6, 0) < 0);
  const grouped = save();
  assert.ok(step('undo'));
  assert.deepEqual(parseScene(save()), before);
  assert.ok(step('redo'));
  assert.equal(save(), grouped);
});

test('a cut alone, an empty model or a missing name cannot discard the current work', () => {
  const { scene, selection, stroke, begin, save } = studio();
  stroke(0, 0, 0);
  scene.brush.op = 'sub';
  stroke(.6, 0, 0);
  const before = save();
  const parts = selection();
  parts.toggle(parts.parts.at(-1));
  assert.throws(() => begin('group', { selection: parts }), /volume/);
  assert.equal(scene.objectDraft, undefined);
  assert.equal(save(), before);
  begin();
  assert.throws(() => scene.finishObject(true), /volume|forme/);
  stroke(0, .3, 0);
  scene.objectDraft.name = ' ';
  assert.throws(() => scene.finishObject(true), /nom/);
  assert.equal(scene.sdf.getPrimitives().length, 1);
  scene.finishObject(false);
  assert.equal(save(), before);
});

test('picking, collisions and gadget placement follow an inclined model after save and reload', () => {
  const { scene, assembly, stroke, begin, save } = studio();
  begin('new', { position: [2, 1, -1] });
  stroke(0, 1.5, 0);
  const { compiled } = scene.finishObject(true);
  const clone = assembly.getSelectedClone();
  Object.assign(clone, { rotationX: Math.PI / 2, rotationY: -.34, rotationZ: .5, scale: 1.5,
    scaleX: .62, scaleY: 1.75, scaleZ: 1.22 });
  const center = new Vector3(...compiled.source.sculptEdits[0].position)
    .multiply(new Vector3(clone.scaleX, clone.scaleY, clone.scaleZ))
    .applyAxisAngle(new Vector3(0, 0, 1), clone.rotationZ)
    .applyAxisAngle(new Vector3(1, 0, 0), clone.rotationX)
    .applyAxisAngle(up, -clone.rotationY).multiplyScalar(clone.scale).add(new Vector3(...clone.position));
  const file = save();
  scene.load(parseScene(file));
  assert.equal(save(), file);
  const distance = assembly.evaluateClonesDistance(...center.toArray());
  assert.ok(distance < 0);
  const ray = new Ray(center.clone().addScaledVector(up, 4), down);
  assert.equal(assembly.pickClone(ray.origin, ray.direction)?.id, clone.id);
  const hit = assembly.raycastClones(ray, 6);
  assert.ok(hit && hit.y > center.y);
  assert.ok(Math.abs(assembly.evaluateClonesDistance(...hit.toArray())) < .012);
  assert.equal(assembly.pickClone(ray.origin.clone().add(new Vector3(3, 0, 0)), down), null);
});

test('a paint-only model is selectable even when rotated, scaled and offset, without a solid collider', () => {
  const { scene, assembly, stroke, begin, save } = studio();
  begin('new', { position: [2, 1, -1] });
  scene.brush.radius = .1;
  stroke(0, .5, 0, 'paint');
  stroke(1, .5, 0, 'paint');
  const { compiled } = scene.finishObject(true);
  const clone = assembly.getSelectedClone();
  clone.scale = 2;
  clone.rotationY = Math.PI / 2;
  clone.scaleX = 1.6;
  clone.scaleY = .4;
  assert.equal(compiled.baseSplatCount, 2);
  assert.equal(assembly.splatCost(clone.blueprintId), 2);
  assert.equal(assembly.pickClone(rayAt(2, .6).origin, down)?.id, clone.id);
  assert.equal(assembly.pickClone(rayAt(2, 0).origin, down), null);
  assert.equal(assembly.pickClone(rayAt(2, -1).origin, down), null);
  assert.ok(assembly.evaluateClonesDistance(2, 1, 0) > .9);
  const doc = save();
  scene.load(parseScene(doc));
  assert.equal(save(), doc);
  assert.equal(assembly.pickClone(rayAt(2, .6).origin, down)?.id, clone.id);
});

test('linked edits preserve tags, local transforms and gadget links, a single variant breaks only its own link', () => {
  const { scene, assembly, logic, stroke, begin, save, step } = studio(SCENE_PRESETS[0]);
  const template = logic.graph.gadgets.find(g => g.kind === 'mover').cloneId;
  assembly.selectedCloneId = template;
  const catalog = assembly.getSelectedClone().blueprintId;
  const graph = structuredClone(logic.graph);
  begin('one');
  scene.objectDraft.name = 'Plateau';
  const base = scene.finishObject(true).compiled;
  assert.equal(assembly.getSelectedClone().id, template);
  assert.notEqual(base.source.id, catalog);
  assert.ok(assembly.splatCost(catalog) > 0);
  const second = { ...assembly.getSelectedClone(), id: 'second', position: [4, 3, 2],
    tag: 'Rive', scale: 1.5, scaleX: .75, scaleY: 1.4, scaleZ: 1.7,
    rotationX: .85, rotationY: .6, rotationZ: -.2, tintAmount: .7, tintHex: '#ffeedd' };
  assembly.addClones([second]);
  const before = save();
  begin('all');
  assert.deepEqual(scene.objectDraft.targets, [template, 'second']);
  scene.sdf.setDetail(scene.brush.sculptureDetail = .65);
  stroke(.2, .8, 0);
  const updated = scene.finishObject(true);
  assert.equal(updated.previous, base.source);
  assert.equal(updated.compiled.source.sculptureDetail, .65);
  assert.equal(scene.brush.sculptureDetail, 1);
  const id = updated.compiled.source.id;
  assert.deepEqual(assembly.getSelectedClone(), { ...second, blueprintId: id });
  assert.equal(assembly.getClones().find(c => c.id === template).blueprintId, id);
  assert.deepEqual(logic.graph, graph);
  const after = save();
  step('undo');
  assert.equal(save(), before);
  step('redo');
  assert.equal(save(), after);
  begin('one');
  scene.objectDraft.name = 'Rive isolée';
  const variant = scene.finishObject(true);
  assert.equal(variant.previous, undefined);
  assert.equal(assembly.objects.length, 2);
  assert.equal(assembly.getClones().find(c => c.id === template).blueprintId, id);
  assert.deepEqual(assembly.getSelectedClone(), { ...second, blueprintId: variant.compiled.source.id });
  assert.deepEqual(logic.graph, graph);
  const file = save();
  scene.load(parseScene(file));
  assert.equal(save(), file);
});

test('mixed selection moves chosen copies and a wired platform without changing links or editing their model', () => {
  const { scene, assembly, stroke, begin, save, step } = studio(SCENE_PRESETS[0]);
  begin('new', { position: [8, 0, 0] });
  stroke(0, 0, 0);
  scene.finishObject(true);
  const first = assembly.getSelectedClone();
  const second = { ...first, id: 'linked', position: [10, 1, 0], rotationZ: .4, scaleY: 1.3, tag: 'Rive' };
  assembly.addClones([second, { ...first, id: 'left-behind', position: [13, 0, 0] }]);
  const before = parseScene(save());
  const target = before.logic.gadgets.find(g => g.cloneId)?.cloneId;
  assert.ok(target);
  const ids = new Set([first.id, second.id, target]);
  assembly.selectClones(ids);
  assert.throws(() => begin('all'), /Sélectionnez un objet/);
  stroke(8, 0, 0, 'assembly', 9);
  const after = parseScene(save());
  assert.deepEqual(after.logic, before.logic);
  assert.deepEqual(after.objects, before.objects);
  assert.deepEqual(after.clones, before.clones.map(c => ids.has(c.id) ?
    { ...c, position: [c.position[0] + 1, c.position[1], c.position[2]] } : c));
  assert.ok(step('undo'));
  assert.deepEqual(parseScene(save()), before);
  assert.deepEqual(assembly.selection.ids, ids);
});

test('all linked copies grow past the old ceiling without losing the draft or any instances', () => {
  const { scene, assembly, stroke, begin, save } = studio();
  begin();
  stroke(0, 0, 0);
  const first = scene.finishObject(true).compiled;
  const original = assembly.getSelectedClone();
  const count = Math.floor(FORMER_LIMIT / first.baseSplatCount);
  assembly.addClones(Array.from({ length: count - 1 }, (_, i) => ({ ...original, id: 'copy-' + i })));
  assembly.selectedCloneId = original.id;
  assert.ok(assembly.totalSplatCost() <= FORMER_LIMIT);
  const before = save();
  begin('all');
  stroke(1.5, 0, 0);
  const next = scene.finishObject(true);
  assert.equal(next.compiled.source.sculptEdits.length, 2);
  assert.equal(assembly.getClones().length, count);
  assert.equal(assembly.totalSplatCost(), count * next.compiled.baseSplatCount);
  assert.ok(assembly.totalSplatCost() > FORMER_LIMIT);
  assert.notEqual(save(), before);
  assert.equal(parseScene(save()).clones.length, count);
});

test('embedded sources are self-contained and invalid ids, broken links and duplicate editions fail validation', () => {
  const { scene, assembly, stroke, begin, save } = studio();
  begin();
  stroke(0, 0, 0);
  scene.finishObject(true);
  const file = save();
  const original = JSON.parse(file);
  assert.deepEqual(original.genealogy.elements, [original.objects[0].id]);
  const invalid = mutate => {
    const doc = JSON.parse(file);
    mutate(doc);
    assert.throws(() => parseScene(JSON.stringify(doc)), /invalide/);
  };
  invalid(doc => { delete doc.objects; });
  invalid(doc => { doc.clones[0].rotationX = null; });
  invalid(doc => { doc.clones[0].rotationZ = '45'; });
  invalid(doc => { doc.clones[0].scaleX = 0; });
  invalid(doc => { doc.clones[0].scaleY = -1; });
  invalid(doc => { doc.clones[0].scaleZ = '1.5'; });
  invalid(doc => { doc.objects.push(doc.objects[0]); });
  invalid(doc => { doc.objects[0].id = 'scan-wrong'; });
  invalid(doc => { doc.objects[0].sculptureDetail = 0; });
  invalid(doc => { doc.objects[0].sculptEdits[0].strokeId = {}; });
  invalid(doc => { doc.objects[0].sculptEdits[0].scale = [-1, 1, 1]; });
  invalid(doc => { doc.objects[0].paintStrokes = [null]; });
  const broken = parseScene(file);
  const edits = broken.objects[0].sculptEdits;
  edits.push({ ...edits[0], id: 'cut', op: 'sub', scale: [2, 2, 2] });
  assert.throws(() => scene.load(broken), /visible/);
  assert.equal(save(), file);
  assembly.deleteSelectedClone();
  assert.equal(JSON.parse(save()).objects, undefined);
});

test('a library edition never replaces an imported model merely because its id matches', () => {
  const { scene, assembly, begin, stroke, save } = studio();
  begin();
  stroke(0, 0, 0);
  const local = scene.finishObject(true).compiled.source;
  const before = save();
  const foreign = structuredClone(local);
  foreign.sculptEdits[0].color = [.12, .5, .98];
  begin('library', { source: foreign });
  assert.deepEqual(scene.objectDraft.targets, []);
  scene.objectDraft.name = 'Autre version';
  const next = scene.finishObject(true);
  assert.equal(next.previous, foreign);
  assert.equal(next.change, undefined);
  assert.equal(assembly.object(local.id).source, local);
  assert.equal(save(), before);
});

test('a dense scene can still save a separate variant or update all linked copies', () => {
  const { scene, assembly, begin, stroke, save } = studio();
  begin();
  stroke(0, 0, 0);
  const first = scene.finishObject(true).compiled;
  const copies = Math.floor(FORMER_LIMIT / first.baseSplatCount);
  const original = assembly.getSelectedClone();
  assembly.addClones(Array.from({ length: copies - 1 }, (_, i) => ({ ...original, id: 'linked-' + i })));
  const before = save();
  begin('library', { source: structuredClone(first.source) });
  assert.equal(scene.objectDraft.targets.length, copies);
  stroke(1.5, 0, 0);
  const linked = scene.prepareObject();
  assert.ok(linked.compiled.baseSplatCount * linked.change.clones.length > FORMER_LIMIT);
  const variant = scene.prepareObject(true);
  assert.equal(variant.previous, undefined);
  assert.equal(variant.change, undefined);
  assert.equal(variant.compiled.source.sculptEdits.length, 2);
  scene.finishObject(variant);
  assert.equal(save(), before);
});
