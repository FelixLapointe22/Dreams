import { workbench } from './fixtures/workbench.mjs';
import test from 'node:test';
import { sculptedStudio } from './fixtures/sculptedStudio.mjs';
import assert from 'node:assert/strict';
import { Quaternion, Ray, Vector3 } from 'three';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { StrokeTool } from '../src/editor/tools/strokeTool.ts';
import { brushOrientation, symmetryTransforms } from '../src/editor/tools/brushGeometry.ts';
import { createBrushSettings, createGuideSettings } from '../src/editor/editorSettings.ts';
import { SCENE_PRESETS } from '../src/editor/presets.ts';
import { parseScene, serializeScene } from '../src/io/sceneFile.ts';
import { SCENE_SPLAT_LIMIT, SPLAT_STRIDE } from '../src/types.ts';

const up = new Vector3(0, 1, 0);
const ray = new Ray(new Vector3(0, 6, 0), up.clone().negate());
const point = (x = 0, y = 0, z = 0) => ({ position: new Vector3(x, y, z), normal: up });
const blank = { id: 'empty', name: 'Empty', description: '', sculptureDetail: 1, sculptEdits: [], paintStrokes: [] };

function setup(preset = blank) {
  const scene = new SceneProject();
  const logic = {
    graph: structuredClone(preset.logic ?? { gadgets: [], wires: [] }),
    selectedId: null,
    load(graph) { this.graph = graph; },
    select(id) { this.selectedId = id; },
  };
  scene.load(preset);
  scene.markSaved(logic);
  const tools = new StrokeTool(scene, () => scene.checkpoint(logic));
  const begin = (p, budget = SCENE_SPLAT_LIMIT) => tools.begin(p, ray, up, false, 1, budget);
  const step = direction => scene.stepHistory(direction, logic);
  return { scene, logic, tools, begin, step };
}

test('only a changed, confirmed start enters history and the saved scene', () => {
  const { scene, logic, step } = setup();
  const first = [0, 1, .8];
  const next = [-3, 2, 5];
  assert.deepEqual(scene.spawnPoint, first);
  scene.setSpawnPoint(next, logic);
  next[0] = 10;
  assert.ok(scene.hasUnsavedChanges(logic));
  const doc = scene.document(logic);
  assert.deepEqual(parseScene(serializeScene(doc)).spawnPoint, [-3, 2, 5]);
  doc.spawnPoint[1] = -100;
  assert.ok(step('undo'));
  assert.deepEqual(scene.spawnPoint, first);
  assert.equal(scene.hasUnsavedChanges(logic), false);
  scene.setSpawnPoint(first, logic);
  scene.setSpawnPoint([NaN, 2, 5], logic);
  assert.equal(scene.canUndo, false);
  assert.ok(step('redo'));
  assert.deepEqual(scene.spawnPoint, [-3, 2, 5]);
  assert.ok(step('undo'));
  scene.setSpawnPoint([0, 2, 0], logic);
  assert.equal(scene.canRedo, false);
});

test('the brush and every starting scene open at 1×, saved precision survives reopening', () => {
  assert.equal(createBrushSettings().sculptureDetail, 1);
  for (const preset of SCENE_PRESETS) assert.equal(preset.sculptureDetail, 1, preset.name);
  const { scene, logic } = setup(SCENE_PRESETS.at(-1));
  const saved = { ...scene.document(logic), sculptureDetail: 1.4 };
  scene.load(parseScene(serializeScene(saved)));
  assert.equal(scene.brush.sculptureDetail, 1.4);
  assert.equal(scene.sdf.setDetail(1.4), false);
});

test('each studio has fresh settings and brush orientation agrees with the current tool', () => {
  const brush = createBrushSettings();
  brush.mixerColors.length = 0;
  brush.assembly.tintAmount = 1;
  assert.equal(createBrushSettings().mixerColors.length, 3);
  assert.equal(createBrushSettings().assembly.tintAmount, 0);
  const normal = new Vector3(0, 0, 1);
  assert.ok(up.clone().applyQuaternion(brushOrientation('sculpt', true, normal)).distanceTo(normal) < 1e-7);
  assert.ok(brushOrientation('sculpt', false, normal).equals(new Quaternion()));
  const guides = createGuideSettings();
  guides.mirrorX = guides.kaleidoscope = true;
  guides.kaleidoscopeCount = 4;
  const source = new Vector3(1, 2, 3);
  const copies = symmetryTransforms(guides, source);
  assert.equal(copies.length, 8);
  assert.deepEqual(copies[1].position.toArray(), [-1, 2, 3]);
  assert.ok(copies[2].position.distanceTo(new Vector3(3, 2, -1)) < 1e-7);
  copies[0].position.setScalar(0);
  assert.deepEqual(source.toArray(), [1, 2, 3]);
});

test('undo isolates graph and clone edits, shares immutable scans and drops abandoned redo branches', () => {
  const { scene, logic, step } = setup(workbench);
  const oldName = scene.name;
  const asset = { name: 'scan', id: 'scan-1', sourceCount: 1, data: new Float32Array(SPLAT_STRIDE), radius: 1, grid: null };
  scene.assembly.setScans([asset]);
  logic.selectedId = 'clock';
  const before = scene.assembly.getClones()[0];
  scene.assembly.selectedCloneId = before.id;
  scene.checkpoint(logic);
  logic.graph.gadgets[0].seconds = 8;
  logic.selectedId = null;
  before.scale = 2;
  scene.assembly.setScans([]);
  assert.equal(step('undo'), true);
  assert.equal(logic.graph.gadgets[0].seconds, 4);
  assert.equal(logic.selectedId, 'clock');
  assert.notEqual(scene.assembly.getSelectedClone().scale, 2);
  assert.equal(scene.assembly.scans[0], asset);
  assert.ok(step('redo'));
  assert.equal(scene.assembly.scans.length, 0);
  assert.equal(scene.assembly.getSelectedClone().scale, 2);
  assert.ok(step('undo'));
  scene.checkpoint(logic);
  assert.equal(step('redo'), false);
  scene.load(blank);
  assert.notEqual(scene.name, oldName);
  assert.ok(!scene.canUndo && !scene.canRedo);
  assert.equal(scene.assembly.scans.length, 0);
});

test('paint previews become one edit, with spacing, mirror, dirty tracking and redo', () => {
  const { scene, logic, tools, begin, step } = setup();
  scene.brush.mode = 'paint';
  scene.guides.mirrorX = true;
  scene.guides.surfaceSnap = false;
  begin(point(1));
  assert.ok(tools.dragPlane);
  assert.equal(scene.paintStrokes.length, 0);
  assert.equal(tools.paintPreview.samples.length, 2);
  assert.equal(tools.move(point(1.01), 1), false);
  assert.equal(tools.move(point(2), 1), true);
  tools.finish();
  assert.ok(!tools.active && !tools.paintPreview && !tools.dragPlane);
  assert.equal(scene.paintStrokes[0].samples.length, 4);
  assert.ok(scene.hasUnsavedChanges(logic));
  assert.ok(step('undo'));
  assert.ok(!scene.hasUnsavedChanges(logic));
  assert.equal(step('undo'), false);
  assert.ok(step('redo'));
  const saved = parseScene(serializeScene(scene.document(logic)));
  assert.deepEqual(saved.paintStrokes, scene.paintStrokes);
  scene.markSaved(logic, saved);
  assert.equal(scene.presetId, null);
  assert.equal(scene.hasUnsavedChanges(logic), false);
});

test('history discards only the oldest edits beyond the forty-entry limit', () => {
  const { scene, logic, step } = setup();
  for (let i = 0; i < 42; i++) {
    scene.checkpoint(logic);
    logic.selectedId = String(i);
  }
  for (let i = 0; i < 40; i++) assert.ok(step('undo'));
  assert.equal(logic.selectedId, '1');
  assert.equal(step('undo'), false);
  for (let i = 0; i < 40; i++) assert.ok(step('redo'));
  assert.equal(logic.selectedId, '41');
  assert.equal(step('redo'), false);
});

test('the final paint samples respect symmetry and leave space for existing objects', () => {
  const { scene, begin, tools } = setup();
  scene.brush.mode = 'paint';
  scene.guides.mirrorX = true;
  assert.equal(begin(point(), 1), 'overBudget');
  assert.equal(scene.canUndo, false);
  assert.equal(begin(point(1), 3), 'edit');
  assert.equal(tools.move(point(2), 1), false);
  tools.finish();
  assert.equal(scene.paintStrokes[0].samples.length, 2);
});

test('brushing the same saturated tint over a copy does not schedule a redundant edit', () => {
  const clone = { ...workbench.clones[0], position: [0, 0, 0], tintAmount: .7 };
  const { scene, tools, begin } = setup({ ...blank, clones: [clone] });
  scene.brush.mode = 'coat';
  scene.brush.colorHex = '#038ee3';
  const apply = () => {
    begin(point());
    tools.finish();
    return tools.changed;
  };
  assert.ok(apply());
  assert.equal(scene.assembly.getClones()[0].tintAmount, .85);
  assert.equal(apply(), false);
  scene.brush.colorHex = '#ee5533';
  assert.ok(apply());
  assert.equal(scene.assembly.getClones()[0].tintHex, '#ee5533');
});

test('coat and effects respect the selected channels and only affect touched strokes', () => {
  const { scene, tools, begin, step } = setup();
  const { brush } = scene;
  brush.mode = 'paint';
  brush.colorJitter = 0;
  for (const x of [0, 2]) {
    begin(point(x));
    tools.finish();
  }
  const original = structuredClone(scene.paintStrokes);
  brush.mode = 'coat';
  brush.coatChannels = { applyTint: false, applyStyle: true, applyFinish: false };
  brush.profile = 3;
  brush.glow = 1;
  begin(point());
  tools.finish();
  assert.equal(scene.paintStrokes[0].profile, 3);
  assert.equal(scene.paintStrokes[0].glow, original[0].glow);
  brush.mode = 'effects';
  brush.effect = 2;
  begin(point());
  tools.finish();
  assert.equal(scene.paintStrokes[0].effect, 2);
  assert.deepEqual(scene.paintStrokes[1], original[1]);
  assert.ok(step('undo') && step('undo'));
  assert.deepEqual(scene.paintStrokes, original);
});

test('a continuous stroke follows the initial surface and the next one picks the new relief', () => {
  const { scene, tools, begin } = setup(sculptedStudio);
  const pick = (field, x) => field.raycast(new Vector3(x, 4, 0), new Vector3(0, -1, 0));
  const first = pick(scene.sdf, 0);
  const neighbour = pick(scene.sdf, 0.25);
  assert.ok(first.hit && neighbour.hit);
  begin({ position: first.point, normal: first.normal });
  const surface = tools.dragSurface;
  const nearby = pick(surface, 0.25);
  assert.deepEqual(nearby, neighbour);
  assert.equal(tools.move({ position: nearby.point, normal: nearby.normal }, 1), true);
  assert.deepEqual(pick(surface, 0), first);
  tools.finish();
  assert.equal(tools.dragSurface, undefined);
  const raised = pick(scene.sdf, 0);
  assert.ok(raised.point.y > first.point.y + 0.3);
  begin({ position: raised.point, normal: raised.normal });
  assert.deepEqual(pick(tools.dragSurface, 0), raised);
  tools.finish();
});

test('stamping creates one primitive per symmetry and blocks extra dabs during a drag', () => {
  const { scene, tools, begin, step } = setup();
  scene.guides.mirrorX = true;
  scene.brush.application = 'stamp';
  begin(point(1));
  assert.equal(tools.move(point(2), 1), false);
  tools.finish();
  assert.deepEqual(scene.sdf.getPrimitives().map(p => p.position[0]), [1, -1]);
  assert.ok(step('undo'));
  assert.equal(scene.sdf.getPrimitives().length, 0);
});

test('assembly gestures clamp previews to the available budget and never commit a hidden clone', () => {
  const { scene, tools, begin, step } = setup();
  scene.brush.mode = 'assembly';
  assert.equal(scene.brush.assembly.subTool, 'select');
  scene.brush.assembly.subTool = 'stamp';
  const cost = scene.assembly.splatCost(scene.brush.assembly.blueprintId);
  assert.equal(begin(point(), cost - 1), 'overBudget');
  assert.ok(!tools.active && !scene.canUndo);
  begin(point(), 2 * cost);
  assert.equal(tools.clonePreview.length, 1);
  tools.move(point(3), 1);
  assert.equal(tools.clonePreview.length, 2);
  assert.equal(scene.assembly.getClones().length, 0);
  tools.finish();
  assert.equal(scene.assembly.getClones().length, 2);
  assert.deepEqual([...scene.assembly.selection.ids], scene.assembly.getClones().map(c => c.id));
  assert.ok(step('undo'));
  assert.equal(scene.assembly.getClones().length, 0);
});

function placeBridge() {
  const setupResult = setup();
  const { scene, begin, tools } = setupResult;
  scene.brush.mode = 'assembly';
  scene.interaction.selectAfterPlacement = true;
  Object.assign(scene.brush.assembly, {
    subTool: 'stamp', multiCloneCount: 6, cloneArcHeight: .8, instanceStretch: { scaleY: 1.5 }, instanceRotationX: 10,
  });
  begin(point());
  tools.move(point(10), 1);
  tools.finish();
  return setupResult;
}

test('a placed series moves from one shared anchor with a single history entry for all selected poses', () => {
  const { scene, tools, begin, logic, step } = placeBridge();
  const { assembly } = scene;
  const bridge = structuredClone(assembly.getClones());
  const ids = bridge.map(c => c.id);
  assert.equal(bridge.length, 6);
  assert.equal(scene.brush.assembly.subTool, 'select');
  assert.deepEqual([...assembly.selection.ids], ids);
  assert.equal(assembly.getSelectedClone(), null);
  assert.equal(assembly.deleteSelectedClone(), false);
  const cost = assembly.splatCost('floating-pad');
  assert.deepEqual(assembly.selectedRuns(), [{ start: 0, count: 6 * cost }]);
  const drag = (dx, dz) => {
    scene.beginGesture();
    begin(point());
    for (let n = 1; n <= 50; n++) tools.move(point(dx * n / 50, 0, dz * n / 50), 1);
    assert.deepEqual(assembly.getClones(), bridge);
    assert.deepEqual(tools.translation.delta.toArray(), [dx, 0, dz]);
    tools.finish();
    assert.equal(tools.translation, undefined);
    scene.endGesture('commit', logic);
  };
  drag(1.125, -2);
  const shifted = bridge.map(c => ({ ...c, position: [c.position[0] + 1.125, c.position[1], -2] }));
  assert.deepEqual(assembly.getClones(), shifted);
  assert.ok(step('undo'));
  assert.deepEqual(assembly.getClones(), bridge);
  assert.deepEqual([...assembly.selection.ids], ids);
  assert.ok(step('redo'));
  assert.deepEqual(assembly.getClones(), shifted);
  assert.ok(step('undo'));
  // A tap removes a member at release without consuming redo.
  begin(point());
  assert.equal(assembly.selection.ids.size, 6);
  tools.finish();
  assert.deepEqual([...assembly.selection.ids], ids.slice(1));
  assert.equal(scene.canRedo, true);
  // Pulling an unselected object must not move or toggle any member.
  begin(point());
  assert.equal(tools.move(point(1), 1), false);
  tools.finish();
  assert.deepEqual(assembly.getClones(), bridge);
  assert.deepEqual([...assembly.selection.ids], ids.slice(1));
  assembly.toggleClone(ids[0]);
  assembly.toggleClone(ids[2]);
  assert.deepEqual(assembly.selectedRuns(), [{ start: 0, count: 2 * cost }, { start: 3 * cost, count: 3 * cost }]);
  assembly.toggleClone(ids[2]);
  assembly.toggleClone(ids[5]);
  drag(1.125, -2);
  assert.deepEqual(assembly.getClones(), [...shifted.slice(0, 5), bridge[5]]);
  assert.equal(scene.canRedo, false);
  assert.ok(step('undo'));
  assert.deepEqual(assembly.getClones(), bridge);
  assert.deepEqual(assembly.selection.ids, new Set(ids.slice(0, 5)));
  assert.ok(step('undo'));
  assert.equal(assembly.getClones().length, 0);
  assert.equal(assembly.selection.ids.size, 0);
});

test('multiple selection is transient across saves, preserved across the workshop and safe on interruption', () => {
  const { scene, tools, begin, logic, step } = placeBridge();
  const { assembly } = scene;
  const bridge = structuredClone(assembly.getClones());
  const document = serializeScene(scene.document(logic));
  scene.markSaved(logic);
  assembly.selectClones([bridge[0].id, bridge[0].id, 'missing', bridge[1].id]);
  const ids = new Set(bridge.slice(0, 2).map(c => c.id));
  assert.deepEqual(assembly.selection.ids, ids);
  assert.equal(scene.hasUnsavedChanges(logic), false);
  assert.equal(serializeScene(scene.document(logic)), document);
  scene.beginObject({ kind: 'new', position: [0, 0, 0] }, logic);
  assert.equal(assembly.selection.ids.size, 0);
  scene.finishObject(false);
  assert.deepEqual(assembly.selection.ids, ids);
  scene.beginGesture();
  begin(point());
  tools.move(point(0, 1, 2), 1);
  tools.finish();
  scene.endGesture('commit', logic);
  assert.ok(step('undo'));
  scene.beginGesture();
  begin(point());
  tools.move(point(-3, 0, 1), 1);
  tools.abort();
  scene.endGesture('cancel', logic);
  assert.deepEqual(assembly.getClones(), bridge);
  assert.deepEqual(assembly.selection.ids, ids);
  assert.equal(scene.canRedo, true);
  assert.equal(scene.hasUnsavedChanges(logic), false);
  scene.load(parseScene(document));
  assert.deepEqual(assembly.getClones(), bridge);
  assert.equal(assembly.selection.ids.size, 0);
  assert.equal(assembly.selection.multiple, false);
});

test('overlapping tints keep earlier paint and sculpt history intact', () => {
  const { scene, tools, begin, step } = setup();
  scene.brush.colorJitter = 0;
  begin(point());
  tools.finish();
  scene.brush.mode = 'paint';
  begin(point());
  tools.move(point(2), 1);
  tools.finish();
  const snapshots = () => structuredClone([scene.sdf.getPrimitives(), scene.paintStrokes]);
  const original = snapshots();
  const far = scene.paintStrokes[0].samples[1];
  scene.brush.mode = 'coat';
  scene.brush.colorHex = '#2255dd';
  begin(point());
  tools.finish();
  const once = snapshots();
  assert.notDeepEqual(once[0], original[0]);
  assert.notDeepEqual(once[1], original[1]);
  assert.equal(scene.paintStrokes[0].samples[1], far);
  begin(point());
  tools.finish();
  const twice = snapshots();
  assert.notDeepEqual(once, twice);
  assert.ok(step('undo'));
  assert.deepEqual(snapshots(), once);
  assert.ok(step('undo'));
  assert.deepEqual(snapshots(), original);
  assert.ok(step('redo') && step('redo'));
  assert.deepEqual(snapshots(), twice);
});
test('a cancelled gesture restores its starting state and retains the redo branch', () => {
  const { scene, tools, begin, logic, step } = setup();
  const original = structuredClone(scene.document(logic));
  scene.beginGesture();
  begin(point());
  tools.move(point(1), 1);
  tools.finish();
  assert.equal(scene.canUndo, false);
  scene.endGesture('commit', logic);
  const committed = structuredClone(scene.document(logic));
  assert.notDeepEqual(committed.sculptEdits, original.sculptEdits);
  assert.ok(step('undo'));
  assert.equal(scene.canUndo, false);

  scene.beginGesture();
  begin(point(2));
  // The first checkpoint is authoritative, even if other parts of a
  // single interaction request another one.
  scene.checkpoint(logic);
  scene.atmosphere.theme = 'dawn';
  tools.abort();
  assert.ok(scene.endGesture('cancel', logic));
  assert.deepEqual(scene.document(logic), original);
  assert.ok(!scene.canUndo && scene.canRedo);

  scene.brush.mode = 'coat';
  scene.beginGesture();
  begin(point(40));
  tools.finish();
  assert.equal(tools.changed, false);
  assert.equal(scene.endGesture('empty', logic), false);
  assert.ok(step('redo'));
  assert.deepEqual(scene.document(logic), committed);
});

test('an object preview can be re-aimed, limited and cancelled independently of the saved scene', () => {
  const { scene, tools, begin, logic, step } = setup();
  const { assembly, brush } = scene;
  brush.mode = 'assembly';
  brush.assembly.subTool = 'stamp';
  const cost = assembly.splatCost(brush.assembly.blueprintId);
  begin(point(), cost * 2);
  tools.park();
  tools.resume(point(2), 1);
  tools.park();
  assert.deepEqual(tools.clonePreview.map(c => c.position), [[2, 0, 0]]);
  tools.resume(point(3), 1);
  tools.abort();
  assert.deepEqual(tools.anchor.position.toArray(), [2, 0, 0]);
  tools.abort();
  assert.equal(tools.active, false);
  assert.ok(!scene.canUndo && !scene.hasUnsavedChanges(logic));

  begin(point(2), cost * 2);
  tools.park(true);
  tools.resume(point(7), 1);
  tools.park();
  assert.equal(tools.placement.requested, 4);
  assert.equal(tools.clonePreview.length, 2);
  tools.updatePlacement(cost * 3);
  assert.equal(tools.clonePreview.length, 3);
  assert.equal(assembly.getClones().length, 0);
  assert.ok(!scene.canUndo && !scene.hasUnsavedChanges(logic));
  tools.finish();
  assert.equal(assembly.getClones().length, 3);
  assert.ok(step('undo'));
  assert.ok(!scene.canUndo && !scene.hasUnsavedChanges(logic));
});

test('a surface gap splits a paint stroke without duplicating the undo entry or exceeding its budget', () => {
  const { scene, tools, begin, step, logic } = setup();
  scene.brush.mode = 'paint';
  scene.beginGesture();
  begin(point(), 3);
  tools.move(point(1), 1);
  tools.breakRibbon();
  tools.move(point(4), 1);
  assert.equal(tools.move(point(5), 1), false);
  tools.finish();
  scene.endGesture('commit', logic);
  assert.deepEqual(scene.paintStrokes.map(s => s.samples.length), [2, 1]);
  assert.ok(step('undo'));
  assert.equal(scene.paintStrokes.length, 0);
  assert.ok(!scene.canUndo);
});
