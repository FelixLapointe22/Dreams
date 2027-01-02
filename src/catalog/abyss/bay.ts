import type { Point3 } from '../../types.ts';
import { dot, line, stroke, turn } from '../marks.ts';
import { front, piece, right, shape, type PyramidBuilder } from '../pyramid/kit.ts';
import { amber, backing, brass, bronze, copper, crisp, dark, hazard, hoop, hull, lightNet, pipe, plate, polished, refine, rivet, rod, rust, scuffs, steel, weather, worn } from './finish.ts';
import { HALL } from './hull.ts';

export const BAY_CENTER: Point3 = [0, 3.2, 0];
/** The project opens on the view behind the armour. Play closes it first. */
export const LEAF = { up: [0, 6.35, -.7] as Point3, down: [0, .05, -.7] as Point3, shut: [0, 3.2, -.7] as Point3 };
const flat = { rotate: [Math.PI / 2, 0, 0] as Point3 };

/** The hall ends in a ribbed disc pierced by the bay. */
function facade() {
  const k = 2, cy = (BAY_CENTER[1] - HALL.y) / k, heads = stroke('Rivets', { ...brass });
  const streaks = stroke('Coulures', { profile: 9, anisotropy: .3, roughness: .8 });
  for (const s of [-1, 1]) for (const [r, n] of [[3.34, 120], [2.5, 84]]) for (let i = 0; i < n; i++) {
    const a = turn * i / n, x = r * Math.cos(a), y = r * Math.sin(a);
    if (Math.hypot(x, y - cy) > 1.8) rivet(heads, [x, y, s * .085], [0, 0, s], .022, '#7d93b8');
  }
  scuffs(streaks, 15, 420, [rust, '#182238', '#3f8a80', '#566b95'], .1, (u, v) => {
    const a = u * Math.PI, r = 1.75 + 1.6 * Math.abs(v), s = v > 0 ? 1 : -1;
    return [[r * Math.cos(a), r * Math.sin(a), s * .075], [0, 0, s], right];
  }, .34);
  const ribs = Array.from({ length: 16 }, (_, i) => {
    const a = turn * (i + .5) / 16, x = Math.cos(a), y = Math.sin(a);
    return shape('Raidisseur ' + i, 'box', [2.5 * x, 2.5 * y + cy * .28, 0], [.92, .045, .105], steel, { ...dark, rotate: [0, 0, a] });
  });
  return crisp(piece('hublot-facade', 'Façade de la baie', 1.06, [
    shape('Disque', 'cylinder', [0, 0, 0], [3.52, .07, 3.52], hull, { ...plate, ...flat }), ...ribs,
    shape('Percement', 'cylinder', [0, cy, 0], [1.44, .4, 1.44], bronze, { ...brass, cut: true, ...flat }),
  ], [backing(7, 7, '#111a2e', (u, v) => [u, v, 0], front, (x, y) => Math.hypot(x, y) < 3.4 && Math.hypot(x, y - cy) > 1.6), streaks, heads]));
}

function ring() {
  const engraved = stroke('Graduations', { ...brass, glow: .12 });
  for (const s of [-1, 1]) for (let i = 0; i < 96; i++) {
    const a = turn * i / 96, x = Math.cos(a), y = Math.sin(a), long = i % 6 ? .05 : .11;
    line(engraved, [x * 2.93, y * 2.93, s * .372], [x * (2.93 + long), y * (2.93 + long), s * .372], .011, '#2a1410', [0, 0, s]);
  }
  const bolts = Array.from({ length: 16 }, (_, i) => {
    const a = turn * (i + .5) / 16, x = 3.28 * Math.cos(a), y = 3.28 * Math.sin(a);
    return [-1, 1].flatMap(s => [
      shape(`Rondelle ${i} ${s}`, 'cylinder', [x, y, s * .31], [.2, .035, .2], '#6d3a22', { ...brass, ...flat }),
      shape(`Rivet ${i} ${s}`, 'sphere', [x, y, s * .34], [.14, .14, .1], copper, { ...polished, roughness: .28 })]);
  }).flat();
  const rim = crisp(piece('hublot-ring', 'Anneau de bronze', .95, [
    ...hoop('Couronne intérieure', [0, 0, 0], 3.1, 2.8, .36, copper, brass),
    ...hoop('Couronne', [0, 0, 0], 3.56, 2.82, .29, bronze, brass).slice(0, 1),
    shape('Passage', 'cylinder', [0, 0, 0], [2.8, .7, 2.8], copper, { ...brass, cut: true, ...flat }),
    ...bolts,
  ], [engraved]), .5);
  return worn(rim, p => p.id.startsWith('Couronne'));
}

/** Two armoured leaves meet on a toothed seam and retract behind the facade. */
function leaf(s: 1 | -1) {
  const heads = stroke('Rivets', { ...brass }), seam = stroke('Filet d’alerte', { glow: .9 });
  const scratches = stroke('Éraflures', { profile: 9, anisotropy: 2.6, roughness: .5 });
  for (let j = 0; j < 4; j++) for (let i = 0; i <= 14; i++) for (const t of [-1, 1])
    rivet(heads, [(i - 7) * .42, s * (.33 + .78 * j), t * .2], [0, 0, t], .036, '#8ba0c6');
  for (let i = -14; i < 14; i++) dot(seam, [(i + .5) * .21, s * .1, .135], .07, i % 2 ? hazard : '#30240f', front, [1, .5, 0], .85);
  scuffs(scratches, 300 + s, 260, [rust, '#6d83ad', '#1a2440', bronze], .1, (u, v) => [[u * 2.9, s * (1.6 + 1.45 * v), .135], front, right], .42);
  return weather(crisp(piece(s > 0 ? 'hublot-leaf-up' : 'hublot-leaf-down', s > 0 ? 'Volet supérieur' : 'Volet inférieur', .92, [
    shape('Plaque', 'box', [0, s * 1.56, 0], [3.12, 1.56, .12], '#33436a', plate),
    ...[0, 1, 2, 3].map(j => shape('Renfort ' + j, 'box', [0, s * (.33 + .78 * j), 0], [3.1, .1, .18], steel, plate)),
    ...Array.from({ length: 6 }, (_, i) => shape('Dent ' + i, 'box', [(i - 2.5) * 1.04 + s * .26, 0, 0], [.24, .1, .115], bronze, { ...brass })),
  ], [scratches, seam, heads])), 'oxydes', { color: [.2, .07, .03], roughness: .85 }, { mode: 'grooves', width: .09 });
}

const tracks = () => worn(piece('hublot-tracks', 'Glissières', .8, [-1, 1].flatMap(s => [
  shape('Rail ' + s, 'box', [s * 3.3, 0, 0], [.13, 6.1, .26], bronze, brass),
  shape('Gorge ' + s, 'box', [s * 3.15, 0, 0], [.08, 6.2, .2], '#1a2033', { cut: true }),
  ...[-1, 1].map(t => shape(`Butée ${s} ${t}`, 'box', [s * 3.3, t * 6.1, 0], [.22, .12, .32], steel, plate)),
])));

function lantern() {
  const light = stroke('Filament', { glow: 1.7, effect: 5, effectAmount: .1 });
  for (let i = 0; i < 260; i++) {
    const y = 1 - 2 * (i + .5) / 260, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    const n: Point3 = [r * Math.cos(a), y, r * Math.sin(a)], t = Math.abs(y);
    dot(light, [n[0] * .225, y * .34, n[2] * .225], .055, t < .3 ? '#fff0b8' : t < .65 ? '#ffc75c' : '#ff8f2a', n);
  }
  const bars = Array.from({ length: 6 }, (_, i) => {
    const a = turn * i / 6, at = (y: number, r: number): Point3 => [r * Math.cos(a), y, r * Math.sin(a)];
    return [rod(`Cage ${i} haut`, at(.39, .2), at(.14, .3), .022, bronze, brass), rod(`Cage ${i}`, at(.15, .3), at(-.15, .3), .022, bronze, brass),
      rod(`Cage ${i} bas`, at(-.14, .3), at(-.39, .2), .022, bronze, brass)];
  }).flat();
  return worn(piece('hublot-lantern', 'Lampe à cage', 1.45, [
    ...bars,
    shape('Ceinture', 'cylinder', [0, 0, 0], [.325, .025, .325], copper, brass),
    shape('Cœur', 'cylinder', [0, 0, 0], [.285, .05, .285], copper, { ...brass, cut: true }),
    shape('Coiffe', 'sphere', [0, .42, 0], [.3, .17, .3], bronze, brass),
    shape('Culot', 'cylinder', [0, -.44, 0], [.23, .075, .23], bronze, brass),
    ...pipe('Alimentation', [[0, .5, 0], [0, .95, 0], [0, .95, -.5]], .075),
    ...pipe('Retour', [[0, -.48, 0], [0, -.85, 0], [0, -.85, -.5]], .065),
  ], [light]), p => /Coiffe|Culot/.test(p.id));
}

function gauge(ink: ReturnType<typeof stroke>, needle: ReturnType<typeof stroke> | undefined, [x, y, z]: Point3, r: number, angle: number) {
  for (let i = 0; i < 110; i++) {
    const q = Math.sqrt((i + .5) / 110) * r * .96, a = i * 2.39996;
    dot(ink, [x + q * Math.cos(a), y + q * Math.sin(a), z], r * .17, i % 9 ? '#f2dfae' : '#e0c287', front);
  }
  for (let i = 0; i <= 12; i++) {
    const a = (-30 + 20 * i) * Math.PI / 180, c = Math.cos(a), d = Math.sin(a), inner = i % 3 ? .78 : .66;
    line(ink, [x + c * r * inner, y + d * r * inner, z + .004], [x + c * r * .9, y + d * r * .9, z + .004], r * .035, i > 9 ? '#c2331f' : '#2a1b17', front);
  }
  if (needle) line(needle, [x, y, z + .01], [x + r * .7 * Math.cos(angle), y + r * .7 * Math.sin(angle), z + .01], r * .06, '#b3261a', front, r * .03);
}

function desk() {
  const dials = stroke('Cadrans', { glow: .42, roughness: .35 }), hands = stroke('Aiguilles', { roughness: .3, glow: .3 });
  const heads = stroke('Rivets', { ...brass }), lights = stroke('Voyants', { glow: 1.5, effect: 5, effectAmount: .4 });
  gauge(dials, hands, [-.25, .19, .135], .165, 2.2);
  gauge(dials, hands, [.2, .19, .135], .165, .9);
  for (const x of [-.52, .52]) for (const y of [-.34, 0, .34]) rivet(heads, [x, y, .105], front, .02);
  for (let i = 0; i < 7; i++) dot(lights, [-.38 + i * .09, -.32, .115], .02, ['#ff5a36', amber, '#54e0c4'][i % 3], front);
  return worn(crisp(piece('hublot-desk', 'Tableau incliné', 1.6, [
    ...[-.25, .2].flatMap(x => hoop('Lunette ' + x, [x, .19, .12], .21, .168, .045, copper, polished)),
    shape('Tableau', 'box', [0, 0, 0], [.58, .42, .1], '#40527a', plate),
    shape('Bord', 'box', [0, .42, 0], [.61, .035, .125], bronze, brass),
    ...[-.28, -.04].flatMap((x, i) => [
      shape('Embase ' + i, 'cylinder', [x, -.14, .1], [.1, .03, .1], bronze, { ...brass, ...flat }),
      shape('Bouton ' + i, 'sphere', [x, -.14, .135], [.078, .078, .055], i ? '#f0662b' : '#dc2f1d', { roughness: .22, waxMetal: -.3, glow: .5 })]),
  ], [dials, hands, lights, heads])), p => p.id === 'Tableau' || p.id === 'Bord');
}

function pedestal() {
  const stripe = stroke('Bande d’alerte', { roughness: .55 });
  for (let i = -6; i <= 6; i++) line(stripe, [i * .095 - .03, .02, .405], [i * .095 + .03, .12, .405], .024, i % 2 ? hazard : '#1b1a1f', front);
  return worn(crisp(piece('hublot-pedestal', 'Pupitre', 1.35, [
    shape('Socle', 'box', [0, .07, 0], [.66, .07, .4], bronze, brass),
    shape('Caisson', 'box', [0, .44, 0], [.56, .36, .32], '#394a70', plate),
    shape('Joue ouest', 'box', [-.58, .46, 0], [.05, .42, .37], steel, dark), shape('Joue est', 'box', [.58, .46, 0], [.05, .42, .37], steel, dark),
    shape('Logement du levier', 'box', [-.26, .86, .2], [.15, .07, .16], bronze, brass),
    shape('Fente', 'box', [-.26, .93, .2], [.035, .1, .12], '#140c0c', { cut: true }),
  ], [stripe])));
}

const lever = () => piece('hublot-lever', 'Levier rouge', 1.75, [
  shape('Boule', 'sphere', [0, 0, 0], [.105, .105, .105], '#e32a1b', { roughness: .16, waxMetal: -.35, glow: .55 }),
  rod('Tige', [0, -.08, 0], [0, -.5, 0], .026, '#8fa3c4', polished),
  shape('Bague', 'cylinder', [0, -.1, 0], [.045, .02, .045], copper, brass),
]);

/** Lacy spill of light cast by the water on the deck in front of the bay. */
function caustics() {
  const net = stroke('Réseau de lumière', { profile: 0, effect: 2, effectAmount: .16, glow: .5, roughness: .6 });
  lightNet(net, 7, 4.4, .62, .036, .03, (x, z) => [x, 0, z + .2], 73);
  return piece('hublot-caustics', 'Caustiques', 1, [], [net]);
}

export function bay(b: PyramidBuilder) {
  const lamp = refine(lantern(), 1.6);
  const upper = b.place(leaf(1), 'volet-haut', [...LEAF.up]), lower = b.place(leaf(-1), 'volet-bas', [...LEAF.down]);
  const knob = b.place(refine(lever(), 2), 'levier', [1.39, 1.45, 3.96], .5, { tag: 'courant' });
  return b.group('baie', 'Grand hublot',
    b.place(facade(), 'facade', [0, HALL.y, 0], 2), b.place(ring(), 'anneau', BAY_CENTER),
    b.group('volet', 'Volet blindé', upper, lower, b.place(tracks(), 'glissieres', [0, 3.6, -.7])),
    b.group('lampes', 'Lampes de la baie', ...[-1, 1].map(s => b.place(lamp, 'lampe-' + (s < 0 ? 'ouest' : 'est'), [s * 4.05, 2.6, .78], .78))),
    b.group('poste', 'Poste de commande', b.place(refine(pedestal(), 1.6), 'pupitre', [1.65, 0, 3.75], 1 / 1.6),
      b.place(refine(desk(), 2), 'tableau', [1.65, 1.12, 3.68], .5, { rotationX: -.62 }), knob),
    b.place(caustics(), 'caustiques', [-.3, .02, 4.7], 1, { castShadow: false }));
}
