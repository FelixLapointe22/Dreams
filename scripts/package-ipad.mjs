// Ship a ready-to-open project, without local Xcode state, provisioning profiles,
// DerivedData, or a dependency on a Node installation on the receiving Mac.
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';

const project = 'SplatShaper.xcodeproj';
const definition = project + '/project.pbxproj';
const pbx = await readFile(join('ios', definition), 'utf8');
// A developer can select a team in this checkout. The recipient selects their own.
const portableProject = pbx.replace(/^[ \t]*(?:DEVELOPMENT_TEAM|DevelopmentTeam) = [^;\n]*;[ \t]*\r?\n/gm, '');
const version = pbx.match(/MARKETING_VERSION = ([\d.]+);/)?.[1];
if (!version) throw new Error('Version du projet Xcode introuvable.');
const name = 'SplatShaper-iPad-' + version;
const output = resolve('ios/build');
await mkdir(output, { recursive: true });
const temp = await mkdtemp(join(output, '.package-'));
try {
  const files = [definition, 'Signing.xcconfig', project + '/xcshareddata/xcschemes/SplatShaper.xcscheme',
    'SplatShaper/Info.plist'];
  for (const file of await readdir('ios/SplatShaper', { recursive: true, withFileTypes: true })) {
    if (!file.isFile() || file.name.startsWith('.')) continue;
    const path = relative('ios', join(file.parentPath, file.name));
    if (path.endsWith('.swift') || path.startsWith('SplatShaper/Assets.xcassets/') ||
        path.startsWith('SplatShaper/StudioWeb/')) files.push(path);
  }
  for (const file of files) {
    const destination = join(temp, name, file);
    await mkdir(dirname(destination), { recursive: true });
    if (file === definition) await writeFile(destination, portableProject);
    else await copyFile(join('ios', file), destination);
  }
  const archive = name + '.zip';
  execFileSync('zip', ['-q', '-X', '-r', archive, name], { cwd: temp });
  execFileSync('unzip', ['-tq', archive], { cwd: temp });
  await rename(join(temp, archive), join(output, archive));
  console.log('Projet Xcode autonome · ' + join(output, archive));
} finally {
  await rm(temp, { recursive: true, force: true });
}
