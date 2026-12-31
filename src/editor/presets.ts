import { CLOUD_PORT } from '../catalog/scenes/cloudPort.ts';
import { runFileTask } from '../io/fileTasks.ts';
import type { ScenePreset } from '../types.ts';
import { ORB_GARDEN } from '../catalog/scenes/orbGarden.ts';
import { CLEARING } from '../catalog/scenes/clearing.ts';
import { ARCHIPELAGO } from '../catalog/scenes/archipelago.ts';
import { ELEMENTAL_SPRING } from '../catalog/scenes/elementalSpring.ts';
import { WIND_SANCTUARY } from '../catalog/scenes/windSanctuary.ts';
import { TIDAL_CLOCK } from '../catalog/scenes/tidalClock.ts';
import { BLANK_STUDIO } from '../catalog/scenes/blankStudio.ts';

// Keep the same order in the gallery and the scene picker.
export { BLANK_STUDIO };
export const SCENE_PRESETS: readonly ScenePreset[] = [
  ORB_GARDEN,
  CLEARING,
  ARCHIPELAGO,
  ELEMENTAL_SPRING,
  WIND_SANCTUARY,
  TIDAL_CLOCK,
  BLANK_STUDIO,
];

export type PresetChoice = ScenePreset | typeof CLOUD_PORT;
export const GALLERY_PRESETS: readonly PresetChoice[] = [...SCENE_PRESETS.slice(0, -1), CLOUD_PORT, BLANK_STUDIO];

export async function preparePreset(choice: PresetChoice, signal?: AbortSignal) {
  if (!('load' in choice)) return choice;
  return choice.load(async model => {
    const response = await fetch(model.url, { signal });
    if (!response.ok) throw new Error('Modèle introuvable · ' + model.name);
    const file = new File([await response.blob()], model.name);
    return runFileTask('scan', { file, format: model.format,
      options: { fit: false, budget: Infinity, decimate: false, samples: model.samples } }, signal);
  });
}
