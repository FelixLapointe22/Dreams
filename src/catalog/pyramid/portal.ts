import { cartouche, wings } from './inlay.ts';
import { coral, enamel, gilt, gold, lapis, piece, shape, turquoise, type PyramidBuilder } from './kit.ts';

const jamb = piece('jamb', 'Montant à cartouche', 1.08, [
  shape('Montant', 'box', [0, .02, 0], [.341, 1.09, .345], '#c3773b'),
  shape('Socle', 'box', [0, -.944, 0], [.384, .159, .419], lapis),
  shape('Bague', 'box', [0, -.766, 0], [.36, .046, .41], gold, gilt),
  shape('Cartouche', 'box', [0, .08, .327], [.193, .744, .052], lapis, enamel),
  shape('Chapiteau', 'box', [0, .99, 0], [.36, .123, .384], turquoise, enamel),
  ...[-1, 1].map(s => shape('Filet ' + s, 'box', [s * .246, .044, .32], [.036, .845, .049], gold, gilt)),
], [cartouche(.086, .416, .157)]);

const architrave = piece('architrave', 'Linteau de lapis', .88, [
  shape('Seuil haut', 'box', [0, -.315, 0], [1.58, .077, .362], gold, gilt),
  shape('Table de lapis', 'box', [0, 0, 0], [1.62, .26, .38], lapis, enamel),
  shape('Émail', 'box', [0, .26, 0], [1.68, .058, .407], turquoise, enamel),
  shape('Corniche', 'box', [0, .348, 0], [1.726, .058, .44], gold, gilt),
]);

const sun = piece('sun', 'Disque solaire', 1.2, [
  shape('Or', 'sphere', [0, 0, 0], [.612, .612, .173], gold, gilt),
  shape('Cœur', 'sphere', [0, 0, .073], [.479, .479, .159], coral, { ...enamel, glow: .58 }),
]);

const feathers = piece('wings', 'Ailes de faïence', 1, [], [wings(0, 0, 1.43)]);

export function portal(b: PyramidBuilder) {
  return b.group('portail', 'Portail du Soleil',
    b.group('montants', 'Montants jumelés',
      b.place(jamb, 'montant-ouest', [-2.53, 2.06, 14.4], 2),
      b.place(jamb, 'montant-est', [2.53, 2.06, 14.4], 2)),
    b.group('fronton', 'Soleil ailé',
      b.place(architrave, 'linteau', [0, 4.91, 14.32], 2.18),
      b.place(feathers, 'ailes', [0, 4.9, 15.255], 2.15),
      b.place(sun, 'soleil', [0, 4.98, 15.35], 1.19)));
}
