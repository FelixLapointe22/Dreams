import type { ScenePreset } from '../types.ts';
import { ORB_GARDEN } from '../catalog/scenes/orbGarden.ts';
import { CLEARING } from '../catalog/scenes/clearing.ts';
import { ARCHIPELAGO } from '../catalog/scenes/archipelago.ts';
import { ELEMENTAL_SPRING } from '../catalog/scenes/elementalSpring.ts';
import { WIND_SANCTUARY } from '../catalog/scenes/windSanctuary.ts';
import { BLANK_STUDIO } from '../catalog/scenes/blankStudio.ts';

// Order controls the scene picker. The first scene opens at startup.
export const SCENE_PRESETS: readonly ScenePreset[] = [
  ORB_GARDEN,
  CLEARING,
  ARCHIPELAGO,
  ELEMENTAL_SPRING,
  WIND_SANCTUARY,
  BLANK_STUDIO,
];
