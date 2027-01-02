import { workbench } from './fixtures/workbench.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { GaussianSplatPLYLoader } from 'three/addons/loaders/GaussianSplatPLYLoader.js';
import { SPLAT_STRIDE } from '../src/types.ts';
import { Field } from '../src/splats/layout.ts';
import { encodeSplats, SH_C0 } from '../src/io/splatExporter.ts';
import { importSplats } from '../src/io/splatImporter.ts';
import { sampleGrid } from '../src/io/scanCollision.ts';
import { newGenealogy, remix, parseScene, serializeScene } from '../src/io/sceneFile.ts';
import { AssemblySystem } from '../src/editor/assemblySystem.ts';
import { PuppetController } from '../src/editor/puppetController.ts';
import { SCENE_PRESETS } from '../src/editor/presets.ts';
import { requiredCapabilities } from '../src/io/visualSchema.ts';

const options = { budget: 5000, fit: false, decimate: false };
const close = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a - b) < tolerance, a + ' ≠ ' + b);
const bytes = s => new TextEncoder().encode(s);
const clone = id => ({ id: 'c1', blueprintId: id, position: [3, 1, -1], rotationY: Math.PI / 2,
  scale: 1.5, tintHex: '#ffffff', tintAmount: 0 });

function chunk(count = 1, alpha = 0.8) {
  const data = new Float32Array(SPLAT_STRIDE * count);
  for (let i = 0; i < count; i++) {
    // z rotation by 90 degrees, radii 0.25, 0.125, 0.0625
    data.set([i - 2, 3, 1, alpha, 0, 0.25, 0, 0, -0.125, 0, 0, 0, 0.2, 0.4, 0.6, 0, 0, 0.5], i * SPLAT_STRIDE);
  }
  return { count, data };
}

test('Inria PLY uses SH0, logit, log radii and a unit wxyz quaternion readable by Three.js', () => {
  const buffer = encodeSplats(chunk(), 'ply');
  const view = new DataView(buffer, buffer.byteLength - 68);
  const field = n => view.getFloat32(n * 4, true);
  close(field(6), -0.3 / SH_C0);
  close(field(9), Math.log(4));
  close(field(10), Math.log(0.25));
  close(field(12), Math.log(0.0625));
  close(field(13), Math.SQRT1_2);
  close(field(16), Math.SQRT1_2);
  const { position, color, covariance } = new GaussianSplatPLYLoader().parse(buffer).attributes;
  assert.deepEqual([...position.array], [-2, 3, 1]);
  assert.deepEqual([...color.array], [51, 102, 153, 204]);
  [0.125 ** 2, 0, 0, 0.25 ** 2, 0, 0.0625 ** 2].forEach((v, i) => close(covariance.array[i], v));
});

test('SPLAT records occupy 32 bytes with linear radii, RGBA and biased wxyz bytes', () => {
  const buffer = encodeSplats(chunk(2), 'splat');
  assert.equal(buffer.byteLength, 64);
  assert.deepEqual([...new Float32Array(buffer, 0, 6)], [-2, 3, 1, 0.25, 0.125, 0.0625]);
  assert.deepEqual([...new Uint8Array(buffer, 24, 8)], [51, 102, 153, 204, 219, 128, 128, 219]);
  const baked = encodeSplats(chunk(), 'splat', {
    direction: [0, 0, 1], sun: [1, 1, 1], sky: [0, 0, 0], ground: [0, 0, 0], intensity: 0.5,
  });
  assert.deepEqual([...new Uint8Array(baked, 24, 4)], [22, 45, 67, 204]);
});

test('both formats round-trip world positions, axes, depth, opacity and color', () => {
  const input = chunk(5);
  for (const fmt of ['ply', 'splat']) {
    const { asset, position } = importSplats(encodeSplats(input, fmt), fmt, 'test', options);
    assert.equal(asset.sourceCount, 5);
    for (let i = 0; i < input.data.length; i += SPLAT_STRIDE) {
      for (let k = 0; k < 3; k++) close(asset.data[i+k] + position[k], input.data[i+k]);
      for (const k of [3, 4, 5, 6, 8, 9, 10, 12, 13, 14, 17]) close(asset.data[i+k], input.data[i+k]);
    }
  }
});

test('PLY and SPLAT preserve a skewed footprint after stretching a rotated brush', () => {
  const input = chunk();
  input.data.set([.24, .12, 0], 4);
  input.data.set([-.16, .08, 0], 8);
  const covariance = (data, i, j) => data[4 + i] * data[4 + j] + data[8 + i] * data[8 + j];
  for (const format of ['ply', 'splat']) {
    const { asset } = importSplats(encodeSplats(input, format), format, 'skew', options);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      close(covariance(asset.data, i, j), covariance(input.data, i, j), format === 'ply' ? 1e-6 : .001);
    }
  }
});

test('PLY bounds opacity logits and recovers a finite frame from parallel tangents', () => {
  const input = chunk(2, 0);
  input.data[SPLAT_STRIDE + 3] = 1;
  input.data.set([0, 0.1, 0], 8);
  const { asset } = importSplats(encodeSplats(input, 'ply'), 'ply', 'test', options);
  close(asset.data[3], 0.01);
  close(asset.data[SPLAT_STRIDE + 3], 0.99);
  assert.ok(asset.data.every(Number.isFinite));
});

test('PLY accepts reordered ASCII fields with unused SH bands and big-endian RGB points', () => {
  const keys = ['z', 'x', 'f_rest_0', 'y', 'opacity', 'f_dc_0', 'f_dc_2', 'f_dc_1',
    'rot_0', 'rot_2', 'rot_1', 'rot_3', 'scale_0', 'scale_2', 'scale_1'];
  const text = ['ply', 'format ascii 1.0', 'element vertex 1', ...keys.map(k => 'property float ' + k),
    'end_header', '4 2 70 3 0 0 0 0 1 0 0 0 0 0 0'].join('\r\n');
  const a = importSplats(bytes(text).buffer, 'ply', 'ascii', options);
  assert.deepEqual(a.position, [2, 3, 4]);
  close(a.asset.data[3], 0.5);
  close(a.asset.data[12], 0.5);
  const truncated = text.replace('vertex 1', 'vertex 3') + '\n' + text.split('\n').at(-1);
  assert.throws(() => importSplats(bytes(truncated).buffer, 'ply', 'truncated',
    { ...options, budget: 1, decimate: true }), /tronqués/);
  const header = bytes(['ply', 'format binary_big_endian 1.0', 'element vertex 1',
    'property float x', 'property float y', 'property float z',
    'property uchar red', 'property uchar green', 'property uchar blue', 'end_header', ''].join('\n'));
  const file = new Uint8Array(header.length + 15);
  file.set(header);
  new DataView(file.buffer).setFloat32(header.length, 7, false);
  file.set([255, 0, 51], header.length + 12);
  const b = importSplats(file.buffer, 'ply', 'be', options);
  assert.deepEqual(b.position, [7, 0, 0]);
  close(b.asset.data[14], 0.2);
});

test('scan budget rejects, or evenly samples and fits to 2.4 metres', () => {
  const buffer = encodeSplats(chunk(10), 'splat');
  const read = opts => importSplats(buffer, 'splat', 'scan', { ...options, ...opts });
  assert.throws(() => read({ budget: 0 }), /épuisé/);
  assert.throws(() => read({ budget: 2 }), /réduction/);
  const { asset, position } = read({ budget: 2, decimate: true, fit: true });
  assert.equal(asset.sourceCount, 10);
  assert.equal(asset.data.length, 2 * SPLAT_STRIDE);
  assert.deepEqual(position, [0, 0, 0]);
  close(asset.data[0], -1.2);
  close(asset.data[SPLAT_STRIDE], 1.2);
  close(asset.data[5], 0.25 * 2.4 / 5);
});

test('truncation, invalid floats, empty input and zero quaternions fail before import', () => {
  for (const fmt of ['ply', 'splat']) {
    const buffer = encodeSplats(chunk(), fmt);
    assert.throws(() => importSplats(buffer.slice(0, -1), fmt, 'bad', options));
  }
  const buffer = encodeSplats(chunk(), 'splat');
  new Uint8Array(buffer, 28).fill(128);
  assert.throws(() => importSplats(buffer, 'splat', 'bad', options), /quaternion/);
  new DataView(buffer).setFloat32(0, NaN, true);
  assert.throws(() => importSplats(buffer, 'splat', 'bad', options), /Position/);
  assert.throws(() => encodeSplats(chunk(0), 'ply'), /Aucun/);
});

// Construct an external-style floor independently from the exporter. Horizontal
// ellipses cover the XZ plane, with a single translucent point high above it.
function floorScan() {
  const side = 41;
  const buf = new ArrayBuffer((side * side + 1) * 32);
  for (let i = 0; i <= side * side; i++) {
    const ghost = i === side * side;
    const x = (i % side - 20) / 10, z = (Math.floor(i / side) - 20) / 10;
    new Float32Array(buf, i * 32, 6).set([x, ghost ? 2 : 0, z, 0.08, 0.08, 0.01]);
    new Uint8Array(buf, i * 32 + 24, 8).set([210, 180, 140, ghost ? 89 : 255, 219, 219, 128, 128]);
  }
  return importSplats(buf, 'splat', 'floor.splat', options);
}

test('32³ collision field ignores translucent points and stays bounded outside the grid', () => {
  const { asset, position } = floorScan();
  assert.equal(asset.grid.distances.length, 32 ** 3);
  assert.ok(asset.grid.distances.some(n => n < 0));
  assert.ok(Math.abs(sampleGrid(asset.grid, 0, -position[1], 0)) < asset.grid.cell * 1.1);
  assert.ok(sampleGrid(asset.grid, 0, 2 - position[1], 0) > 1.5);
  assert.ok(sampleGrid(asset.grid, 30, -position[1], 0) > 20);
  const clear = importSplats(encodeSplats(chunk(1, 0.35), 'ply'), 'ply', 'haze', options);
  assert.equal(clear.asset.grid, null);
  assert.equal(sampleGrid(null, 0, 0, 0), Infinity);
});

test('the Puppet can land, walk, jump and land again on a rotated and scaled scan', () => {
  const { asset, position } = floorScan();
  const assembly = new AssemblySystem();
  assembly.setScans([asset]);
  const floor = clone(asset.id);
  floor.position[1] += position[1] * floor.scale;
  assembly.addClones([floor]);
  const puppet = new PuppetController(), camera = new PerspectiveCamera();
  const dist = (x, y, z) => assembly.evaluateClonesDistance(x, y, z);
  const advance = ticks => { for (let i = 0; i < ticks; i++) puppet.update(1/60, dist, camera); };
  puppet.setSpawnPoint(3, 1.75, -1);
  puppet.enterPossession(camera);
  advance(60);
  assert.ok(puppet.isGrounded);
  close(puppet.position.y, 1, 0.25);
  const landed = puppet.position.clone();
  puppet.handleKeyDown({ code: 'ArrowUp' });
  advance(12);
  puppet.handleKeyUp({ code: 'ArrowUp' });
  assert.ok(puppet.isGrounded && landed.distanceTo(puppet.position) > 0.2);
  puppet.handleKeyDown({ code: 'Space', preventDefault() {} });
  advance(12);
  assert.ok(!puppet.isGrounded && puppet.position.y > landed.y + 0.45);
  advance(80);
  assert.ok(puppet.isGrounded);
  close(puppet.position.y, landed.y, 0.01);
});

test('scan clones share a source and export world transforms without the selection highlight', () => {
  const { asset } = importSplats(encodeSplats(chunk(3), 'ply'), 'ply', 'test', options);
  const assembly = new AssemblySystem();
  assembly.setScans([asset]);
  assembly.addClones([clone(asset.id), { ...clone(asset.id), id: 'c2', position: [0, 0, 0] }]);
  const output = new Float32Array(SPLAT_STRIDE * 6);
  assert.equal(assembly.splatCost(asset.id), 3);
  assert.equal(assembly.writeCloneSplatsToBuffer(output, 0, 6, null, false, false), 6);
  close(output[0], 3);
  close(output[2], -2.5);
  close(output[5], 0.375);
  close(output[3 * SPLAT_STRIDE + 16], 0);
  assert.equal(assembly.getUniqueBlueprintCountUsed(), 1);
});

test('only the live reflective copy carries intensity and it preserves the animation ID', () => {
  const { asset } = importSplats(encodeSplats(chunk(3), 'ply'), 'ply', 'test', options);
  asset.data[Field.effect] = 5;
  const assembly = new AssemblySystem();
  assembly.setScans([asset]);
  assembly.addClones([clone(asset.id), { ...clone(asset.id), id: 'second' }]);
  const live = new Float32Array(6 * SPLAT_STRIDE);
  const pack = count => {
    const kept = [];
    assembly.writeCloneSplatsToBuffer(live, 0, 6, null, false, false,
      { count, keep(start, size) { kept.push([start, size]); } });
    return kept;
  };
  pack(0);
  const original = live.slice();
  const second = assembly.getClones()[1];
  second.reflections = true;
  assert.deepEqual(pack(6), [[0, 3]]);
  for (let i = 0; i < 6; i++) {
    const p = i * SPLAT_STRIDE + Field.opacity;
    assert.equal(live[p], original[p] * (i < 3 ? 1 : -1));
  }
  second.reflectionIntensity = .37;
  assert.deepEqual(pack(6), [[0, 3]]);
  for (let i = 0; i < 6; i++) {
    const p = i * SPLAT_STRIDE + Field.effect;
    assert.equal(Math.round(live[p]), original[p]);
    close(4 * (live[p] - original[p]), i < 3 ? 0 : .37);
  }
  const exported = new Float32Array(live.length);
  assembly.writeCloneSplatsToBuffer(exported, 0, 6, null, false, false);
  assert.deepEqual(exported, original);
  second.reflections = false;
  assert.deepEqual(pack(6), [[0, 3]]);
  assert.deepEqual(live, original);
  second.reflections = true;
  second.reflectionIntensity = 0;
  assert.deepEqual(pack(6), [[0, 3], [3, 3]]);
  assert.deepEqual(live, original);
});

test('scan export scales positions and both tangents along local axes before rotation', () => {
  const { asset } = importSplats(encodeSplats(chunk(3), 'ply'), 'ply', 'test', options);
  const assembly = new AssemblySystem();
  const pose = { ...clone(asset.id), rotationX: -.44, rotationZ: .73, scaleX: 2, scaleY: .5, scaleZ: 1.33 };
  assembly.setScans([asset]);
  assembly.addClones([pose]);
  const output = new Float32Array(SPLAT_STRIDE * 3);
  assert.equal(assembly.writeCloneSplatsToBuffer(output, 0, 3, null, false, false), 3);
  for (let i = 0; i < 3; i++) for (const offset of [0, 4, 8]) {
    const start = i * SPLAT_STRIDE + offset;
    const v = new Vector3().fromArray(asset.data, start).multiplyScalar(pose.scale)
      .multiply(new Vector3(pose.scaleX, pose.scaleY, pose.scaleZ))
      .applyAxisAngle(new Vector3(0, 0, 1), pose.rotationZ)
      .applyAxisAngle(new Vector3(1, 0, 0), pose.rotationX)
      .applyAxisAngle(new Vector3(0, 1, 0), -pose.rotationY);
    if (offset === 0) v.add(new Vector3(...pose.position));
    v.toArray().forEach((value, axis) => close(output[start + axis], value));
  }
});

test('v4 stores one copy per scan, rebuilds collisions and preserves the graph and remix ancestry', () => {
  const { asset } = floorScan();
  const parent = newGenealogy(['original'], 'Camille');
  parent.elements = [asset.id];
  const child = remix(parent);
  assert.deepEqual(child.ancestors, ['original', parent.id]);
  assert.notEqual(child.id, parent.id);
  const doc = { ...workbench, version: 4, genealogy: child, scans: [asset],
    clones: [...workbench.clones, clone(asset.id), { ...clone(asset.id), id: 'c2' }] };
  const json = serializeScene(doc);
  assert.equal(JSON.parse(json).scans.length, 1);
  assert.ok(!json.includes('distances'));
  const result = parseScene(json);
  assert.deepEqual(result.genealogy, child);
  assert.equal(result.id, child.id);
  assert.deepEqual(result.scans[0].data, asset.data);
  assert.deepEqual(result.scans[0].grid, asset.grid);
  assert.deepEqual(result.logic, doc.logic);
  assert.deepEqual(result.clones, doc.clones);
});

test('the catalog keeps the pyramid first and the blank studio last', () => {
  assert.deepEqual(SCENE_PRESETS.map(s => s.id), ['pyramide-du-soleil', 'foret-des-veilleuses', 'pyramide-au-couchant', 'grand-hublot', 'moulin-des-nuages', 'scene-vierge']);
});

test('legacy JSON migrates without inventing modern capabilities, invalid objects and broken links are rejected', () => {
  for (const preset of SCENE_PRESETS) {
    if (requiredCapabilities(preset).length) {
      assert.throws(() => parseScene(JSON.stringify({ ...preset, version: 3 })), /capacités/);
      continue;
    }
    const original = { ...preset, version: 3, logic: undefined, name: undefined };
    const migrated = parseScene(JSON.stringify(original));
    assert.equal(migrated.version, 4);
    assert.deepEqual(migrated.logic, { gadgets: [], wires: [] });
    assert.deepEqual(migrated.scans, []);
    assert.deepEqual(migrated.clones, preset.clones ?? []);
  }
  const scene = structuredClone({ ...workbench, version: 4 });
  const read = props => parseScene(JSON.stringify({ ...scene, ...props }));
  assert.deepEqual(read({}).logic, scene.logic);
  assert.throws(() => read({ version: 9 }), /version/);
  assert.throws(() => read({ clones: [clone('scan-missing')] }), /clone/);
  assert.throws(() => read({ clones: [{ ...clone('studio-floor'), reflections: 'false' }] }), /clone/);
  for (const reflectionIntensity of [-.01, 1.01, '0.5', null]) {
    assert.throws(() => read({ clones: [{ ...clone('studio-floor'), reflectionIntensity }] }), /clone/);
  }
  assert.throws(() => read({ scans: [{}] }), /scan/);
  scene.logic.wires[0].to = 'unknown';
  assert.throws(() => read({}), /fil/);
});

test('scene validation catches malformed nested entries before decoding any scan', () => {
  const base = { ...workbench, version: 4 };
  const read = fields => parseScene(JSON.stringify({ ...base, ...fields }));
  const broken = { id: 'scan-bad', name: 'broken', sourceCount: 1, encoding: 'splatshaper-f32-v1', data: '%' };
  assert.throws(() => read({ scans: [broken] }), /encodage du scan/);
  assert.throws(() => read({ scans: [broken, broken] }), /scan en double/);
  assert.throws(() => read({ scans: [broken], clones: [clone('scan-unknown')] }), /clone/);
  assert.throws(() => read({ logic: { gadgets: [null], wires: [] } }), /graphe/);
  assert.throws(() => read({ paintStrokes: [{ ...base.paintStrokes[0], samples: [null] }] }), /ruban/);
  assert.throws(() => read({ sculptEdits: [{ ...base.sculptEdits[0], scale: [1e6, 1, 1] }] }), /volume SDF/);
});

test('an early v4 project gains a stable ID and saves only the requested slice of a scan buffer', () => {
  const early = parseScene(JSON.stringify({ ...workbench, version: 4 }));
  const input = chunk(3);
  const data = input.data.subarray(SPLAT_STRIDE, 2 * SPLAT_STRIDE);
  early.scans = [{ id: 'scan-slice', name: 'slice', sourceCount: 3, data }];
  const saved = serializeScene(early);
  const restored = parseScene(saved);
  assert.equal(restored.id, early.genealogy.id);
  assert.deepEqual(restored.scans[0].data, data);
  assert.equal(serializeScene(restored), saved);
});

test('scan codecs produce identical multi-chunk JSON and restore the exact typed array slice', () => {
  const input = chunk(1027);
  const data = input.data.subarray(SPLAT_STRIDE, 1026 * SPLAT_STRIDE);
  const scene = parseScene(JSON.stringify({ ...workbench, version: 4 }));
  scene.scans = [{ id: 'scan-multi', name: 'multi', sourceCount: input.count, data }];
  const encode = Object.getOwnPropertyDescriptor(Uint8Array.prototype, 'toBase64');
  const decode = Object.getOwnPropertyDescriptor(Uint8Array, 'fromBase64');
  try {
    delete Uint8Array.prototype.toBase64;
    delete Uint8Array.fromBase64;
    const saved = serializeScene(scene);
    assert.deepEqual(parseScene(saved).scans[0].data, data);
    let calls = 0;
    Uint8Array.prototype.toBase64 = function () {
      calls++;
      return Buffer.from(this.buffer, this.byteOffset, this.byteLength).toString('base64');
    };
    Uint8Array.fromBase64 = text => {
      calls++;
      return Uint8Array.from(Buffer.from(text, 'base64'));
    };
    assert.equal(serializeScene(scene), saved);
    assert.deepEqual(parseScene(saved).scans[0].data, data);
    assert.equal(calls, 2);
  } finally {
    delete Uint8Array.prototype.toBase64;
    delete Uint8Array.fromBase64;
    if (encode) Object.defineProperty(Uint8Array.prototype, 'toBase64', encode);
    if (decode) Object.defineProperty(Uint8Array, 'fromBase64', decode);
  }
});

test('retained clone data tracks selection, moved poses, tint, preview and animation', () => {
  const { asset } = importSplats(encodeSplats(chunk(3), 'ply'), 'ply', 'sample', options);
  const assembly = new AssemblySystem();
  assembly.setScans([asset]);
  assembly.addClones([clone(asset.id), { ...clone(asset.id), id: 'second', position: [0, 0, 0] }]);
  const output = new Float32Array(9 * SPLAT_STRIDE);
  const check = (retained, preview = null) => {
    const n = assembly.writeCloneSplatsToBuffer(output, 0, 9, preview, false, true, { count: retained, keep() {} });
    const fresh = new Float32Array(9 * SPLAT_STRIDE);
    assert.equal(assembly.writeCloneSplatsToBuffer(fresh, 0, 9, preview), n);
    assert.deepEqual(output.subarray(0, n * SPLAT_STRIDE), fresh.subarray(0, n * SPLAT_STRIDE));
  };
  check(0);
  const [first, second] = assembly.getClones();
  first.position[0]++;
  check(6);
  second.tintHex = '#c04010';
  second.tintAmount = 0.6;
  check(6, [clone(asset.id)]);
  assembly.selectedCloneId = first.id;
  first.rotationY += 0.5;
  first.scale *= 2;
  check(6);
  first.rotationX = .65;
  check(6);
  first.rotationZ = -.25;
  check(6);
  first.scaleX = 1.4;
  check(6);
  first.scaleZ = .75;
  check(6);
  first.scaleY = 2.3;
  check(6);
  assembly.setMotionTargets(new Map([[first.id, { ...first, scale: 3 }]]));
  assembly.writeCloneSplatsToBuffer(output, 0, 6, null, true, false);
  assembly.setMotionTargets();
  check(6);
});
