import type { ScenePreset } from '../../types.ts';
import type { CameraPlan } from '../../quality.ts';
import { SceneBuilder } from '../sceneBuilder.ts';
import { clearing } from '../forest/water.ts';
import { stream } from '../forest/stream.ts';
import { nursery } from '../forest/nursery.ts';
import { woods } from '../forest/woods.ts';
import { lanterns } from '../forest/lanterns.ts';
import { lights } from '../forest/lights.ts';
import { NIGHT } from '../forest/night.ts';
import { paths } from '../forest/paths.ts';

// Leave room for the 95 m sky dome on all saved cameras.
const plans: CameraPlan[] = [
  { id: 'porche', name: 'Sous les veilleuses', position: [0, 1.36, 11.52], target: [1.13, 1.93, 2.37], fov: 58, far: 140 },
  { id: 'vallon', name: 'La vallée entière', position: [28, 32, 17], target: [0.23, 0.21, 0.3], fov: 45, far: 140 },
  { id: 'soie', name: 'Le miel des lamelles', position: [0.55, 1.35, 7.95], target: [-1.35, 2.33, 6], fov: 63, far: 140 },
  {
    id: 'rosee',
    name: 'Rosée sur les crosses',
    position: [-0.72, 1.04, 9.57],
    target: [-1.41, 0.66, 8.09],
    fov: 42,
    far: 140,
    focus: { enabled: true, distance: 1.57, blur: 0.4 },
  },
  { id: 'seuil', name: 'Le sentier rose', position: [5.7, 1.05, 8.29], target: [6.75, 1.58, 3.5], fov: 59, far: 140 },
  { id: 'souche', name: 'La pépinière', position: [6.99, 0.97, 5.69], target: [7.02, 1.69, 3.26], fov: 83, far: 140 },
  { id: 'oeil', name: 'Œil-de-bœuf', position: [7.19, 1.48, 4.21], target: [5.66, 1.86, 2.59], fov: 64, far: 140 },
  { id: 'lune', name: 'L’étang de lune', position: [-0.1, 1.735, -4.54], target: [0.18, 0.78, -10.38], fov: 60, far: 140 },
  {
    id: 'fileuse',
    name: 'Les ailes de la Fileuse',
    position: [1.25, 0.567, -10.01],
    target: [1.53, 0.338, -10.86],
    fov: 37,
    far: 140,
    focus: { enabled: true, distance: 0.91, blur: 0.33 },
  },
  { id: 'rive', name: 'Depuis la rive bleue', position: [-8.25, 1.18, -3.5], target: [-1, 1.98, -0.55], fov: 64, far: 140 },
  { id: 'tronc', name: 'Le pont du retour', position: [-8.07, 1.19, 0.23], target: [-4.5, 1.04, 3.15], fov: 66, far: 140 },
  {
    id: 'porte',
    name: 'La porte des trois orbes',
    position: [0.1, 1.46, 6.22],
    target: [0.13, 2.4, 11.5],
    fov: 63,
    far: 140,
  },
];

function valley() {
  const b = new SceneBuilder();
  paths(b);
  lanterns(b);
  woods(b);
  clearing(b);
  stream(b);
  nursery(b);
  const logic = lights(b);
  return { clones: b.clones, groups: b.groups, objects: [...b.objects.values()], logic };
}

// A visit to the gallery needs only the cover. Generate the editable
// geometry on first open, then reuse the immutable sources for remixes.
let built: ReturnType<typeof valley> | undefined;
function parts() {
  return (built ??= valley());
}

export const FOREST: ScenePreset = {
  id: 'foret-des-veilleuses',
  name: 'La forêt des veilleuses',
  description:
    'Suivez les veilleuses jusqu’à l’étang. Rapportez les trois orbes du chemin, de la souche et des ponts pour réveiller la Fileuse de lune.',
  sculptureDetail: 1,
  sculptEdits: [],
  paintStrokes: [],
  spawnPoint: [0, 0.05, 10],
  view: { position: plans[0].position, target: plans[0].target, far: plans[0].far, fov: plans[0].fov },
  atmosphere: NIGHT.sky,
  visuals: {
    ...NIGHT.effects,
    plans,
    opening: 'porche',
    fog: [
      {
        id: 'manteau',
        name: 'Nuage au pied des falaises',
        shape: 'ellipsoid',
        position: [0, -4.41, 0],
        size: [38, 8.77, 47],
        rotation: [0, 0, 0],
        color: '#3b2fa2',
        density: 0.34,
        fade: 0.6,
        scatter: 0,
      },
      {
        id: 'soleil-du-creux',
        name: 'Poussière au fond de la souche',
        shape: 'ellipsoid',
        position: [7, 2.25, 3.5],
        size: [1.22, 2.43, 1.22],
        rotation: [0, 0, 0],
        color: '#ffba5a',
        density: 0.118,
        fade: 0.61,
        scatter: 0,
      },
      {
        id: 'brume-bleue',
        name: 'Rayons de la lune',
        shape: 'ellipsoid',
        position: [0, 1.43, -8.22],
        size: [8, 5, 6],
        rotation: [0, 0, 0],
        color: '#4551b3',
        density: 0.045,
        fade: 0.8,
        source: 'clair-de-lune',
        scatter: 0.5,
      },
      {
        id: 'bleu-des-bois',
        name: 'Profondeur du sous-bois',
        shape: 'box',
        position: [0, 3, 0.21],
        size: [11, 6, 10],
        rotation: [0, 0, 0],
        color: '#3935aa',
        density: 0.012,
        fade: 0.54,
        scatter: 0,
      },
    ],
  },
  get clones() {
    return parts().clones;
  },
  get groups() {
    return parts().groups;
  },
  get objects() {
    return parts().objects;
  },
  get logic() {
    return parts().logic;
  },
};
