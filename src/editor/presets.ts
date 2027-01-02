import { BLANK_STUDIO } from '../catalog/scenes/blankStudio.ts';
import { DUSK_PYRAMID } from '../catalog/scenes/duskPyramid.ts';
import { FOREST } from '../catalog/scenes/forest.ts';
import { GRAND_HUBLOT } from '../catalog/scenes/grandHublot.ts';
import { PYRAMID } from '../catalog/scenes/pyramid.ts';
import { SOMMET_FRAMBOISE } from '../catalog/scenes/sommetFramboise.ts';
import type { ScenePreset } from '../types.ts';

export { BLANK_STUDIO };
export const SCENE_PRESETS: readonly ScenePreset[] = [PYRAMID, FOREST, DUSK_PYRAMID, GRAND_HUBLOT, SOMMET_FRAMBOISE, BLANK_STUDIO];
