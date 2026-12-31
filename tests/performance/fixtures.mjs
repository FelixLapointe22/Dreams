import { workbench } from '../fixtures/workbench.mjs';
import { SceneProject } from '../../src/editor/sceneProject.ts';
import { serializeScene } from '../../src/io/sceneFile.ts';

// Use real editable objects and fill the remaining slots with a short stroke.
// Loading the document through Files exercises the unmodified production build.
export function densityScene(count) {
  const project = new SceneProject();
  project.load(workbench);
  const { assembly, sdf, paintStrokes } = project;
  let left = count - assembly.totalSplatCost();
  for (const brick of sdf.getBrickChunks()) left -= brick.count;
  for (const stroke of paintStrokes) left -= stroke.samples.length;
  const pad = assembly.getClones().find(c => c.blueprintId === 'floating-pad');
  const cost = assembly.splatCost(pad.blueprintId, pad.decorated);
  if (!cost || left < 0) throw new RangeError('Invalid density target ' + count);
  const copies = Math.floor(left / cost);
  assembly.addClones(Array.from({ length: copies }, (_, i) => ({
    ...pad, id: 'tile-' + i, scale: 0.25, rotationY: 0.36 * (i % 5),
    position: [(i % 20 - 9.5) * 0.41, Math.sin(i * 0.3) * 0.12, 3.2 - Math.floor(i / 20) * 0.39],
  })));
  left -= copies * cost;
  const source = paintStrokes[0];
  if (left) paintStrokes.push({
    ...source, id: 'fill',
    samples: Array.from({ length: left }, (_, i) => ({
      ...source.samples[0], position: [(i % 40) * 0.04, 0.56, Math.floor(i / 40) * 0.04], radius: 0.018,
    })),
  });
  return project.document({ graph: workbench.logic, selectedId: null });
}

export function densityFixture(count) {
  const doc = densityScene(count);
  return { name: 'density.json', mimeType: 'application/json', buffer: Buffer.from(serializeScene(doc)) };
}
