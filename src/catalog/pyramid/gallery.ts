import { stroke } from '../marks.ts';
import { brazier } from './fire.ts';
import { cartouche, eye, oval, path } from './inlay.ts';
import { coral, enamel, gilt, gold, lapis, piece, shape, turquoise, type PyramidBuilder } from './kit.ts';

const dado = '#53313a';
const wall = piece('panel', 'Panneau à cartouche', .87, [
  shape('Grès rouge', 'box', [0, 0, 0], [.78, 1.02, .18], '#a56749'),
  shape('Soubassement', 'box', [0, -.85, .159], [.79, .187, .075], dado),
  shape('Cimaise', 'box', [0, -.656, .19], [.795, .041, .06], gold, gilt),
  shape('Frise haute', 'box', [0, .869, .146], [.79, .109, .1], lapis),
  shape('Filet haut', 'box', [0, .733, .18], [.78, .044, .061], turquoise, enamel),
  shape('Table', 'box', [0, .04, .178], [.239, .6, .052], lapis),
], [cartouche(.035, .27, .117)]);

const lintel = piece('roof', 'Traverse de la galerie', .55, [
  shape('Plafond', 'box', [0, 0, 0], [1.19, .21, .81], dado),
  shape('Poutre', 'box', [0, -.194, -.48], [1.2, .104, .126], lapis),
  shape('Bande', 'box', [0, -.29, -.48], [1.17, .04, .065], '#b97134', gilt),
]);

const flagstone = piece('paving', 'Dalle bordée de cuivre', .69, [
  shape('Grès', 'box', [0, 0, 0], [1.043, .16, .792], '#754648'),
  ...[-1, 1].flatMap(s => [
    shape('Bord ' + s, 'box', [s * .606, .124, 0], [.107, .043, .798], lapis),
    shape('Cuivre ' + s, 'box', [s * .49, .124, 0], [.036, .042, .785], '#f19235', gilt),
  ]),
]);

function seal() {
  const ink = stroke('Œil solaire', { ...gilt, glow: .45, looseness: 1.22 });
  eye(ink, [0, .035, .205], .33, gold);
  oval(ink, [0, .01, .198], .52, .52, .024, turquoise);
  for (let j = 0; j < 24; j++) {
    const a = j * Math.PI / 12, x = Math.cos(a), y = Math.sin(a);
    const r = j % 2 ? .66 : .76;
    path(ink, .192, j % 2 ? coral : gold, .018, .57 * x, .57 * y + .01, x * r, y * r + .01);
  }
  return piece('seal', 'Porte à l’œil solaire', .92, [
    shape('Bloc mobile', 'box', [0, 0, 0], [.99, .99, .141], lapis),
    ...[-1, 1].flatMap(s => [
      shape('Traverse ' + s, 'box', [0, s * .875, .113], [.97, .06, .06], gold, gilt),
      shape('Montant ' + s, 'box', [s * .875, 0, .113], [.06, .945, .06], gold, gilt),
    ]),
  ], [ink]);
}

function slidingDoor(b: PyramidBuilder) {
  const door = b.place(seal(), 'herse', [0, 1.94, 2.6], 2);
  b.logic.gadgets.push(
    { id: 'seuil', kind: 'trigger', position: [0, 1, 2.02], shape: 'box', radii: [1.95, 2, 5.11],
      falloff: 0, tag: '', combine: 'overwrite' },
    { id: 'ouverture', kind: 'timer', position: [1, 2.51, 4.75], mode: 'up', seconds: 1.42, combine: 'overwrite' },
    { id: 'lever', kind: 'keyframe', position: [0, 3.14, 3.19], cloneId: door, pose: { position: [0, 5.96, 2.6] },
      sky: {}, ease: true, keepChanges: true, combine: 'overwrite' },
  );
  b.wire('seuil', 'ouverture');
  b.wire('ouverture', 'lever');
  return door;
}

export function gallery(b: PyramidBuilder) {
  // A second zone softens daylight on the way in and restores it on exit.
  // The pressure plate, by contrast, latches its last pose for the return trip.
  b.logic.gadgets.push(
    { id: 'interieur', kind: 'trigger', position: [0, 1.9, -1.5], shape: 'box', radii: [5.18, 3.1, 6.35],
      falloff: 6.4, tag: '', combine: 'overwrite' },
    { id: 'penombre', kind: 'keyframe', position: [1.37, 3.2, .8], cloneId: '', pose: {},
      sky: { sunIntensity: .36, ambient: .31, fogDensity: .01 }, ease: true, keepChanges: false, combine: 'overwrite' },
  );
  b.wire('interieur', 'penombre');
  const west: string[] = [], east: string[] = [], roof: string[] = [], floor: string[] = [];
  for (let j = 0; j < 4; j++) {
    const z = 4 + j * 3;
    west.push(b.place(wall, 'ouest-' + j, [-2.28, 1.95, z], 2, { rotationY: -Math.PI / 2 }));
    east.push(b.place(wall, 'est-' + j, [2.28, 1.95, z], 2, { rotationY: Math.PI / 2 }));
    roof.push(b.place(lintel, 'plafond-' + j, [0, 4.17, z], 2));
    floor.push(b.place(flagstone, 'dalle-' + j, [0, -.255, z], 2));
  }
  return b.group('galerie', 'Galerie des flammes',
    b.group('paroi-ouest', 'Paroi ouest', ...west),
    b.group('paroi-est', 'Paroi est', ...east),
    b.group('voute', 'Plafond à traverses', ...roof),
    b.group('pavement', 'Dallage de cuivre', ...floor),
    brazier(b, 'entree', 'Brasero du seuil', [-1.35, .06, 11.25], .93),
    brazier(b, 'porte', 'Brasero de la porte', [1.35, .06, 5.52], .93),
    slidingDoor(b));
}
