import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Color } from 'three';
import { scenePrimitive } from '../src/catalog/primitives.ts';
import { BLANK_STUDIO } from '../src/catalog/scenes/blankStudio.ts';
import { ORB_GARDEN } from '../src/catalog/scenes/orbGarden.ts';
import { WIND_SANCTUARY } from '../src/catalog/scenes/windSanctuary.ts';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { parseScene, serializeScene } from '../src/io/sceneFile.ts';
import { CLOUD_PORT } from '../src/catalog/scenes/cloudPort.ts';
import { importSplats } from '../src/io/splatImporter.ts';
import { TIDAL_CLOCK } from '../src/catalog/scenes/tidalClock.ts';
import { garden } from '../tests/performance/fixtures.mjs';

if (!process.argv[2]) throw new Error('Utilisation : npm run scenes:ipad -- <dossier de sortie>');
const target = resolve(process.argv[2]);
await mkdir(target, { recursive: true });

async function save(name, input) {
  const scene = parseScene(input);
  scene.name = name;
  const json = serializeScene(scene);
  parseScene(json);
  const path = join(target, name + '.json');
  await writeFile(path, json, { flag: 'wx' });
  console.log(path, Math.round(Buffer.byteLength(json) / 1024), 'Kio');
}

const sphere = {
  ...BLANK_STUDIO, clones: [], id: 'sphere-isolee', name: 'Sphère isolée',
  description: 'Tracez une diagonale sur la sphère et poursuivez le geste au-delà de son bord.',
  spawnPoint: [0, 1.5, 0],
  sculptEdits: [scenePrimitive('sphere', 'sphere', 'add', [0, 0, 0], [1.45, 1.45, 1.45],
    [.12, .49, .72], { blend: .05, ruffle: 0 })],
};
// Same order of magnitude as Jardin 495000, this time entirely editable
// sculpture. Include the cost of rebuilding the surface when opening this file.
const pearls = {
  ...BLANK_STUDIO, clones: [], id: 'perles', name: 'Perles',
  description: 'Étude de densité en sculpture volumique.', sculptureDetail: 1.5,
  sculptEdits: Array.from({ length: 224 }, (_, i) => {
    const x = i % 8 - 3.5, y = Math.floor(i / 56) - 1.5, z = Math.floor(i / 8) % 7 - 3;
    const color = new Color().setHSL(.48 + .06 * y + .1 * Math.sin(x + y + z), .67, .54);
    // Calibrated just below 500,000 splats on the 1.5× lattice.
    const radius = (.331 + .04 * Math.sin(1.6 * i)) * 1.01569952;
    return scenePrimitive('perle-' + i, 'sphere', 'add', [.89 * x, .89 * y, .89 * z],
      [radius, radius, radius], color.toArray(), { blend: .02, roughness: .27, ruffle: .01 });
  }),
};
// The built-in version uses 1× like all starting scenes. This file is a
// denser reference for comparing fine edges and picking the ribbon.
const sanctuary = { ...WIND_SANCTUARY, name: 'Le sanctuaire des vents', sculptureDetail: 1.28 };
const port = await CLOUD_PORT.load(async model => {
  const file = new File([await readFile(model.url)], model.name);
  return importSplats(await file.arrayBuffer(), model.format, model.name,
    { budget: Infinity, fit: false, decimate: false, samples: model.samples });
});
for (const preset of [BLANK_STUDIO, sphere, ORB_GARDEN, pearls, sanctuary, TIDAL_CLOCK, port]) {
  const project = new SceneProject();
  project.load(preset);
  if (preset === pearls) {
    let count = 0;
    for (const brick of project.sdf.getBrickChunks()) count += brick.count;
    if (count < 480_000 || count >= 500_000) throw new RangeError('Densité hors cible pour Perles');
    console.log('Perles ·', count, 'splats');
  }
  const graph = preset.logic ?? { gadgets: [], wires: [] };
  await save(preset.name, serializeScene(project.document({ graph, selectedId: null })));
}
for (const count of [100_000, 250_000, 495_000, 500_000]) {
  await save('Jardin ' + count, garden(count).buffer.toString());
}
