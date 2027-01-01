import type { ObjectSource } from '../../types.ts';
import { dot, line, randomSequence, stroke } from '../marks.ts';
import { oval, path } from '../pyramid/inlay.ts';
import { coral, enamel, front, gilt, gold, lapis, piece, right, shape, turquoise, type PyramidBuilder } from '../pyramid/kit.ts';
import { chisel, crisp, pale, shade, stone, weather } from './finish.ts';

// Three gardens of nine courses. The south face stays on the plane of the
// original portal, so the gallery and the chamber keep their coordinates.
export const CENTER = -8, COURSES = 27, RISE = .76, TIER = 9;
export const LEDGE = TIER * RISE;
export const BASE = 22, LEAN = .6, WALK = 1.7;
export const halfWidth = (i: number) => BASE - i * LEAN - Math.floor(i / TIER) * WALK;
export const faceZ = (i: number) => CENTER + halfWidth(i);

const tints = ['#dd9c62', '#ecb87c', '#e0a368', '#e8ae72', '#d3905a'];

function course(id: string, name: string, cuts: number[], seed: number, detail = .82): ObjectSource {
  const rng = randomSequence(seed);
  const joints = stroke('Joints de pierre', { profile: 9, roughness: .96 });
  const chalk = stroke('Arêtes blanchies', { profile: 9, roughness: .9 });
  const blocks = cuts.slice(1).map((end, i) => {
    const start = cuts[i], x = (start + end) / 2, w = (end - start) / 2;
    const deep = (rng() - .5) * .022;
    path(joints, .262 + deep, '#6f3a2b', .013, start + .006, -.13, start + .004, .12);
    path(chalk, .264 + deep, '#ffdda8', .014, start + .05, .118, end - .05, .116);
    return shape('Bloc ' + (i + 1), 'box', [x, 0, deep], [w - .003, .159, .243], tints[Math.floor(rng() * tints.length)],
      { profile: 1, recipe: chisel(seed + i), looseness: 1.02, roughness: .8, rotate: [0, (rng() - .5) * .02, 0] });
  });
  const chips = [0, 1].map(i => shape('Éclat ' + i, 'box', [-1.1 + 2.1 * rng(), .17, .27], [.07 + .05 * rng(), .055, .06], shade,
    { cut: true, rotate: [.4 * rng(), rng(), .5 * rng()] }));
  return weather(weather(crisp(piece(id, name, detail, [...blocks, ...chips], [joints, chalk]), .85),
    'sable-' + id, { color: [.95, .58, .3], roughness: .98 }, { mode: 'top', slope: 34 }),
    'suie-' + id, { color: [.29, .11, .075] }, { mode: 'grooves', width: .05, sensitivity: .82 });
}

const courses = [
  course('dusk-course', 'Assise de calcaire', [-1.28, -.66, 0, .58, 1.28], 7),
  course('dusk-course-long', 'Assise à longs blocs', [-1.28, -.31, .52, 1.28], 41),
  course('dusk-course-fine', 'Assise à cinq blocs', [-1.28, -.84, -.3, .24, .72, 1.28], 93),
];
// The other sides are seen from farther away: the flanks from the dunes, the
// north only from the far end of the valley.
const flank = [
  course('dusk-course-side', 'Assise du flanc', [-1.28, -.66, 0, .58, 1.28], 137, .47),
  course('dusk-course-side-long', 'Assise du flanc à longs blocs', [-1.28, -.31, .52, 1.28], 241, .47),
  course('dusk-course-side-fine', 'Assise du flanc à cinq blocs', [-1.28, -.84, -.3, .24, .72, 1.28], 393, .47),
];
const distant = [
  course('dusk-course-far', 'Assise lointaine', [-1.28, -.5, .22, 1.28], 18, .44),
  course('dusk-course-far-long', 'Assise lointaine à longs blocs', [-1.28, -.1, 1.28], 66, .44),
];

// The cornice closes each tier: lapis, gold discs and lotus buds.
function cornice(id: string, detail: number) {
  const ink = stroke('Lotus et disques', { ...gilt, glow: .52 });
  const petals = stroke('Pétales émaillés', { ...enamel, glow: .24, recipe: { secondary: 8, mix: .3, size: .1, value: .08, impasto: .3, seed: 3 } });
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * .284;
    if (i % 2) {
      for (const s of [-1, 0, 1]) line(petals, [x, -.085, .291], [x + s * .07, .074 - Math.abs(s) * .022, .291], .024,
        s ? turquoise : '#ffb9a0', front, .013);
      dot(ink, [x, -.095, .298], .03, gold, front, right);
    } else {
      oval(ink, [x, 0, .292], .074, .074, .014, gold);
      dot(ink, [x, 0, .294], .052, coral, front, right);
    }
  }
  return crisp(piece(id, 'Corniche de lapis', detail, [
    shape('Bandeau', 'box', [0, 0, 0], [1.28, .159, .27], lapis, { ...enamel, roughness: .26 }),
    shape('Tore', 'box', [0, .168, .02], [1.29, .034, .312], gold, { ...gilt, glow: .2 }),
    shape('Filet', 'box', [0, -.158, .014], [1.29, .02, .286], gold, gilt),
  ], [ink, petals]));
}

const core = piece('dusk-core', 'Noyau évidé', .4, [
  shape('Premier massif', 'box', [0, .682, 0], [3.2, .682, 3.2], shade),
  shape('Deuxième massif', 'box', [0, 2.02, 0], [1.79, .716, 1.79], shade),
  shape('Troisième massif', 'box', [0, 3.4, 0], [.39, .7, .39], shade),
  shape('Galerie', 'box', [0, .08, 3.44], [.51, .85, 1.72], '#82412b', { cut: true }),
  shape('Chambre', 'box', [0, .26, 1.13], [1.17, .99, 1.15], '#6f3727', { cut: true }),
]);

const tread = { roughness: .7, recipe: { secondary: 9 as const, mix: .22, size: .1, value: .08, impasto: .2, seed: 27 } };
// Nine treads follow the lean of the courses between two gardens.
const flight = weather(crisp(piece('dusk-flight', 'Volée de marches', 1.5, [
  ...Array.from({ length: 9 }, (_, i) => shape('Marche ' + (i + 1), 'box',
    [0, .075 + i * .15, -.118 * i], [.8, .078, .2], i % 2 ? pale : stone, tread)),
  ...[-1, 1].flatMap(s => [
    shape('Limon ' + s, 'box', [s * .87, .74, -.42], [.082, .9, .2], stone, { ...tread, rotate: [-.668, 0, 0] }),
    shape('Filet ' + s, 'box', [s * .87, .87, -.262], [.05, .9, .03], gold, { ...gilt, rotate: [-.668, 0, 0] }),
  ]),
]), .9), 'usure', { color: [.98, .74, .47], roughness: .52 }, { mode: 'ridges', width: .06 });

export function terraces(b: PyramidBuilder) {
  const near = cornice('dusk-cornice', .98), far = cornice('dusk-cornice-far', .5);
  const faces = ['sud', 'est', 'nord', 'ouest'].map((side, f) => {
    const angle = Math.PI * f / 2, rng = randomSequence(300 + f);
    const tiers: string[] = [];
    for (let tier = 0; tier < 3; tier++) {
      const rows: string[] = [];
      for (let i = tier * TIER; i < (tier + 1) * TIER; i++) {
        const half = halfWidth(i), depth = half - .58, last = i % TIER === TIER - 1;
        const members: string[] = [];
        const span = (start: number, end: number) => {
          const n = Math.max(1, Math.round((end - start) / (f === 2 ? 9 : i % 2 ? 5.5 : 6.2)));
          const width = (end - start) / n;
          for (let j = 0; j < n; j++) {
            const x = start + (j + .5) * width, id = `${side}-${i + 1}-${members.length + 1}`;
            const set = [courses, flank, distant, flank][f];
            const model = last ? f === 0 ? near : far : set[Math.floor(rng() * set.length)];
            members.push(b.place(model, id, [
              x * Math.cos(angle) + depth * Math.sin(angle), .32 + RISE * i, CENTER + depth * Math.cos(angle) - x * Math.sin(angle),
            ], 2.4, { scaleX: width / (2.56 * 2.4), rotationY: f === 0 ? 0 : -angle,
              ...(!last && { tintHex: rng() < .5 ? '#f7bd7d' : '#9a5a44', tintAmount: .04 + .2 * rng() }) }));
          }
        };
        const edge = f % 2 ? half - 1.1 : half;
        if (f === 0 && i < 6) {
          span(-half, -1.98);
          span(1.98, half);
        } else span(-edge, edge);
        if (members.length > 1) rows.push(b.group(`rang-${side}-${i + 1}`, 'Rang ' + (i + 1), ...members));
        else rows.push(...members);
      }
      tiers.push(b.group(`etage-${side}-${tier + 1}`, ['Premier', 'Deuxième', 'Troisième'][tier] + ' étage', ...rows));
    }
    return b.group('face-' + side, 'Face ' + side, ...tiers);
  });
  const stairs = [1, 2].flatMap(tier => [0, 1].map(half => {
    const i = tier * TIER + half * 4.5;
    return b.place(flight, `volee-${tier}-${half + 1}`, [0, i * RISE - .06, CENTER + BASE - i * LEAN - tier * WALK + .35], 2.53,
      { tag: 'Étage ' + (tier + 1) });
  }));
  return b.group('gradins', 'Gradins et jardins',
    b.place(core, 'noyau', [0, 0, CENTER], 2.5, { scaleX: 2, scaleY: 2, scaleZ: 2 }),
    b.group('escalier', 'Escalier du Soleil', ...stairs), ...faces);
}
