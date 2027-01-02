import type { Point3, SculptPrimitive } from '../../types.ts';
import { dot, line, stroke, turn, up } from '../marks.ts';
import { front, piece, right, shape, type PyramidBuilder } from '../pyramid/kit.ts';
import { amber, backing, brass, bronze, bundle, copper, crisp, dark, deep, hazard, hoop, hull, pipe, plate, rivet, rod, rust, scuffs, steel, weather, worn } from './finish.ts';

/** The whole station follows one 1.9 m frame spacing. Its three pods are
 * horizontal cylinders, so the same curved bays close walls and ceilings. */
export const BAY = 1.9;
export const HALL = { radius: 6.9, y: 1.6, z: 0, bays: 4 };
export const WING = { radius: 4.3, x: 11.2, y: 1.2, z: BAY, bays: 5 };
export const bayZ = (i: number) => BAY * (i + .5);
const down: Point3 = [0, -1, 0];

function shell() {
  const heads = stroke('Rivets', { ...brass, roughness: .3 });
  const wear = stroke('Coulures et éraflures', { profile: 9, roughness: .7, anisotropy: 2.2 });
  for (const s of [-1, 1]) for (let i = -4; i <= 4; i++) {
    rivet(heads, [i * .12, -.155, s * .43], down, .0125);
    rivet(heads, [s * .47, -.046, i * .1], down, .01, '#7d93b8');
    rivet(heads, [i * .12, .046, s * .4], up, .015, '#7d93b8');
  }
  scuffs(wear, 77, 90, [rust, '#56698f', '#1a2540', '#6c7ea3'], .032, (u, v) => [[u * .46, -.043, v * .36], down, right]);
  scuffs(wear, 78, 50, [rust, '#3f8a80', '#1a2540'], .045, (u, v) => [[u * .46, .044, v * .4], up, front], .42);
  return crisp(piece('hublot-shell', 'Travée de coque', .72, [
    shape('Tôle', 'box', [0, 0, 0], [.53, .04, .478], steel, plate),
    shape('Cerce', 'box', [0, -.095, -.445], [.545, .058, .032], bronze, brass),
    shape('Cerce jumelle', 'box', [0, -.095, .445], [.545, .058, .032], bronze, brass),
    shape('Lisse', 'box', [0, -.06, 0], [.53, .024, .035], hull, dark),
    shape('Nervure extérieure', 'box', [0, .06, 0], [.53, .03, .05], hull, dark),
  ], [backing(1.06, .96, '#141d33', (u, v) => [u, 0, v], up), wear, heads]));
}

function tile(name: string, id: string, grate: boolean) {
  const marks = stroke('Usure du pas', { profile: 9, roughness: .28, waxMetal: .4, anisotropy: 1.8 });
  const heads = stroke('Vis', { ...brass, roughness: .3 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) rivet(heads, [x * .43, .052, z * .43], up, .016);
  scuffs(marks, grate ? 91 : 90, 120, [rust, '#7286ad', '#1d2944', '#8d9dbd', bronze], .04, (u, v) => [[u * .45, .053, v * .45], up, right], .34);
  const bars: SculptPrimitive[] = grate ? [
    shape('Fosse', 'box', [0, .05, 0], [.33, .035, .33], '#0c1220', { cut: true }),
    ...Array.from({ length: 7 }, (_, i) => shape('Barreau ' + i, 'box', [(i - 3) * .094, .04, 0], [.013, .014, .34], bronze, brass)),
    shape('Traverse', 'box', [0, .034, 0], [.34, .014, .016], bronze, brass),
  ] : [
    shape('Joint long', 'box', [0, .057, .01], [.5, .012, .008], '#0c1220', { cut: true }),
    shape('Joint court', 'box', [-.14, .057, .25], [.008, .012, .25], '#0c1220', { cut: true }),
  ];
  const slab = weather(crisp(piece('hublot-' + id, name, .94, [
    shape('Dalle', 'box', [0, 0, 0], [.494, .05, .494], '#46587a', { ...plate, roughness: .33 }), ...bars,
  ], [marks, heads]), .5), 'joints-humides', { color: [.01, .018, .045], roughness: .2 }, { mode: 'grooves', width: .05 });
  return slab;
}

/** A tube cut flat below the deck. Corridor and side passages reuse it. */
function archway() {
  const heads = stroke('Rivets', { ...brass });
  const glow = stroke('Filet de guidage', { glow: 1.2, roughness: .4 });
  for (let i = 0; i <= 22; i++) {
    const a = -.5 + (Math.PI + 1) * i / 22, n: Point3 = [-Math.cos(a), -Math.sin(a), 0];
    for (const z of [-.325, .325]) rivet(heads, [.91 * Math.cos(a), .91 * Math.sin(a), z], n, .0095);
  }
  for (const s of [-1, 1]) line(glow, [s * .87, -.45, -.34], [s * .87, -.45, .34], .015, amber, [-s, 0, 0]);
  // The bores run well past the rims: a short one would leave its flat end as
  // an invisible membrane in the walking distance.
  return crisp(piece('hublot-arch', 'Arceau de coursive', 1, [
    ...hoop('Tube', [0, 0, 0], 1, .965, .352, steel, plate, .5),
    ...hoop('Cerce avant', [0, 0, .32], .99, .915, .034, bronze, brass, .6),
    ...hoop('Cerce arrière', [0, 0, -.32], .99, .915, .034, bronze, brass, .6),
    shape('Ouverture du sol', 'box', [0, -1.12, 0], [1.1, .48, .5], deep, { cut: true }),
    shape('Conduit', 'cylinder', [-.66, .62, 0], [.04, .35, .04], copper, { ...brass, rotate: [Math.PI / 2, 0, 0] }),
    shape('Conduit bas', 'cylinder', [-.73, .5, 0], [.025, .35, .025], '#6b86b5', { ...plate, rotate: [Math.PI / 2, 0, 0] }),
  ], [heads, glow]));
}

function doorway() {
  const heads = stroke('Gros rivets', { ...brass, roughness: .24 });
  for (const s of [-1, 1]) for (let i = 0; i < 13; i++) {
    const a = Math.PI * i / 12;
    rivet(heads, [.86 * Math.cos(a), 1.62 + .86 * Math.sin(a), s * .262], [0, 0, s], .034);
    if (i % 3 === 0) for (const x of [-.86, .86]) rivet(heads, [x, .16 + i * .11, s * .262], [0, 0, s], .034);
  }
  const jamb = crisp(piece('hublot-door', 'Porte étanche', 1.02, [
    shape('Cloison', 'box', [0, 1.78, 0], [1.02, 2.02, .17], steel, plate),
    shape('Cadre', 'box', [0, .8, 0], [.98, .84, .24], bronze, brass),
    shape('Arc', 'cylinder', [0, 1.62, 0], [.98, .24, .98], bronze, { ...brass, rotate: [Math.PI / 2, 0, 0] }),
    shape('Passage', 'box', [0, .72, 0], [.76, .94, 1.2], bronze, { ...brass, cut: true }),
    shape('Voûte', 'cylinder', [0, 1.62, 0], [.76, 1.2, .76], bronze, { ...brass, cut: true, rotate: [Math.PI / 2, 0, 0] }),
    shape('Voyant', 'sphere', [0, 2.86, .2], [.1, .1, .08], amber, { glow: 1.9 }),
    shape('Voyant arrière', 'sphere', [0, 2.86, -.2], [.1, .1, .08], amber, { glow: 1.9 }),
  ], [heads]));
  return worn(jamb, p => p.id === 'Cadre' || p.id === 'Arc');
}

/** Closed ends. The round window is a lit disc, so the canyon stays secret. */
function bulkhead() {
  const heads = stroke('Rivets', { ...brass });
  const pane = stroke('Verre éclairé', { glow: .85, roughness: .1 });
  const streaks = stroke('Coulures', { profile: 9, anisotropy: .34, roughness: .8 });
  for (let i = 0; i < 64; i++) {
    const a = turn * i / 64;
    for (const s of [-1, 1]) rivet(heads, [2.0 * Math.cos(a), 2.0 * Math.sin(a), s * .09], [0, 0, s], .022, '#7d93b8');
  }
  for (const [cx, cy, r] of [[0, 1.02, .52], [-1.2, .55, .26], [1.2, .55, .26]]) {
    for (let i = 0; i < 24; i++) {
      const a = turn * i / 24;
      for (const s of [-1, 1]) rivet(heads, [cx + (r + .055) * Math.cos(a), cy + (r + .055) * Math.sin(a), s * .135], [0, 0, s], .014);
    }
    for (let i = 0; i < 700 * r; i++) {
      const q = Math.sqrt((i + .5) / (700 * r)), a = i * 2.39996, x = cx + q * r * .96 * Math.cos(a), y = cy + q * r * .96 * Math.sin(a);
      const t = (y - cy) / r;
      for (const s of [-1, 1]) dot(pane, [x, y, s * .054], .085, ['#0c4f78', '#11658f', '#1a86ab', '#2ba6c4', '#4ccbdc', '#8df0ec'][Math.max(0, Math.min(5, Math.floor(3 + 2.9 * t + .5 * Math.sin(x * 9 + t * 4))))], [0, 0, s], right);
    }
  }
  scuffs(streaks, 41, 130, [rust, '#1a2540', '#3f8a80'], .1, (u, v) => [[u * 1.5, v * 1.5, u * v > 0 ? .066 : -.066], [0, 0, u * v > 0 ? 1 : -1], right], .3);
  return crisp(piece('hublot-bulkhead', 'Cloison aux trois hublots', .8, [
    shape('Disque', 'cylinder', [0, 0, 0], [2.14, .058, 2.14], hull, { ...plate, rotate: [Math.PI / 2, 0, 0] }),
    ...[-1, 0, 1].map(i => shape('Raidisseur ' + i, 'box', [i * .92, 0, 0], [.045, 1.84 - .3 * Math.abs(i), .1], steel, dark)),
    shape('Ceinture', 'box', [0, -.3, 0], [2.05, .05, .1], bronze, brass),
    ...([[0, 1.02, .52], [-1.2, .55, .26], [1.2, .55, .26]] as const).flatMap(([x, y, r], i) => [
      shape('Œil ' + i, 'cylinder', [x, y, 0], [r + .11, .125, r + .11], bronze, { ...brass, rotate: [Math.PI / 2, 0, 0] }),
      shape('Vide avant ' + i, 'cylinder', [x, y, .15], [r, .1, r], '#16779a', { cut: true, rotate: [Math.PI / 2, 0, 0] }),
      shape('Vide arrière ' + i, 'cylinder', [x, y, -.15], [r, .1, r], '#16779a', { cut: true, rotate: [Math.PI / 2, 0, 0] })]),
  ], [backing(4.2, 4.2, '#111a2e', (u, v) => [u, v, 0], front, (x, y) => Math.hypot(x, y) < 2.05), pane, streaks, heads]));
}

function railing() {
  const light = stroke('Globe', { glow: 2, effect: 5, effectAmount: .1 });
  for (let i = 0; i < 26; i++) {
    const y = 1 - 2 * (i + .5) / 26, r = Math.sqrt(1 - y * y), a = i * 2.4, n: Point3 = [r * Math.cos(a), y, r * Math.sin(a)];
    dot(light, [n[0] * .058, .99 + y * .066, n[2] * .058], .034, y > .2 ? '#ffe2a0' : amber, n);
  }
  return worn(piece('hublot-rail', 'Garde-corps à lanterne', 1.3, [
    shape('Pied', 'cylinder', [0, .03, 0], [.085, .03, .085], bronze, brass),
    rod('Montant', [0, 0, 0], [0, .9, 0], .042, bronze, brass, true),
    shape('Coupelle', 'cylinder', [0, .91, 0], [.075, .022, .075], copper, brass),
    rod('Main courante', [0, .8, 0], [1, .8, 0], .042, copper, brass, true),
    rod('Lisse basse', [0, .42, 0], [1, .42, 0], .03, bronze, brass, true),
  ], [light]), p => p.id === 'Pied' || p.id === 'Coupelle');
}

/** Half a deck nose: an ellipse with a bronze lip and a hazard line. */
function balcony() {
  const band = stroke('Liseré', { roughness: .5 }), seams = stroke('Joints', { roughness: .8 }), heads = stroke('Rivets', { ...brass });
  for (let i = 0; i < 60; i++) {
    const a = Math.PI * (i + .5) / 60, x = Math.cos(a), z = -Math.sin(a);
    if (i % 4 < 2) for (let k = -2; k <= 2; k++) {
      const q = a + k * .008;
      dot(band, [3.42 * Math.cos(q), .108, -1.0 * Math.sin(q) - .0], .042, i % 4 ? hazard : '#e59c25', up, [-z, 0, x], .85);
    }
    if (i % 3 === 0) rivet(heads, [3.76 * x, .0, 1.33 * z], [x * .33, 0, z], .032);
  }
  for (let i = -4; i <= 4; i++) line(seams, [i * .74, .104, -.06], [i * .7, .104, -1.02 * Math.sqrt(1 - (i * .19) ** 2)], .012, '#0e1526', up);
  return weather(crisp(piece('hublot-balcony', 'Proue de la passerelle', 1.06, [
    shape('Plateau', 'cylinder', [0, 0, 0], [3.7, .1, 1.24], '#46587a', { ...plate, roughness: .3 }),
    shape('Lèvre', 'cylinder', [0, -.02, 0], [3.78, .07, 1.34], bronze, brass),
    shape('Coupe', 'box', [0, 0, 1], [4.2, .4, 1], deep, { cut: true }),
  ], [seams, band, heads])), 'lustre-proue', { roughness: .14, color: [.09, .13, .22] }, { mode: 'top', slope: 20 }, p => p.id === 'Plateau');
}

function moonPool(b: PyramidBuilder) {
  const water = stroke('Eau sombre', { roughness: .05, waxMetal: .6, looseness: 1.25 });
  const nx = 46, nz = 46;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const u = (i + .5) / nx, v = (j + .5) / nz, a = u * turn, c = v * turn;
    const n: Point3 = [.014 * Math.cos(2 * a + c) + .009 * Math.cos(5 * a - 3 * c), 1, .02 * Math.sin(4 * c + a) + .012 * Math.sin(9 * c - 2 * a)];
    dot(water, [u - .5, 0, v - .5], .0205, ['#0d3a55', '#0f4560', '#0b3049', '#125069'][(i * 7 + j * 3) % 4], n, right);
  }
  const wake = stroke('Moires', { effect: 3, effectAmount: .2, anisotropy: 4, roughness: .2, glow: .55 });
  for (let i = 0; i < 190; i++) dot(wake, [((i * .61803) % 1) - .5, .006, ((i * .41421) % 1) - .5], .003 + .005 * ((i * .7321) % 1),
    i % 3 ? '#58d9e6' : '#b6f4ee', up, right, .5);
  const sheet = piece('hublot-pool', 'Puits de mer', 1, [], [water, wake]);
  return [-1, 1].flatMap(s => [0, 1].map(j => b.place(sheet, `puits-${s < 0 ? 'ouest' : 'est'}-${j}`, [s * 3.35, -1.15, BAY * (1 + 2 * j)], 3.8,
    { scaleX: 6.7 / 3.8, castShadow: false, reflections: true, reflectionIntensity: 1 })));
}

function ladder() {
  return piece('hublot-strut', 'Béquille de passerelle', .8, [
    rod('Jambe ouest', [-.5, 0, 0], [-.85, -4, 0], .1, hull, dark), rod('Jambe est', [.5, 0, 0], [.85, -4, 0], .1, hull, dark),
    rod('Croix 1', [-.55, -.5, 0], [.75, -2.9, 0], .045, bronze, brass), rod('Croix 2', [.55, -.5, 0], [-.75, -2.9, 0], .045, bronze, brass),
  ]);
}

export function station(b: PyramidBuilder) {
  const skin = shell(), slab = tile('Dalle d’acier', 'slab', false), grate = tile('Caillebotis', 'grate', true);
  const arch = archway(), door = doorway(), end = bulkhead(), rail = railing(), nose = balcony(), strut = ladder();
  const floor = (id: string, x: number, z: number, sx = 1, sz = 1, kind = slab) => b.place(kind, 'sol-' + id, [x, -.095, z], BAY,
    { scaleX: sx, scaleZ: sz, rotationY: 0, reflections: true, reflectionIntensity: .8 });
  const bay = (id: string, cx: number, cy: number, radius: number, step: number, from: number, i: number, z: number) => {
    const a = (from + step * (i + .5)) * Math.PI / 180, r = radius + .08;
    return b.place(skin, `coque-${id}`, [cx + r * Math.cos(a), cy + r * Math.sin(a), z], 2, {
      rotationZ: a - Math.PI / 2, scaleX: 2 * r * Math.tan(step * Math.PI / 360) / 2.08, tintHex: i % 2 ? '#2a3c66' : '#5a6f98', tintAmount: .1 });
  };

  // Central hall. Two bays on each side of the third frame leave room for doors.
  const vault: string[] = [], deck: string[] = [], rails: string[] = [];
  for (let k = 0; k < HALL.bays; k++) for (let i = -1; i < 13; i++) {
    if (k === 3 && (i === 0 || i === 1 || i === 10 || i === 11)) continue;
    vault.push(bay(`salle-${k}-${i + 1}`, 0, HALL.y, HALL.radius, 18, -18, i, bayZ(k)));
  }
  for (const [i, x] of [-2.85, -.95, .95, 2.85].entries()) for (const [j, z] of [bayZ(2), bayZ(3)].entries())
    deck.push(floor(`passerelle-${i}-${j}`, x, z, 1, 1, (i + j) % 3 === 1 ? grate : slab));
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) deck.push(floor(`aile-${s < 0 ? 'o' : 'e'}-${i}`, s * (4.575 + 1.55 * i), bayZ(3), 1.55 / BAY));
  deck.push(b.place(nose, 'proue', [0, -.1, 3.81], 1, { reflections: true, reflectionIntensity: .9 }),
    b.place(strut, 'bequille-ouest', [-2.4, -.2, 5.2]), b.place(strut, 'bequille-est', [2.4, -.2, 5.2]));
  const fence = (id: string, [x0, z0]: [number, number], [x1, z1]: [number, number]) => {
    const length = Math.hypot(x1 - x0, z1 - z0);
    return b.place(rail, 'lisse-' + id, [x0, 0, z0], 1, { rotationY: Math.atan2(z0 - z1, x1 - x0), scaleX: length });
  };
  const edge = Array.from({ length: 9 }, (_, i) => {
    const a = Math.PI * i / 8;
    return [3.62 * Math.cos(a), 3.79 - 1.17 * Math.sin(a)] as [number, number];
  });
  for (let i = 0; i < 8; i++) rails.push(fence('proue-' + i, edge[i], edge[i + 1]));
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'o' : 'e';
    rails.push(fence(`retour-${side}`, [s * 3.7, 3.8], [s * 3.7, 5.72]), fence(`aile-${side}-1`, [s * 3.75, 5.72], [s * 5.3, 5.72]),
      fence(`aile-${side}-2`, [s * 5.3, 5.72], [s * 6.72, 5.72]));
  }

  // South wall of the hall: two wings of curved plates around the corridor.
  const south = crisp(piece('hublot-south', 'Cloison du sas', .95, [
    ...hoop('Disque', [0, 0, 0], 2.78, 1.1, .06, hull, plate),
    shape('Couronne', 'cylinder', [0, 0, -.06], [1.2, .08, 1.2], bronze, { ...brass, rotate: [Math.PI / 2, 0, 0] }),
    shape('Sas', 'cylinder', [0, 0, 0], [1.06, .4, 1.06], bronze, { ...brass, cut: true, rotate: [Math.PI / 2, 0, 0] }),
    ...[-1, 1].flatMap(s => [shape('Poutre ' + s, 'box', [s * 1.75, .1, -.07], [.05, 1.9, .06], steel, dark),
      shape('Lisse ' + s, 'box', [s * 1.93, .42, -.08], [.76, .04, .05], bronze, brass)]),
  ], [backing(5.5, 5.5, '#111a2e', (u, v) => [u, v, 0], front, (x, y) => { const r = Math.hypot(x, y); return r < 2.7 && r > 1.25; })]));
  const ends = [b.place(south, 'cloison-sud', [0, HALL.y, BAY * 4 + .1], 2.5)];

  const wings = [-1, 1].map(s => {
    const side = s < 0 ? 'ouest' : 'est', parts: string[] = [], ground: string[] = [];
    for (let k = 0; k < WING.bays; k++) {
      for (let i = 0; i < 8; i++) {
        // Panel zero faces east. On the east pod, doors open on the far side.
        const inner = s < 0 ? i < 2 : i > 5;
        if (inner && (k === 2 || k === 4)) continue;
        parts.push(bay(`${side}-${k}-${i}`, s * WING.x, WING.y, WING.radius, 27, -18, i, bayZ(k + 1)));
      }
      for (let i = 0; i < 4; i++) ground.push(floor(`${side}-${k}-${i}`, s * (WING.x + (i - 1.5) * BAY), bayZ(k + 1), 1, 1, (i * 3 + k * 2) % 7 === 3 ? grate : slab));
    }
    return b.group('pod-' + side, s < 0 ? 'Coque du laboratoire' : 'Coque de l’atelier',
      bundle(b, 'coque-' + side, 'Travées', parts), bundle(b, 'plancher-' + side, 'Plancher', ground),
      b.place(end, `cloison-${side}-nord`, [s * WING.x, WING.y, BAY], 2.05), b.place(end, `cloison-${side}-sud`, [s * WING.x, WING.y, BAY * 6], 2.05));
  });

  const passages: string[] = [], walk: string[] = [];
  for (let k = 4; k < 8; k++) {
    if (k !== 5) passages.push(b.place(arch, 'couloir-' + k, [0, 1.6, bayZ(k)], 2.72));
    for (const x of [-1, 1]) walk.push(floor(`couloir-${k}-${x < 0 ? 'o' : 'e'}`, x * 1.06, bayZ(k), 2.12 / BAY, 1, k === 5 ? grate : slab));
  }
  // The crossing keeps its roof and opens on both sides.
  const crossing = crisp(piece('hublot-crossing', 'Croisée des coursives', 1.35, [
    shape('Plafond', 'box', [0, 1.0, 0], [1.02, .05, .352], steel, plate),
    shape('Poutre', 'box', [0, .93, 0], [1.02, .05, .05], bronze, brass),
    ...[-1, 1].flatMap(s => [-1, 1].map(t => rod(`Poteau ${s} ${t}`, [s * .92, -.6, t * .33], [s * .92, 1, t * .33], .045, bronze, brass))),
    shape('Plafonnier', 'sphere', [0, .9, 0], [.11, .06, .11], amber, { glow: 1.9 }),
  ]));
  passages.push(b.place(crossing, 'croisee', [0, 1.6, bayZ(5)], 2.72));
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'ouest' : 'est';
    for (let i = 0; i < 4; i++) {
      const x = s * (2.72 + .575 + 1.15 * i) * .98;
      passages.push(b.place(arch, `coursive-${side}-${i}`, [x, 1.15, bayZ(5)], 1.62, { rotationY: Math.PI / 2 }));
      if (i < 3) walk.push(floor(`coursive-${side}-${i}`, s * (2.9 + 1.55 * i), bayZ(5), 1.55 / BAY));
    }
    for (const k of [3, 5]) passages.push(b.place(door, `porte-${side}-${k}`, [s * 6.98, -.03, bayZ(k)], 1, { rotationY: Math.PI / 2 }));
  }
  const hatch = worn(crisp(piece('hublot-hatch', 'Sas d’entrée', 1.2, [
    ...hoop('Volant', [0, -.02, -.2], .29, .22, .022, copper, brass),
    ...hoop('Anneau', [0, -.02, -.09], .72, .6, .07, bronze, brass),
    shape('Fond', 'cylinder', [0, 0, 0], [1.03, .06, 1.03], hull, { ...plate, rotate: [Math.PI / 2, 0, 0] }),
    shape('Battant', 'cylinder', [0, -.02, -.08], [.66, .06, .66], steel, { ...plate, rotate: [Math.PI / 2, 0, 0] }),
    ...[0, 1, 2].map(i => shape('Rayon ' + i, 'box', [0, -.02, -.2], [.27, .018, .018], copper, { ...brass, rotate: [0, 0, i * Math.PI / 3] })),
    rod('Axe', [0, -.02, 0], [0, -.02, -.22], .05, bronze, brass),
  ])), p => p.id !== 'Fond');
  ends.push(b.place(hatch, 'sas', [0, 1.6, BAY * 8 + .05], 2.72));

  const run = (id: string, name: string, points: Point3[], r: number) => piece('hublot-pipe-' + id, name, 1, pipe('Conduite', points, r));
  const tall = run('tall', 'Colonne coudée', [[0, -2, 0], [0, 1.1, 0], [.55, 1.65, 0], [.55, 3.1, 0], [1.25, 3.8, 0], [1.25, 4.6, 0]], .13);
  const twin = piece('hublot-pipe-twin', 'Nappe de conduites', .9, [0, 1, 2].flatMap(i =>
    pipe('Ligne ' + i, [[0, i * .3, 0], [1.9, i * .3, 0], [1.9 + i * .3, i * .3 - .5, 0], [4.2, i * .3 - .5, 0]], .07 + .02 * (i % 2), i === 1 ? '#5f7cae' : bronze, i === 1 ? plate : brass)));
  const pipes = [-1, 1].flatMap(s => [
    b.place(tall, `colonne-${s < 0 ? 'o' : 'e'}`, [s * 4.55, -.2, .55], 1, s < 0 ? {} : { rotationY: Math.PI }),
    b.place(twin, `nappe-${s < 0 ? 'o' : 'e'}`, [s < 0 ? -15.15 + .3 : 15.15 - .3, 2.6, s < 0 ? 9.2 : 3.4], 1, { rotationY: s < 0 ? Math.PI / 2 : -Math.PI / 2 }),
  ]);
  return b.group('station', 'Station',
    b.group('salle', 'Salle d’observation', bundle(b, 'voute', 'Voûte', vault), b.group('pont', 'Passerelle', ...deck),
      b.group('gardes', 'Garde-corps', ...rails), b.group('puits', 'Puits de mer', ...moonPool(b))),
    ...wings, b.group('coursives', 'Coursives', b.group('arceaux', 'Arceaux', ...passages), b.group('plancher-coursives', 'Plancher', ...walk)),
    b.group('cloisons', 'Cloisons', ...ends), b.group('conduites', 'Conduites de cuivre', ...pipes));
}
