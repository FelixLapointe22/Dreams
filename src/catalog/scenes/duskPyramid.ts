import type { Point3, ScenePreset } from '../../types.ts';
import { gardens } from '../dusk/gardens.ts';
import { sanctuary } from '../dusk/sanctuary.ts';
import { crown, statues } from '../dusk/statues.ts';
import { terraces } from '../dusk/terraces.ts';
import { valley } from '../dusk/valley.ts';
import { water } from '../dusk/water.ts';
import { flame } from '../pyramid/fire.ts';
import { PyramidBuilder } from '../pyramid/kit.ts';

function sunset(): ScenePreset {
  const b = new PyramidBuilder();
  b.group('pyramide', 'Pyramide du Soleil', terraces(b), ...sanctuary(b), crown(b));
  water(b);
  statues(b, flame);
  gardens(b);
  valley(b);
  const plan = (id: string, name: string, position: Point3, target: Point3, fov: number, focus?: [number, number]) => ({
    id, name, position, target, fov, far: 180, ...(focus && { focus: { enabled: true, distance: focus[0], blur: focus[1] } }),
  });
  const plans = [
    plan('avenue', 'Couchant sur l’avenue', [-1.9, 4.1, 50.5], [.3, 8.1, 4], 52),
    plan('miroir', 'Miroir du bassin', [6.4, 1.1, 41.5], [2.2, 7.1, 4], 55),
    plan('cascades', 'Cascades et jardins', [11.5, 9.2, 31], [1.9, 11.2, 5], 52),
    plan('gardien', 'Le regard du sphinx', [8.35, 2.5, 30.3], [11.75, 2.2, 27.3], 38, [4.1, .75]),
    plan('soleil', 'Soleil suspendu', [9.8, 19.4, 9.5], [0, 23.6, -8], 50),
    plan('lotus', 'Lotus et lanternes', [-3.9, .95, 42.2], [-6.6, .5, 35.6], 36, [4.6, .8]),
    plan('contre-jour', 'Contre-jour sur la vallée', [31, 8.2, 29], [2.2, 9.8, 20.7], 56),
    plan('sanctuaire', 'Rayon du sanctuaire', [1.5, 2.35, 1.5], [-.55, 2.2, -5.4], 60),
  ];
  const [{ position, target, fov, far }] = plans;
  return {
    id: 'pyramide-au-couchant',
    name: 'La pyramide au couchant',
    description: 'Jardins suspendus, bassins miroirs et cascades sous un soleil d’or. Environ 2,5 millions de points.',
    sculptureDetail: 1, sculptEdits: [], paintStrokes: [],
    spawnPoint: [0, .08, 46.2], view: { position, target, fov, far },
    atmosphere: {
      theme: 'dusk', ambient: .82, sunAzimuth: 163, sunElevation: 17, sunIntensity: 1.62, sunShadows: true, shadowSoftness: .3,
      fogDensity: .2, windStrength: .62,
    },
    visuals: {
      plans, opening: 'avenue',
      grade: { exposure: .16, temperature: 14, contrast: 1.12, saturation: 1.12, highlights: .3 },
      bloom: { threshold: .95, intensity: .42, extent: .03 },
      contact: { strength: .62, radius: .45 },
      bounce: { strength: .55, radius: 3.2 },
      fog: [
        { id: 'brume-bassins', name: 'Brume des bassins', shape: 'box', position: [0, .7, 28.5], size: [27, 1.9, 29], rotation: [0, 0, 0],
          color: '#c7a6c9', density: .022, fade: .8, scatter: .5, source: 'sun' },
        { id: 'rayons', name: 'Rayons du couchant', shape: 'ellipsoid', position: [0, 10, 2], size: [50, 40, 50], rotation: [0, 0, 0],
          color: '#8d6a94', density: .008, fade: 1, scatter: .7, source: 'sun' },
        { id: 'horizon', name: 'Poussière d’or', shape: 'box', position: [0, 4, -34], size: [50, 11, 22], rotation: [0, 0, 0],
          color: '#e59a6a', density: .034, fade: 1, scatter: .45, source: 'sun' },
        { id: 'puits', name: 'Puits de lumière', shape: 'box', position: [0, 2.7, -4.2], size: [8.5, 5.2, 6], rotation: [0, 0, 0],
          color: '#5a3f3c', density: .06, fade: .3, scatter: 1, source: 'rayon-sacre' },
      ],
    },
    clones: b.clones, groups: b.groups, objects: [...b.objects.values()], logic: b.logic,
  };
}

export const DUSK_PYRAMID = sunset();
