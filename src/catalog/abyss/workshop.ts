import type { Point3 } from '../../types.ts';
import { dot, line, polar, randomSequence, stroke, turn, up } from '../marks.ts';
import { front, piece, right, shape, type PyramidBuilder } from '../pyramid/kit.ts';
import { amber, brass, bronze, copper, crisp, dark, hazard, hoop, plate, polished, refine, rivet, rod, rust, scuffs, steel, wood, worn } from './finish.ts';
import { table } from './laboratory.ts';

export const BELL: Point3 = [12, 1.75, 4.3];

function divingBell() {
  const glass = stroke('Hublots', { glow: 1.0, roughness: .08 }), heads = stroke('Rivets', { ...brass }), wear = stroke('Éclats de peinture', { profile: 9, roughness: .7 });
  const faces = [0, 1, 2, 3].map(i => i * turn / 4 + .55), yellow = { roughness: .34, waxMetal: -.12, recipe: { secondary: 9 as const, mix: .16, size: .12, value: .08, impasto: .2, seed: 20 } };
  for (const a of faces) {
    const n: Point3 = [Math.cos(a), 0, Math.sin(a)], t: Point3 = [-n[2], 0, n[0]];
    for (let i = 0; i < 260; i++) {
      const q = .27 * Math.sqrt((i + .5) / 260), c = i * 2.39996, x = q * Math.cos(c), y = q * Math.sin(c);
      dot(glass, [n[0] * .83 + t[0] * x, .12 + y, n[2] * .83 + t[2] * x], .05, y - x > .12 ? '#d6fbff' : y > -.05 ? '#3fb6d8' : '#176a9c', n);
    }
    for (let i = 0; i < 12; i++) { const c = turn * i / 12; rivet(heads, [n[0] * .93 + t[0] * .35 * Math.cos(c), .12 + .35 * Math.sin(c), n[2] * .93 + t[2] * .35 * Math.cos(c)], n, .024); }
  }
  for (let i = 0; i < 44; i++) { const a = turn * i / 44; rivet(heads, polar([0, -.5, 0], .8, a), [Math.cos(a), -.3, Math.sin(a)], .024); }
  scuffs(wear, 620, 150, [rust, '#c9881d', '#ffe08a'], .045, (u, v) => {
    const a = u * Math.PI, y = v * .8, r = .865 * Math.sqrt(Math.max(.05, 1 - (y / 1.05) ** 2));
    return [[r * Math.cos(a), y, r * Math.sin(a)], [Math.cos(a), y * .7, Math.sin(a)]];
  }, .5);
  return worn(crisp(piece('hublot-bell', 'Cloche de plongée', 1.24, [
    shape('Coque jaune', 'sphere', [0, 0, 0], [.86, 1.05, .86], '#f0a91e', yellow),
    shape('Ceinture', 'cylinder', [0, -.5, 0], [.8, .055, .8], bronze, brass), shape('Coiffe', 'cylinder', [0, .86, 0], [.52, .07, .52], bronze, brass),
    shape('Base', 'cylinder', [0, -.93, 0], [.56, .09, .56], '#7e4426', brass),
    ...faces.flatMap((a, i) => {
      const at = (r: number): Point3 => [Math.cos(a) * r, .12, Math.sin(a) * r];
      return [rod('Cadre ' + i, at(.6), at(.93), .42, bronze, brass), rod('Œil ' + i, at(.835), at(1.1), .28, '#1b5f86', { cut: true })];
    }),
    ...Array.from({ length: 8 }, (_, i) => rod('Panier ' + i, polar([0, -.5, 0], .84, i * turn / 8), polar([0, -1.12, 0], .62, i * turn / 8), .032, copper, brass)),
    shape('Anneau de panier', 'cylinder', [0, -1.12, 0], [.66, .035, .66], bronze, brass),
    rod('Attache', [0, .9, 0], [0, 1.16, 0], .12, bronze, brass),
    // Links above the bell slide inside the crane housing as it moves.
    ...Array.from({ length: 9 }, (_, i) => shape('Maillon ' + i, 'capsule', [0, 1.22 + i * .15, 0], i % 2 ? [.03, .11, .075] : [.075, .11, .03], '#8894aa', { ...polished, blend: .004 })),
  ], [wear, glass, heads])), p => /Ceinture|Coiffe|Base|Cadre/.test(p.id));
}

function crane() {
  const marks = stroke('Bande jaune', { roughness: .5 });
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) line(marks, [s * 1.9 - .07, .5 + i * .17, .125], [s * 1.9 + .07, .58 + i * .17, .125], .03, i % 2 ? hazard : '#22242c', front);
  const wheel = (y: number, r: number) => [
    ...hoop('Poulie', [0, y, .22], r, r * .78, .06, bronze, brass),
    ...[0, 1, 2].map(i => shape('Rayon ' + i, 'box', [0, y, .22], [r * .85, .035, .035], copper, { ...brass, rotate: [0, 0, i * Math.PI / 3] })), shape('Moyeu', 'cylinder', [0, y, .22], [.09, .09, .09], copper, { ...polished, rotate: [Math.PI / 2, 0, 0] })];
  return worn(crisp(piece('hublot-crane', 'Palan', 1, [
    ...wheel(4.16, .42), shape('Poutre', 'box', [0, 4.16, 0], [2.1, .15, .1], steel, plate), shape('Semelle', 'box', [0, 4.0, 0], [2.1, .035, .17], bronze, brass), shape('Semelle haute', 'box', [0, 4.32, 0], [2.1, .035, .17], bronze, brass),
    shape('Logement', 'box', [0, 3.86, 0], [.26, .24, .2], bronze, brass),
    ...[-1, 1].flatMap(s => [shape('Poteau ' + s, 'box', [s * 1.9, 2.05, 0], [.1, 2.05, .1], steel, plate), shape('Platine ' + s, 'box', [s * 1.9, .05, 0], [.24, .05, .24], bronze, brass),
      rod('Jambe de force ' + s, [s * 1.85, 3.2, 0], [s * 1.1, 4.0, 0], .055, bronze, brass)]),
  ], [marks])), p => /Semelle|Platine|Logement/.test(p.id));
}

function pit() {
  const band = stroke('Couronne de sécurité', { roughness: .5 }), light = stroke('Lueur de la fosse', { glow: 1.1, effect: 5, effectAmount: .08 }), bars = stroke('Grille', { ...dark, roughness: .4 });
  for (let i = 0; i < 180; i++) for (let k = 0; k < 3; k++) dot(band, polar([0, .034, 0], 1.48 + .07 * k, turn * (i + k * .8) / 180), .046, Math.floor(i / 6) % 2 ? hazard : '#22242c', up);
  for (let i = 0; i < 700; i++) { const q = Math.sqrt((i + .5) / 700); dot(light, polar([0, .012, 0], 1.38 * q, i * 2.39996), .07, q > .8 ? '#0a2c40' : q > .45 ? '#14718c' : '#3ed0d8', up); }
  for (let i = -8; i <= 8; i++) { const x = i * .165, h = Math.sqrt(Math.max(0, 1.4 ** 2 - x * x)); line(bars, [x, .035, -h], [x, .035, h], .026, '#2b2f3f', up); line(bars, [-h, .037, x], [h, .037, x], .022, '#4a3a38', up); }
  return piece('hublot-pit', 'Fosse grillagée', 1, [], [light, bars, band]);
}

function toolboard() {
  const metal = stroke('Clés', { ...polished, roughness: .25, glow: .06 }), heads = stroke('Rivets', { ...brass });
  for (let i = 0; i < 4; i++) {
    const x = -.78 + i * .27, l = .46 - i * .065;
    line(metal, [x, -l / 2, .07], [x, l / 2, .07], .036, '#9db0cc', front);
    for (const s of [-1, 1]) for (let k = 1; k < 9; k++) { const a = (s > 0 ? 1.57 : -1.57) + k * turn / 9; dot(metal, [x + .07 * Math.cos(a), s * (l / 2 + .06) + .07 * Math.sin(a), .075], .035, '#b9c8de', front); }
  }
  line(metal, [.52, -.26, .07], [.52, .18, .07], .036, '#a25c33', front); line(metal, [.38, .23, .08], [.66, .23, .08], .075, '#9db0cc', front);
  for (const x of [-.98, 0, .98]) for (const y of [-.47, .47]) rivet(heads, [x, y, .055], front, .024);
  return crisp(piece('hublot-tools', 'Panneau d’outils', 1, [shape('Panneau', 'box', [0, 0, 0], [1.05, .54, .045], '#31456d', plate), shape('Cadre haut', 'box', [0, .54, .02], [1.1, .04, .06], bronze, brass), shape('Cadre bas', 'box', [0, -.54, .02], [1.1, .04, .06], bronze, brass)], [metal, heads]));
}

const gear = piece('hublot-gear', 'Roue dentée', 1.2, [
  ...hoop('Jante', [0, 0, 0], .6, .42, .06, bronze, brass),
  ...Array.from({ length: 16 }, (_, i) => shape('Dent ' + i, 'box', [.65 * Math.cos(i * turn / 16), .65 * Math.sin(i * turn / 16), 0], [.075, .055, .058], bronze, { ...brass, rotate: [0, 0, i * turn / 16] })),
  ...[0, 1, 2].map(i => shape('Bras ' + i, 'box', [0, 0, 0], [.46, .05, .04], copper, { ...brass, rotate: [0, 0, i * Math.PI / 3] })), shape('Moyeu', 'cylinder', [0, 0, 0], [.13, .1, .13], copper, { ...polished, rotate: [Math.PI / 2, 0, 0] })]);

const vise = piece('hublot-vise', 'Étau et pièces', 1.5, [
  shape('Base', 'box', [-.7, 1.0, 0], [.13, .05, .12], '#43598a', plate), shape('Mors fixe', 'box', [-.7, 1.12, -.09], [.12, .09, .05], '#4f68a0', plate), shape('Mors mobile', 'box', [-.7, 1.12, .1], [.12, .09, .05], '#4f68a0', plate),
  rod('Vis', [-.7, 1.08, -.05], [-.7, 1.08, .32], .024, copper, polished), rod('Barre', [-.84, 1.08, .3], [-.56, 1.08, .3], .014, copper, polished),
  shape('Boîte rouge', 'box', [.1, 1.08, -.08], [.24, .12, .13], '#c23d27', { roughness: .4, waxMetal: -.1 }), rod('Anse', [-.05, 1.25, -.08], [.25, 1.25, -.08], .016, copper, polished),
  shape('Lampe', 'sphere', [.95, 1.12, -.1], [.1, .15, .1], amber, { glow: 1.7 }), shape('Pied de lampe', 'cylinder', [.95, .97, -.1], [.12, .03, .12], bronze, brass), shape('Chapeau', 'cone', [.95, 1.28, -.1], [.13, .07, .13], bronze, brass)]);

function crate() {
  const grain = stroke('Veines', { profile: 9, anisotropy: 4, roughness: .8 }), rng = randomSequence(5);
  for (let i = 0; i < 140; i++) { const s = i % 2 ? 1 : -1, x = rng() * .8 - .4, y = .08 + rng() * .68; i % 4 < 2 ? dot(grain, [x, y, s * .405], .032, '#7a4223', [0, 0, s], right, .5) : dot(grain, [s * .405, y, x], .032, '#d8925a', [s, 0, 0], front, .5); }
  return crisp(piece('hublot-crate', 'Caisse', 1.05, [
    shape('Caisse', 'box', [0, .42, 0], [.4, .4, .4], '#a9683c', wood),
    ...[-1, 1].flatMap(s => [shape('Bas ' + s, 'box', [0, .07, s * .41], [.44, .06, .03], '#7d4527', wood), shape('Haut ' + s, 'box', [0, .77, s * .41], [.44, .06, .03], '#7d4527', wood),
      shape('Croix ' + s, 'box', [0, .42, s * .41], [.46, .05, .025], '#8f5230', { ...wood, rotate: [0, 0, s * .72] }), shape('Côté ' + s, 'box', [s * .41, .77, 0], [.03, .06, .44], '#7d4527', wood), shape('Pied ' + s, 'box', [s * .41, .07, 0], [.03, .06, .44], '#7d4527', wood)]),
  ], [grain]));
}

function ropes() {
  const cord = stroke('Cordage', { profile: 7, roughness: .9, ruffle: .2 });
  for (let j = 0; j < 7; j++) for (let i = 0; i < 90; i++) {
    const a = turn * i / 90, r = .42 - .03 * (j % 2), b = i * .8 + j;
    for (let k = 0; k < 4; k++) { const c = b + k * 1.57, n: Point3 = [Math.cos(a) * Math.cos(c), Math.sin(c), Math.sin(a) * Math.cos(c)]; dot(cord, [r * Math.cos(a) + n[0] * .05, .07 + j * .088 + n[1] * .05, r * Math.sin(a) + n[2] * .05], .042, k % 2 ? '#d9a566' : '#b57b42', n, [-Math.sin(a), .5, Math.cos(a)]); }
  }
  return piece('hublot-rope', 'Glène de cordage', 1, [shape('Touret', 'cylinder', [0, .32, 0], [.3, .34, .3], '#7d4527', wood)], [cord]);
}

function helmets() {
  const glass = stroke('Vitre', { glow: .7, roughness: .06 });
  for (let i = 0; i < 60; i++) { const q = .1 * Math.sqrt(i / 60), a = i * 2.4; dot(glass, [q * Math.cos(a), .24 + q * Math.sin(a), .235], .026, i < 20 ? '#a9f3ff' : '#1f7fa8', front); }
  return worn(piece('hublot-helmet', 'Casque de scaphandre', 1.6, [
    ...hoop('Cercle', [0, .24, .21], .14, .105, .05, copper, polished), shape('Casque', 'sphere', [0, .24, 0], [.22, .23, .22], copper, { ...brass, roughness: .25 }), shape('Collerette', 'cylinder', [0, .03, 0], [.25, .035, .22], bronze, brass),
    ...[-1, 1].map(s => shape('Lucarne ' + s, 'sphere', [s * .21, .24, 0], [.03, .08, .08], bronze, brass)), rod('Prise d’air', [0, .4, -.12], [0, .46, -.26], .035, bronze, brass)], [glass]), p => p.id === 'Collerette');
}

function dial() {
  const face = stroke('Cadran', { glow: .5, roughness: .4 });
  for (let i = 0; i < 160; i++) { const q = .3 * Math.sqrt(i / 160), a = i * 2.4; dot(face, [q * Math.cos(a), q * Math.sin(a), .05], .042, '#f0dcab', front); }
  for (let i = 0; i < 13; i++) { const a = (i - 1) * .26; line(face, [.21 * Math.cos(a), .21 * Math.sin(a), .057], [.27 * Math.cos(a), .27 * Math.sin(a), .057], .011, i > 9 ? '#c2331f' : '#2a1b17', front); }
  return piece('hublot-dial', 'Manomètre du palan', 1.2, [...hoop('Lunette', [0, 0, .03], .36, .3, .06, copper, polished), shape('Fond', 'cylinder', [0, 0, 0], [.33, .03, .33], bronze, { ...brass, rotate: [Math.PI / 2, 0, 0] })], [face]);
}
const needle = piece('hublot-needle', 'Aiguille du palan', 1.75, [rod('Aiguille', [-.05, 0, 0], [.22, 0, 0], .017, '#c2331f', { glow: .4 }, true), shape('Pivot', 'sphere', [0, 0, 0], [.035, .035, .03], copper, polished)]);

export function workshop(b: PyramidBuilder) {
  const box = crate(), [x, , z] = BELL, side = { rotationY: Math.PI / 2 };
  return b.group('atelier', 'Atelier de maintenance',
    b.group('palan', 'Palan et cloche', b.place(crane(), 'portique', [x, 0, z]), b.place(refine(divingBell(), 1.4), 'cloche', [...BELL], 1 / 1.4), b.place(pit(), 'fosse', [x, 0, z]),
      b.place(dial(), 'manometre', [x - 1.9, 1.9, z + .14]), b.place(needle, 'aiguille', [x - 1.9, 1.9, z + .23], 1, { rotationZ: 1.05 })),
    b.group('etabli-atelier', 'Établi', b.place(table('hublot-bench', 'Établi de l’atelier', '#7a3a2c'), 'table-atelier', [8.15, 0, 3.75], 1, side), b.place(vise, 'etau', [8.15, 0, 3.75], 1, side),
      b.place(toolboard(), 'outils', [7.32, 2.0, 3.6], 1, side)),
    b.group('reserve', 'Réserve', b.place(box, 'caisse-1', [14.2, 0, 9.9], 1.1, { rotationY: .2 }), b.place(box, 'caisse-2', [13.1, 0, 10.4], .9, { rotationY: -.3 }), b.place(box, 'caisse-3', [14.15, .9, 9.95], .75, { rotationY: .7 }),
      b.place(ropes(), 'cordage', [14.1, 0, 8.2], 1.15), b.place(helmets(), 'casque', [13.1, .74, 10.4], 1.25, { rotationY: -2.5 })),
    b.group('engrenages', 'Engrenages', b.place(gear, 'roue-grande', [14.9, 2.3, 6.1], 1.25, { rotationY: -Math.PI / 2 }), b.place(gear, 'roue-petite', [14.88, 1.62, 7.3], .72, { rotationY: -Math.PI / 2, rotationZ: .2 })));
}
