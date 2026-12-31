import { line, stroke } from '../marks.ts';
import { cartouche } from './inlay.ts';
import { enamel, front, gilt, gold, lapis, piece, shape, turquoise, type PyramidBuilder } from './kit.ts';

const obelisk = piece('obelisk', 'Obélisque de grès', .87, [
  shape('Monolithe', 'box', [0, 0, 0], [.26, 1.071, .26], '#f4b666'),
  shape('Table', 'box', [0, -.018, .242], [.148, .797, .062], '#75402c'),
  ...[-1, 1].map(s => shape('Incrustation ' + s, 'box', [0, s * .87, 0], [.272, .062, .271], turquoise, enamel)),
], [cartouche(0, .333, .144)]);

const tip = piece('obelisk-top', 'Flèche dorée', .94, [
  shape('Bandeau', 'box', [0, .02, 0], [.304, .064, .304], lapis),
  shape('Flèche', 'pyramid', [0, .274, 0], [.305, .219, .305], gold, { ...gilt, glow: .24 }),
]);

const base = piece('plinth', 'Piédestal en faïence', .76, [
  shape('Base', 'box', [0, .102, 0], [.581, .119, .581], '#82402b'),
  shape('Montant', 'box', [0, .302, 0], [.46, .214, .46], lapis, enamel),
  shape('Frise', 'box', [0, .346, 0], [.48, .04, .48], gold, gilt),
  shape('Table', 'box', [0, .544, 0], [.529, .064, .529], turquoise, enamel),
]);

const slate = '#172339';
const body = piece('guardian', 'Chacal couché', 1.12, [
  shape('Corps', 'sphere', [0, .236, -.232], [.361, .326, .634], slate),
  shape('Poitrine', 'sphere', [0, .417, .221], [.368, .413, .327], slate, { blend: .17 }),
  shape('Cou', 'cylinder', [0, .775, .293], [.253, .397, .237], slate, { blend: .058, rotate: [.074, 0, 0] }),
  shape('Collier', 'cylinder', [0, .747, .287], [.308, .084, .308], gold, gilt),
  shape('Pendentif', 'sphere', [0, .621, .557], [.089, .13, .064], turquoise, { ...gilt, glow: .38 }),
  ...[-1, 1].flatMap(s => [
    shape('Patte ' + s, 'sphere', [s * .237, .093, .547], [.115, .123, .434], slate),
    shape('Bracelet ' + s, 'cylinder', [s * .237, .09, .696], [.124, .044, .123], gold,
      { ...gilt, rotate: [Math.PI / 2, 0, 0] }),
  ]),
]);

function head() {
  const light = stroke('Yeux et oreilles', { ...gilt, glow: .76 });
  for (const s of [-1, 1]) {
    line(light, [s * .126, .054, .302], [s * .267, .11, .186], .037, '#ffe588', front, .018);
    line(light, [s * .216, .276, .013], [s * .293, .663, -.038], .041, '#f88a35', front, .018);
  }
  return piece('jackal', 'Tête de chacal', 1.42, [
    shape('Crâne', 'sphere', [0, 0, 0], [.314, .297, .303], slate, enamel),
    shape('Museau', 'sphere', [0, -.077, .286], [.141, .123, .362], slate, { ...enamel, blend: .075 }),
    shape('Truffe', 'sphere', [0, -.044, .598], [.089, .072, .084], '#090e21', enamel),
    ...[-1, 1].map(s => shape('Oreille ' + s, 'cone', [s * .234, .458, -.081], [.122, .344, .118],
      slate, { ...enamel, rotate: [0, 0, -s * .224] })),
  ], [light]);
}

const path = piece('path', 'Dalle du parvis', .65, [
  shape('Calcaire', 'box', [0, -.112, 0], [1, .139, .466], '#ffcf7b'),
  ...[-1, 1].map(s => shape('Bord ' + s, 'box', [s * .856, -.021, 0], [.04, .049, .449], '#a65f35')),
]);

export function avenue(b: PyramidBuilder) {
  const mask = head();
  const spires: string[] = [], guardians: string[] = [], tiles: string[] = [];
  for (const s of [-1, 1]) {
    const side = s === 1 ? 'est' : 'ouest';
    const x = 5.46 * s, z = 16.36;
    spires.push(b.group('obelisque-' + side, 'Obélisque ' + side,
      b.place(base, 'pied-' + side, [x, 0, z], 1.93),
      b.place(obelisk, 'stele-' + side, [x, 3.67, z], 2.44),
      b.place(tip, 'pointe-' + side, [x, 6.21, z], 2.37)));
    const yaw = s * .307;
    guardians.push(b.group('gardien-' + side, 'Gardien ' + side,
      b.place(base, 'piedestal-' + side, [3.41 * s, 0, 21.68], 1.44, { rotationY: yaw, scaleZ: 1.83 }),
      b.place(body, 'chacal-' + side, [3.41 * s, .947, 21.68], 1.31, { rotationY: yaw }),
      b.place(mask, 'tete-' + side, [3.41 * s - .414 * Math.sin(yaw), 2.438, 21.68 + .414 * Math.cos(yaw)],
        1.31, { rotationY: yaw })));
  }
  for (let i = 0; i < 10; i++) {
    const a = Math.sin(i * 4.71), d = .014 * i / 10;
    tiles.push(b.place(path, 'parvis-' + i, [i * .026 * a, -.005 - .003 * i, 15.33 + 1.783 * i], 1.903,
      { rotationY: a * (.02 + d), scaleX: 1 + d, tintHex: '#f4894c', tintAmount: .24 * Math.abs(a), castShadow: false }));
  }
  b.group('allee', 'Allée des gardiens',
    b.group('obelisques', 'Obélisques', ...spires), b.group('gardiens', 'Chacals de pierre', ...guardians),
    b.group('parvis', 'Parvis', ...tiles));
}
