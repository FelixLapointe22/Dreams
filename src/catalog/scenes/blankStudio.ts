import type { ScenePreset } from '../../types.ts';
import { scenePrimitive } from '../primitives.ts';

export const BLANK_STUDIO: ScenePreset = {
  id: 'scene-vierge',
  name: 'Atelier vide',
  description: 'Une base simple pour commencer une création.',
  sculptureDetail: 1,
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
    scenePrimitive('wheel-foot', 'cylinder', 'add', [0, -0.199, 0], [1.672, 0.159, 1.672],
      [0.034, 0.06, 0.125], { blend: 0.048, roughness: 0.45 }),
    scenePrimitive('wheel-rim', 'cylinder', 'add', [0, -0.053, 0], [1.802, 0.076, 1.802],
      [0.65, 0.207, 0.029], { blend: 0.036, roughness: 0.32, waxMetal: 0.65 }),
    scenePrimitive('starter-pad', 'cylinder', 'add', [0, 0.15, 0], [1.8, 0.25, 1.8], [0.835, 0.62, 0.44], {
      blend: 0.042,
      profile: 0,
      roughness: 0.58,
    }),
  ],
  paintStrokes: [],
  clones: [],
};
