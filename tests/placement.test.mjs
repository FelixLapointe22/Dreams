import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Ray, Vector3 } from 'three';
import { GRID_STEPS, SCENE_SPLAT_LIMIT, SPLAT_STRIDE } from '../src/types.ts';
import { Field } from '../src/splats/layout.ts';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { gridCoordinate, gridLabel, snapContact, supportAt } from '../src/editor/tools/placementGrid.ts';
import { SelectionMove } from '../src/editor/tools/selectionMove.ts';
import { selectionCenter } from '../src/editor/tools/selectionTransform.ts';
import { StrokeTool } from '../src/editor/tools/strokeTool.ts';
import { EditorCursor } from '../src/editor/viewport/editorCursor.ts';
import { selectionFrame } from '../src/editor/viewport/selectionFrame.ts';
import { parseScene, serializeScene } from '../src/io/sceneFile.ts';
import { bridgeScene, normal, onRamp } from './bridges.mjs';

const up = new Vector3(0, 1, 0), eye = new Vector3(7.2, 3.96, 7.96);
const pos = clone => new Vector3(...clone.position);
function close(point, expected, eps = 1e-7) {
  assert.ok(point.distanceTo(expected) < eps, point.toArray() + ' ≠ ' + expected.toArray());
}

function setup() {
  const scene = new SceneProject(), fixture = bridgeScene();
  const logic = { graph: fixture.logic, selectedId: null, select() {}, load(g) { this.graph = g; } };
  scene.load(fixture);
  scene.brush.mode = 'assembly';
  scene.brush.assembly.subTool = 'select';
  scene.assembly.selectedCloneId = 'board-1-2';
  scene.markSaved(logic);
  const tools = new StrokeTool(scene, () => scene.checkpoint(logic));
  return { scene, tools, logic, assembly: scene.assembly, save: () => serializeScene(scene.document(logic)) };
}

test('grid visibility is independent of placement, including negative half cells and fine freehand strokes', () => {
  assert.deepEqual(GRID_STEPS.map(gridLabel), ['0,10 m', '0,25 m', '0,50 m', '1 m']);
  for (const step of GRID_STEPS) {
    assert.equal(gridCoordinate(-1.5 * step, step), -2 * step);
    assert.equal(gridCoordinate(.5 * step, step), step);
    assert.equal(gridCoordinate(-.1 * step, step), 0);
  }
  const scene = new SceneProject(), { brush, guides } = scene;
  const cursor = new EditorCursor(scene), camera = new PerspectiveCamera(46, 1, .08, 160);
  camera.position.copy(eye);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const hit = new Vector3(.36, 0, -.64), ndc = hit.clone().project(camera);
  const aim = () => cursor.update(1 + ndc.x, 1 - ndc.y, { left: 0, top: 0, width: 2, height: 2 }, camera, new Vector3());
  brush.mode = 'assembly';
  brush.assembly.subTool = 'stamp';
  guides.showGrid = true;
  assert.equal(guides.snapToGrid, false);
  aim();
  close(cursor.position, hit);
  guides.showGrid = false;
  guides.snapToGrid = true;
  guides.gridStep = .25;
  for (const mode of ['assembly', 'sculpt']) {
    brush.mode = mode;
    brush.application = 'stamp';
    aim();
    assert.equal(cursor.snapStep, .25);
    close(cursor.position, new Vector3(.25, 0, -.75));
  }
  brush.application = 'smear';
  for (const mode of ['sculpt', 'paint', 'effects', 'coat', 'logic']) {
    brush.mode = mode;
    aim();
    assert.equal(cursor.snapStep, undefined);
    close(cursor.position, hit);
  }
});

test('floor and height round only the shared pivot, view drags stay in their plane, releasing the magnet is continuous', () => {
  const { scene, assembly, logic } = setup();
  const pivot = selectionCenter(assembly.selectedClones);
  const normal = eye.clone().normalize();
  const point = new Vector3(.317, .83, -.782);
  for (const plane of ['floor', 'height', 'view']) {
    const drag = new SelectionMove(scene, eye, new Vector3(), plane, normal);
    const input = plane === 'view' ? point.clone().projectOnPlane(normal) : point;
    for (const step of GRID_STEPS) {
      Object.assign(scene.guides, { gridStep: step, snapToGrid: true });
      drag.update(input);
      const p = drag.destination, raw = pivot.clone().add(input);
      assert.equal(drag.snapped, true);
      if (plane === 'floor') close(p, new Vector3(gridCoordinate(raw.x, step), pivot.y, gridCoordinate(raw.z, step)));
      else {
        assert.ok(Math.abs(p.y - gridCoordinate(raw.y, step)) < 1e-7);
        if (plane === 'height') { assert.equal(p.x, pivot.x); assert.equal(p.z, pivot.z); }
        else assert.ok(Math.abs(drag.delta.dot(normal)) < 1e-7);
      }
    }
    const held = drag.destination.clone();
    scene.guides.snapToGrid = false;
    drag.update(input);
    close(drag.destination, held);
    drag.update(input.clone().multiplyScalar(1.1));
    assert.ok(drag.destination.distanceTo(held) > .01);
    close(selectionCenter(assembly.selectedClones), pivot);
  }
  assert.equal(scene.hasUnsavedChanges(logic), false);
});

test('a six-board span meets the other on a slope in one edit, without lifting the ends, losing links or touching the graph', () => {
  const { scene, tools, assembly, logic, save } = setup();
  const initial = save(), before = assembly.getClones().map(pos), pivot = selectionCenter(assembly.selectedClones);
  const cameraNormal = eye.clone().normalize(), grab = before[8];
  const ray = new Ray(eye, grab.clone().sub(eye).normalize());
  scene.interaction.dragPlane = 'surface';
  scene.guides.snapToGrid = true;
  scene.beginGesture();
  tools.begin({ position: grab, normal }, ray, cameraNormal, false, 1, SCENE_SPLAT_LIMIT);
  const point = { position: grab.clone().add(onRamp(-1.04, 0, 1.03)), normal };
  tools.move(point, 1);
  assert.equal(save(), initial);
  const expected = onRamp(-1, 0, 1);
  close(tools.snappedPivot, pivot.clone().add(expected));
  close(tools.translation.delta, expected);
  scene.guides.snapToGrid = false;
  tools.move(point, 1);
  close(tools.translation.delta, expected);
  assert.equal(tools.snappedPivot, undefined);
  tools.finish();
  scene.endGesture('commit', logic);
  const after = assembly.getClones().map(pos);
  after.forEach((p, i) => close(p, i < 6 ? before[i] : before[i].clone().add(expected)));
  close(after[6].clone().sub(after[5]), onRamp(.5, 0, 0));
  for (const i of [0, 5, 6, 11]) assert.ok(Math.abs(after[i].dot(normal)) < 1e-7);
  const saved = save(), opened = parseScene(saved);
  assert.deepEqual(opened.logic, logic.graph);
  assert.deepEqual(opened.groups, assembly.groups.records);
  assert.equal(opened.objects.length, 1);
  assert.ok(opened.clones.every(c => c.blueprintId === opened.objects[0].id));
  assert.ok(scene.stepHistory('undo', logic));
  assert.equal(initial, save());
  assert.equal(scene.canUndo, false);
  assert.ok(scene.stepHistory('redo', logic));
  assert.equal(save(), saved);
});

test('surface cells return to curved supports, reject holes and respect the exclusion of the moving group', () => {
  const sphere = (x, y, z) => Math.hypot(x, y, z) - 2;
  const n = new Vector3(.15, 1, .09).normalize();
  const p = { position: n.clone().multiplyScalar(2), normal: n };
  assert.ok(snapContact(p, sphere, .5, up));
  assert.ok(Math.abs(sphere(...p.position.toArray())) < .0001);
  assert.equal(p.position.x, .5);
  assert.equal(p.position.z, 0);
  const sameCell = [.155, .16].map(x => {
    const normal = new Vector3(x, 1, .08).normalize();
    const target = { position: normal.clone().multiplyScalar(2), normal };
    const initial = target.position.clone();
    assert.ok(snapContact(target, sphere, .5));
    assert.ok(target.position.distanceTo(initial) > .1);
    return target.position;
  });
  close(sameCell[0], sameCell[1], .0001);
  const edge = new Vector3(.29, 0, 0), hole = { position: edge.clone(), normal: up.clone() };
  assert.equal(snapContact(hole, (x, y) => x > .3 ? 5 : y, .5), false);
  close(hole.position, edge);
  const { scene, assembly } = setup();
  const ray = new Ray(pos(assembly.selectedClones[0]).addScaledVector(normal, 1), normal.clone().negate());
  assert.equal(supportAt(scene, ray, 5).clone, true);
  const ground = supportAt(scene, ray, 5, assembly.selection.ids);
  assert.equal(ground.clone, false);
  close(ground.normal, normal);
  assert.ok(Math.abs(ground.position.dot(normal)) < 1e-7);
});

test('workshop samples preserve poses and tint across linked copies and a stretched scan without retaining the parked scene', () => {
  const { scene, assembly, logic, save } = setup();
  const data = new Float32Array(SPLAT_STRIDE * 11);
  for (let i = 0; i < 11; i++) {
    data.set([.03 * i, .1, -.31, 1], i * SPLAT_STRIDE);
    data.set([.52, .22, .73], i * SPLAT_STRIDE + Field.red);
  }
  assembly.setScans([{ id: 'scan-bank', name: 'Rive', data, sourceCount: 11, grid: null, radius: 2 }]);
  assembly.addClones([{ ...assembly.selectedClones[0], blueprintId: 'scan-bank', id: 'bank', position: [2, 1, 1],
    scaleY: 2.7, rotationX: .81, rotationY: -1.3 }]);
  const before = save(), parked = assembly.getClones();
  const count = parked.reduce((sum, c) => sum + assembly.splatCost(c.blueprintId, c.decorated), 0);
  const reference = new Float32Array(count * SPLAT_STRIDE);
  assembly.writeCloneSplatsToBuffer(reference, 0, count, null, false, false);
  scene.beginObject({ kind: 'new', position: [2, 1, 0] }, logic);
  assert.equal(assembly.getClones().length, 0);
  // Continue where the sculpture and freehand samples left off.
  const offset = 29, stride = 7, positions = [], colors = [];
  assembly.sampleBackdrop(parked, stride, offset, positions, colors);
  let j = 0;
  for (let i = 0; i < count; i++) {
    if ((i + offset) % stride) continue;
    for (const [values, field] of [[positions, Field.x], [colors, Field.red]]) {
      close(new Vector3().fromArray(values, j), new Vector3().fromArray(reference, i * SPLAT_STRIDE + field), 1e-6);
    }
    j += 3;
  }
  assert.equal(positions.length, j);
  assert.equal(colors.length, j);
  scene.finishObject(false);
  assert.equal(save(), before);
});

test('framing fits an off-centre, stretched scan and a group at tablet aspect ratios without editing either', () => {
  const { assembly } = setup();
  const data = new Float32Array(SPLAT_STRIDE * 2);
  data.set([0, 0, 0, 1, .1, 0, 0, 0, 0, .1]);
  data.set([0, 2, 1, 1, .1, 0, 0, 0, 0, .1], SPLAT_STRIDE);
  assembly.setScans([{ id: 'scan-test', name: 'Scan', data, sourceCount: 2, grid: null, radius: 3 }]);
  const scan = { ...assembly.selectedClones[0], blueprintId: 'scan-test', id: 'scan', position: [5, 2, -4],
    scaleY: 3, rotationZ: Math.PI / 2 };
  assembly.addClones([scan]);
  const bounds = assembly.selectionBounds();
  close(bounds.getCenter(new Vector3()), new Vector3(2, 2, -3.5));
  assert.ok(bounds.min.x < -1.29 && bounds.max.x > 5.29);
  assembly.selectAllClones();
  const all = assembly.selectionBounds();
  assert.ok(all.containsBox(bounds));
  for (const aspect of [1194 / 834, 834 / 1194, 320 / 568]) {
    const camera = new PerspectiveCamera(46, aspect, .08, 160);
    camera.position.copy(eye);
    camera.lookAt(0, 0, 0);
    camera.zoom = Math.min(1, aspect / 1.25);
    camera.updateProjectionMatrix();
    const forward = camera.getWorldDirection(new Vector3());
    const frame = selectionFrame(all, camera, .8);
    camera.position.copy(frame.position);
    camera.lookAt(frame.target);
    camera.updateMatrixWorld();
    close(camera.getWorldDirection(new Vector3()), forward);
    close(frame.target, all.getCenter(new Vector3()));
    for (let i = 0; i < 8; i++) {
      const corner = new Vector3(i & 1 ? all.min.x : all.max.x, i & 2 ? all.min.y : all.max.y, i & 4 ? all.min.z : all.max.z);
      const screen = corner.project(camera);
      assert.ok(Math.abs(screen.x) < .721 && Math.abs(screen.y) < .571 && Math.abs(screen.z) <= 1);
    }
  }
});
