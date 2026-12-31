import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PerspectiveCamera } from 'three';
import { CLOUD_PORT } from '../src/catalog/scenes/cloudPort.ts';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { PuppetController } from '../src/editor/puppetController.ts';
import { parseScene, serializeScene } from '../src/io/sceneFile.ts';
import { importSplats } from '../src/io/splatImporter.ts';
import { inspectScan, readSplatColumns } from '../src/io/splatReader.ts';
import { Field, SPLAT_STRIDE } from '../src/splats/layout.ts';
import { pointWarning } from '../src/ui/pointWarning.ts';

const options = { fit: false, decimate: false, budget: Infinity };
const encode = s => new TextEncoder().encode(s).buffer;
const bytes = data => Buffer.from(data.buffer, data.byteOffset, data.byteLength);

test('the cloud port actually reads four distinct files, animates two and round-trips 1M points', async () => {
  const sources = new Map();
  const scene = await CLOUD_PORT.load(async model => {
    const file = new File([await readFile(model.url)], model.name);
    const info = await inspectScan(file, model.format);
    assert.equal(info.kind, model.format === 'splat' ? 'gaussian' : 'mesh');
    const result = importSplats(await file.arrayBuffer(), model.format, file.name, { ...options, samples: model.samples });
    const { asset } = result;
    assert.equal(asset.sourceCount, info.count);
    assert.equal(asset.sourceFaces ?? 0, info.faces);
    assert.ok(asset.radius > 0 && result.position.every(Number.isFinite));
    sources.set(model.format, asset.data.length / SPLAT_STRIDE);
    return result;
  });
  assert.deepEqual(Object.fromEntries(sources), { ply: 518000, obj: 286000, stl: 84000, splat: 112000 });
  assert.equal(scene.sculptEdits.length + scene.paintStrokes.length, 0);
  assert.equal(new Set(scene.clones.map(c => c.blueprintId)).size, 4);
  const project = new SceneProject();
  project.load(scene);
  assert.equal(project.assembly.totalSplatCost(), 1_000_000);
  const saved = parseScene(serializeScene(project.document({ graph: scene.logic, selectedId: null })));
  project.load(saved);
  assert.equal(project.assembly.totalSplatCost(), 1_000_000);
  assert.deepEqual(saved.logic.gadgets.filter(g => g.kind === 'mover').map(g => g.cloneId), ['dirigeable', 'biplan']);
  assert.equal(saved.scans.length, 4);
  for (const scan of saved.scans) {
    const original = scene.importedScans.find(x => x.id === scan.id);
    assert.equal(scan.name, original.name);
    assert.ok(bytes(scan.data).equals(bytes(original.data)), scan.name);
  }
  const avatar = new PuppetController(), camera = new PerspectiveCamera();
  camera.position.set(...scene.view.position);
  avatar.setSpawnPoint(...project.spawnPoint);
  avatar.enterPossession(camera);
  const ground = (x, y, z) => project.assembly.contactDistance(x, y, z);
  for (let i = 0; i < 180; i++) avatar.update(1 / 60, ground, camera);
  assert.ok(avatar.isGrounded);
  assert.equal(avatar.position.x, scene.spawnPoint[0]);
  assert.equal(avatar.position.z, scene.spawnPoint[2]);
  const y = avatar.position.y;
  avatar.triggerJump();
  for (let i = 0; i < 14; i++) avatar.update(1 / 60, ground, camera);
  assert.ok(avatar.position.y > y + .75);
});

test('OBJ preserves a concave notch, RGB, negative indices, and independent corner normals', async () => {
  const vertices = ['0 0', '2 0', '2 1', '1 1', '1 2', '0 2'].map(p => 'v ' + p + ' 0 1 0 0');
  const input = encode([...vertices, 'vn 0 0 1', 'f -6//1 -5//1 -4//1 -3//1 -2//1 -1//1 # L'].join('\r\n'));
  const info = await inspectScan(new File([input], 'a.obj'), 'obj');
  assert.deepEqual(info, { kind: 'mesh', count: 6, faces: 1 });
  const { asset, position } = importSplats(input, 'obj', 'a.obj', { ...options, samples: 2500 });
  assert.equal(asset.sourceCount, 6);
  assert.equal(asset.data.length, 2500 * SPLAT_STRIDE);
  for (let i = 0; i < asset.data.length; i += SPLAT_STRIDE) {
    assert.ok(asset.data[i] + position[0] <= 1 || asset.data[i + 1] + position[1] <= 1);
    assert.equal(asset.data[i + Field.red], 1);
    assert.equal(asset.data[i + Field.green], 0);
  }
  const corners = [...vertices, 'vn 0 0 1', 'vn 0 0 -1', 'f 1/1/1 2/2/1 3/3/1', 'f 3//-1 2//-1 1//-1'];
  const data = readSplatColumns(encode(corners.join('\n')), 'obj');
  assert.equal(data.sourceCount, 6);
  assert.equal(data.count, 9);
  assert.equal(data.normal[2](0), 1);
  assert.equal(data.normal[2](6), -1);
  for (const face of ['f 1 2 7', 'f 0 2 3', 'f -7 2 3', 'f 1 2', 'f 1//2 2 3']) {
    assert.throws(() => importSplats(encode([...vertices, face].join('\n')), 'obj', 'a.obj', options), /OBJ/);
  }
});

test('STL distinguishes ASCII from a binary solid header and derives a normal from winding', async () => {
  const ascii = ['solid A', 'facet normal 0 0 0', 'outer loop', 'vertex 0 0 0', 'vertex 1 0 0',
    'vertex 0 1 0', 'endloop', 'endfacet', 'endsolid A'].join('\n');
  const binary = new ArrayBuffer(134);
  new Uint8Array(binary).set(new TextEncoder().encode('solid A'));
  const dv = new DataView(binary);
  dv.setUint32(80, 1, true);
  dv.setFloat32(108, 1, true);
  dv.setFloat32(124, 1, true);
  const results = [];
  for (const data of [encode(ascii), binary]) {
    assert.deepEqual(await inspectScan(new File([data], 'a.stl'), 'stl'), { kind: 'mesh', count: 3, faces: 1 });
    results.push(importSplats(data, 'stl', 'a.stl', { ...options, samples: 69 }).asset.data);
  }
  assert.equal(results[0].length, 69 * SPLAT_STRIDE);
  assert.ok(bytes(results[0]).equals(bytes(results[1])));
  for (const data of [binary.slice(0, -1), encode(ascii.split('endfacet')[0]), encode(ascii.replace('1 0 0', 'NaN 0 0'))]) {
    assert.throws(() => importSplats(data, 'stl', 'a.stl', { ...options, samples: 69 }));
  }
});

test('editor warnings use inclusive 800k, then strictly above 1M', () => {
  assert.equal(pointWarning(799999), '');
  assert.equal(pointWarning(800000), 'Scène dense');
  assert.equal(pointWarning(1000000), 'Scène dense');
  assert.equal(pointWarning(1000001), 'Au-delà de 1 M');
});
