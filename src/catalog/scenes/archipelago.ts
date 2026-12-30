import type { PlacedCloneInstance, ScenePreset } from '../../types.ts';
import { skyTrail } from '../landscape.ts';
import { meadow } from '../meadow.ts';
import { scenePrimitive } from '../primitives.ts';
import { festival, mill, millDetails } from '../windmill.ts';

const ARCHIPEL_CLONES: PlacedCloneInstance[] = [
  {
    id: 'arch-start-gate',
    blueprintId: 'ancient-arch', decorated: true,
    position: [0, -0.14, -0.76],
    rotationY: -0.22,
    scale: 1.4,
    tintHex: '#303662',
    tintAmount: 0.56,
  },
  {
    id: 'sky-step-1',
    blueprintId: 'floating-pad', decorated: true,
    position: [0.61, 0.71, -2.85],
    rotationY: 0.3,
    scale: 0.95,
    tintHex: '#4f9d59',
    tintAmount: 0.0,
  },
  {
    id: 'sky-step-2',
    blueprintId: 'floating-pad', decorated: true,
    position: [2.37, 1.25, -4.55],
    rotationY: 0.9,
    scale: 0.9,
    tintHex: '#388e84',
    tintAmount: 0.22,
  },
  {
    id: 'sky-step-3',
    blueprintId: 'floating-pad', decorated: true,
    position: [0.47, 1.79, -6.12],
    rotationY: 1.4,
    scale: 0.95,
    tintHex: '#4a86b8',
    tintAmount: 0.25,
  },
  {
    id: 'sky-step-4',
    blueprintId: 'floating-pad', decorated: true,
    position: [-1.84, 2.28, -6.92],
    rotationY: 2.1,
    scale: 1.18,
    tintHex: '#e2a857',
    tintAmount: 0.25,
  },
  {
    id: 'sky-summit-beacon',
    blueprintId: 'crystal-lantern', decorated: true,
    position: [-1.84, 2.47, -6.92],
    rotationY: 0,
    scale: 1.1,
    tintHex: '#e2a857',
    tintAmount: 0.45,
  },
  {
    id: 'sky-bush-1',
    blueprintId: 'wind-bush',
    position: [-1.09, 0.47, -0.58],
    rotationY: 0.4,
    scale: 0.61,
    tintHex: '#eb6125',
    tintAmount: 0.74,
  },
  {
    id: 'sky-pillar-1',
    blueprintId: 'stone-pillar', decorated: true,
    position: [1.42, 0.46, 0.42],
    rotationY: 0.2,
    scale: 0.56,
    tintHex: '#533957',
    tintAmount: 0.74,
  },
];

const terrain = [
  scenePrimitive('hub-foundation', 'sphere', 'add', [-0.28, -0.33, 0.09], [1.96, 0.76, 1.83],
    [0.097, 0.047, 0.11], { blend: 0.14 }),
  scenePrimitive('mill-ridge', 'sphere', 'add', [-1.76, -0.22, 0.51], [1.21, 0.77, 0.96],
    [0.145, 0.068, 0.12], { blend: 0.22 }),
  scenePrimitive('mill-lawn', 'cylinder', 'add', [-1.91, 0.28, 0.55], [1.16, 0.25, 1.18],
    [0.47, 0.29, 0.035], { blend: 0.102 }),
  scenePrimitive('crag-left', 'box', 'add', [-1.27, -0.79, 0.37], [0.69, 0.95, 0.66],
    [0.062, 0.057, 0.18], { blend: 0.15, quaternion: [0, 0.28, -0.11, 0.95] }),
  scenePrimitive('crag-right', 'box', 'add', [0.72, -0.64, -0.02], [0.61, 0.74, 0.74],
    [0.21, 0.087, 0.155], { blend: 0.14, quaternion: [0.16, -0.35, 0.084, 0.92] }),
  scenePrimitive('hub-island', 'cylinder', 'add', [0, 0.2, 0], [2.1, 0.36, 2.1], [0.21, 0.36, 0.11], {
    blend: 0.22,
    profile: 0,
    waxMetal: -0.2,
  }),
  scenePrimitive('hub-root', 'capsule', 'add', [0, -0.65, 0], [1.23, 1.22, 1.23], [0.08, 0.045, 0.13], {
    blend: 0.21,
    profile: 0,
  }),
];

export const ARCHIPELAGO: ScenePreset = {
  id: 'archipel-celeste',
  name: 'Archipel céleste',
  description: 'Depuis le moulin, franchissez l’arche et sautez de dalle en dalle pour atteindre le cristal.',
  sculptureDetail: 1,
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
    ...terrain,
    ...mill,
  ],
  paintStrokes: [
    ...meadow(terrain, 'summit'),
    ...millDetails(),
    ...festival(),
    skyTrail(ARCHIPEL_CLONES.filter(c => c.blueprintId === 'floating-pad').map(c => c.position)),
  ],
  clones: ARCHIPEL_CLONES,
};
