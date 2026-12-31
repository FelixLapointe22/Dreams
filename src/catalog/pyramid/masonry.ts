import { stroke } from '../marks.ts';
import { path } from './inlay.ts';
import { gilt, gold, lapis, piece, shape, type PyramidBuilder } from './kit.ts';

// The same two cuts remain visible in the model editor. Both extend
// below the sand. The gallery meets the chamber without a lip or a step.
const core = piece('core', 'Pyramide évidée', .6, [
  shape('Calcaire', 'pyramid', [0, 1.4, 0], [2.68, 1.49, 2.68], '#a85a32'),
  shape('Galerie', 'box', [0, .08, 1.84], [.51, .85, 1.72], '#82412b', { cut: true }),
  shape('Chambre', 'box', [0, .26, -.47], [1.17, .99, 1.15], '#6f3727', { cut: true }),
]);

const joints = stroke('Joints de pierre', { profile: 1, roughness: .96 });
for (let i = 0; i < 4; i++) {
  const x = (i - 1.5) * .64;
  path(joints, .268, '#914d2b', .015, x - .303, -.128, x - .305, .097);
  path(joints, .271, '#ffcf8e', .019, x - .277, .106, x + .27, .106);
}
const course = piece('course', 'Assise de quatre blocs', .52,
  ['#e1904d', '#f1ab61', '#e79d56', '#eca55b'].map((tint, i) =>
    shape('Bloc ' + (i + 1), 'box', [(i - 1.5) * .64, 0, 0], [.318, .159, .243], tint, { profile: 0, looseness: .99 })), [joints]);

const cap = piece('cap', 'Pyramidion en or', 1, [
  shape('Pointe', 'pyramid', [0, .5, 0], [.96, .54, .96], gold, { ...gilt, glow: .3 }),
  shape('Incrustation', 'box', [0, -.04, 0], [.97, .075, .97], lapis),
  shape('Corniche', 'box', [0, -.14, 0], [1.02, .054, 1.02], gold, gilt),
]);

export function masonry(b: PyramidBuilder) {
  const stone = b.place(core, 'noyau', [0, 0, 0], 2.5, { scaleX: 2, scaleY: 2, scaleZ: 2 });
  const faces = ['sud', 'est', 'nord', 'ouest'].map((side, f) => {
    const angle = Math.PI * f / 2;
    const sections: string[] = [];
    let rows: string[] = [];
    for (let i = 0; i < 18; i++) {
      const half = 14 - i * .682, depth = half - .61;
      // Stagger the joints. The first six courses stop at the door jambs.
      let block = 0;
      const span = (start: number, end: number) => {
        const n = Math.max(1, Math.round((end - start) / (i % 2 ? 6.25 : 7.15)));
        const width = (end - start) / n;
        for (let j = 0; j < n; j++) {
          const x = start + (j + .5) * width;
          const id = side + '-' + (i + 1) + '-' + ++block;
          rows.push(b.place(course, id, [
            x * Math.cos(angle) + depth * Math.sin(angle), .32 + .76 * i, depth * Math.cos(angle) - x * Math.sin(angle),
          ], 2.4, { scaleX: width / (2.56 * 2.4), rotationY: f === 0 ? 0 : -angle,
            tintHex: (j + i) % 3 ? '#f9bf70' : '#b35e34', tintAmount: .13, tag: 'Rang ' + (i + 1) + ' · ' + block }));
        }
      };
      if (f === 0 && i < 6) {
        span(-half, -1.98);
        span(1.98, half);
      } else {
        const edge = f % 2 ? half - 1.08 : half;
        span(-edge, edge);
      }
      if (i % 3 === 2) {
        sections.push(b.group('rangs-' + side + '-' + (i + 1), 'Rangs ' + (i - 1) + ' à ' + (i + 1), ...rows));
        rows = [];
      }
    }
    return b.group('blocs-' + side, 'Face ' + side, ...sections);
  });
  return b.group('gradins', 'Gradins de calcaire', stone, ...faces, b.place(cap, 'sommet', [0, 13.88, 0], 1.94));
}
