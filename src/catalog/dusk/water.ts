import type { Point3 } from '../../types.ts';
import { dot, line, polar, randomSequence, stroke, turn, up } from '../marks.ts';
import { riverbank } from '../riverbank.ts';
import { path } from '../pyramid/inlay.ts';
import { enamel, front, gilt, gold, lapis, piece, right, shape, turquoise, type PyramidBuilder } from '../pyramid/kit.ts';
import { crisp, electrum, lacquer, polish, stone } from './finish.ts';
import { CENTER, faceZ, LEDGE, LEAN, TIER, WALK } from './terraces.ts';

export const POOL = { x0: 3.05, x1: 9.05, z0: 15.3, z1: 41.3, level: .14 };
const W = POOL.x1 - POOL.x0, L = POOL.z1 - POOL.z0;

/** A calm sheet with barely tilted normals. The tilt is what makes a reflected
 * lamp lengthen and break, while the painted plane itself remains flat. */
function sheet() {
  const water = stroke('Nappe', { roughness: .05, waxMetal: .62, looseness: 1.3 });
  const nx = 50, nz = 44;
  const deep = ['#1d4a63', '#1f5570', '#275f78', '#1a4059'];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const u = (i + .5) / nx, v = (j + .5) / nz, a = u * turn, c = v * turn;
    const n: Point3 = [
      .011 * Math.cos(2 * a + c) + .007 * Math.cos(5 * a - 3 * c), 1,
      .017 * Math.sin(4 * c + a) + .012 * Math.sin(9 * c - 2 * a)];
    dot(water, [u - .5, 0, (v - .5) * 1.4], .0245, deep[Math.floor(2 + 1.99 * Math.sin(3 * a + 2 * c) * Math.cos(2 * c))], n, right);
  }
  return piece('dusk-water', 'Nappe miroir', 1, [], [water]);
}

function glitter() {
  const wake = stroke('Courant doré', { effect: 3, effectAmount: .22, anisotropy: 4.2, roughness: .16, glow: .5, waxMetal: .3 });
  const rng = randomSequence(611);
  for (let i = 0; i < 230; i++) dot(wake, [rng() - .5, .004, (rng() - .5) * 1.4], .0024 + .006 * rng() ** 2,
    i % 3 ? '#ffc98a' : '#9fe0e2', up, right, .56);
  return piece('dusk-glitter', 'Reflets du courant', 1, [], [wake]);
}

const smooth = { roughness: .72, recipe: { secondary: 9 as const, mix: .18, size: .1, value: .08, impasto: .16, seed: 61 } };
const curb = crisp(piece('dusk-curb', 'Margelle gravée', 1.12, [
  shape('Margelle', 'box', [0, .13, 0], [1.02, .14, .2], stone, smooth),
  shape('Faïence', 'box', [0, .18, .185], [1.0, .042, .024], turquoise, lacquer),
  shape('Couvertine', 'box', [0, .275, 0], [1.025, .028, .235], '#f3c892', { roughness: .4 }),
], (() => {
  const ink = stroke('Chevrons', { ...gilt, glow: .4 });
  for (let i = -6; i < 6; i++) path(ink, .215, gold, .009, i * .16, .155, (i + .5) * .16, .205, (i + 1) * .16, .155);
  return [ink];
})()));

/** Falling water: a still body, long combed threads, then bright flecks. */
function cascade(id: string, name: string, height: number, run: number) {
  const seed = randomSequence(Math.round(height * 733));
  const n: Point3 = [0, run, height], length = Math.hypot(run, height);
  const at = (x: number, t: number, lift = 0): Point3 =>
    [x, height * (1 - t) + lift * run / length, run * t + lift * height / length];
  const body = stroke('Voile', { roughness: .16, waxMetal: .28, glow: .1, anisotropy: 1.1 });
  const threads = stroke('Filets', { effect: 3, effectAmount: .72, roughness: .2, glow: .12, anisotropy: .15, waxMetal: .1 });
  const foam = stroke('Écume', { profile: 4, effect: 3, effectAmount: .5, roughness: .7, glow: .24, waxMetal: -.4 });
  const rows = Math.ceil(length / .042), columns = 30;
  for (let j = 1; j < rows; j++) for (let i = 0; i < columns; i++) {
    const t = j / rows, x = (i - (columns - 1) / 2 + .5 * (j % 2) - .25 + .5 * (seed() - .5)) / columns;
    dot(body, at(x, Math.min(.985, t + .02 * seed()), .014 * Math.sin(i * .9 + 2 * Math.sin(t * 5))), .05,
      ['#1f6f86', '#2b8296', '#1a5f7a', '#3b98a6', '#277990'][Math.floor(5 * seed())], n, right, .97);
  }
  // Long filaments gather into a few ropes, as falling water does.
  for (let i = 0; i < length * 560; i++) {
    const rope = Math.floor(seed() * 9), x = ((rope + .5) / 9 - .5) * .92 + (seed() - .5) * .13, size = .05 + .1 * seed() ** 1.5;
    const from = 1.15 * size / length, t = from + (.99 - from - .5 * size / length) * seed();
    dot(threads, at(x, t, .022 + .03 * seed()), size, ['#8fd6d8', '#58b6c2', '#c9efe8', '#ffd7a4'][i % 4], n, right, .4 + .3 * seed());
    if (i % 3 === 0) dot(foam, at((seed() - .5) * .98, 1 - .15 * seed() ** 2, .03 + .05 * seed()), .014 + .034 * seed(), i % 2 ? '#dcf3ee' : '#ffe6c8', n, right, .5);
  }
  return piece(id, name, 1, [], [body, threads, foam]);
}

function spray() {
  const mist = stroke('Embruns', { profile: 4, effect: 4, effectAmount: .62, roughness: .9, glow: .16, waxMetal: -.6 });
  const drops = stroke('Gouttes', { effect: 4, effectAmount: .9, roughness: .1, glow: .7 });
  const rng = randomSequence(78);
  for (let i = 0; i < 260; i++) {
    const p = polar([0, .02, 0], .72 * Math.sqrt(rng()), turn * rng(), .22 * rng());
    dot(mist, p, .07 + .13 * rng(), i % 3 ? '#cdeeea' : '#ffd9bd', front, right, .2);
    if (i % 2) dot(drops, polar(p, .1, i, .16 * rng()), .008 + .01 * rng(), '#fdfff0', front, right, .8);
  }
  return piece('dusk-spray', 'Embruns de la chute', 1, [], [mist, drops]);
}

const spout = crisp(piece('dusk-spout', 'Vasque de lapis', 1.2, [
  shape('Vasque', 'box', [0, 0, 0], [.6, .1, .26], lapis, enamel),
  shape('Lèvre', 'box', [0, .1, .02], [.63, .03, .3], gold, electrum),
  shape('Creux', 'box', [0, .14, .06], [.5, .1, .3], '#1a4059', { cut: true }),
  ...[-1, 1].map(s => shape('Lotus ' + s, 'cone', [s * .6, .2, .1], [.12, .14, .12], turquoise, { ...enamel, rotate: [Math.PI, 0, 0] })),
]));

const flag = crisp(piece('dusk-flag', 'Dalle de la chaussée', .9, [
  shape('Dalle', 'box', [0, -.1, 0], [1, .13, .48], '#e8b780', { ...smooth, roughness: .7 }),
  ...[-1, 1].flatMap(s => [
    shape('Bordure ' + s, 'box', [s * .91, -.02, 0], [.075, .068, .485], lapis, lacquer),
    shape('Cuivre ' + s, 'box', [s * .82, -.01, 0], [.018, .055, .485], gold, electrum),
  ]),
]));

function lantern() {
  const light = stroke('Lueur', { glow: 2.1, effect: 5, effectAmount: .16 });
  const petals = stroke('Pétales de papier', { glow: .9, waxMetal: -.7, roughness: .5, effect: 5, effectAmount: .08 });
  for (let i = 0; i < 26; i++) dot(light, polar([0, .13 + .003 * i, 0], .035 * (i % 3), i * 2.4), .07 - .0015 * i, i % 2 ? '#ffd36b' : '#ff9a3c', front, right);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) {
    const a = turn * (i + r * .5) / 9;
    line(petals, polar([0, .02, 0], .1, a), polar([0, .02, 0], .2 + .08 * r, a, .19 - .1 * r), .056, r ? '#ff8f6b' : '#ffc06e',
      [Math.cos(a), .3, Math.sin(a)], .021);
  }
  return piece('dusk-lantern', 'Lanterne-lotus', 1, [], [petals, light]);
}

function barque() {
  const rope = stroke('Cordages', { profile: 7, roughness: .8 }), eyes = stroke('Œil de proue', { ...gilt, glow: .5 });
  for (const s of [-1, 1]) {
    line(rope, [0, 1.62, -.1], [s * .1, .62, 1.5], .012, '#f2c98f', right);
    line(rope, [0, 1.62, -.1], [s * .1, .62, -1.5], .012, '#f2c98f', right);
    line(eyes, [s * .31, .33, .62], [s * .27, .37, .92], .03, gold, [s, 0, .2], .012);
    for (let i = -5; i <= 5; i++) line(eyes, [s * (.355 - .003 * i * i), .26, i * .16], [s * (.355 - .003 * i * i), .4, i * .16], .012, i % 2 ? turquoise : gold, [s, 0, 0]);
  }
  return piece('dusk-barque', 'Barque solaire', 1.6, [
    shape('Coque', 'sphere', [0, .3, 0], [.37, .28, 1.5], '#7c3d28', { profile: 7, roughness: .5, blend: .05 }),
    shape('Proue', 'sphere', [0, .52, 1.5], [.075, .4, .1], gold, { ...electrum, rotate: [.5, 0, 0], blend: .12 }),
    shape('Poupe', 'sphere', [0, .52, -1.5], [.075, .4, .1], gold, { ...electrum, rotate: [-.5, 0, 0], blend: .12 }),
    shape('Pont', 'box', [0, .55, 0], [.5, .16, 1.2], '#b9764a', { cut: true, blend: .03 }),
    ...[-1, 1].flatMap(s => [-.66, -.35, -.04].map((z, i) => shape(`Colonnette ${s} ${i}`, 'cylinder', [s * .19, .64, z], [.022, .22, .022], gold, electrum))),
    ...Array.from({ length: 5 }, (_, i) => shape('Rideau ' + (i + 1), 'cylinder', [-.15 + i * .075, .65, -.64], [.032, .18, .026], i % 2 ? '#f3d3a0' : '#d8452f', { roughness: .6 })),
    shape('Trône d’or', 'box', [0, .54, -.4], [.09, .13, .09], '#ffb552', { glow: .8 }),
    shape('Toit', 'cylinder', [0, .85, -.35], [.25, .4, .085], gold, { ...electrum, rotate: [Math.PI / 2, 0, 0] }),
    shape('Lanterne de proue', 'sphere', [0, 1.02, 1.62], [.06, .075, .06], '#ffb552', { glow: 1.8, effect: 5, effectAmount: .2 }),
    shape('Mât', 'cylinder', [0, 1.0, .3], [.026, .72, .026], '#8d4a2d'),
    shape('Auréole', 'cylinder', [0, 1.84, .3], [.155, .02, .155], gold, { ...electrum, glow: 0, rotate: [Math.PI / 2, 0, 0] }),
    shape('Disque', 'sphere', [0, 1.84, .3], [.112, .112, .045], '#e5452b', { glow: .5, roughness: .25 }),
  ], [rope, eyes]);
}

export function water(b: PyramidBuilder) {
  const tile = sheet(), flecks = glitter(), light = lantern(), boat = barque(), lotus = riverbank('lotus'), rings = riverbank('ripples');
  const chute = cascade('dusk-fall', 'Grande chute', 2.8, .16), slope = cascade('dusk-rapid', 'Cascade des gradins', 1.84, 1.46);
  const foam = spray();
  const halves = [-1, 1].map(s => {
    const side = s < 0 ? 'ouest' : 'est', cx = s * (POOL.x0 + POOL.x1) / 2;
    const surface: string[] = [], edge: string[] = [], life: string[] = [], falls: string[] = [];
    for (let i = 0; i < 2; i++) for (let j = 0; j < 6; j++) {
      const p: Point3 = [cx + (i - .5) * W / 2, POOL.level, POOL.z0 + (j + .5) * L / 6];
      surface.push(b.place(tile, `nappe-${side}-${i}-${j}`, p, 3.1, { scaleX: W / 2 / 3.1, scaleZ: L / 6 / 1.4 / 3.1,
        castShadow: false, reflections: true, reflectionIntensity: 1 }));
    }
    const sparkle = Array.from({ length: 6 }, (_, j) => b.place(flecks, `courant-${side}-${j}`,
      [cx, POOL.level + .01, POOL.z0 + (j + .5) * L / 6], 3.1, { scaleX: W / 3.1 * .97, castShadow: false }));
    const n = 7, long = L / n;
    for (const [k, x] of [POOL.x0 - .1, POOL.x1 + .1].entries()) edge.push(b.group(`margelle-${side}-${k}`, k ? 'Bord des sphinx' : 'Bord de la chaussée',
      ...Array.from({ length: n }, (_, j) => b.place(curb, `margelle-${side}-${k}-${j}`, [s * x, 0, POOL.z0 + (j + .5) * long], 1.4,
        { rotationY: (k ? -1 : 1) * s * Math.PI / 2, scaleX: long / 2.04 / 1.4 }))));
    edge.push(b.group(`margelle-${side}-sud`, 'Marche du bain', ...[0, 1].map(j =>
      b.place(curb, `margelle-${side}-sud-${j}`, [cx + (j - .5) * W / 2, 0, POOL.z1 + .1], 1.4, { scaleX: W / 2 / 2.0 / 1.4 }))));
    const rng = randomSequence(s < 0 ? 510 : 877);
    for (let i = 0; i < 9; i++) life.push(b.place(lotus, `nenuphar-${side}-${i}`,
      [cx + (i % 3 - 1 + .5 * (rng() - .5)) * 2.15, POOL.level + .01, POOL.z1 - 1.2 - i * 1.75 - rng()], .95 + .75 * rng(),
      { rotationY: rng() * turn, castShadow: false }));
    const lamps = Array.from({ length: 10 }, (_, i) => b.place(light, `lanterne-${side}-${i}`,
      [cx + (rng() - .5) * 4.7, POOL.level + .02, POOL.z0 + 3.4 + i * 2.2 + rng()], .95 + .55 * rng(), { rotationY: rng() * turn, castShadow: false }));
    // Three falls share one vertical line: garden, garden, then the pool.
    const x = s * 5.05;
    for (const tier of [1, 2]) {
      const top = tier + 1, z = CENTER + 22 - tier * (TIER * LEAN + WALK);
      falls.push(b.place(slope, `rapide-${side}-${tier}`, [s * 3.45, tier * LEDGE + .1, z - TIER * LEAN + .5], 3.7,
        { scaleX: .42, castShadow: false }));
      if (top < 3) falls.push(b.place(spout, `vasque-${side}-${top}`, [s * 3.45, top * LEDGE + .1, faceZ(top * TIER - 1) + .1], 1.7));
    }
    falls.push(b.place(spout, `vasque-${side}-1`, [x, LEDGE + .05, faceZ(TIER - 1) + .3], 2.3),
      b.place(chute, 'chute-' + side, [x, .1, faceZ(0) + .32], 2.46, { scaleX: .86, castShadow: false }),
      b.place(foam, 'embruns-' + side, [x, .2, faceZ(0) + 1], 1.9, { castShadow: false }),
      b.place(rings, 'remous-' + side, [x, POOL.level + .01, faceZ(0) + 2.2], 3.1, { castShadow: false }));
    return b.group('bassin-' + side, 'Bassin ' + side, b.group('nappe-' + side, 'Nappe miroir', ...surface),
      b.group('courant-' + side, 'Reflets dorés', ...sparkle), b.group('margelle-' + side, 'Margelles', ...edge),
      b.group('nenuphars-' + side, 'Lotus', ...life), b.group('lanternes-' + side, 'Lanternes flottantes', ...lamps),
      b.group('chutes-' + side, 'Cascades', ...falls),
      b.place(boat, 'barque-' + side, s < 0 ? [cx - .5, POOL.level - .28, 29.4] : [cx + 1.1, POOL.level - .28, 35.2], 1.32, { rotationY: s < 0 ? .16 : -2.86 }));
  });
  const tiles = Array.from({ length: 15 }, (_, i) => {
    const wear = (i * 7 % 5 - 2) * .11, scale = 2.62;
    return b.place(flag, 'chaussee-' + (i + 1), [0, .036 - .002 * (i % 3), 15.36 + 1.99 * i], scale, {
      scaleZ: .79, tintHex: i % 2 ? '#c98a5b' : '#f3c793', tintAmount: .12, reflections: true, reflectionIntensity: .72,
      surfaceStrokes: [polish('pas-' + i, [scale, scale, scale * .79], 'Dalle',
        [-.4, -.13, .13, .4].map(z => [wear + .05 * Math.sin(z * 9), .03, z] as Point3), 1.15,
        { roughness: .16, color: [.42, .2, .11] })],
    });
  });
  return b.group('eaux', 'Bassins du couchant', ...halves, b.group('chaussee', 'Chaussée des processions', ...tiles));
}
