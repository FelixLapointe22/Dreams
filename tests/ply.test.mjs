import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { inspectScan } from '../src/io/splatReader.ts';
import { importSplats } from '../src/io/splatImporter.ts';
import { scanResolution } from '../src/io/scanResolution.ts';
import { SCENE_PRESETS } from '../src/editor/presets.ts';
import { parseScene, serializeScene } from '../src/io/sceneFile.ts';
import { Field, SPLAT_STRIDE, SURFACE_PROFILE, vectorLength } from '../src/splats/layout.ts';
import { SplatAtlas } from '../src/splats/splatAtlas.ts';

const options = { fit: false, decimate: true, budget: 450_000 };
const bytes = s => new TextEncoder().encode(s);
const close = (x, y, e = 1e-6) => assert.ok(Math.abs(x - y) <= e, x + ' ≠ ' + y);
const xyz = ['property float x', 'property float y', 'property float z'];
function ascii(vertices, faces = [], fields = []) {
  return bytes(['ply', 'format ascii 1.0', 'element vertex ' + vertices.length,
    ...xyz, ...fields.map(k => 'property ' + k),
    'element face ' + faces.length, 'property list uchar int vertex_indices',
    'end_header', ...vertices, ...faces].join('\r\n')).buffer;
}
const read = (buffer, samples, fit = false) =>
  importSplats(buffer, 'ply', 'forme.ply', { ...options, samples, fit });
const triangle = ['0 0 0', '2 0 0', '0 2 0'];

test('resolution uses scene space, lets faces gain detail and keeps native points finite', () => {
  assert.deepEqual(scanResolution(3, true, options), { light: 50000, balanced: 150000, max: 450000, count: 150000 });
  assert.deepEqual(scanResolution(45, false, options), { light: 9, balanced: 23, max: 45, count: 45 });
  assert.equal(scanResolution(10, true, { ...options, budget: 1 }).count, 1);
  assert.equal(scanResolution(8, true, { ...options, budget: 1e7 }).max, 1e7);
  assert.equal(scanResolution(8, true, { ...options, budget: Infinity, samples: 1_230_091 }).count, 1_230_091);
  assert.equal(scanResolution(1_234_567, false, { ...options, budget: Infinity }).count, 1_234_567);
  assert.equal(scanResolution(10, false, { ...options, budget: 3 }).count, 3);
  for (const n of [-1, NaN, 2.1, 0, 450001, Infinity]) {
    assert.throws(() => read(ascii(triangle, ['3 0 1 2']), n), /Résolution/);
  }
  assert.throws(() => read(ascii(triangle), 4), /Résolution/);
});

test('unequal faces use area, interpolate colors on the interior and ignore unreferenced vertices', async () => {
  const file = ascii(['0 0 2 255 0 0', '2 0 2 0 255 0', '0 2 2 0 0 255',
    '3 0 2 128 128 128', '4 0 2 128 128 128', '3 1 2 128 128 128', '100 90 80 0 0 0'],
    ['3 0 1 2', '3 3 4 5'], ['uchar red', 'uchar green', 'uchar blue']);
  assert.deepEqual(await inspectScan(new File([file], 'forme.ply'), 'ply'), { kind: 'mesh', count: 7, faces: 2 });
  const { asset, position } = read(file, 2500);
  assert.deepEqual(position, [2, 1, 2]);
  assert.equal(asset.sourceCount, 7);
  assert.equal(asset.sourceFaces, 2);
  const { data } = asset;
  assert.equal(data.length, 2500 * SPLAT_STRIDE);
  assert.ok(asset.grid);
  assert.deepEqual(data, read(file, 2500).asset.data);
  let left = 0;
  for (let p = 0; p < data.length; p += SPLAT_STRIDE) {
    const x = data[p] + 2, y = data[p + 1] + 1;
    assert.equal(data[p + Field.profile], SURFACE_PROFILE);
    close(data[p + Field.z], 0);
    assert.equal(data[p + Field.opacity], 1);
    close(data[p + Field.uz], 0);
    close(data[p + Field.vz], 0);
    close(vectorLength(data, p + Field.ux), vectorLength(data, p + Field.vx));
    if (x < 3) {
      left++;
      assert.ok(x >= 0 && y >= 0 && x + y <= 2 + 1e-6);
      close(data[p + Field.red], 1 - (x + y) / 2);
      close(data[p + Field.green], x / 2);
      close(data[p + Field.blue], y / 2);
    } else {
      assert.ok(y >= 0 && x + y <= 4 + 1e-6);
      close(data[p + Field.red], .21586, 1e-5);
    }
  }
  assert.equal(left, 2000);
  const fit = read(file, 100, true);
  assert.deepEqual(fit.position, [0, .6, 0]);
  close(vectorLength(fit.asset.data, Field.ux), vectorLength(data, Field.ux) * 5 * .6);
});

test('a concave polygon preserves the notch and winding in both directions', () => {
  const points = ['1 0 0', '1 2 0', '1 2 1', '1 1 1', '1 1 2', '1 0 2'];
  for (const reversed of [false, true]) {
    const file = ascii(points, [reversed ? '6 5 4 3 2 1 0' : '6 0 1 2 3 4 5']);
    const { data } = read(file, 1227).asset;
    for (let p = 0; p < data.length; p += SPLAT_STRIDE) {
      close(data[p], 0);
      assert.ok(data[p + 1] <= 0 || data[p + 2] <= 0);
      const u = new Vector3().fromArray(data, p + Field.ux);
      const v = new Vector3().fromArray(data, p + Field.vx);
      close(u.cross(v).normalize().x, reversed ? -1 : 1);
    }
  }
});

test('ASCII and binary faces validate connectivity, ignore attributes and accept both byte orders', async () => {
  for (const little of [true, false]) {
    const format = little ? 'binary_little_endian' : 'binary_big_endian';
    const header = bytes(['ply', 'format ' + format + ' 1.0', 'element vertex 3', ...xyz,
      'element face 1', 'property uchar material', 'property list ushort uint vertex_index',
      'property list uchar float texcoord', 'end_header', ''].join('\n'));
    const file = new Uint8Array(header.length + 36 + 1 + 2 + 12 + 1 + 8);
    file.set(header);
    const view = new DataView(file.buffer, header.length);
    view.setFloat32(12, 2, little);
    view.setFloat32(28, 2, little);
    view.setUint8(36, 42);
    view.setUint16(37, 3, little);
    for (let i = 0; i < 3; i++) view.setUint32(39 + i * 4, i, little);
    view.setUint8(51, 2);
    const a = read(file.buffer, 317).asset;
    assert.deepEqual(a.data, read(ascii(triangle, ['3 0 1 2']), 317).asset.data);
    assert.throws(() => read(file.buffer.slice(0, -1), 36), /tronquées/);
    assert.throws(() => read(file.buffer.slice(0, -11), 36), /tronqués/);
    view.setUint32(47, 3, little);
    assert.throws(() => read(file.buffer, 8), /hors limites/);
  }
  for (const face of ['3 0 -1 2', '3 0 1 1.2', '2 0 1', '3 0 1 3', '3 0 1', '4 0 1 2 1', '3 0 1 0']) {
    assert.throws(() => read(ascii(triangle, [face]), 50), /invalide|hors limites|tronqués|aucune surface/);
  }
  const unknown = new TextDecoder().decode(ascii(triangle, ['3 0 1 2'])).replace('vertex_indices', 'unknown');
  await assert.rejects(inspectScan(new File([unknown], 'test.ply'), 'ply'), /Indices/);
  const compressed = unknown.replace('element vertex 3', 'element chunk 1\nelement vertex 3');
  await assert.rejects(inspectScan(new File([compressed], 'packed.ply'), 'ply'), /compressé/);
});

test('point clouds adapt radius to local spacing, respect input normals and never invent faces', async () => {
  const file = ascii([0, .1, .2, 3, 3.7, 4.4].map(x => x + ' 0 0 0 1 0 0.5'),
    [], ['float nx', 'float ny', 'float nz', 'float alpha']);
  assert.deepEqual(await inspectScan(new File([file], 'nuage.ply'), 'ply'), { kind: 'points', count: 6, faces: 0 });
  const { data, sourceFaces } = read(file).asset;
  assert.equal(sourceFaces, undefined);
  assert.equal(data.length, 6 * SPLAT_STRIDE);
  close(data[Field.opacity], .5);
  close(data[Field.uy], 0);
  close(data[Field.vy], 0);
  assert.ok(vectorLength(data, Field.ux + SPLAT_STRIDE) < vectorLength(data, Field.ux + 4 * SPLAT_STRIDE));
  const plain = read(ascii(triangle)).asset.data;
  assert.equal(plain[Field.thickness], 1);
  assert.ok(plain[Field.red] > 0);
  const bad = ascii(['0 1 2 NaN 1 0'], [], ['float nx', 'float ny', 'float nz']);
  assert.throws(() => read(bad), /Normale/);
});

test('a dense mesh preview shares storage, round-trips in JSON and keeps its source metadata', () => {
  const { asset } = read(ascii(triangle, ['3 0 1 2']), 777);
  const atlas = new SplatAtlas(777, asset.data.buffer);
  assert.equal(atlas.data.buffer, asset.data.buffer);
  assert.ok(atlas.data.length > asset.data.length);
  atlas.dispose();
  const scene = parseScene(JSON.stringify({ ...SCENE_PRESETS[0], version: 4 }));
  scene.scans = [asset];
  const stored = JSON.parse(serializeScene(scene));
  assert.equal(Buffer.from(stored.scans[0].data, 'base64').length, 777 * SPLAT_STRIDE * 4);
  assert.deepEqual(parseScene(JSON.stringify(stored)).scans[0], asset);
  stored.scans[0].sourceFaces = -2;
  assert.throws(() => parseScene(JSON.stringify(stored)), /nombre de faces/);
  delete stored.scans[0].sourceFaces;
  assert.throws(() => parseScene(JSON.stringify(stored)), /nombre de splats/);
});
test('point-only scans infer sloped planes, reject lines and keep authored normals', () => {
  const plane = [];
  for (let x = -8; x <= 8; x++) for (let y = -8; y <= 8; y++) plane.push([x, y, .4 * x + .3 * y].join(' '));
  const centre = Math.floor(plane.length / 2) * SPLAT_STRIDE;
  const normal = data => {
    const u = new Vector3().fromArray(data, centre + Field.ux);
    const v = new Vector3().fromArray(data, centre + Field.vx);
    return u.cross(v).normalize();
  };
  const a = read(ascii(plane)).asset.data;
  assert.ok(a[centre + Field.thickness] < 1);
  close(Math.abs(normal(a).dot(new Vector3(-.4, -.3, 1).normalize())), 1);
  const b = read(ascii(plane.map(v => v + ' 1 0 0'), [], ['float nx', 'float ny', 'float nz'])).asset.data;
  close(normal(b).x, 1);
  const line = read(ascii(plane.map((_, i) => i + ' 0 0'))).asset.data;
  assert.equal(line[centre + Field.thickness], 1);
});

test('reducing a regular XYZ grid avoids periodically removing whole columns', () => {
  const file = ascii(Array.from({ length: 1024 }, (_, i) => [i % 32, i >> 5, 0].join(' ')));
  const { asset, position } = read(file, 256);
  const columns = new Set();
  const samples = new Set();
  for (let i = 0; i < asset.data.length; i += SPLAT_STRIDE) {
    columns.add(asset.data[i] + position[0]);
    samples.add([asset.data[i], asset.data[i + 1]].join());
  }
  assert.equal(columns.size, 32);
  assert.equal(samples.size, 256);
  assert.deepEqual(read(file, 256).asset.data, asset.data);
});
