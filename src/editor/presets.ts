import { BLANK_STUDIO } from '../catalog/scenes/blankStudio.ts';
import { PYRAMID } from '../catalog/scenes/pyramid.ts';
import type { ScenePreset } from '../types.ts';

export { BLANK_STUDIO };
export const SCENE_PRESETS: readonly ScenePreset[] = [PYRAMID, BLANK_STUDIO];
