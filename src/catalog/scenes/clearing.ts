import type { PlacedCloneInstance, ScenePreset } from '../../types.ts';
import { offset } from '../marks.ts';
import { meadow } from '../meadow.ts';
import { scenePrimitive } from '../primitives.ts';
import { tree } from '../trees.ts';
import { lanterns, pool, waterfall, waterLilies } from '../waterfall.ts';

const CLAIRIERE_STEPPING_CLONES: PlacedCloneInstance[] = [
  {
    id: 'step-pad-1',
    blueprintId: 'floating-pad', decorated: true,
    position: [2.62, 0.82, 0.53],
    rotationY: 0.2,
    scale: 0.86,
    tintHex: '#d47c4b',
    tintAmount: 0.0,
  },
  {
    id: 'step-pad-2',
    blueprintId: 'floating-pad', decorated: true,
    position: [3.56, 1.42, -1.68],
    rotationY: 0.8,
    scale: 0.84,
    tintHex: '#e2a857',
    tintAmount: 0.14,
  },
  {
    id: 'step-pad-3',
    blueprintId: 'floating-pad', decorated: true,
    position: [1.32, 2.05, -2.68],
    rotationY: 1.5,
    scale: 0.92,
    tintHex: '#388e84',
    tintAmount: 0.2,
  },
  {
    id: 'step-goal-lantern',
    blueprintId: 'crystal-lantern', decorated: true,
    position: [1.32, 2.21, -2.68],
    rotationY: 0,
    scale: 0.85,
    tintHex: '#e2a857',
    tintAmount: 0.35,
  },
];

const terrain = [
  scenePrimitive('island-core', 'sphere', 'add', [0, -0.35, 0], [2.35, 1.05, 2.2], [0.056, 0.045, 0.16], {
    blend: 0.35,
    profile: 0,
    roughness: 0.78,
  }),
  scenePrimitive('island-keel', 'capsule', 'add', [0, -1.05, 0], [1.05, 1.15, 1.05], [0.045, 0.041, 0.11], {
    blend: 0.55,
    profile: 0,
    roughness: 0.85,
  }),
  scenePrimitive('moss-top', 'cylinder', 'add', [0, 0.28, 0], [2.12, 0.34, 1.98], [0.03, 0.29, 0.27], {
    blend: 0.26,
    profile: 0,
    roughness: 0.7,
    waxMetal: -0.2,
  }),
  scenePrimitive('grotto-cut', 'sphere', 'sub', [0.55, -0.22, 1.35], [0.78, 0.68, 0.95], [0.24, 0.26, 0.32], {
    blend: 0.18,
    profile: 0,
  }),
];

export const CLEARING: ScenePreset = {
  id: 'clairiere-hybride',
  name: 'La cascade',
  description: 'Un vieux saule domine la cascade. Rejoignez la lumière sur les hauteurs.',
  sculptureDetail: 1,
  spawnPoint: [-0.25, 0.65, 1.0],
  atmosphere: {
    theme: 'dusk',
    sunAzimuth: 42,
    sunElevation: 34,
    sunIntensity: 1.12,
    fogDensity: 0.25,
    windStrength: 0.9,
  },
  sculptEdits: [
    ...terrain,
    scenePrimitive('pool-ledge', 'sphere', 'add', offset(pool, 0, -0.32, -0.12),
      [0.96, 0.3, 1.06], [0.035, 0.088, 0.16], { blend: 0.08 }),
    scenePrimitive('pool-bed', 'cylinder', 'add', offset(pool, 0, -0.15, 0),
      [0.98, 0.16, 0.95], [0.012, 0.23, 0.34], { blend: 0.04, roughness: 0.2 }),
    scenePrimitive('pool-rock', 'sphere', 'add', offset(pool, 0.62, -0.12, 0.14),
      [0.26, 0.28, 0.28], [0.054, 0.11, 0.19], { blend: 0.08, profile: 1 }),
    scenePrimitive('pool-rocklet', 'sphere', 'add', offset(pool, -0.62, -0.12, -0.18),
      [0.26, 0.34, 0.34], [0.092, 0.17, 0.19], { blend: 0.08, profile: 1 }),
    scenePrimitive('rock-1', 'box', 'add', [-1.28, 0.58, 0.35], [0.44, 0.28, 0.36], [0.48, 0.47, 0.45], {
      quaternion: [0.05, 0.28, -0.04, 0.958],
      blend: 0.1,
      profile: 1,
      ruffle: 0.16,
      roughness: 0.55,
      waxMetal: 0.25,
    }),
    scenePrimitive('rock-2', 'sphere', 'add', [-0.95, 0.52, 0.68], [0.28, 0.2, 0.26], [0.54, 0.52, 0.48], {
      blend: 0.12,
      profile: 1,
      ruffle: 0.14,
    }),
    scenePrimitive('trunk-base', 'capsule', 'add', [-0.35, 1.05, -0.35], [0.41, 0.82, 0.41], [0.12, 0.032, 0.087], {
      quaternion: [0.04, 0, -0.08, 0.996],
      blend: 0.22,
      profile: 1,
      ruffle: 0.15,
      roughness: 0.76,
    }),
    scenePrimitive('trunk-upper', 'capsule', 'add', [-0.18, 1.85, -0.32], [0.24, 0.68, 0.24], [0.16, 0.05, 0.1], {
      quaternion: [-0.03, 0, -0.15, 0.988],
      blend: 0.24,
      profile: 1,
      ruffle: 0.15,
    }),
    scenePrimitive('canopy-main', 'sphere', 'add', [-0.05, 2.58, -0.3], [0.82, 0.64, 0.68], [0.014, 0.32, 0.26], {
      blend: 0.32,
      profile: 4,
      looseness: 1.22,
      ruffle: 0.34,
      roughness: 0.62,
      waxMetal: -0.45,
      effect: 1,
      effectAmount: 0.55,
    }),
    scenePrimitive('canopy-warm', 'sphere', 'add', [0.44, 2.45, -0.29], [0.44, 0.32, 0.36], [0.04, 0.57, 0.36], {
      blend: 0.34,
      profile: 4,
      looseness: 1.25,
      ruffle: 0.36,
      waxMetal: -0.5,
      effect: 1,
      effectAmount: 0.65,
    }),
    scenePrimitive('canopy-crest', 'sphere', 'add', [-0.55, 2.75, -0.45], [0.68, 0.56, 0.66], [0.028, 0.21, 0.26], {
      blend: 0.3,
      profile: 1,
      looseness: 1.18,
      ruffle: 0.3,
      waxMetal: -0.35,
      effect: 1,
      effectAmount: 0.5,
    }),
    scenePrimitive('shrine-base', 'box', 'add', [1.05, 0.76, -0.25], [0.34, 0.34, 0.34], [0.52, 0.55, 0.6], {
      quaternion: [0, 0.32, 0, 0.947],
      blend: 0.06,
      profile: 3,
      roughness: 0.18,
      waxMetal: 0.85,
    }),
    scenePrimitive('shrine-crystal', 'capsule', 'add', [1.05, 1.32, -0.25], [0.21, 0.42, 0.21], [0.985, 0.34, 0.09], {
      blend: 0.08,
      profile: 3,
      roughness: 0.16,
      waxMetal: -0.8,
      glow: 0.72,
      effect: 5,
      effectAmount: 0.45,
    }),
  ],
  paintStrokes: [
    ...meadow(terrain, 'spring'),
    ...tree([-0.15, 2.52, -0.35], 'willow'),
    ...lanterns(),
    ...waterfall(),
    ...waterLilies(),
  ],
  clones: CLAIRIERE_STEPPING_CLONES,
};
