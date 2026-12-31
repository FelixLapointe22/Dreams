import type { ImportedScan } from '../../io/splatImporter.ts';
import type { ScanFormat } from '../../io/splatReader.ts';
import type { ScanAsset } from '../../io/scanCollision.ts';
import type { LogicGraph } from '../../logic/logicTypes.ts';
import { SPLAT_STRIDE, type PlacedCloneInstance, type ScenePreset } from '../../types.ts';

export interface PortModel {
  id: string;
  name: string;
  url: URL;
  format: ScanFormat;
  samples: number;
}

// These are the actual source files. Only their URLs are loaded by the
// gallery. Each object keeps its pivot in the common Y-up authoring space.
export const PORT_MODELS: readonly PortModel[] = [
  { id: 'phare', name: 'Phare.ply', format: 'ply', samples: 518_000,
    url: new URL('../../assets/airfield/Phare.ply', import.meta.url) },
  { id: 'cumuli', name: 'Cumuli.stl', format: 'stl', samples: 84_000,
    url: new URL('../../assets/airfield/Cumuli.stl', import.meta.url) },
  { id: 'dirigeable', name: 'Dirigeable.obj', format: 'obj', samples: 286_000,
    url: new URL('../../assets/airfield/Dirigeable.obj', import.meta.url) },
  { id: 'biplan', name: 'Biplan.splat', format: 'splat', samples: 112_000,
    url: new URL('../../assets/airfield/Biplan.splat', import.meta.url) },
];

const logic: LogicGraph = {
  gadgets: [
    { id: 'balise', position: [1.47, 2.91, .14], combine: 'overwrite', kind: 'light', type: 'point',
      color: '#ffbd63', enabled: true, intensity: 2.8, range: 2.45, angle: 80, softness: .45,
      pitch: -45, yaw: 0, shadows: false, pattern: 'plain', invert: false },
    { id: 'vent', position: [-2.51, 1.78, -.43], combine: 'overwrite', kind: 'timer', mode: 'pingpong', seconds: 6 },
    { id: 'vol', position: [-1.35, 2.43, -.26], combine: 'overwrite', kind: 'mover',
      cloneId: 'dirigeable', offset: [.26, .26, .24], degrees: -8, continuous: false },
    { id: 'decollage', position: [2.48, 1.09, 2.28], combine: 'overwrite', kind: 'mover',
      cloneId: 'biplan', offset: [-.93, .85, .74], degrees: 12, continuous: false },
  ],
  wires: ['vol', 'decollage'].map(to => ({ from: 'vent', to, output: 'signal', input: 'power', weight: 1 })),
};

export const CLOUD_PORT = {
  id: 'port-des-nuages',
  name: 'Le port des nuages · 1 M',
  description: 'Quatre modèles importés · Phare PLY, dirigeable OBJ, nuages STL et biplan SPLAT. Jouer anime les deux aéronefs.',
  async load(read: (model: PortModel) => Promise<ImportedScan>): Promise<ScenePreset & { importedScans: ScanAsset[] }> {
    const importedScans: ScanAsset[] = [];
    const clones: PlacedCloneInstance[] = [];
    // Limit peak worker memory to a single mesh. The editor is not touched
    // until all four conversions succeed, even if an asset is missing.
    for (const model of PORT_MODELS) {
      const { asset, position } = await read(model);
      if (asset.data.length !== model.samples * SPLAT_STRIDE) throw new Error('Import incomplet de ' + model.name);
      asset.id = `scan-port-${model.id}`;
      importedScans.push(asset);
      clones.push({ id: model.id, position, blueprintId: asset.id, rotationY: 0, scale: 1,
        tintHex: '#fff6e8', tintAmount: model.format === 'stl' ? .52 : 0 });
    }
    return {
      id: this.id, name: this.name, description: this.description, sculptureDetail: 1,
      view: { position: [-.38, 4.73, 10.9], target: [.14, 1.06, .12], far: 160 },
      spawnPoint: [-.88, .29, .69],
      atmosphere: { theme: 'daylight', sunAzimuth: 36, sunElevation: 47, sunIntensity: 1.03,
        ambient: .86, fogDensity: .08, windStrength: .52 },
      sculptEdits: [], paintStrokes: [], clones, importedScans, logic,
    };
  },
};
