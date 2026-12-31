import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { PYRAMID } from '../src/catalog/scenes/pyramid.ts';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { parseScene, serializeScene } from '../src/io/sceneFile.ts';

if (!process.argv[2]) throw new Error('Utilisation : npm run scenes:ipad -- <dossier de sortie>');
const target = resolve(process.argv[2]);
await mkdir(target, { recursive: true });

const project = new SceneProject();
project.load(PYRAMID);
const document = project.document({ graph: PYRAMID.logic, selectedId: null });
const json = serializeScene(document);
parseScene(json);
const path = join(target, PYRAMID.name + '.json');
await writeFile(path, json, { flag: 'wx' });
console.log(path, Math.round(Buffer.byteLength(json) / 1024), 'Kio');
