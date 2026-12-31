import type { ScenePreset } from '../../types.ts';
import { STUDIO_FLOOR } from '../studioFloor.ts';

export const BLANK_STUDIO: ScenePreset = {
  id: 'scene-vierge',
  name: 'Atelier vide',
  description: 'Disque de sol amovible · Ø 32 m.',
  sculptureDetail: 1,
  spawnPoint: [0, .05, .9],
  atmosphere: {
    theme: 'daylight',
    sunAzimuth: 45,
    sunElevation: 48,
    sunIntensity: 1.05,
    fogDensity: 0.16,
    windStrength: 0.6,
  },
  sculptEdits: [],
  paintStrokes: [],
  clones: [{
    id: 'ground', blueprintId: STUDIO_FLOOR.id, position: [0, 0, 0],
    rotationY: 0, scale: 1, tintHex: '#ffffff', tintAmount: 0,
  }],
};
