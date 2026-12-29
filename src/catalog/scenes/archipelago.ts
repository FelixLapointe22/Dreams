import type { PlacedCloneInstance, ScenePreset } from '../../types.ts';
import { archInlay, meadow, skyTrail } from '../landscape.ts';
import { scenePrimitive } from '../primitives.ts';

const ARCHIPEL_CLONES: PlacedCloneInstance[] = [
  {
    id: 'arch-start-gate',
    blueprintId: 'ancient-arch',
    position: [0, 0.55, -0.9],
    rotationY: 0,
    scale: 1.0,
    tintHex: '#e2a857',
    tintAmount: 0.0,
  },
  {
    id: 'sky-step-1',
    blueprintId: 'floating-pad',
    position: [0, 0.95, -2.55],
    rotationY: 0.3,
    scale: 0.95,
    tintHex: '#4f9d59',
    tintAmount: 0.0,
  },
  {
    id: 'sky-step-2',
    blueprintId: 'floating-pad',
    position: [1.35, 1.52, -3.85],
    rotationY: 0.9,
    scale: 0.9,
    tintHex: '#388e84',
    tintAmount: 0.22,
  },
  {
    id: 'sky-step-3',
    blueprintId: 'floating-pad',
    position: [0.25, 2.15, -5.15],
    rotationY: 1.4,
    scale: 0.95,
    tintHex: '#4a86b8',
    tintAmount: 0.25,
  },
  {
    id: 'sky-step-4',
    blueprintId: 'floating-pad',
    position: [-1.35, 2.75, -5.85],
    rotationY: 2.1,
    scale: 1.18,
    tintHex: '#e2a857',
    tintAmount: 0.25,
  },
  {
    id: 'sky-summit-beacon',
    blueprintId: 'crystal-lantern',
    position: [-1.35, 2.9, -5.85],
    rotationY: 0,
    scale: 1.1,
    tintHex: '#e2a857',
    tintAmount: 0.45,
  },
  {
    id: 'sky-bush-1',
    blueprintId: 'wind-bush',
    position: [-1.35, 0.56, 0.3],
    rotationY: 0.4,
    scale: 0.9,
    tintHex: '#4f9d59',
    tintAmount: 0.0,
  },
  {
    id: 'sky-pillar-1',
    blueprintId: 'stone-pillar',
    position: [1.56, 0.48, -0.1],
    rotationY: 0.2,
    scale: 0.88,
    tintHex: '#533957',
    tintAmount: 0.74,
  },
];

export const ARCHIPELAGO: ScenePreset = {
  id: 'archipel-celeste',
  name: 'Archipel céleste',
  description: 'Franchissez l’arche et sautez de dalle en dalle pour atteindre le cristal.',
  sculptureDetail: 1.05,
  spawnPoint: [0, 0.64, 0.85],
  atmosphere: {
    theme: 'dawn',
    sunAzimuth: 52,
    sunElevation: 38,
    sunIntensity: 1.18,
    fogDensity: 0.22,
    windStrength: 0.95,
  },
  sculptEdits: [
    scenePrimitive('hub-island', 'cylinder', 'add', [0, 0.2, 0], [2.1, 0.36, 2.1], [0.21, 0.36, 0.11], {
      blend: 0.22,
      profile: 0,
      waxMetal: -0.2,
    }),
    scenePrimitive('hub-root', 'capsule', 'add', [0, -0.65, 0], [1.1, 0.95, 1.1], [0.08, 0.045, 0.13], {
      blend: 0.48,
      profile: 0,
    }),
  ],
  paintStrokes: [
    ...meadow(1.82, 0.53, ['#ff8545', '#ffac42', '#ffcf55', '#ffffd5']),
    ...archInlay([0, 1.5, -0.9], 0.95, 0, '#ffdc67'),
    skyTrail(ARCHIPEL_CLONES.filter(c => c.blueprintId === 'floating-pad').map(c => c.position)),
  ],
  clones: ARCHIPEL_CLONES,
};
