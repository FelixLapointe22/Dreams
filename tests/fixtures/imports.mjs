import { importSplats } from '../../src/io/splatImporter.ts';
import { workbench } from './workbench.mjs';

// Exercise indexed OBJ and unindexed STL parsing with over a thousand
// triangles each. Generate the surfaces here to keep test data out of the app.
function grid(format, n = 24) {
  const obj = format === 'obj';
  const vertices = [], lines = obj ? [] : ['solid grid'];
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const x = 2 * i / n - 1, y = 2 * j / n;
      const z = obj ? .2 * Math.cos(x * Math.PI) * Math.sin(y * Math.PI) : 0;
      const point = [x, y, z].join(' ');
      vertices.push(point);
      if (obj) lines.push('v ' + point);
    }
  }
  function triangle(a, b, c) {
    if (obj) lines.push('f ' + [a + 1, b + 1, c + 1].join(' '));
    else lines.push('facet normal 0 0 1', 'outer loop', ...[a, b, c].map(i => 'vertex ' + vertices[i]), 'endloop', 'endfacet');
  }
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i, b = a + n + 1;
      triangle(a, a + 1, b);
      triangle(b, a + 1, b + 1);
    }
  }
  if (!obj) lines.push('endsolid grid');
  return lines;
}

export function meshFile(name) {
  const ply = ['ply', 'format ascii 1.0', 'element vertex 4', 'property float x', 'property float y',
    'property float z', 'element face 2', 'property list uchar int vertex_indices', 'end_header',
    '-4 0 -4', '-4 0 4', '4 0 4', '4 0 -4', '3 0 1 2', '3 0 2 3'];
  const format = name.split('.').at(-1);
  const data = format === 'ply' ? ply : grid(format);
  return { name, mimeType: 'application/octet-stream', buffer: Buffer.from(data.join('\n') + '\n') };
}

function gaussian(count) {
  const data = Buffer.alloc(count * 32);
  for (let i = 0; i < count; i++) {
    const p = 32 * i;
    data.writeFloatLE((i % 400) / 200 - 1, p);
    data.writeFloatLE(Math.floor(i / 400) / 200, p + 4);
    for (const j of [12, 16, 20]) data.writeFloatLE(.009, p + j);
    data.writeUInt32LE(0xff80a0de, p + 24);
    data.writeUInt32LE(0x808080ff, p + 28);
  }
  return data;
}

export async function importedFixture(read = model => importSplats(model.buffer, model.format, model.name,
  { fit: false, decimate: false, budget: Infinity, samples: model.samples })) {
  const importedScans = [], clones = [];
  for (const [format, samples, at] of [
    ['ply', 518000, [0, 0, 0]], ['obj', 286000, [-1.5, 0, -1]], ['stl', 84000, [1.5, 0, -1]],
    ['splat', 112000, [0, 2.5, -2]],
  ]) {
    const name = 'test.' + format;
    const source = format === 'splat' ? gaussian(samples) : meshFile(name).buffer;
    const { asset, position } = await read({ name, format, samples, buffer: Uint8Array.from(source).buffer });
    asset.id = 'scan-' + format;
    importedScans.push(asset);
    clones.push({ id: format, blueprintId: asset.id, position: position.map((v, i) => v + at[i]),
      rotationY: 0, scale: 1, tintHex: '#ffffff', tintAmount: 0 });
  }
  const movers = ['obj', 'splat'].map((cloneId, i) => ({
    ...workbench.logic.gadgets[1], id: 'move-' + i, cloneId, offset: [.25, .5, 0], degrees: 12,
  }));
  return {
    ...workbench, name: 'Imports', sculptEdits: [], paintStrokes: [], clones, importedScans,
    view: { position: [0, 4.7, 10.9], target: [0, 1, 0], far: 160 }, spawnPoint: [0, .15, 2],
    logic: { gadgets: [workbench.logic.gadgets[0], ...movers],
      wires: movers.map(g => ({ ...workbench.logic.wires[0], to: g.id })) },
  };
}
