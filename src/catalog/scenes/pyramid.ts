import type { ScenePreset } from '../../types.ts';
import { avenue } from '../pyramid/avenue.ts';
import { chamber } from '../pyramid/chamber.ts';
import { PyramidBuilder } from '../pyramid/kit.ts';
import { gallery } from '../pyramid/gallery.ts';
import { masonry } from '../pyramid/masonry.ts';
import { oasis } from '../pyramid/oasis.ts';
import { portal } from '../pyramid/portal.ts';
import { desert } from '../pyramid/desert.ts';

function valley(): ScenePreset {
  const b = new PyramidBuilder();
  b.group('pyramide', 'Pyramide', masonry(b), portal(b), gallery(b), chamber(b));
  avenue(b);
  oasis(b);
  desert(b);
  return {
    id: 'pyramide-du-soleil',
    name: 'La pyramide du Soleil',
    description: 'Au-delà des dunes, les flammes de la galerie mènent à la salle du pharaon.',
    sculptureDetail: 1, sculptEdits: [], paintStrokes: [],
    spawnPoint: [0, .06, 36.25],
    view: { position: [0, 6.4, 43], target: [0, 5.64, 2.2], far: 180 },
    atmosphere: {
      theme: 'desert', ambient: .99, sunAzimuth: 151, sunElevation: 26, sunIntensity: 1.37, sunShadows: true,
      fogDensity: .211, windStrength: .44,
    },
    clones: b.clones, groups: b.groups, objects: [...b.objects.values()], logic: b.logic,
  };
}

export const PYRAMID = valley();
