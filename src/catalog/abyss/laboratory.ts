import type { Point3 } from '../../types.ts';
import { dot, line, polar, randomSequence, stroke, turn, up } from '../marks.ts';
import { front, piece, right, shape, type PyramidBuilder } from '../pyramid/kit.ts';
import { brass, bronze, copper, crisp, dark, pipe, plate, polished, rivet, rod, steel, wood, worn } from './finish.ts';
import { jellyfish } from './ocean.ts';

/** Unit tank. Water is a thin shell of light, never an opaque wall. */
function tank() {
  const H = 2.5, heads = stroke('Rivets', { ...brass }), glass = stroke('Verre', { roughness: .06, glow: .22, waxMetal: .1 });
  const water = stroke('Eau éclairée', { glow: .62, waxMetal: -.5, roughness: .4 }), shine = stroke('Reflets verticaux', { glow: 1.1, roughness: .1 });
  const bubbles = stroke('Bulles', { glow: 1.1, effect: 4, effectAmount: .8 }), rng = randomSequence(66);
  for (let i = 0; i < 24; i++) for (const [y, r] of [[.2, 1.07], [H + .68, 1.05]]) {
    const a = turn * i / 24;
    rivet(heads, polar([0, y, 0], r, a), [Math.cos(a), 0, Math.sin(a)], .03);
  }
  for (let j = 0; j < 26; j++) for (let i = 0; i < 52; i++) {
    const a = turn * (i + .5 * (j % 2)) / 52, t = j / 25, n: Point3 = [Math.cos(a), 0, Math.sin(a)];
    dot(glass, polar([0, .42 + t * H, 0], .93, a), .1, t > .86 ? '#9af3ef' : t > .4 ? '#2aa7c9' : '#1b6fb0', n, up, t > .93 ? .5 : .13);
    // The far inside of the cylinder carries the deep colour.
    dot(water, polar([0, .42 + t * H, 0], .88, a), .1, t > .8 ? '#39b9cf' : t > .35 ? '#135f96' : '#2c3f9a', [-n[0], 0, -n[2]], up, .62);
  }
  for (let i = 0; i < 420; i++) {
    const q = .9 * Math.sqrt((i + .5) / 420), a = i * 2.39996;
    dot(water, polar([0, .43, 0], q, a), .075, q < .35 + .2 * rng() ? '#c458c9' : q < .6 + .2 * rng() ? '#7f4bc4' : '#3f40a6', up);
    dot(water, polar([0, H + .36, 0], q, a), .075, '#7ff0ea', [0, -1, 0]);
  }
  for (const a of [.72, 2.5, 4.3]) line(shine, polar([0, .75, 0], .955, a), polar([0, H + .1, 0], .955, a), a === .72 ? .012 : .026, '#dffcff', [Math.cos(a), 0, Math.sin(a)], .01);
  for (const d of shine.samples) d.opacity = .3;
  for (let i = 0; i < 130; i++) dot(bubbles, polar([0, .5 + rng() * (H - .4), 0], .8 * Math.sqrt(rng()), turn * rng()), .012 + .018 * rng(), '#c9fdff', front, right, .7);
  const turned = (id: string, y: number, r: number, h: number, hex: string, options: object) => shape(id, 'cylinder', [0, y, 0], [r, h, r], hex, options);
  return worn(crisp(piece('hublot-tank', 'Cuve aux méduses', .98, [
    turned('Embase', .08, 1.2, .08, '#6e3a24', brass), turned('Socle', .22, 1.04, .14, bronze, brass), turned('Joint', .38, 1.0, .035, copper, polished),
    turned('Collerette', H + .46, 1.0, .05, copper, polished), turned('Couvercle', H + .66, 1.02, .16, bronze, brass), turned('Dôme', H + .87, .8, .06, steel, plate),
    shape('Valve', 'cylinder', [0, H + 1.02, 0], [.16, .12, .16], copper, brass),
    ...Array.from({ length: 4 }, (_, i) => rod('Tirant ' + i, polar([0, .3, 0], .99, i * turn / 4 + .4), polar([0, H + .5, 0], .99, i * turn / 4 + .4), .03, copper, brass)),
  ], [water, bubbles, glass, shine, heads])), p => /Embase|Socle|Couvercle/.test(p.id));
}

export function table(id: string, name: string, drawers: string) {
  const grain = stroke('Veines du bois', { profile: 9, anisotropy: 4, roughness: .7 }), rng = randomSequence(id.length);
  for (let i = 0; i < 170; i++) dot(grain, [rng() * 2.5 - 1.25, .962, rng() * .7 - .35], .03 + .03 * rng(), i % 3 ? '#7a4223' : '#d8925a', up, right, .5);
  return crisp(piece(id, name, 1.15, [
    shape('Plateau', 'box', [0, .9, 0], [1.3, .055, .4], '#b06a3c', wood),
    shape('Chant', 'box', [0, .83, .36], [1.28, .04, .03], bronze, brass),
    ...[-1, 1].flatMap(s => [-1, 1].map(t => shape(`Pied ${s} ${t}`, 'box', [s * 1.18, .42, t * .32], [.06, .43, .06], '#7d4527', wood))),
    shape('Entretoise', 'box', [0, .2, 0], [1.16, .035, .3], '#8f5230', wood),
    shape('Caisson', 'box', [.72, .56, 0], [.36, .25, .33], drawers, plate),
    ...[0, 1].flatMap(i => [shape('Tiroir ' + i, 'box', [.72, .44 + .24 * i, .34], [.31, .09, .02], steel, plate),
      shape('Poignée ' + i, 'sphere', [.72, .44 + .24 * i, .38], [.07, .03, .035], copper, polished)]),
  ], [grain]));
}

function samples() {
  const glass = stroke('Bocaux', { roughness: .05, glow: .25 }), life = stroke('Échantillons', { glow: .9, effect: 5, effectAmount: .15 });
  const pages = stroke('Carnet', { glow: .22, roughness: .9 }), ink = stroke('Croquis', { glow: .4 });
  const jars: [number, number, number, string][] = [[-1.0, -.12, .13, '#ff6a4f'], [-.68, .1, .1, '#ffd6a0'], [-.4, -.14, .15, '#ff77c8'], [1.08, -.1, .13, '#7df0d0']];
  for (const [x, z, r, hex] of jars) {
    for (let j = 0; j < 10; j++) for (let i = 0; i < 20; i++) {
      const a = turn * i / 20;
      dot(glass, polar([x, .99 + j * .032, z], r, a), .03, '#8fdbe8', [Math.cos(a), 0, Math.sin(a)], up, .2);
    }
    for (let k = 0; k < 5; k++) line(life, [x, .98, z], polar([x, 1.13 + .05 * (k % 3), z], r * .62, k * 1.26), .022, hex, [Math.cos(k), .3, 1], .012);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++)
    dot(pages, [.12 + s * (.02 + i * .021), .985 + .022 * Math.sin(i * .36), .1 + (j - 4) * .032], .024, '#f6e8c6', [s * -.2, 1, 0]);
  for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; dot(ink, [.22 + .05 * Math.cos(a), 1.012, .08 - .045 * Math.sin(a)], .007, '#9b3d7d', up); }
  for (let i = 0; i < 5; i++) line(ink, [.19 + i * .016, 1.012, .09], [.185 + i * .018, 1.012, .17], .005, '#9b3d7d', up);
  for (let i = 0; i < 7; i++) line(ink, [-.05, 1.012, .0 + i * .032], [.07, 1.012, .0 + i * .032], .004, '#54433a', up);
  return piece('hublot-samples', 'Échantillons et microscope', 1.7, [
    ...jars.flatMap(([x, z, r], i) => [shape('Bouchon ' + i, 'cylinder', [x, 1.33, z], [r * 1.02, .03, r * 1.02], '#b27848', wood)]),
    shape('Base du microscope', 'box', [.68, .98, 0], [.11, .025, .14], bronze, brass),
    rod('Potence', [.68, 1, -.1], [.68, 1.27, -.12], .028, bronze, brass), rod('Tube optique', [.68, 1.12, .07], [.68, 1.42, -.06], .038, copper, polished),
    shape('Platine', 'cylinder', [.68, 1.08, .05], [.075, .012, .075], copper, polished), shape('Oculaire', 'sphere', [.68, 1.43, -.065], [.048, .03, .048], '#25334f', dark),
  ], [life, glass, pages, ink]);
}

const stool = () => piece('hublot-stool', 'Tabouret', 1.3, [
  shape('Assise', 'cylinder', [0, .55, 0], [.24, .035, .24], '#b06a3c', wood),
  ...[0, 1, 2].map(i => rod('Pied ' + i, polar([0, .53, 0], .12, i * turn / 3), polar([0, 0, 0], .24, i * turn / 3), .025, '#7d4527', wood)),
]);

function sketches() {
  const sheet = stroke('Papier', { glow: .16, roughness: .95 }), ink = stroke('Encre', { glow: .5 });
  for (let k = 0; k < 3; k++) {
    const x = (k - 1) * .72;
    for (let i = 0; i < 13; i++) for (let j = 0; j < 17; j++) dot(sheet, [x + (i - 6) * .042, (j - 8) * .042, .03], .034, (i + j) % 5 ? '#eadcb9' : '#d8c59a', front);
    for (let i = 0; i <= 18; i++) { const a = Math.PI * i / 18; dot(ink, [x + .15 * Math.cos(a), .08 + .13 * Math.sin(a), .04], .012, ['#a13f86', '#2a7fa8', '#b4513a'][k], front); }
    line(ink, [x - .15, .08, .04], [x + .15, .08, .04], .008, '#55394f', front);
    for (let i = 0; i < 6; i++) for (let t = 0; t < 10; t++) dot(ink, [x - .11 + i * .044 + .014 * Math.sin(t + i), .06 - t * .027, .04], .007, ['#a13f86', '#2a7fa8', '#b4513a'][k], front);
  }
  return piece('hublot-sketches', 'Croquis de méduses', 1.2, [shape('Tasseau', 'box', [0, .38, 0], [1.1, .025, .03], '#8f5230', wood), shape('Tasseau bas', 'box', [0, -.38, 0], [1.1, .025, .03], '#8f5230', wood)], [sheet, ink]);
}

export const JELLIES = [
  ['grande-1', -13.35, 2.55, 4.75, 1.3], ['grande-2', -13.72, 1.3, 4.3, .62], ['grande-3', -12.9, 1.75, 5.2, .58], ['nord', -11.7, 2.05, 2.95, .84], ['sud', -13.45, 2.05, 7.7, .9],
] as const;

export function laboratory(b: PyramidBuilder) {
  const vessel = tank(), pink = jellyfish('jelly-rose', 'Méduse rose', ['#b33df0', '#ff63c9', '#ffd3f2']);
  const signal = b.place(piece('hublot-signal', 'Voyant du courant', 1.6, [
    shape('Boîtier', 'box', [0, 0, 0], [.16, .22, .06], bronze, brass), shape('Lentille', 'sphere', [0, .05, .06], [.09, .09, .06], '#5df2ea', { glow: 1.6, roughness: .1 }),
    shape('Plaque', 'box', [0, -.13, .06], [.1, .03, .01], copper, polished)]), 'voyant', [-7.22, 1.75, 8.5], 1, { rotationY: -Math.PI / 2 });
  const feed = piece('hublot-feed', 'Alimentation des cuves', 1, [
    ...pipe('Collecteur', [[-13.4, 4.1, 2.4], [-13.4, 4.1, 7.5], [-13.4, 3.2, 7.5]], .09), ...pipe('Dérivation', [[-13.4, 4.1, 2.4], [-11.7, 4.1, 2.4], [-11.7, 3.3, 2.9]], .07, '#5f7cae', plate)]);
  return b.group('laboratoire', 'Laboratoire des méduses',
    b.group('cuves', 'Cuves', b.place(vessel, 'cuve-grande', [-13.35, 0, 4.75], 1.02), b.place(vessel, 'cuve-nord', [-11.7, 0, 2.95], .66), b.place(vessel, 'cuve-sud', [-13.45, 0, 7.7], .7)),
    b.group('meduses-roses', 'Méduses roses', ...JELLIES.map(([id, x, y, z, s], i) => b.place(pink, 'rose-' + id, [x, y, z], s, { rotationY: i * 1.3, castShadow: false }))),
    b.group('etabli-labo', 'Table d’étude', b.place(table('hublot-table', 'Établi', '#3c5488'), 'table-labo', [-8.15, 0, 3.75], 1, { rotationY: -Math.PI / 2 }),
      b.place(samples(), 'echantillons', [-8.15, 0, 3.75], 1, { rotationY: -Math.PI / 2 }), b.place(stool(), 'tabouret', [-9.15, 0, 4.3])),
    b.place(feed, 'alimentation', [0, 0, 0]), b.place(sketches(), 'croquis', [-4.6, 1.62, 11.72], 1, { rotationY: Math.PI }), signal);
}
