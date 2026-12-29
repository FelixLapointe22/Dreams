import type { ScenePreset } from '../../types.ts';
import { scenePrimitive } from '../primitives.ts';

export const BLANK_STUDIO: ScenePreset = {
  id: 'scene-vierge',
  name: 'Atelier vide',
  description: 'Une base simple pour commencer une création.',
  sculptureDetail: 1.08,
  spawnPoint: [0, 0.45, 0.9],
  atmosphere: {
    theme: 'daylight',
    sunAzimuth: 45,
    sunElevation: 48,
    sunIntensity: 1.05,
    fogDensity: 0.16,
    windStrength: 0.6,
  },
  sculptEdits: [
    scenePrimitive('starter-pad', 'cylinder', 'add', [0, 0.15, 0], [1.8, 0.25, 1.8], [0.74, 0.52, 0.38], {
      blend: 0.15,
      profile: 0,
      roughness: 0.58,
    }),
  ],
  paintStrokes: [],
  clones: [],
};
