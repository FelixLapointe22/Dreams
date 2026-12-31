import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Quaternion, Ray, Vector3 } from 'three';
import { PRIMITIVE_TYPES, SCENE_SPLAT_LIMIT } from '../src/types.ts';
import { createBrushSettings, createGuideSettings } from '../src/editor/editorSettings.ts';
import { EditorGuides } from '../src/editor/viewport/editorGuides.ts';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { StrokeTool } from '../src/editor/tools/strokeTool.ts';
import { SculptPath } from '../src/editor/tools/sculptPath.ts';
import { paintDab, newPaintStroke, sculptDab } from '../src/editor/tools/brushDabs.ts';
import { rotationQuaternion } from '../src/editor/instanceRotation.ts';
import { partBounds, PartSelection } from '../src/editor/objectParts.ts';
import { SdfSurface } from '../src/sdf/surface.ts';
import { SdfEngine } from '../src/sdf/sdfEngine.ts';
import { compilePrimitive, primitiveDistance } from '../src/sdf/field.ts';
import { parseScene, serializeScene } from '../src/io/sceneFile.ts';

function near(a, b, epsilon = 1e-7) {
  assert.ok(Math.abs(a - b) < epsilon, a + ' vs ' + b);
}

const up = new Vector3(0, 1, 0);
const point = (x, y = 0, z = 0) => ({ position: new Vector3(x, y, z), normal: up, onSurface: true });
const color = [.8, .32, .12];

function fixture() {
  const brush = createBrushSettings(), guides = createGuideSettings();
  const edits = [];
  const world = { brush, guides, sdf: { appendPrimitives: list => edits.push(...list) } };
  const overlay = new EditorGuides(brush, guides);
  return { brush, guides, edits, world, overlay };
}

test('the pressed, angled preview and the final additive or cutting stamp have identical transforms in every copy', () => {
  const { world, brush, guides, edits, overlay } = fixture();
  const aim = { ...point(1, 2, .4), normal: new Vector3(-.6, .8, 0) };
  Object.assign(brush.form, { scaleX: 2.3, scaleY: .25, scaleZ: .7, rotationX: .12, rotationY: .7, rotationZ: -.8 });
  Object.assign(guides, { mirrorX: true, kaleidoscope: true, kaleidoscopeCount: 4 });
  brush.application = 'stamp';
  for (const type of PRIMITIVE_TYPES) for (const op of ['add', 'sub']) {
    Object.assign(brush, { primitive: type, op });
    edits.length = 0;
    overlay.rebuild();
    overlay.positionAt(aim, true, .36);
    sculptDab(world, aim, .36, color);
    assert.equal(edits.length, 8);
    const r = brush.radius;
    for (const [i, edit] of edits.entries()) {
      assert.equal(edit.type, type);
      assert.equal(edit.op, op);
      assert.deepEqual(edit.scale, [2.3 * r, 2.3 * r / 17.5, .7 * r]);
      const ghost = overlay.ghost.children[i];
      ghost.updateMatrix();
      assert.deepEqual(ghost.matrix.elements, new Matrix4().compose(
        new Vector3(...edit.position), new Quaternion(...edit.quaternion), new Vector3(...edit.scale),
      ).elements);
    }
    const q = new Quaternion().setFromUnitVectors(up, aim.normal).multiply(rotationQuaternion(brush.form));
    near(Math.abs(q.dot(new Quaternion(...edits[0].quaternion))), 1);
    const local = new Vector3(.7, -.4, .1);
    const a = local.clone().applyQuaternion(q).add(aim.position);
    const b = local.clone().setX(-local.x).applyQuaternion(new Quaternion(...edits[1].quaternion)).add(new Vector3(...edits[1].position));
    near(a.setX(-a.x).distanceTo(b), 0);
  }
});

test('a single pressure setting changes signed relief on a wall, never the tangential brush radius', () => {
  const { world, brush, edits } = fixture();
  const hit = { position: new Vector3(), normal: new Vector3(1, 0, 0), onSurface: true };
  Object.assign(brush, { radius: 1, primitive: 'box' });
  sculptDab(world, point(-.82), 1, color);
  Object.assign(brush, { primitive: 'sphere', radius: .4, sculptPressure: .8 });
  for (const op of ['add', 'sub']) for (const pressure of [.25, .5, 1]) {
    brush.op = op;
    sculptDab(world, hit, pressure, color);
    const tip = compilePrimitive(edits.pop());
    near(primitiveDistance(tip, 0, .4, 0), 0);
    near(primitiveDistance(tip, 0, 0, .4), 0);
    const field = new SdfSurface([compilePrimitive(edits[0]), tip]);
    const depth = .4 * .8 * pressure * (op === 'add' ? 1 : -1);
    near(field.evaluateDistance(depth, 0, 0), 0);
    assert.ok(field.evaluateDistance(depth - .01, 0, 0) < 0);
    assert.ok(field.evaluateDistance(depth + .01, 0, 0) > 0);
  }
});

test('empty space preserves authored proportions for stamps, ribbons, symmetry and stationary pressure', () => {
  for (const application of ['smear', 'stamp', 'ribbon']) {
    const project = new SceneProject();
    project.load({ id: 'test', name: 'Air', description: '', sculptureDetail: 1, sculptEdits: [], paintStrokes: [] });
    const tool = new StrokeTool(project, () => {});
    const { brush, guides } = project;
    guides.mirrorX = true;
    Object.assign(brush, { radius: .3, sculptPressure: .8, application: application === 'stamp' ? 'stamp' : 'smear' });
    Object.assign(brush.form, { scaleX: 1.2, scaleY: .45, scaleZ: .7, followStroke: application === 'ribbon' });
    const start = { ...point(.6), onSurface: false };
    tool.begin(start, new Ray(up, up.clone().negate()), up, false, .25, SCENE_SPLAT_LIMIT);
    if (application === 'stamp') {
      tool.park();
      start.onSurface = true;
      assert.equal(tool.anchor.onSurface, false);
      brush.sculptPressure = .5;
    } else {
      tool.press(.75);
      tool.press(.2);
      tool.move({ ...point(1), onSurface: false }, .38);
    }
    tool.finish();
    const shapes = project.sdf.getPrimitives();
    assert.equal(shapes.length % 2, 0);
    for (const p of shapes) {
      const [x, y, z] = p.scale;
      near(x / 1.2, y / .45);
      near(x / 1.2, z / .7);
      assert.equal(p.tipHeight, undefined);
    }
    near(shapes[0].scale[0] / 1.2, .3 * (.4 + .6 * (application === 'stamp' ? .5 * .25 : .8 * .75)));
    if (application !== 'stamp') near(shapes.at(-1).scale[0] / 1.2, .3 * (.4 + .6 * .8 * .38));
  }
});

test('a stationary Pencil press keeps its peak, symmetry, material, one undo and one JSON edit per copy', () => {
  for (const kind of ['round', 'shaped', 'ribbon']) {
    const project = new SceneProject();
    project.load({ id: 'test', name: 'Test', description: '', sculptureDetail: 1, sculptEdits: [], paintStrokes: [] });
    const logic = { graph: { gadgets: [], wires: [] }, selectedId: null, load() {}, select() {} };
    const tool = new StrokeTool(project, () => project.checkpoint(logic));
    project.guides.mirrorX = true;
    Object.assign(project.brush, { radius: .3, sculptPressure: .8 });
    if (kind === 'shaped') project.brush.form.scaleZ = 1.5;
    if (kind === 'ribbon') project.brush.form.followStroke = true;
    project.beginGesture();
    tool.begin(point(.6), new Ray(up, up.clone().negate()), up, false, .15, SCENE_SPLAT_LIMIT);
    const start = project.sdf.getPrimitives().slice();
    for (const value of [.3, .75, .7, .1]) tool.press(value);
    tool.finish();
    project.endGesture('commit', logic);
    const edits = project.sdf.getPrimitives();
    assert.equal(edits.length, 2);
    for (const [i, edit] of edits.entries()) {
      if (kind !== 'ribbon') {
        assert.equal(edit.id, start[i].id);
        assert.deepEqual(edit.color, start[i].color);
        assert.ok(start[i].scale[1] < edit.scale[1]);
      }
      assert.equal(edit.position[0], i ? -.6 : .6);
      near(edit.scale[0], .3);
      near(edit.scale[1], .3 * .8 * .75);
      near(edit.scale[2], kind === 'shaped' ? .45 : .3);
    }
    const doc = parseScene(serializeScene(project.document(logic)));
    // A reflection can contain -0, which JSON represents as 0.
    assert.deepEqual(doc.sculptEdits, JSON.parse(JSON.stringify(edits)));
    assert.ok(project.stepHistory('undo', logic));
    assert.equal(project.sdf.getPrimitives().length, 0);
    assert.equal(project.canUndo, false);
    assert.ok(project.stepHistory('redo', logic));
    assert.deepEqual(project.sdf.getPrimitives(), edits);
  }
});

test('pressure on a broad brush leaves the 1x surface density stable and retains the precise relief after reload', () => {
  const { world, brush, edits } = fixture();
  const project = new SceneProject();
  const doc = project.document({ graph: { gadgets: [], wires: [] } });
  for (const target of [.15, .08, .04]) {
    brush.sculptPressure = target / .2;
    sculptDab(world, point(0), .2, color);
    const edit = edits.pop();
    doc.sculptEdits = [edit];
    const saved = parseScene(serializeScene(doc));
    const compiled = compilePrimitive(saved.sculptEdits[0]);
    near(compiled.sy, edit.scale[1]);
    assert.ok(compiled.fineStep >= .05 && compiled.fineStep <= 2 * compiled.sy);
    const legacy = compilePrimitive({ ...edit, tipHeight: undefined });
    assert.ok(legacy.fineStep < .05);
    const sdf = new SdfEngine();
    sdf.setPrimitives(saved.sculptEdits);
    assert.ok([...sdf.getBrickChunks()].some(chunk => chunk.count));
    near(sdf.evaluateDistance(0, edit.scale[1], 0), 0);
    near(sdf.evaluateDistance(.46, 0, 0), 0);
    for (const height of [0, .001, '0.46', 500]) {
      edit.tipHeight = height;
      assert.throws(() => parseScene(serializeScene(doc)), /hauteur du pinceau/);
    }
  }
});

test('the lightest pressure at each brush extreme stays resolvable, bounded and importable', () => {
  const { world, brush, edits } = fixture();
  brush.sculptPressure = .1;
  for (const radius of [.01, .05, .46, 2.2]) for (const [x, y, z] of [[1,1,1], [3.5,.2,3.5], [.2,3.5,.2], [2.4,.46,1.35]]) {
    brush.radius = radius;
    Object.assign(brush.form, { scaleX: x, scaleY: y, scaleZ: z });
    sculptDab(world, point(0), .15, color);
    const tip = compilePrimitive(edits.at(-1));
    near(tip.sx, radius * x);
    near(tip.sz, radius * z);
    assert.ok(tip.sy <= radius * y && tip.sy >= .002);
    near(tip.sy, edits.at(-1).scale[1]);
  }
  const project = new SceneProject();
  const doc = project.document({ graph: { gadgets: [], wires: [] } });
  doc.sculptEdits = edits;
  assert.deepEqual(parseScene(serializeScene(doc)).sculptEdits, edits);
});

test('cone and pyramid meshes match the compiled field, vertical rays, base and square corners', () => {
  const { world, brush, edits, overlay } = fixture();
  const sdf = new SdfEngine();
  for (const type of ['cone', 'pyramid']) {
    brush.primitive = type;
    brush.radius = 1;
    sculptDab(world, point(0), 1, color);
    const shape = edits.at(-1), compiled = compilePrimitive(shape);
    assert.ok(primitiveDistance(compiled, 0, 0, 0) < 0);
    near(primitiveDistance(compiled, .41, 0, 0), 0);
    near(primitiveDistance(compiled, 0, -.85, 0), 0);
    near(primitiveDistance(compiled, 0, .85, 0), 0);
    assert.equal(primitiveDistance(compiled, .37, 0, .37) < 0, type === 'pyramid');
    const pos = overlay.ghostGeometries[type].attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      near(primitiveDistance(compiled, x, y, z), 0, 1e-6);
    }
    sdf.setPrimitives([shape]);
    const hit = sdf.raycast(new Vector3(.205, 3, 0), up.clone().negate(), 5, .0005);
    assert.ok(hit.hit);
    near(hit.point.y, .425, .002);
    assert.ok(hit.normal.x > .8 && hit.normal.y > .4);
    const count = [...sdf.getBrickChunks()].reduce((n, c) => n + c.count, 0);
    assert.ok(count > 1000, type + ' ' + count);
    const box = partBounds({ sculptEdits: [shape], paintStrokes: [] });
    assert.deepEqual(box.max.toArray(), [.82, .85, .82]);
    assert.deepEqual(box.min.toArray(), [-.82, -.85, -.82]);
    sdf.setPrimitives([{ ...shape, type: 'sphere' }, { ...shape, op: 'sub', blend: .01 }]);
    assert.ok(sdf.evaluateDistance(0, 0, 0) > 0);
    assert.ok(sdf.evaluateDistance(.6, 0, 0) < 0);
  }
});

test('a grazing ray reaches the long axis of a rotated, deeply flattened tip without missing a nearer shape', () => {
  const rotation = new Quaternion().setFromAxisAngle(new Vector3(.4, .5, .9).normalize(), .8);
  const direction = new Vector3(-1, 0, 0).applyQuaternion(rotation);
  const origin = direction.clone().multiplyScalar(-10);
  for (const [type, edge] of [['sphere', 1], ['box', .82], ['cone', .41], ['pyramid', .41], ['torus', 1]]) {
    const { world, brush, edits } = fixture();
    brush.primitive = type;
    brush.radius = .5;
    Object.assign(brush.form, { scaleX: 3.5, scaleY: .2 });
    sculptDab(world, point(0), 1, color);
    const tip = compilePrimitive({ ...edits[0], quaternion: rotation.toArray() });
    const field = new SdfSurface([tip]);
    const hit = field.raycast(origin, direction, 20, .0005);
    assert.ok(hit.hit, type);
    near(hit.distance, 10 - 1.75 * edge, .003);
    assert.ok(!field.raycast(origin, direction, 4).hit);
    const nearer = compilePrimitive({ ...edits[0], type: 'sphere',
      position: direction.clone().multiplyScalar(-4).toArray(), scale: [.08, .08, .08] });
    const both = new SdfSurface([tip, nearer]);
    near(both.raycast(origin, direction, 20, .0005).distance, 5.92, .001);
  }
});

test('one ribbon is sampled by distance independently of speed, with exact endpoint and optional manual roll', () => {
  const brush = createBrushSettings();
  Object.assign(brush.form, { scaleX: 1.4, scaleY: .2, scaleZ: .31, followStroke: true, twist: 90 });
  function trace(steps, manual = 0) {
    const samples = [];
    const put = ({ position }, pressure, frame) => samples.push({ p: position.clone(), pressure, q: frame?.clone() });
    const path = new SculptPath(brush, true, point(0), .25, put);
    for (let i = 1; i <= steps; i++) {
      if (manual && i === steps / 2 + 1) path.turn(manual);
      path.move(point(i * 2 / steps), .25 + .75 * i / steps, put);
    }
    path.finish(put);
    return samples;
  }
  const slow = trace(120), fast = trace(1), manual = trace(2, -90);
  assert.ok(slow.length > 30);
  assert.equal(slow.length, fast.length);
  for (const [i, s] of slow.entries()) {
    near(s.p.distanceTo(fast[i].p), 0);
    near(s.pressure, fast[i].pressure);
    near(Math.abs(s.q.dot(fast[i].q)), 1);
    near(new Vector3(0, 0, 1).applyQuaternion(s.q).x, 1);
    near(up.clone().applyQuaternion(s.q).y, Math.cos(s.p.x * Math.PI / 2));
  }
  near(slow.at(-1).p.x, 2);
  near(slow.at(-1).pressure, 1);
  near(up.clone().applyQuaternion(manual.at(-1).q).y, 0);
  const gap = [];
  const put = sample => gap.push(sample.position.x);
  const path = new SculptPath(brush, true, point(0), 1, put);
  path.move(point(.6), 1, put);
  path.break(put);
  path.break(put);
  path.move(point(6), 1, put);
  path.move(point(6.5), 1, put);
  path.finish(put);
  assert.ok(gap.every(x => x <= .6 || x >= 6));
  assert.equal(gap.filter(x => x === .6).length, 1);
  const taps = [];
  const push = p => taps.push(p.position.x);
  const edge = new SculptPath(brush, true, point(-2), 1, push);
  edge.break(push);
  edge.move(point(4), 1, push);
  edge.finish(push);
  assert.deepEqual(taps, [-2, 4]);
});

test('a painted ribbon reflects its tangent as well as its normal in every copy', () => {
  const { world, brush, guides } = fixture();
  Object.assign(guides, { mirrorX: true, kaleidoscope: true, kaleidoscopeCount: 4 });
  const origin = { position: new Vector3(1, 2, 3), normal: new Vector3(-.6, .8, 0) };
  const tangent = new Vector3(.8, .6, .4).normalize();
  const stroke = newPaintStroke(brush);
  paintDab(world, origin, .7, stroke, tangent, { sample: () => color }, 8);
  assert.equal(stroke.samples.length, 8);
  for (const [i, sample] of stroke.samples.entries()) {
    const rotate = p => p.clone().setX(i % 2 ? -p.x : p.x).applyAxisAngle(up, Math.floor(i / 2) * Math.PI / 2);
    near(rotate(tangent).distanceTo(new Vector3(...sample.tangent)), 0);
    near(rotate(origin.normal).distanceTo(new Vector3(...sample.normal)), 0);
  }
});

test('one painting across gaps retains separate samples, one selection and a shared budget', () => {
  const project = new SceneProject();
  project.load({ id: 'blank', name: 'Test', description: '', sculptureDetail: 1, sculptEdits: [], paintStrokes: [] });
  const logic = { graph: { gadgets: [], wires: [] }, selectedId: null, load() {}, select() {} };
  const tool = new StrokeTool(project, () => project.checkpoint(logic));
  project.brush.mode = 'paint';
  project.beginGesture();
  tool.begin(point(0), new Ray(up, up.clone().negate()), up, false, 1, 3);
  for (const x of [2, 4, 6]) {
    tool.breakRibbon();
    tool.breakRibbon();
    tool.move(point(x), 1);
  }
  tool.finish();
  project.endGesture('commit', logic);
  const json = serializeScene(project.document(logic));
  const { paintStrokes } = parseScene(json);
  assert.deepEqual(paintStrokes.map(s => s.samples.map(p => p.position[0])), [[0], [2], [4]]);
  assert.equal(new Set(paintStrokes.map(s => s.id)).size, 3);
  const parts = new PartSelection(project.sdf, paintStrokes);
  assert.equal(parts.parts.length, 1);
  parts.toggle(parts.parts[0]);
  assert.deepEqual(parts.contents(true).paintStrokes, paintStrokes);
  assert.deepEqual(parts.contents(false).paintStrokes, []);
  assert.ok(project.stepHistory('undo', logic));
  assert.equal(project.paintStrokes.length, 0);
  assert.ok(project.stepHistory('redo', logic));
  assert.equal(serializeScene(project.document(logic)), json);
  const invalid = JSON.parse(json);
  invalid.paintStrokes[0].strokeId = 1;
  assert.throws(() => parseScene(JSON.stringify(invalid)), /ruban/);
});

test('fine local axes survive parking, undo, JSON and resampling without thickening old scenes', () => {
  const project = new SceneProject();
  project.load({ id: 'test', name: 'Test', description: '', sculptureDetail: 1, sculptEdits: [], paintStrokes: [] });
  const logic = { graph: { gadgets: [], wires: [] }, selectedId: null, load() {}, select() {} };
  const tool = new StrokeTool(project, () => project.checkpoint(logic));
  Object.assign(project.brush, { application: 'stamp', primitive: 'pyramid', radius: .04 });
  tool.begin(point(0), new Ray(up, up.clone().negate()), up, false, .5, SCENE_SPLAT_LIMIT);
  tool.park();
  assert.equal(project.canUndo, false);
  Object.assign(project.brush.form, { scaleX: .25, scaleY: 1.15, scaleZ: 2, rotationX: .42 });
  tool.finish();
  const doc = parseScene(serializeScene(project.document(logic)));
  assert.equal(doc.version, 4);
  const p = doc.sculptEdits[0];
  assert.equal(p.type, 'pyramid');
  near(compilePrimitive(p).sx, .01);
  near(compilePrimitive(p).sy, .023);
  near(compilePrimitive(p).sz, .08);
  near(compilePrimitive({ ...p, fineAxes: undefined }).sx, .04);
  assert.ok([...project.sdf.getBrickChunks()].some(c => c.count > 0));
  assert.ok(project.stepHistory('undo', logic));
  assert.equal(project.sdf.getPrimitives().length, 0);
  assert.ok(project.stepHistory('redo', logic));
  assert.deepEqual(project.sdf.getPrimitives(), doc.sculptEdits);
  project.load(doc);
  assert.deepEqual(project.sdf.getPrimitives(), doc.sculptEdits);
});
