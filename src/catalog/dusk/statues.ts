import type { ObjectSource, Point3, SculptPrimitive } from '../../types.ts';
import { dot, line, randomSequence, stroke, turn } from '../marks.ts';
import { cartouche, path } from '../pyramid/inlay.ts';
import { enamel, front, gilt, gold, lapis, piece, right, shape, turquoise, type PyramidBuilder } from '../pyramid/kit.ts';
import { HEAD_SCALE, kingHead, sphinxHead } from './faces.ts';
import { crisp, electrum, lacquer, stone, weather } from './finish.ts';
import { CENTER } from './terraces.ts';

const sandstone = '#d99f68', light = '#edbd84', dark = '#a8663f';
const carved = { recipe: { secondary: 1 as const, mix: .3, size: .14, value: .08, impasto: .26, seed: 31 }, roughness: .72 };

/** Weather every giant alike: drifts on the shoulders, soot under the arms. */
function ancient(source: ObjectSource): ObjectSource {
  const rock = (p: SculptPrimitive) => (p.waxMetal ?? 0) === 0;
  return weather(weather(weather(source,
    'poussiere', { color: [.97, .64, .36], roughness: 1 }, { mode: 'top', slope: 40 }, rock),
    'ombres', { color: [.2, .075, .06] }, { mode: 'grooves', width: .1, sensitivity: .8 }, rock),
    'aretes', { color: [1, .8, .54], roughness: .55 }, { mode: 'ridges', width: .045, sensitivity: .4 }, rock);
}

/** A seated king, nearly seven metres tall once placed against the first tier. */
function colossus() {
  const collar = stroke('Pectoral', { ...gilt, glow: .28 });
  for (let r = 0; r < 4; r++) for (let i = -10; i <= 10; i++) {
    const a = i * .115, d = .2 + .05 * r;
    dot(collar, [Math.sin(a) * d * 1.25, 2.02 - Math.cos(a) * d, .115 - .13 * Math.abs(Math.sin(a)) + .012 * (3 - r)], .025,
      [gold, turquoise, '#c4492b', gold][r], [Math.sin(a) * .6, .1, 1], right);
  }
  const signs = stroke('Frise du trône', { ...gilt, glow: .4 });
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
    const z = -.66 + i * .08;
    line(signs, [s * .592, .28, z], [s * .592, .28 + .62 * (i % 2 ? .82 : 1), z], .012, i % 3 ? gold : turquoise, [s, 0, 0]);
  }
  for (let i = -3; i <= 3; i++) path(signs, .992, i % 2 ? turquoise : gold, .012, i * .15, .035, i * .15, .14);
  return ancient(piece('dusk-colossus', 'Colosse assis', 1.24, [
    shape('Socle', 'box', [0, .09, .12], [.64, .09, .86], dark, carved),
    shape('Trône', 'box', [0, .62, -.34], [.58, .46, .46], sandstone, carved),
    shape('Dossier', 'box', [0, 1.28, -.68], [.52, .88, .13], sandstone, carved),
    ...[-1, 1].flatMap(s => [
      shape('Mollet ' + s, 'cylinder', [s * .25, .62, .44], [.15, .46, .165], light, { ...carved, blend: .03 }),
      shape('Genou ' + s, 'sphere', [s * .25, 1.07, .42], [.18, .16, .19], light, { ...carved, blend: .07 }),
      shape('Pied ' + s, 'sphere', [s * .25, .235, .69], [.135, .1, .29], light, { ...carved, blend: .05 }),
      shape('Cuisse ' + s, 'cylinder', [s * .25, 1.05, .06], [.185, .42, .17], light, { ...carved, blend: .05, rotate: [Math.PI / 2, 0, 0] }),
      shape('Bras ' + s, 'cylinder', [s * .55, 1.58, -.16], [.115, .33, .135], light, { ...carved, blend: .05, rotate: [0, 0, s * .06] }),
      shape('Avant-bras ' + s, 'cylinder', [s * .47, 1.265, .16], [.092, .36, .1], light, { ...carved, blend: .05, rotate: [Math.PI / 2, 0, 0] }),
      shape('Main ' + s, 'sphere', [s * .37, 1.25, .47], [.12, .055, .19], light, { ...carved, blend: .03 }),
      shape('Épaule ' + s, 'sphere', [s * .47, 1.86, -.17], [.17, .15, .17], light, { ...carved, blend: .08 }),
      shape('Bracelet ' + s, 'cylinder', [s * .56, 1.62, -.16], [.13, .035, .15], gold, electrum),
    ]),
    shape('Pagne', 'box', [0, 1.1, .2], [.21, .075, .34], light, { ...carved, blend: .05 }),
    shape('Devantier', 'box', [0, .84, .555], [.125, .29, .035], lapis, lacquer),
    shape('Torse', 'cylinder', [0, 1.52, -.2], [.3, .42, .2], light, { ...carved, blend: .08 }),
    shape('Poitrine', 'sphere', [0, 1.78, -.16], [.45, .25, .25], light, { ...carved, blend: .08 }),
    shape('Cou', 'cylinder', [0, 2.06, -.12], [.13, .12, .13], light, { ...carved, blend: .04 }),
  ], [collar, signs]));
}

function sphinx() {
  const fur = stroke('Pelage gravé', { profile: 6, roughness: .9, anisotropy: 1.1 });
  for (const s of [-1, 1]) for (let i = 0; i < 90; i++) {
    const t = (i * .618) % 1, v = (i * .414) % 1, lift = .24 + .4 * v;
    dot(fur, [s * (.3 + .05 * Math.sin(Math.PI * v)), lift, .28 - t * 1.05], .036, i % 2 ? '#8d5134' : '#f4c68d', [s, .3, 0], [0, .15, 1], .4);
  }
  const band = stroke('Collier', { ...gilt, glow: .3 });
  for (let r = 0; r < 3; r++) for (let i = -9; i <= 9; i++) {
    const a = i * .12;
    dot(band, [Math.sin(a) * (.27 + .04 * r), .82 - .1 * r * Math.cos(a), .62 + .06 * r + .13 * Math.cos(a) - .13], .028, [gold, turquoise, '#c4492b'][r], [Math.sin(a), .3, 1], right);
  }
  return ancient(piece('dusk-sphinx', 'Sphinx de l’avenue', 1.16, [
    shape('Corps', 'sphere', [0, .4, -.28], [.35, .33, .92], sandstone, { ...carved, blend: .08 }),
    shape('Poitrail', 'sphere', [0, .5, .38], [.33, .42, .3], sandstone, { ...carved, blend: .12 }),
    ...[-1, 1].flatMap(s => [
      shape('Croupe ' + s, 'sphere', [s * .24, .33, -.84], [.21, .32, .36], sandstone, { ...carved, blend: .08 }),
      shape('Patte arrière ' + s, 'sphere', [s * .38, .09, -.62], [.1, .1, .36], light, { ...carved, blend: .05 }),
      shape('Patte ' + s, 'box', [s * .2, .1, .92], [.105, .1, .5], light, { ...carved, blend: .06 }),
      shape('Griffes ' + s, 'sphere', [s * .2, .1, 1.42], [.125, .11, .15], light, { ...carved, blend: .05 }),
    ]),
    shape('Cou', 'cylinder', [0, .84, .5], [.15, .16, .15], light, { ...carved, blend: .06 }),
  ], [fur, band]));
}

const plinth = crisp(piece('dusk-plinth', 'Socle aux cartouches', .9, [
  shape('Base', 'box', [0, .07, 0], [.62, .075, 1.72], dark, carved),
  shape('Dé', 'box', [0, .32, 0], [.54, .2, 1.62], stone, carved),
  shape('Bandeau', 'box', [0, .33, 0], [.553, .1, 1.632], lapis, lacquer),
  shape('Corniche', 'box', [0, .545, 0], [.6, .04, 1.69], gold, electrum),
], (() => {
  const ink = stroke('Procession de signes', { ...gilt, glow: .42 });
  for (const s of [-1, 1]) for (let i = 0; i < 14; i++) {
    const z = (i - 6.5) * .225, h = i % 4;
    line(ink, [s * .565, .26, z], [s * .565, .4, z + (h === 1 ? .07 : 0)], .014, [gold, turquoise, '#e8673c', gold][h], [s, 0, 0]);
    if (h !== 1) dot(ink, [s * .567, .395, z + .05], .028, h ? turquoise : gold, [s, 0, 0], [0, 0, 1]);
  }
  return [ink];
})()));

const needle = weather(crisp(piece('dusk-needle', 'Obélisque de granit', 1.7, [
  shape('Fût', 'box', [0, 1.42, 0], [.25, 1.42, .25], '#b4634d', { profile: 6, recipe: { secondary: 1, mix: .4, size: .12, value: .08, impasto: .3, seed: 4 }, roughness: .42 }),
  shape('Bague', 'box', [0, 2.8, 0], [.285, .05, .285], gold, electrum),
  shape('Pied', 'box', [0, .06, 0], [.42, .12, .42], dark, carved),
], [cartouche(.9, .258, .15), cartouche(1.95, .258, .15)])),
'grain', { profile: 6, recipe: { secondary: 7, mix: .25, size: .1, value: .06, impasto: .25, seed: 11 }, comb: { alignment: .86, spread: 9 } },
undefined, p => p.id === 'Fût', [0, 1, 0]);
const tip = crisp(piece('dusk-tip', 'Pointe d’électrum', .9, [
  shape('Pointe', 'pyramid', [0, 0, 0], [1, .84, 1], gold, { ...electrum, glow: .5 }),
]), .9);

const lampStand = crisp(piece('dusk-torch', 'Vasque de feu', 1.05, [
  shape('Pied', 'cylinder', [0, .07, 0], [.22, .07, .22], lapis, lacquer),
  shape('Colonne', 'cylinder', [0, .52, 0], [.085, .45, .085], '#9b5638', { roughness: .4 }),
  shape('Papyrus', 'cone', [0, .92, 0], [.21, .17, .21], turquoise, { ...enamel, rotate: [Math.PI, 0, 0] }),
  shape('Coupe', 'cylinder', [0, 1.07, 0], [.29, .055, .29], gold, electrum),
  shape('Braises', 'cylinder', [0, 1.115, 0], [.23, .035, .23], '#ff5a12', { glow: 1.9, effect: 2, effectAmount: .22 }),
]));

export function statues(b: PyramidBuilder, flame: ObjectSource) {
  const king = colossus(), guard = sphinx(), royal = kingHead(), watcher = sphinxHead();
  const giants = [-1, 1].flatMap(s => [11.35, 15.35].map((x, i) => {
    const id = `${s < 0 ? 'ouest' : 'est'}-${i + 1}`, z = 17 - .1 * i, k = 2.24;
    const tint = { tintHex: '#b9694a', tintAmount: i * .13 };
    return b.group('colosse-' + id, i ? 'Prince assis' : 'Roi assis',
      b.place(king, 'corps-' + id, [s * x, -.05, z], k, { ...tint, tag: i ? 'Prince' : 'Roi' }),
      b.place(royal, 'visage-' + id, [s * x, -.05 + 2.31 * k, z - .06 * k], k * 1.06 * HEAD_SCALE, tint));
  }));
  const avenue = [-1, 1].map(s => {
    const side = s < 0 ? 'ouest' : 'est';
    return b.group('sphinx-' + side, 'Sphinx · ' + side, ...Array.from({ length: 5 }, (_, i) => {
      const id = `${side}-${i + 1}`, z = 22.9 + i * 4.25, x = s * 12.15;
      // Turn each guard toward whoever walks up from the river.
      const yaw = s * (Math.PI / 2 - .6), reach = .54 * 1.42;
      return b.group('garde-' + id, 'Sphinx ' + (i + 1),
        b.place(plinth, 'socle-' + id, [x, 0, z], 1.42, { rotationY: yaw }),
        b.place(guard, 'sphinx-' + id, [x, .82, z], 1.42, { rotationY: yaw,
          tintHex: '#8a4b3b', tintAmount: .05 * (i % 3) }),
        b.place(watcher, 'regard-' + id, [x - Math.sin(yaw) * reach, .82 + 1.08 * 1.42, z + Math.cos(yaw) * reach], 1.42 * HEAD_SCALE, { rotationY: yaw }));
    }));
  });
  const needles = [-1, 1].flatMap(s => {
    const side = s < 0 ? 'ouest' : 'est', size = 3.35;
    return [b.place(needle, 'aiguille-' + side, [s * 19.6, -.05, 18.6], size),
      b.place(tip, 'pointe-' + side, [s * 19.6, -.05 + 3.04 * size, 18.6], .272 * size)];
  });
  const torches: string[] = [];
  const torch = (id: string, x: number, y: number, z: number, scale: number) => torches.push(b.group('feu-' + id, 'Feu ' + (torches.length + 1),
    b.place(lampStand, 'vasque-feu-' + id, [x, y, z], scale),
    b.place(flame, 'flamme-' + id, [x, y + 1.12 * scale, z], scale * .92, { castShadow: false, rotationY: x + z })));
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'o' : 'e';
    torch('porte-' + side, s * 3.75, 0, 15.95, 1.7);
    torch('large-' + side, s * 9.5, 0, 42.1, 1.5);
    torch('degre-' + side, s * 5.6, 6.98, 10.6, 1.25);
    torch('haut-' + side, s * 5.0, 13.78, 3.5, 1.15);
  }
  return b.group('gardiens', 'Gardiens de la vallée', b.group('colosses', 'Colosses assis', ...giants),
    ...avenue, b.group('aiguilles', 'Aiguilles de granit', ...needles), b.group('feux', 'Feux du soir', ...torches));
}

export function crown(b: PyramidBuilder) {
  const top = 20.52, y = top + 4.1;
  const claws = crisp(piece('dusk-crown', 'Couronne de griffes', 1.4, [
    shape('Autel', 'box', [0, .1, 0], [1.16, .11, 1.16], lapis, enamel),
    shape('Tablette', 'box', [0, .23, 0], [1.24, .035, 1.24], gold, electrum),
    ...Array.from({ length: 4 }, (_, i) => {
      const a = turn * (i + .5) / 4;
      return shape('Griffe ' + (i + 1), 'cone', [Math.cos(a) * 1.44, .6, Math.sin(a) * 1.44], [.085, .5, .085], gold,
        { ...electrum, rotate: [-.3 * Math.sin(a), 0, .3 * Math.cos(a)] });
    }),
    shape('Foyer', 'sphere', [0, .26, 0], [.62, .1, .62], '#ffb03b', { glow: 2.2, effect: 5, effectAmount: .2 }),
  ]));
  const rays = stroke('Veines du soleil', { glow: 2.2, effect: 5, effectAmount: .22 });
  for (const s of [0, 1, 2, 3]) for (let i = 0; i <= 44; i++) {
    const t = i / 44, a = (s + .5) * turn / 4, r = .82 * Math.SQRT2 * (1 - t), h = -.47 + .94 * t;
    dot(rays, [Math.cos(a) * r, h, Math.sin(a) * r], .026 - .008 * t, '#ffe2a0', [Math.cos(a), .9, Math.sin(a)], right);
  }
  const jewel = crisp(piece('dusk-pyramidion', 'Pyramidion flottant', 1.7, [
    shape('Pointe', 'pyramid', [0, 0, 0], [.82, .47, .82], '#ffb02e', { ...electrum, roughness: .16, glow: .16 }),
    shape('Ceinture', 'box', [0, -.49, 0], [.85, .04, .85], lapis, { ...enamel, roughness: .12 }),
    shape('Liseré', 'box', [0, -.54, 0], [.87, .012, .87], gold, electrum),
    shape('Contrepoint', 'pyramid', [0, -.78, 0], [.62, .23, .62], '#ffab3d', { ...electrum, glow: .3, rotate: [Math.PI, 0, 0] }),
  ], [rays]), .9);
  // The rings read as thin engraved metal: two rails with signs between them.
  const halo = (id: string, name: string, n: number, hueCycle: number, a: string, c: string) => {
    const rails = stroke('Anneau', { glow: 1.25, hueCycle, waxMetal: .4, roughness: .2 });
    const glyphs = stroke('Signes', { glow: 2, hueCycle, effect: 5, effectAmount: .12 });
    const dust = stroke('Traîne', { glow: 1.5, profile: 4, effect: 4, effectAmount: .3 });
    const count = 620, rng = randomSequence(n);
    for (let i = 0; i < count; i++) {
      const q = turn * i / count, p = [Math.cos(q), Math.sin(q)] as const, tangent: Point3 = [-p[1], 0, p[0]];
      for (const h of [0, .092]) dot(rails, [p[0], h, p[1]], .0105, i % 31 < 16 ? a : c, [p[0], .4, p[1]], tangent);
      if (i % 2) dot(dust, [p[0] * (1 + .05 * (rng() - .5)), .045 + .17 * (rng() - .5), p[1] * (1 + .05 * (rng() - .5))], .003 + .006 * rng(), a, [p[0], .4, p[1]], tangent, .8);
    }
    for (let i = 0; i < n; i++) {
      const q = turn * i / n, w = turn / n * .3, kind = i % 4, hex = i % 2 ? a : c;
      const at = (dq: number, h: number): Point3 => [Math.cos(q + dq), h, Math.sin(q + dq)], face: Point3 = [Math.cos(q), 0, Math.sin(q)];
      if (kind === 0) for (let k = 0; k < 14; k++) dot(glyphs, at(w * .75 * Math.cos(turn * k / 14), .046 + .025 * Math.sin(turn * k / 14)), .0052, hex, face);
      if (kind === 1) { line(glyphs, at(0, .02), at(0, .072), .0055, hex, face); line(glyphs, at(-w * .6, .056), at(w * .6, .056), .0055, hex, face); }
      if (kind === 2) { line(glyphs, at(-w, .024), at(0, .07), .0055, hex, face); line(glyphs, at(0, .07), at(w, .024), .0055, hex, face); }
      if (kind === 3) for (const h of [.028, .046, .064]) line(glyphs, at(-w * .7, h), at(w * .7, h), .0046, hex, face);
    }
    // Seen from below, the far half of a ring shows its inner face.
    for (const ink of [rails, glyphs]) ink.samples.push(...ink.samples.map(s => ({ ...s, normal: s.normal.map(v => -v) as Point3 })));
    return piece(id, name, 1, [], [rails, glyphs, dust]);
  };
  const embers = stroke('Pollen solaire', { glow: 2, effect: 4, effectAmount: .8 });
  const beam = stroke('Colonne de lumière', { glow: 1, profile: 4, effect: 5, effectAmount: .1 });
  const rng = randomSequence(290);
  for (let i = 0; i < 620; i++) {
    const h = rng() ** 1.5, a = i * 2.39996, r = (.12 + 1.15 * rng() ** 1.4) * (1 - .55 * h);
    dot(embers, [Math.cos(a) * r, h * 3.6, Math.sin(a) * r], .007 + .014 * rng() ** 2, i % 4 ? '#ffc85a' : '#fff0c2', front, right, .9);
  }
  // Wide, faint and stacked: the column has no edge from any angle.
  for (let i = 0; i < 90; i++) for (const [n, t] of [[[0, 0, 1], [1, 0, 0]], [[1, 0, 0], [0, 0, 1]]] as const)
    dot(beam, [0, .05 + i * .02, 0], .34 - .0012 * i, '#ffbe5c', [...n], [...t], .035);
  b.logic.gadgets.push(
    { id: 'respiration', kind: 'timer', position: [2, y, CENTER], mode: 'pingpong', seconds: 7, combine: 'overwrite' },
    { id: 'levitation', kind: 'mover', position: [2, y + .5, CENTER], cloneId: 'pyramidion', offset: [0, .5, 0], degrees: 24, continuous: false, combine: 'overwrite' },
    { id: 'orbite-interieure', kind: 'mover', position: [3, y, CENTER], cloneId: 'anneau-jour', offset: [0, 0, 0], degrees: 11, continuous: true, combine: 'overwrite' },
    { id: 'orbite-exterieure', kind: 'mover', position: [4, y, CENTER], cloneId: 'anneau-nuit', offset: [0, 0, 0], degrees: -7, continuous: true, combine: 'overwrite' },
    { id: 'coeur', kind: 'light', type: 'point', position: [0, top + 1.5, CENTER], enabled: true, combine: 'overwrite', color: '#ffb04a',
      intensity: 6, range: 17, yaw: 0, pitch: 0, angle: 90, softness: .5, pattern: 'plain', shadows: false, invert: false },
  );
  b.wire('respiration', 'levitation');
  return b.group('couronne', 'Soleil suspendu',
    b.place(claws, 'griffes', [0, top - .05, CENTER], 2.15),
    b.place(jewel, 'pyramidion', [0, y, CENTER], 2.7),
    b.place(halo('dusk-halo-day', 'Anneau du jour', 48, .02, '#ffd27a', '#ff9d4a'), 'anneau-jour', [0, y - 1.1, CENTER], 4.1, { castShadow: false, rotationZ: -.12 }),
    b.place(halo('dusk-halo-night', 'Anneau de la nuit', 64, .05, '#7fe6e0', '#a9b8ff'), 'anneau-nuit', [0, y - .3, CENTER], 5.5, { castShadow: false, rotationZ: .24 }),
    b.place(piece('dusk-embers', 'Pollen solaire', 1, [], [embers, beam]), 'pollen', [0, top + .3, CENTER], 2.2, { castShadow: false }));
}
