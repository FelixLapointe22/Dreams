import type { Mood } from '../../io/moods.ts';

// The same recipe is available to other projects in the mood picker.
// Local light sources, cameras and mist stay in the forest.
export const NIGHT: Mood = {
  id: 'foret-des-veilleuses',
  name: 'Nuit des veilleuses',
  groups: ['sky', 'image', 'softness', 'contact', 'bounce', 'movement'],
  sky: {
    theme: 'biolum',
    ambient: 0.22,
    sunIntensity: 0.36,
    sunAzimuth: 61,
    sunElevation: 38,
    windStrength: 0.25,
    fogDensity: 0.27,
    sunShadows: true,
    shadowSoftness: 0.58,
  },
  effects: {
    grade: { exposure: 0.22, temperature: 6, contrast: 1.065, saturation: 1.06, highlights: 0.49 },
    bloom: { threshold: 0.71, intensity: 0.42, extent: 0.032 },
    contact: { strength: 0.67, radius: 0.3 },
    bounce: { strength: 0.45, radius: 1.85 },
  },
};
