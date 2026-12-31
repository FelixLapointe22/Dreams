import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { BLANK_STUDIO, SCENE_PRESETS } from '../src/editor/presets.ts';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { parseScene, serializeScene } from '../src/io/sceneFile.ts';

if (!process.argv[2]) throw new Error('Utilisation : npm run scenes:ipad -- <dossier de sortie> [identifiant]');
const id = process.argv[3];
const demos = SCENE_PRESETS.filter(s => s !== BLANK_STUDIO && (!id || s.id === id));
if (!demos.length) throw new Error('Démo inconnue — ' + id);
const target = resolve(process.argv[2]);
await mkdir(target, { recursive: true });

for (const demo of demos) {
  const project = new SceneProject();
  project.load(demo);
  const document = project.document({ graph: demo.logic, selectedId: null });
  const json = serializeScene(document);
  parseScene(json);
  const path = join(target, demo.name + '.json');
  await writeFile(path, json, { flag: 'wx' });
  console.log(path, Math.round(Buffer.byteLength(json) / 1024), 'Kio');
}
