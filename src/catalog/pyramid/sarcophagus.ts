import type { Point3 } from '../../types.ts';
import { dot, line, stroke } from '../marks.ts';
import { ankh, path } from './inlay.ts';
import { coral, enamel, front, gilt, gold, lapis, piece, right, shape, turquoise, type PyramidBuilder } from './kit.ts';

const burnished = { ...gilt, glow: .25, roughness: .36 };
const blue = '#155898', kohl = '#091029';
const faience = { ...enamel, glow: .24 };

function mask() {
  const eyes = stroke('Regard de khôl', { roughness: .56, glow: .16, looseness: 1.16 });
  const pupils = stroke('Obsidienne', { roughness: .78, profile: 1 });
  const mouth = stroke('Lèvres', { ...gilt, glow: .08 });
  for (const s of [-1, 1]) {
    // Follow the curve of the cheeks so the eyeliner also reads in profile.
    for (let j = 0; j <= 23; j++) {
      const t = j / 23, arch = Math.sin(Math.PI * t);
      const x = .078 + .286 * t;
      const z = .344 * Math.sqrt(1 - (x / .46) ** 2) + .025;
      const n: Point3 = [s * x / .46, 0, z / .35];
      dot(eyes, [s * x, .055 + .084 * arch + .016 * t, z - .013], .025, kohl, n, right);
      const y = -.027 + .061 * t;
      dot(eyes, [s * x, y, z], .015 + .052 * arch, kohl, n, right);
      if (j < 20) dot(eyes, [s * x, y, z + .012], .004 + .034 * arch, '#f9e0a1', n, right);
    }
    dot(pupils, [s * .209, 0, .363], .051, kohl, front, right);
    dot(pupils, [s * .209 - .014, .016, .37], .01, '#fff6ca', front, right);
    line(mouth, [0, -.222, .339], [s * .126, -.205, .306], .039, '#a93721', front, .012);
    line(mouth, [0, -.202, .342], [s * .126, -.205, .306], .019, '#5c2216', front, .013);
  }
  return piece('face', 'Masque d’or', 1.98, [
    shape('Front', 'sphere', [0, .056, 0], [.449, .496, .337], gold, burnished),
    shape('Menton', 'sphere', [0, -.214, .063], [.32, .266, .245], gold, { ...burnished, blend: .094 }),
    shape('Nez', 'sphere', [0, -.044, .336], [.061, .126, .09], '#ffc360', { ...burnished, blend: .04 }),
    ...[-1, 1].map(s => shape('Oreille ' + s, 'sphere', [s * .44, -.063, .056], [.098, .141, .062], gold, gilt)),
  ], [eyes, pupils, mouth]);
}

function headdress() {
  const stripes = stroke('Rayures du némès', { ...burnished, looseness: 1.18 });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const t = i / 6, y = -.049 - t * .864;
      path(stripes, .145, i % 2 ? turquoise : gold, .042,
        s * (.44 + t * .06), y, s * (.793 + t * .043), y - .005);
    }
    for (let i = 0; i < 4; i++) {
      const x = .16 + .145 * i;
      const y = .42 + .31 * Math.sqrt(1 - (x / .81) ** 2);
      line(stripes, [s * x * .73, .275, .175], [s * x, y - .031, -.017], .045, gold, front);
    }
  }
  return piece('nemes', 'Coiffe rayée', 1.42, [
    shape('Calotte', 'sphere', [0, .298, -.168], [.824, .504, .29], blue, faience),
    ...[-1, 1].map(s => shape('Pan ' + s, 'box', [s * .631, -.274, -.12], [.206, .743, .215],
      lapis, { ...faience, rotate: [0, 0, s * .049] })),
    shape('Diadème', 'box', [0, .298, .211], [.55, .067, .115], gold, burnished),
  ], [stripes]);
}

const cobra = piece('cobra', 'Cobra royal', 2, [
  shape('Corps', 'sphere', [0, .07, 0], [.1, .23, .074], gold, burnished),
  shape('Capuchon', 'sphere', [0, .236, -.015], [.145, .157, .081], gold, burnished),
  shape('Tête', 'sphere', [0, .246, .063], [.07, .091, .129], turquoise, faience),
  shape('Grenat', 'sphere', [0, 0, .06], [.074, .086, .05], coral, faience),
]);

const beard = piece('beard', 'Barbe cérémonielle', 1.82, [
  shape('Tresse', 'cylinder', [0, 0, 0], [.109, .258, .088], lapis, faience),
  ...[-1, 0, 1].map(i => shape('Anneau ' + i, 'cylinder', [0, i * .163, 0], [.121, .036, .104], gold, gilt)),
]);

function shroud() {
  const trim = stroke('Bandes funéraires', burnished);
  for (let i = 0; i < 5; i++) {
    const y = -.97 + .19 * i;
    for (let j = -32; j <= 32; j++) {
      const a = j * .046;
      dot(trim, [.526 * Math.sin(a), y, .379 * Math.cos(a)], .039, i % 2 ? turquoise : gold, [Math.sin(a), 0, Math.cos(a)]);
    }
  }
  path(trim, .41, lapis, .133, 0, -1, 0, -.027);
  ankh(trim, [0, -.428, .441], .199);
  return piece('shroud', 'Cuve du sarcophage', 1.21, [
    shape('Cuve', 'cylinder', [0, -.07, 0], [.5, 1.138, .344], lapis, faience),
    shape('Épaules', 'sphere', [0, .854, 0], [.934, .557, .395], '#f1a031', burnished),
    shape('Buste', 'sphere', [0, .426, 0], [.708, .673, .354], '#db7d21', gilt),
    ...[-1, 1].map(s => shape('Bras ' + s, 'sphere', [s * .624, .456, .218], [.167, .508, .19],
      '#e99535', { ...gilt, rotate: [.37, 0, -s * .168] })),
    shape('Pieds', 'box', [0, -1.134, .104], [.529, .15, .505], gold, burnished),
  ], [trim]);
}

function necklace() {
  const rows = stroke('Rangs de perles', { ...gilt, glow: .31, looseness: 1.15 });
  [gold, turquoise, lapis, coral, gold, turquoise, lapis, gold].forEach((tint, i) => {
    for (let j = -28; j <= 28; j++) {
      const a = j * Math.PI / 66;
      const x = Math.sin(a) * (.448 + .046 * i);
      const y = -.04 - (.18 + .053 * i) * Math.cos(a);
      const z = .066 - x * x * .39;
      dot(rows, [x, y, z], .041, tint, [x, 0, 1], right);
    }
  });
  return piece('collar', 'Pectoral en perles', 1, [], [rows]);
}

const arm = piece('arm', 'Avant-bras et bracelets', 1.57, [
  shape('Avant-bras', 'cylinder', [0, 0, 0], [.126, .41, .132], gold, burnished),
  shape('Poing', 'sphere', [0, .46, 0], [.154, .185, .15], gold, burnished),
  shape('Manchette', 'cylinder', [0, .235, 0], [.147, .102, .143], lapis, faience),
  shape('Turquoise', 'cylinder', [0, .235, 0], [.151, .033, .15], turquoise, faience),
]);

const foot = piece('pedestal', 'Socle de basalte', .79, [
  shape('Marche', 'box', [0, .065, 0], [1.064, .073, .698], '#261b32'),
  shape('Filet', 'box', [0, .123, 0], [.955, .04, .649], gold, gilt),
  shape('Socle', 'box', [0, .17, 0], [.874, .068, .592], lapis),
]);

export function sarcophagus(b: PyramidBuilder) {
  const z = -4.89;
  return b.group('sarcophage', 'Sarcophage',
    b.place(foot, 'socle', [0, .06, z], 1.46),
    b.group('cuve', 'Cuve et parure',
      b.place(shroud(), 'cuve-royale', [0, 1.676, z]),
      b.place(necklace(), 'pectoral', [0, 2.899, z + .38]),
      b.group('bras', 'Bras croisés', ...[-1, 1].map(s =>
        b.place(arm, 'bras-' + s, [s * .221, 1.941, z + .471 + s * .064], 1, { rotationZ: s * .87 })))),
    b.group('masque', 'Masque funéraire',
      b.place(headdress(), 'nemes', [0, 3.315, z + .143]),
      b.place(mask(), 'visage', [0, 3.315, z + .215]),
      b.place(cobra, 'cobra', [0, 3.622, z + .51]),
      b.place(beard, 'barbe', [0, 2.687, z + .531], 1, { rotationX: -.204 })));
}
