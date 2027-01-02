import { Vector3 } from 'three';
import type { Point3 } from '../../types.ts';
import { randomSequence, stroke, turn } from '../marks.ts';
import { piece, type PyramidBuilder } from '../pyramid/kit.ts';
import { falls, rock, waterfall } from './isles.ts';
import { block, cloth, dab, lerp, noise, skin, smooth, spline, tone } from './kit.ts';

const silk = { roughness: .6, waxMetal: -.7, glow: .07 };

/** Gores of silk, a scalloped skirt, a wicker basket and a live burner. */
function balloon(id: string, name: string, pairs: [string, string][], band: [string, string], motif: 'zigzag' | 'stars' | 'wave') {
  const envelope = stroke('Enveloppe de soie', silk), gold = stroke('Galons', { roughness: .4, waxMetal: .3, glow: .1 }), rope = stroke('Suspentes', { roughness: .8 }), wicker = stroke('Nacelle', { roughness: .85 }), fire = stroke('Brûleur', { glow: 2.4, effect: 4, effectAmount: .35 }), heat = stroke('Lueur', { glow: .8, effect: 5, effectAmount: .2 });
  const path = spline([[.42, 0, 0], [.62, .32, 0], [1.25, 1.15, 0], [1.72, 2.1, 0], [1.72, 2.95, 0], [1.25, 3.7, 0], [.55, 4.08, 0], [.02, 4.15, 0]]), gores = 16;
  skin((u, v) => { const [r, y] = path(v), a = u * turn, k = r * (1 + .035 * Math.abs(Math.sin(u * gores * Math.PI))); return [k * Math.cos(a), y, k * Math.sin(a)]; }, { step: .075, seed: 3, from: p => [0, lerp(p.y, 2.4, .5), 0] }, ({ p, n, t, u, v, r }) => {
    const g = Math.floor(u * gores), f = u * gores - g, seam = Math.min(f, 1 - f) * Math.hypot(p.x, p.z) * turn / gores < .022, belt = v > .46 && v < .64, q = (v - .46) / .18, wave = Math.abs(u * gores * 2 % 2 - 1);
    const mark = belt && (motif === 'zigzag' ? Math.abs(q - .2 - .6 * wave) < .15 : motif === 'stars' ? Math.hypot((f - .5) * 1.5, q - .5) < .27 + .1 * Math.cos(5 * Math.atan2(q - .5, (f - .5) * 1.5) - 1.57) : Math.abs(q - .5 - .28 * Math.sin(u * gores * Math.PI)) < .16);
    const [dark, light] = belt ? mark ? ['#ffe3a0', '#fffbe8'] as const : band : pairs[g % pairs.length], shade = .2 + .55 * noise(u * 40, v * 9, 2) + .25 * (1 - 2 * Math.abs(f - .5));
    dab(envelope, p, r, seam ? tone(dark) : tone(dark, light, shade), n, t);
    if (belt && (q < .05 || q > .95)) dab(gold, [p.x * 1.01, p.y, p.z * 1.01], .035, tone('#e9ad45', '#fff0b4', noise(u * 60, 2)), n, t);
  });
  for (let i = 0; i < 16; i++) for (let k = 0; k < 14; k++) { const a = turn * (i + k / 14) / 16, y = -.03 - .12 * Math.sin(Math.PI * k / 14); for (let j = 0; j < 3; j++) dab(envelope, [.43 * Math.cos(a), y + .05 * j, .43 * Math.sin(a)], .035, tone(i % 2 ? band[0] : '#ffe3a0', i % 2 ? band[1] : '#fffbe8', j / 2), [Math.cos(a), 0, Math.sin(a)]); }
  for (let i = 0; i < 8; i++) { const a = turn * i / 8 + .39, s: Point3 = [.42 * Math.cos(a), 0, .42 * Math.sin(a)], e: Point3 = [.24 * Math.sign(Math.cos(a)) * (i % 2 ? 1 : .6), -.72, .24 * Math.sign(Math.sin(a)) * (i % 2 ? .6 : 1)]; for (let k = 0; k < 26; k++) dab(rope, [lerp(s[0], e[0], k / 25), lerp(s[1], e[1], k / 25), lerp(s[2], e[2], k / 25)], .018, tone('#c9a871', '#fff0cc', k % 2), [Math.cos(a), 0, Math.sin(a)]); }
  block(wicker, [0, -.94, 0], [.25, .22, .25], '#8a5a2c', '#e6b066', .032); block(wicker, [0, -.7, 0], [.28, .03, .28], '#7a3c22', '#c86d3c', .035);
  for (const s of [-1, 1]) for (const c of [-1, 1]) for (let i = 0; i < 22; i++) { const h = 1 - 2 * (i + .5) / 22, q = Math.sqrt(1 - h * h), a = i * 2.4; dab(wicker, [s * .29 + .055 * q * Math.cos(a), -.9 + .08 * h, c * .29 + .055 * q * Math.sin(a)], .035, tone('#cdb48b', '#fff5dc', .5 + .5 * h), [q * Math.cos(a), h, q * Math.sin(a)]); }
  const rng = randomSequence(9); for (let i = 0; i < 46; i++) { const t = rng(), a = rng() * turn; dab(fire, [.05 * (1 - t) * Math.cos(a), -.42 + .34 * t, .05 * (1 - t) * Math.sin(a)], .05 * (1.3 - t), tone('#ff7a2c', '#fff2b0', 1 - t), [Math.cos(a), .2, Math.sin(a)]); }
  for (let i = 0; i < 4; i++) dab(heat, [0, -.1, 0], .7, tone('#ffb45c'), [Math.cos(i * .8), 0, Math.sin(i * .8)], undefined, .09);
  return piece('mill-balloon-' + id, name, 1, [], [envelope, gold, rope, wicker, fire, heat]);
}

/** Seven soft ribbons. Each dab is faint, so the sky still shows through. */
function rainbow() {
  const light = stroke('Arc-en-ciel', { glow: .5, roughness: 1, waxMetal: -.6, anisotropy: 1.5 }), colors = ['#ff4d4d', '#ff9838', '#ffe14a', '#5fe07a', '#3fc4f0', '#4a72f0', '#a45cf0'];
  for (let k = 0; k < 7; k++) for (let j = 0; j < 2; j++) { const R = 27 - .62 * (k + j / 2), n = 250; for (let i = 0; i <= n; i++) { const a = Math.PI * (i + .5 * j) / n, edge = smooth(0, .22, Math.sin(a)); dab(light, [R * Math.cos(a), R * Math.sin(a), 0], .6, tone(colors[k], colors[Math.min(6, k + 1)], j / 2), [0, 0, 1], [-Math.sin(a), Math.cos(a), 0], (.03 + .2 * edge) * .68); } }
  return piece('mill-rainbow', 'Arc-en-ciel', 1, [], [light]);
}

/** Long-necked cranes in a loose chevron that circles the archipelago. */
function flock(seed: number, count: number, radius: number) {
  const body = stroke('Plumage', { roughness: .7, waxMetal: -.5, glow: .1 }), wings = stroke('Ailes', { roughness: .7, waxMetal: -.6, glow: .1, effect: 1, effectAmount: .5 }), ink = stroke('Plumes noires et couronne', { roughness: .7, effect: 1, effectAmount: .5 }), rng = randomSequence(seed);
  for (let k = 0; k < count; k++) {
    const rank = Math.ceil(k / 2) * (k % 2 ? 1 : -1), a = -Math.abs(rank) * 1.15 / radius, R = radius + rank * .85, y = .3 * Math.sin(k * 2.1) + .1 * rng(), f = new Vector3(-Math.sin(a), 0, Math.cos(a)), o = new Vector3(Math.cos(a), 0, Math.sin(a)), c = o.clone().multiplyScalar(R).add(new Vector3(0, y, 0)), at = (x: number, h: number, z: number) => c.clone().addScaledVector(f, x).addScaledVector(o, z).add(new Vector3(0, h, 0)), lift = .28 * Math.sin(k * 1.7) + .12;
    for (let i = 0; i < 30; i++) for (let j = 0; j < 7; j++) { const t = i / 29, b = j * turn / 7, x = lerp(-.34, .78, t), r = t < .5 ? .085 * Math.sin(Math.PI * (.12 + t * 1.5)) + .012 : lerp(.05, .02, (t - .5) * 2), n = o.clone().multiplyScalar(Math.cos(b)).add(new Vector3(0, Math.sin(b), 0)); dab(t > .96 ? ink : body, at(x, .05 * smooth(.5, 1, t) + r * Math.sin(b), r * Math.cos(b)), .04, t > .96 ? tone('#d8342c') : tone('#d9d5e6', '#ffffff', .5 + .5 * Math.sin(b)), n, f); }
    for (const s of [-1, 1]) for (let i = 0; i < 26; i++) for (let j = 0; j < 6; j++) { const t = (i + .5) / 26, q = j / 5, x = .2 - .1 * t * t - q * (.34 - .16 * t), h = lift * Math.sin(t * 1.9) * 1.6 + .03 + .42 * s * t, black = t > .62 && q > .3 || q > .85; for (const e of [1, -1]) dab(black ? ink : wings, at(x, h + .005 * e, s * (.05 + 1.02 * t)), .088, black ? tone('#2b2a3c', '#5c5a75', rng()) : tone('#e3e0ef', '#ffffff', rng()), new Vector3(0, e, 0).addScaledVector(o, -e * (s * lift * Math.cos(t * 1.9) + .42)), f); }
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) dab(ink, at(-.34 - .035 * i, -.01, s * .025), .018, tone('#4a4460'), new Vector3(0, 1, 0), f);
  }
  return piece('mill-cranes-' + seed, 'Vol de grues', 1, [], [body, wings, ink]);
}

/** A diamond kite and its fluttering tail. The line ends at the pivot. */
function kite(id: string, name: string, a: [string, string], c: [string, string], h: number, lean: number) {
  const silkPaint = stroke('Cerf-volant', { ...silk, effect: 1, effectAmount: .05 }), tail = stroke('Traîne', { ...silk, effect: 1, effectAmount: .4 }), thread = stroke('Fil', { roughness: .7, glow: .1 }), top: Point3 = [lean, h, -.25 * h];
  for (let i = 0; i <= h * 40; i++) { const t = i / (h * 40); dab(thread, [lean * t ** 1.5, h * t - .5 * Math.sin(t * Math.PI), -.25 * h * t], .016, tone('#fff6e0'), [0, 0, 1], [0, 1, 0]); }
  const at = (u: number, v: number): Point3 => { const y = lerp(.85, -1.15, v), w = .68 * (v < .425 ? v / .425 : (1 - v) / .575), x = (u * 2 - 1) * w; return [top[0] + x, top[1] + y, top[2] + .3 * y - .28 * Math.abs(x)]; };
  cloth(at, [0, .3, 1], { step: .045, v: [.01, .99] }, ({ p, n, t, u, v, r }) => { const q = (u > .5) !== (v > .425), edge = Math.min(u, 1 - u) < .05 || Math.abs(u - .5) < .025; dab(silkPaint, p, r, edge ? tone('#fff6de') : tone(...(q ? a : c), noise(u * 6, v * 6)), n, t); });
  for (let i = 0; i < 90; i++) { const t = i / 90, p: Point3 = [top[0] + .55 * Math.sin(t * 8) * t + .9 * t, top[1] - 1.15 - 2.3 * t, top[2] - .34 + .5 * t]; dab(tail, p, .025, tone('#fff6e0'), [0, 0, 1], [0, 1, 0]); if (i % 10 === 5) for (const s of [-1, 1]) for (let k = 0; k < 5; k++) for (const f of [1, -1]) dab(tail, [p[0] + s * .05 * k, p[1] + .01 * k, p[2]], .03 + .012 * k, tone(...(i % 20 === 5 ? a : c), k / 5), [0, 0, f]); }
  return piece('mill-kite-' + id, name, 1, [], [thread, silkPaint, tail]);
}

/** Distant gardens, each with a cottage, a tree and its own cascade. */
function islet(seed: number, name: string) {
  const turf = stroke('Prairie', { roughness: .9, waxMetal: -.3, glow: .05 }), stone = stroke('Roche', { roughness: .92, profile: 1, recipe: { secondary: 0, mix: .35, size: .2, value: .07, impasto: .3, seed } }), leaves = stroke('Bosquets', { roughness: .8, waxMetal: -.6, glow: .05, profile: 1 }), house = stroke('Maisonnette', { roughness: .85 }), parts = falls(), rng = randomSequence(seed), edge = (a: number) => 1 + .16 * noise(3 + 1.8 * Math.cos(a), 3 + 1.8 * Math.sin(a), seed);
  rock(stone, 2, 1.7, 3.2, seed, .13, edge);
  skin((u, v) => { const a = u * turn, k = v * edge(a) * 1.03; return [2 * k * Math.cos(a), .04 + .22 * (1 - v * v) * noise(k * 3 + 9, a + 9) - .22 * smooth(.9, 1, v), 1.7 * k * Math.sin(a)]; }, { step: .1, from: [0, -9, 0] }, ({ p, n, t, r }) => { dab(turf, p, r, tone('#4a8434', '#b6cf58', noise(p.x * 2 + 9, p.z * 2 + 9)), n, t); for (let k = 0; k < 2; k++) dab(turf, [p.x + .1 * rng(), p.y + .05, p.z + .1 * rng()], .07, tone('#69993a', '#d5dc70', rng()), [rng() - .5, .8, rng() - .5]); });
  for (let k = 0; k < 7; k++) { const a = k * 2.4 + seed, q = .5 + .75 * rng(), R = .26 + .24 * rng(), c: Point3 = [2 * q * .75 * Math.cos(a), .2 + R * .8, 1.7 * q * .75 * Math.sin(a) - .2], pink = (k + seed) % 3 === 0; for (let i = 0; i < 170; i++) { const h = 1 - 1.7 * (i + .5) / 170, s = Math.sqrt(Math.max(0, 1 - h * h)), b = i * 2.4, n: Point3 = [s * Math.cos(b), h, s * Math.sin(b)], l = noise(n[0] * 3 + k, n[1] * 3 + 9, n[2] * 3 + 9); dab(leaves, [c[0] + n[0] * R * (.8 + .4 * l), c[1] + n[1] * R * (.9 + .4 * l), c[2] + n[2] * R * (.8 + .4 * l)], .1, pink ? tone('#cf6a9c', '#ffdfe2', .2 + .4 * h + .5 * l) : tone('#2c6838', '#bdd25c', .2 + .35 * h + .5 * l), n, [rng() - .5, rng(), rng() - .5]); } }
  block(house, [.35, .5, .35], [.34, .28, .26], '#e9d5c5', '#fffaf0', .055); block(house, [.35, .36, .62], [.08, .15, .02], '#6b3f26', '#b9773f', .035); for (const s of [-1, 1]) block(house, [.35 + .2 * s, .54, .62], [.055, .065, .02], '#ffc866', '#fff0b4', .035);
  for (const s of [-1, 1]) skin((u, v) => [.35 + (u - .5) * .86, .77 + .34 * v, .35 + s * .36 * (1 - v)], { step: .06, from: [.35, 0, .35] }, ({ p, n, t, u, v, r }) => dab(house, p, r, tone('#b8392b', '#f79a68', .2 + .6 * noise(Math.floor(u * 9) * 3, Math.floor(v * 5) * 3)), n, t));
  waterfall(parts, [-.9, .02, 1.55], -.5, .5, 5.5, seed, 1.1);
  return piece('mill-islet-' + seed, name, 1, [], [stone, turf, leaves, house, parts.sheet, parts.foam, parts.mist]);
}

/** Dandelion seeds and gold dust ride the first breeze. */
function seeds() {
  const down = stroke('Aigrettes', { roughness: .8, waxMetal: -.7, glow: .35, effect: 1, effectAmount: 1.1 }), dust = stroke('Pollen doré', { glow: 1.2, effect: 4, effectAmount: .5 }), rng = randomSequence(365);
  for (let i = 0; i < 210; i++) { const p: Point3 = [rng() * 28 - 8, .4 + 7 * rng(), 15 - 37 * rng()], a = rng() * turn; for (let k = 0; k < 9; k++) { const b = k * turn / 9; dab(down, [p[0] + .055 * Math.cos(b), p[1] + .03, p[2] + .055 * Math.sin(b)], .026, tone('#fffdf4', '#ffe9c8', rng()), [Math.cos(a) * .5 + Math.cos(b) * .4, .3, Math.sin(a) + Math.sin(b) * .4], [Math.cos(b), .4, Math.sin(b)], .85); } dab(down, [p[0], p[1] - .07, p[2]], .018, tone('#a5783f'), [Math.cos(a), 0, Math.sin(a)]); }
  for (let i = 0; i < 1100; i++) dab(dust, [rng() * 27 - 7.5, .3 + 5 * rng() ** 1.5, 14 - 36 * rng()], .01 + .022 * rng() ** 3, tone('#fff3b4', '#ffc46c', rng()), [.2, .1, 1], undefined, .5 + .4 * rng());
  return piece('mill-seeds', 'Graines au vent', 1, [], [down, dust]);
}

/** Resting places. They rise from below the clouds when the mill wakes. */
export const BALLOONS: { id: string; model: number; at: Point3; size: number; yaw: number }[] = [
  { id: 'mongolfiere-1', model: 0, at: [-9.5, 5.2, -21], size: 1.25, yaw: .3 }, { id: 'mongolfiere-2', model: 1, at: [12.6, 8.2, -27], size: 1.4, yaw: 1.1 }, { id: 'mongolfiere-3', model: 2, at: [-17, 8.6, -36], size: 1.5, yaw: 2 },
  { id: 'mongolfiere-4', model: 2, at: [20.5, 2.2, -12], size: 1.15, yaw: .8 }, { id: 'mongolfiere-5', model: 1, at: [-10.8, 1.2, -2], size: .95, yaw: 2.6 }, { id: 'mongolfiere-6', model: 0, at: [24, 11.5, -38], size: 1.5, yaw: .1 }, { id: 'mongolfiere-7', model: 0, at: [20, 4.5, 15], size: 1.2, yaw: 1.8 },
];
export const ARC: Point3 = [3, -9.5, -47];
export function festival(b: PyramidBuilder) {
  const shade = { castShadow: false };
  const silks = [balloon('coral', 'Montgolfière corail', [['#d8402a', '#ff8a5a'], ['#f2dcbc', '#fffaf0']], ['#127f86', '#49cbbd'], 'zigzag'), balloon('honey', 'Montgolfière miel', [['#e89a1e', '#ffdc6a'], ['#e0532f', '#ff9a62'], ['#f6e4c4', '#fffbef']], ['#6a3fae', '#b58cf0'], 'stars'), balloon('azure', 'Montgolfière azur', [['#1a87a8', '#62d6d8'], ['#eef0e4', '#ffffff'], ['#7a52c4', '#c3a2f6']], ['#d8406c', '#ff95a8'], 'wave')];
  const lands = [islet(5, 'Îlot à la maisonnette'), islet(12, 'Îlot aux bosquets')], far = ([[0, -22, 1.5, -30, 1.7, .5], [1, 24.5, 4.5, -33, 1.9, -.4], [1, -18, -2.5, -9, 1.15, 1.1], [0, 26, -1.5, -2, 1.3, -1.2], [0, 4.5, 6.5, -43, 1.6, .1], [1, -24, 5, 8, 1.5, 1.9], [0, 29, 3, 14, 1.5, -2], [1, -12, -3.6, 21, 1.1, 2.6]] as const).map(([m, x, y, z, s, yaw], i) => b.place(lands[m], 'ilot-' + (i + 1), [x, y, z], s, { ...shade, rotationY: yaw }));
  const kites = [b.place(kite('sun', 'Cerf-volant soleil', ['#ef522d', '#ff9a58'], ['#ffc23c', '#fff0a0'], 6.4, .9), 'cerf-volant-1', [5, 0, 9.5], 1, shade), b.place(kite('sea', 'Cerf-volant marin', ['#178f96', '#62dccb'], ['#d8406c', '#ff95a8'], 5.2, 1.6), 'cerf-volant-2', [17, .8, -18.2], 1, { ...shade, rotationY: -.2 }), b.place(kite('iris', 'Cerf-volant iris', ['#6a45c2', '#b995ff'], ['#ffc23c', '#fff0a0'], 4.6, -1.5), 'cerf-volant-3', [16.4, 0, 12.2], 1, { ...shade, rotationY: .3 })];
  return b.group('ciel-en-fete', 'Fête du vent', b.place(rainbow(), 'arc-en-ciel', ARC, 1, shade), b.group('montgolfieres', 'Montgolfières', ...BALLOONS.map(({ id, model, at, size, yaw }) => b.place(silks[model], id, [...at], size, { ...shade, rotationY: yaw }))),
    b.group('grues', 'Grues', b.place(flock(7, 9, 15), 'grues-proches', [3.5, 9.4, -13], 1, { ...shade, rotationY: 2.2 }), b.place(flock(11, 7, 23), 'grues-lointaines', [3, 11.5, -19], 1, { ...shade, rotationY: 4.6 })),
    b.group('cerfs-volants', 'Cerfs-volants', ...kites), b.group('ilots', 'Îlots lointains', ...far), b.place(seeds(), 'graines', [0, 0, 0], 1, shade));
}
