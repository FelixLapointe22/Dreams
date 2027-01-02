import type { PaintStroke, Point3 } from '../../types.ts';
import { randomSequence, stroke, turn } from '../marks.ts';
import { piece, shape, type PyramidBuilder } from '../pyramid/kit.ts';
import { clamp, core, dab, lerp, noise, skin, smooth, tone } from './kit.ts';

export interface Isle { id: string; name: string; at: Point3; rx: number; rz: number; depth: number; seed: number }
export const START: Isle = { id: 'depart', name: 'Île du hangar', at: [0, 0, 10], rx: 5.6, rz: 4.4, depth: 6.2, seed: 3 };
export const RELAY: Isle = { id: 'relais', name: 'Îlot du relais', at: [.5, .75, -2.7], rx: 1.9, rz: 1.35, depth: 3, seed: 8 };
export const MILL: Isle = { id: 'moulin', name: 'Île du moulin', at: [2, .8, -18.5], rx: 8.6, rz: 6.6, depth: 9, seed: 14 };
export const MILLER: Isle = { id: 'meunier', name: 'Îlot du meunier', at: [14.6, .8, -17], rx: 3.4, rz: 3.2, depth: 5.2, seed: 21 };
export const DELIVERY: Isle = { id: 'livraison', name: 'Îlot de livraison', at: [13.6, 0, 10.4], rx: 3.6, rz: 3.2, depth: 5, seed: 27 };
export const ISLES = [START, RELAY, MILL, MILLER, DELIVERY];
export const TOWER: Point3 = [3.4, .8, -19.6], LOOKOUT: Point3 = [-5.5, .8, -17.9];

type Flat = [number, number];
const PATHS: [number, Flat[]][] = [
  [.5, [[-1.7, 12.3], [-.9, 11.3], [-.1, 10], [.1, 8.4], [-.1, 7], [0, 5.3]]], [.38, [[0, 9.8], [1.2, 10.5], [2.8, 10.7], [4.4, 10.3], [6, 10.4]]],
  [.55, [[.5, -11.6], [.8, -13.6], [2.2, -15.4], [3.4, -17.2]]], [.48, [[1.2, -14.2], [4.6, -15], [8, -16.4], [10.8, -17]]], [.45, [[1, -14], [-1.6, -15.2], [-4.2, -16.9], [-6.4, -17.6]]],
  [.5, [[10.9, -17], [14.4, -16.6], [14.6, -13.4]]], [.5, [[9.8, 10.4], [13, 10.2], [13.6, 7]]],
];
/** The spring runs from behind the mill to the western brink. */
export const STREAM: Flat[] = [[.2, -21.8], [-1.6, -20.4], [-2.2, -18.4], [-3.6, -17.1], [-3.8, -15.3], [-4.55, -13.6]];
function toLine(points: Flat[], x: number, z: number) {
  let best = 99;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], dx = points[i][0] - ax, dz = points[i][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
}
/** Negative on a path. The wobble keeps its edge natural. */
export function toPath(x: number, z: number) {
  let best = 99;
  for (const [w, points] of PATHS) best = Math.min(best, toLine(points, x, z) - w);
  return best + .22 * (noise(x * 1.7 + 40, z * 1.7 + 40) - .5);
}
export const toStream = (x: number, z: number) => toLine(STREAM, x, z) - .42 - .1 * noise(x * 2 + 50, z * 2 + 50);
export const inWheat = (x: number, z: number) => Math.max(Math.hypot((x - 7.6) / 2.3, (z + 19.7) / 2.5) - 1, -toPath(x, z) * .5) < 0;

/** The rim swells outwards only, so the visible turf always carries weight. */
const rim = (i: Isle, a: number) => 1.01 + .09 * noise(3 + 2.2 * Math.cos(a), 3 + 2.2 * Math.sin(a), i.seed) + .025 * noise(20 + 9 * Math.cos(a), 20 + 9 * Math.sin(a), i.seed);
export const inside = (i: Isle, x: number, z: number) => { const u = (x - i.at[0]) / i.rx, v = (z - i.at[2]) / i.rz; return Math.hypot(u, v) / rim(i, Math.atan2(v, u)); };
export const rimPoint = (i: Isle, a: number, k = 1): Point3 => [i.at[0] + i.rx * rim(i, a) * k * Math.cos(a), i.at[1], i.at[2] + i.rz * rim(i, a) * k * Math.sin(a)];

const greens = ['#2f6b2c', '#69993a', '#c3c765'];
const grassTone = (x: number, z: number, k: number) => { const m = noise(x * .5 + 60, z * .5 + 60) * .65 + .35 * k; return m < .5 ? tone(greens[0], greens[1], m * 2) : tone(greens[1], greens[2], m * 2 - 1); };

function ground(i: Isle) {
  const turf = stroke('Terre et mousse', { roughness: .95, waxMetal: -.25, glow: .05, recipe: { secondary: 1, mix: .4, size: .2, value: .06, impasto: .2, seed: i.seed } }), blades = stroke('Herbe', { profile: 2, anisotropy: .15, roughness: .85, waxMetal: -.6, glow: .03, effect: 1, effectAmount: .3 }), rng = randomSequence(i.seed * 7), { at: [cx, , cz] } = i;
  skin((u, v) => { const a = u * turn, k = Math.max(.001, v) * 1.02, [x, , z] = rimPoint(i, a, k); return [x - cx, .035 - .3 * smooth(.93, 1.02, k) ** 2, z - cz]; }, { step: .1, seed: i.seed, from: [0, -50, 0] }, ({ p, n, t, r }) => {
    const x = p.x + cx, z = p.z + cz, path = toPath(x, z), dirt = smooth(.1, -.12, path), wet = smooth(.25, 0, toStream(x, z)) * (i === MILL ? 1 : 0), g = noise(x * 3 + 9, z * 3 + 9);
    dab(turf, p, r, wet > .4 ? tone('#6d6a5c', '#b5a98e', g) : dirt > .5 ? tone('#c99a62', '#f0cf98', .2 + .7 * g) : tone('#47792c', '#8cb43d', g), n, t);
  });
  const area = Math.PI * i.rx * i.rz * 1.12, count = Math.round(area * 640);
  for (let k = 0; k < count; k++) {
    const q = Math.sqrt((k + .5) / count) * 1.01, a = k * 2.399963, [x, , z] = rimPoint(i, a, q), path = toPath(x, z);
    if (path < .02 || i === MILL && (toStream(x, z) < .05 || inWheat(x, z) || Math.hypot(x - TOWER[0], z - TOWER[2]) < 2 || Math.hypot(x - LOOKOUT[0], z - LOOKOUT[2]) < 1.45)) continue;
    const tall = (.06 + .075 * rng()) * (.75 + .7 * noise(x * .9 + 70, z * .9 + 70)) * smooth(-.1, .5, path) ** .4, b = rng() * turn, over = smooth(.96, 1.01, q), c = Math.cos(a), s = Math.sin(a), lean = .75 + .5 * rng();
    // Blades on the brink bend over it and hide the seam with the rock.
    dab(blades, [x - cx + .05 * (rng() - .5), tall * .72 - .22 * over, z - cz + .05 * (rng() - .5)], tall * (1 + .5 * over), grassTone(x, z, rng()), over > .3 ? [-c * .2 + .3 * Math.cos(b), .55, -s * .2 + .3 * Math.sin(b)] : [Math.cos(b), lean, Math.sin(b)], over > .3 ? [s, 0, -c] : [Math.sin(b), 0, -Math.cos(b)]);
  }
  return [turf, blades];
}

/** Hanging grass and roots hide the break between turf and rock. */
function fringe(i: Isle) {
  const hair = stroke('Herbes retombantes', { profile: 2, anisotropy: .2, roughness: .85, waxMetal: -.6, glow: .03, effect: 1, effectAmount: .22 }), roots = stroke('Racines et lianes', { roughness: .9 }), bells = stroke('Clochettes', { roughness: .6, waxMetal: -.7, glow: .18 }), rng = randomSequence(i.seed * 13), long = turn * (i.rx + i.rz) / 2;
  for (let k = 0; k < long * 130; k++) {
    const a = rng() * turn, [x, , z] = rimPoint(i, a, .985 + .05 * rng()), d = rng(), out: Point3 = [Math.cos(a), .15 + .6 * (1 - d), Math.sin(a)];
    // The narrow end of a streak points along +V, downwards here.
    dab(hair, [x - i.at[0], -.08 - .5 * d * (.5 + noise(a * 9, 4, i.seed)), z - i.at[2]], .15 + .13 * rng(), grassTone(x, z, rng() * (1 - .6 * d)), out, [-Math.sin(a), 0, Math.cos(a)]);
  }
  for (let k = 0; k < long * 1.5; k++) {
    const a = rng() * turn, [x, , z] = rimPoint(i, a, .99), l = .5 + 1.7 * rng() ** 2, flower = rng() < .5;
    for (let q = 0; q < l * 26; q++) {
      const t = q / (l * 26), sway = .1 * Math.sin(t * 6 + k), p: Point3 = [x - i.at[0] + sway * -Math.sin(a) + .05 * Math.cos(a), -.15 - l * t, z - i.at[2] + sway * Math.cos(a) + .05 * Math.sin(a)];
      dab(roots, p, .03 * (1 - .6 * t), flower ? tone('#4f7b31', '#8fb04a', t) : tone('#6a4a38', '#a67e5c', rng()), [Math.cos(a), .2, Math.sin(a)], [0, 1, 0]);
      if (flower && q % 5 === 2) for (let f = 0; f < 3; f++) dab(bells, [p[0] + .07 * (rng() - .5) + .04 * Math.cos(a), p[1], p[2] + .07 * (rng() - .5) + .04 * Math.sin(a)], .045, tone('#b58cf0', '#ffe3f4', rng()), [Math.cos(a) + rng() - .5, .3, Math.sin(a) + rng() - .5]);
    }
  }
  return [hair, roots, bells];
}

/** Fluted rock, pulled down into several keels. */
export function rock(target: PaintStroke, rx: number, rz: number, depth: number, seed: number, step: number, edge: (a: number) => number = () => 1) {
  const keel = (a: number, v: number) => {
    const c = Math.cos(a), s = Math.sin(a), flute = Math.abs(noise(6 + 5 * c, 6 + 5 * s, seed + v * 1.3) * 2 - 1), fine = Math.abs(noise(30 + 13 * c, 30 + 13 * s, seed + v * 4) * 2 - 1);
    return (1 - v) ** .72 * (.72 + .34 * flute + .1 * fine + .05 * Math.sin(v * 26 + 3 * noise(4 + 2 * c, 4 + 2 * s, seed))) + .01;
  };
  const surface = (u: number, v: number): Point3 => { const a = u * turn, k = keel(a, v) * edge(a) * lerp(.88, 1, smooth(0, .22, v)), low = 1 - .3 * noise(5 + 2.4 * Math.cos(a), 5 + 2.4 * Math.sin(a), seed + 9) * (1 - v); return [rx * k * Math.cos(a) + .25 * rx * v * v * (noise(seed, 2) - .5), -.12 - depth * v * low, rz * k * Math.sin(a) + .25 * rz * v * v * (noise(seed, 7) - .5)]; };
  skin(surface, { step, seed, from: p => [0, p.y + .3, 0] }, ({ p, n, t, v, r, rng }) => {
    const strata = .5 + .5 * Math.sin(p.y * 5.2 + 1.8 * noise(p.x * .5 + 30, p.z * .5 + 30)), g = noise(p.x * 1.3 + 30, p.y * 1.3 + 30, p.z * 1.3 + 30), moss = n.y > .15 && g > .4 || v < .07 && g > .45;
    dab(target, p, r * (1 + .35 * rng()), moss ? tone('#5d8438', '#a2b552', rng()) : tone(g > .55 ? '#a07f86' : '#7f7296', g > .5 ? '#f4d6b4' : '#d9bfc0', .1 + .42 * strata + .3 * g + .2 * n.y - .18 * v), n, t);
  });
}

function isle(b: PyramidBuilder, i: Isle) {
  const stone = stroke('Roche', { roughness: .92, glow: .05, waxMetal: -.15, profile: 1, recipe: { secondary: 0, mix: .35, size: .2, value: .07, impasto: .3, seed: i.seed } }), step = i === MILL ? .135 : .115;
  rock(stone, i.rx, i.rz, i.depth, i.seed, step, a => rim(i, a));
  // Smaller keels hang beside the main one.
  const keels: string[] = [], spur = stroke('Aiguilles', { roughness: .92, glow: .05, waxMetal: -.15, profile: 1, recipe: { secondary: 0, mix: .35, size: .2, value: .07, impasto: .3, seed: 9 } }), rng = randomSequence(i.seed + 90);
  for (let k = 0; k < (i === RELAY ? 2 : 5); k++) {
    const a = turn * (k + .6 * rng()) / 5, q = .55 + .14 * rng(), s = .2 + .1 * rng(), part = stroke('', {});
    rock(part, i.rx * s, i.rz * s * 1.2, i.depth * (.45 + .28 * rng()), i.seed + k * 3 + 31, step);
    for (const m of part.samples) { m.position = [m.position[0] + i.rx * q * Math.cos(a), m.position[1] - .9, m.position[2] + i.rz * q * Math.sin(a)]; spur.samples.push(m); }
  }
  const base = core(b, 'mill-core-' + i.id, 'Sol de ' + i.name, [shape('Sol', 'cylinder', [0, -.35, 0], [i.rx, .33, i.rz], '#5f8a35'), shape('Cœur de roche', 'cone', [0, -.6 - i.depth * .3, 0], [i.rx * .58, i.depth * .3, i.rz * .58], '#8f7c8c', { rotate: [Math.PI, 0, 0] })], i.at);
  keels.push(b.place(piece('mill-rock-' + i.id, 'Roche de ' + i.name, 1, [], [stone, spur]), 'roche-' + i.id, i.at), b.place(piece('mill-turf-' + i.id, 'Prairie de ' + i.name, 1, [], [...ground(i), ...fringe(i)]), 'prairie-' + i.id, i.at, 1, { castShadow: false }));
  return b.group('ile-' + i.id, i.name, base, ...keels);
}

/** Water slides over the brink, splits into threads and dissolves in mist. */
export function waterfall(target: { sheet: PaintStroke; foam: PaintStroke; mist: PaintStroke }, [x, y, z]: Point3, yaw: number, width: number, drop: number, seed: number, density = 1) {
  const rng = randomSequence(seed), c = Math.cos(yaw), s = Math.sin(yaw), count = Math.round(520 * width * drop * .28 * density);
  const at = (w: number, d: number, out: number): Point3 => { const arc = .55 * Math.sqrt(d * .5) + out; return [x + c * w + s * arc, y - d, z - s * w + c * arc]; };
  for (let i = 0; i < count * 3; i++) {
    const w = (rng() - .5) * width, d = drop * rng(), thread = noise(w * 7 + 20, d * .22, seed), spread = 1 + .5 * d / drop;
    if (thread < .22 + .3 * d / drop) continue;
    const p = at(w * spread, d, .1 * rng()), n: Point3 = [s + .5 * c * (rng() - .5), .25, c - .5 * s * (rng() - .5)];
    if (i % 4) dab(target.sheet, p, .2 + .16 * rng(), tone('#3f9cc6', '#e4f8ff', .05 + 1.0 * thread), n, [c, 0, -s], .55);
    else dab(target.foam, p, .07 + .12 * rng(), tone('#d8f6ff', '#ffffff', rng()), n, [c, 0, -s], .8);
  }
  for (let i = 0; i < 90 * width * density; i++) { const d = drop * (.6 + .45 * rng()), p = at((rng() - .5) * width * 2.2, d, .8 * (rng() - .4)); dab(target.mist, p, .35 + .55 * rng(), tone('#dff3fb', '#ffffff', rng()), [s, .3, c], [c, 0, -s], .1 + .08 * rng()); }
}
export const falls = () => ({ sheet: stroke('Nappe', { roughness: .12, waxMetal: -.6, glow: .22, effect: 3, effectAmount: .7, anisotropy: .42 }), foam: stroke('Écume', { roughness: .3, glow: .55, effect: 3, effectAmount: 1, anisotropy: .5 }), mist: stroke('Embruns', { roughness: 1, glow: .35, waxMetal: -.7, effect: 4, effectAmount: .5 }) });

function spring() {
  const water = stroke('Eau claire', { roughness: .06, waxMetal: -.4, glow: .12 }), ripples = stroke('Rides', { roughness: .1, glow: .55, effect: 3, effectAmount: .35, anisotropy: 2.6 }), pebbles = stroke('Galets', { roughness: .55 }), rng = randomSequence(71), [cx, , cz] = MILL.at, parts = falls();
  const at = (t: number) => { const k = clamp(t) * (STREAM.length - 1), i = Math.min(STREAM.length - 2, Math.floor(k)), f = k - i, e = (j: number) => STREAM[Math.max(0, Math.min(STREAM.length - 1, j))]; return [0, 1].map(j => .5 * (2 * e(i)[j] + (e(i + 1)[j] - e(i - 1)[j]) * f + (2 * e(i - 1)[j] - 5 * e(i)[j] + 4 * e(i + 1)[j] - e(i + 2)[j]) * f * f + (3 * e(i)[j] - e(i - 1)[j] - 3 * e(i + 1)[j] + e(i + 2)[j]) * f ** 3)) as Flat; };
  for (let i = 0; i < 9500; i++) {
    const t = rng(), [x, z] = at(t), [x2, z2] = at(t + .01), [x0, z0] = at(t - .01), l = Math.hypot(x2 - x0, z2 - z0) || 1, dx = (x2 - x0) / l, dz = (z2 - z0) / l, w = (rng() * 2 - 1) * (.5 + .55 * smooth(.16, 0, t)), p: Point3 = [x - dz * w - cx, .035, z + dx * w - cz];
    if (i % 4) dab(water, p, .12, tone('#2f9db4', '#9fe6e6', .15 + .7 * Math.abs(w) + .3 * (noise(x * 3, z * 3 + 60) - .5)), [0, 1, 0], i % 2 ? [-dx, 0, -dz] : [dx, 0, dz]);
    else if (i % 8) dab(ripples, [p[0], .055, p[2]], .035 + .03 * rng(), tone('#d9fbff', '#ffffff', rng()), [0, 1, 0], [dx, 0, dz], .7);
    if (i % 24 === 0) { const side = rng() < .5 ? -1 : 1, q = .56 + .2 * rng(), r = .06 + .1 * rng(), g = rng(); for (let k = 0; k < 16; k++) { const h = 1 - (k + .5) / 16, s = Math.sqrt(1 - h * h), a = k * 2.4, n: Point3 = [s * Math.cos(a), h, s * Math.sin(a)]; dab(pebbles, [x - dz * q * side - cx + n[0] * r, n[1] * r * .7, z + dx * q * side - cz + n[2] * r], r * .62, tone('#8f879c', '#f0e2d2', .2 + .5 * g + .3 * h), n); } }
  }
  const [ex, ez] = STREAM[STREAM.length - 1];
  waterfall(parts, [ex - cx - .06, .03, ez - cz + .25], -.32, 1.25, 11, 5, 1.5);
  return piece('mill-spring', 'Source et cascade', 1, [], [pebbles, water, ripples, parts.sheet, parts.foam, parts.mist]);
}

/** Warm flat stones lead from the brink to the door. */
function flagstones() {
  const slabs = stroke('Dalles', { roughness: .8, profile: 1, recipe: { secondary: 0, mix: .3, size: .1, value: .05, impasto: .3, seed: 2 } }), rng = randomSequence(19), [cx, , cz] = MILL.at, line = PATHS[2][1];
  for (let i = 0; i < 15; i++) {
    const t = i / 14 * (line.length - 1), k = Math.min(line.length - 2, Math.floor(t)), f = t - k, x = lerp(line[k][0], line[k + 1][0], f) + (i % 2 ? .24 : -.24), z = lerp(line[k][1], line[k + 1][1], f) - .25, r = .25 + .06 * rng(), g = rng(), spin = rng() * turn;
    skin((u, v) => { const a = u * turn, q = r * (1 + .14 * Math.sin(a * 3 + spin) + .06 * Math.sin(a * 7)) * Math.min(1, v * 1.25); return [x - cx + q * Math.cos(a), .07 - .1 * smooth(.8, 1, v), z - cz + q * Math.sin(a)]; }, { v: [.02, 1], step: .045, seed: i, from: [x - cx, -3, z - cz] }, m => dab(slabs, m.p, m.r, tone('#b3a5ab', '#fff1dc', .25 + .35 * g + .4 * noise(m.p.x * 7 + 90, m.p.z * 7 + 90)), m.n, m.t));
  }
  return piece('mill-slabs', 'Dalles du chemin', 1, [], [slabs]);
}

export function isles(b: PyramidBuilder) {
  return b.group('iles', 'Archipel', ...ISLES.map(i => isle(b, i)), b.group('ruisseau', 'Ruisseau et chemin', b.place(spring(), 'cascade', MILL.at, 1, { castShadow: false, reflections: true, reflectionIntensity: .35 }), b.place(flagstones(), 'dalles', MILL.at, 1, { castShadow: false })));
}
