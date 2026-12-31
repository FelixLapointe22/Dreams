import { stroke } from '../marks.ts';
import { cartouche, eye, path } from './inlay.ts';
import { piece, shape, type PyramidBuilder } from './kit.ts';

const ochre = '#bb6a40', stone = '#e69958', chalk = '#ffcb81';
const drum = piece('drum', 'Tambour de colonne', .65, [
  shape('Tambour', 'cylinder', [0, 0, 0], [.47, .43, .47], stone),
  shape('Lit de pose', 'cylinder', [0, -.366, 0], [.487, .055, .487], ochre),
  shape('Collerette', 'cylinder', [0, .335, 0], [.482, .041, .482], chalk),
  shape('Éclat', 'box', [.42, .296, .38], [.23, .261, .24], ochre, { cut: true, rotate: [.22, .7, -.42] }),
]);
const crown = piece('abacus', 'Chapiteau érodé', .68, [
  shape('Évasement', 'cone', [0, -.11, 0], [.7, .58, .7], ochre, { rotate: [Math.PI, 0, 0] }),
  shape('Corniche', 'box', [0, .337, 0], [.742, .138, .742], stone),
  shape('Attique', 'box', [0, .498, 0], [.687, .065, .687], chalk),
  shape('Brisure', 'box', [-.713, .448, .674], [.46, .32, .286], ochre, { cut: true, rotate: [.07, -.61, .29] }),
]);

function lintel() {
  const frieze = stroke('Pigments de la frise', { roughness: .94 });
  eye(frieze, [0, .055, .345], .218, '#663436');
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const x = .284 + i * .122;
      path(frieze, .34, i % 2 ? '#ae4f34' : '#427a74', .027, s * x, .11, s * (x + .072), -.109);
    }
  }
  return piece('ruin', 'Linteau à l’œil peint', .66, [
    shape('Linteau', 'box', [0, 0, 0], [1.368, .212, .289], stone),
    shape('Corniche', 'box', [0, .253, 0], [1.417, .07, .352], chalk),
    shape('Base', 'box', [0, -.214, 0], [1.393, .04, .316], ochre),
    shape('Entaille', 'box', [-1.382, .261, .29], [.277, .184, .321], ochre, { cut: true, rotate: [.42, .91, .16] }),
  ], [frieze]);
}

// The same piece is stacked, chipped, toppled and half buried in sand.
export function ruins(b: PyramidBuilder) {
  const beam = lintel();
  const pillar = (id: string, name: string, x: number, z: number, n: number, complete = false) => {
    const parts = Array.from({ length: n }, (_, i) =>
      b.place(drum, id + '-' + i, [x, .504 + 1.44 * i, z], 1.7, { tag: 'Niveau ' + (i + 1), rotationY: i * 2.13 + z }));
    if (complete) parts.push(b.place(crown, id + '-haut', [x, 1.44 * n + .083, z], 1.7));
    return b.group(id, name, ...parts);
  };
  const stele = piece('stele', 'Stèle brisée', .87, [
    shape('Grès', 'box', [0, 0, 0], [.446, 1.152, .216], stone),
    shape('Pigment', 'box', [0, 0, .196], [.305, 1.012, .046], '#934029'),
    shape('Cassure', 'box', [.419, 1.19, 0], [.434, .257, .39], ochre, { cut: true, rotate: [0, 0, -.7] }),
  ], [cartouche(-.014, .27, .18)]);
  return b.group('vestiges', 'Vestiges ensablés',
    b.group('portique', 'Portique du désert',
      pillar('pilier-a', 'Pilier ouest', 8, 41.13, 4, true),
      pillar('pilier-b', 'Pilier est', 12.64, 41.13, 4, true),
      b.place(beam, 'frise', [10.32, 7.45, 41.13], 2.56, { rotationY: Math.PI }),
      b.place(stele, 'stele-ruine', [4.4, 1.46, 43.55], 1.76, { rotationZ: -.295, rotationY: 2.83 })),
    b.group('ruine-ouest', 'Colonnes couchées',
      pillar('pilier-c', 'Fût brisé', -20.14, 4.23, 3),
      b.place(drum, 'tambour-couche', [-18.44, .282, 6.158], 1.7, { rotationZ: 1.63, rotationY: .31 }),
      b.place(crown, 'couronne-tombee', [-21.64, .173, 6.22], 1.7, { rotationX: 1.265, rotationY: .41 }),
      b.place(beam, 'linteau-couche', [-22.63, .013, 1.66], 2.31, { rotationX: -.692, rotationZ: -.205, rotationY: .68 })),
    b.group('ruine-nord', 'Stèles du nord',
      b.place(stele, 'stele-nord', [1.54, 1.605, -21.5], 2.19, { rotationY: .63, rotationZ: -.15 }),
      b.place(stele, 'stele-couchee', [-1.284, .08, -20.216], 1.65, { rotationY: -.47, rotationX: -1.369 })));
}
