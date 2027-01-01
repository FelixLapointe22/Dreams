// Freeze the same editor, styles, workers and lazy modules into the app.
// A prepared Xcode project can be built on a Mac without installing Node.
import { copyFile, readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'vite';
import { BLANK_STUDIO, SCENE_PRESETS } from '../src/editor/presets.ts';

const outDir = resolve('ios/SplatShaper/StudioWeb');
await build({ build: { target: 'safari17', outDir, copyPublicDir: false } });
const assets = await readdir(resolve(outDir, 'assets'));
const page = await readFile(resolve(outDir, 'index.html'), 'utf8');
for (const [, file] of page.matchAll(/(?:href|src)="\/assets\/([^"]+)"/g)) {
  if (!assets.includes(file)) throw new Error('Ressource absente du paquet iPad — ' + file);
}
for (const prefix of ['index-', 'projectionWorker-', 'objectWorker-', 'bounceWorker-', 'fileWorker-', 'logicPanel-', 'wireRenderer-']) {
  if (!assets.some(file => file.startsWith(prefix) && file.endsWith('.js'))) {
    throw new Error('Module absent du paquet iPad — ' + prefix);
  }
}
for (const scene of SCENE_PRESETS) {
  if (scene !== BLANK_STUDIO && !assets.some(file => file.startsWith(scene.id + '-') && file.endsWith('.webp'))) {
    throw new Error('Aperçu absent du paquet iPad — ' + scene.name);
  }
}
await copyFile('node_modules/three/LICENSE', resolve(outDir, 'three-LICENSE.txt'));
console.log('Studio prêt dans ' + outDir);
