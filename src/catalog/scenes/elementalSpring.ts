import type { ScenePreset } from '../../types.ts';
import { archInlay, moonDial } from '../landscape.ts';
import { scenePrimitive } from '../primitives.ts';
import { makeCampfireFlames, makeChromaticSpirits } from '../strokes.ts';

export const ELEMENTAL_SPRING: ScenePreset = {
  id: 'sanctuaire-elementaire',
  name: 'Temple lunaire',
  description: 'Deux lunes en équilibre autour d’une flamme bleue.',
  sculptureDetail: 1.12,
  spawnPoint: [0, 0.48, 1.35],
  atmosphere: {
    theme: 'biolum',
    sunAzimuth: 128,
    sunElevation: 24,
    sunIntensity: 1.25,
    fogDensity: 0.34,
    windStrength: 0.75,
  },
  sculptEdits: [
    scenePrimitive('plinth', 'cylinder', 'add', [0, 0.1, 0], [2.25, 0.28, 2.25], [0.018, 0.036, 0.095], {
      blend: 0.12,
      profile: 3,
      roughness: 0.35,
      waxMetal: 0.45,
    }),
    scenePrimitive('bronze-arch', 'torus', 'add', [0, 1.35, -0.65], [1.45, 1.45, 1.45], [0.88, 0.66, 0.38], {
      quaternion: [0.7071, 0, 0, 0.7071],
      blend: 0.08,
      profile: 0,
      roughness: 0.12,
      waxMetal: 0.95,
    }),
    scenePrimitive('jade-orb', 'sphere', 'add', [-1.05, 0.92, 0.45], [0.52, 0.52, 0.52], [0.035, 0.57, 0.67], {
      blend: 0.08,
      profile: 0,
      roughness: 0.22,
      waxMetal: -0.95,
      glow: 0.18,
      effect: 5,
      effectAmount: 0.35,
    }),
    scenePrimitive('metal-orb', 'sphere', 'add', [1.05, 0.92, 0.45], [0.52, 0.52, 0.52], [0.79, 0.18, 0.28], {
      blend: 0.08,
      profile: 0,
      roughness: 0.08,
      waxMetal: 0.36, glow: 0.34,
    }),
    scenePrimitive('brazier', 'cylinder', 'add', [0, 0.42, 0.2], [0.48, 0.24, 0.48], [0.35, 0.28, 0.24], {
      blend: 0.08,
      profile: 1,
      roughness: 0.55,
      waxMetal: 0.6,
    }),
    scenePrimitive('brazier-hollow', 'sphere', 'sub', [0, 0.62, 0.2], [0.38, 0.22, 0.38], [0.95, 0.4, 0.12], {
      blend: 0.06,
      glow: 0.5,
    }),
  ],
  paintStrokes: [
    ...archInlay([0, 1.35, -0.65], 1.45, 0, '#81ffef'),
    moonDial(), makeCampfireFlames(), makeChromaticSpirits(),
  ],
  clones: [],
};
