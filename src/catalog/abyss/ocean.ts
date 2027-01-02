import type { PaintStroke, Point3 } from '../../types.ts';
import { dot, line, polar, randomSequence, stroke, turn, up } from '../marks.ts';
import { front, piece, right, shape, type PyramidBuilder } from '../pyramid/kit.ts';
import { bundle, crisp, lightNet, rod, weather } from './finish.ts';
import { JOINT, SHOULDER, whaleBody, whaleFin, whaleTail } from './whale.ts';

export const SURFACE = 14, BED = -3.4;

/** Painted depth: luminous near the surface, almost black at the foot. */
function backdrop() {
  const water = stroke('Lointain bleu', { glow: .6, roughness: 1, waxMetal: -.3 }), rng = randomSequence(9);
  const tones = ['#04182c', '#062a45', '#084363', '#0b6486', '#158fab', '#35bccd', '#83e6e2'];
  const rows = 34, columns = 190;
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
    const t = j / (rows - 1), a = turn * (i + .5 * (j % 2) + .3 * rng()) / columns, c = Math.cos(a);
    // Brighter towards the sun, which hangs over the middle of the canyon.
    const light = Math.max(0, Math.min(.999, t * (Math.sin(a) > 0 ? .56 + .44 * (1 - Math.abs(c)) ** 1.1 : .56) + .05 * (rng() - .5) + .035 * Math.sin(i * .5)));
    dot(water, [32 * c, BED - 3 + t * 26, -32 * Math.sin(a) * .92], 1.15 + .25 * rng(), tones[Math.floor(light * tones.length)], [-c, 0, Math.sin(a)], right);
  }
  return piece('ocean-backdrop', 'Lointain du canyon', 1, [], [water]);
}

/** The underside of the swell. Its gaps let the sun through in real shafts. */
function swell() {
  const sheet = stroke('Houle', { glow: 1.0, roughness: .2, anisotropy: 1.9 }), sparks = stroke('Éclats du soleil', { glow: 2.1, anisotropy: 2.6, effect: 5, effectAmount: .5 });
  const rng = randomSequence(612);
  for (let i = 0; i < 4300; i++) {
    const x = (rng() * 2 - 1) * 27, z = 16 - 46 * rng(), web = Math.sin(x * .55 + 2 * Math.sin(z * .4)) + Math.sin(z * .8 - 1.6 * Math.sin(x * .33));
    if (Math.abs(web) < .72) continue;
    const d = Math.hypot(x / 19, (z + 10) / 21);
    dot(sheet, [x, .25 * web, z], .42 + .3 * rng(), d < .45 ? (i % 3 ? '#a9f3ec' : '#63d9df') : d < .9 ? '#2fabc4' : '#14708f', [0, -1, 0], right, .95);
  }
  for (let i = 0; i < 900; i++) {
    const r = Math.sqrt(rng()), a = turn * rng(), x = 15 * r * Math.cos(a), z = -11 + 16 * r * Math.sin(a);
    dot(sparks, [x, -.15, z], .07 + .22 * rng() ** 2, i % 3 ? '#e9fff6' : '#a6fbef', [0, -1, 0], right, .85);
  }
  return piece('ocean-swell', 'Surface vue d’en bas', 1, [], [sheet, sparks]);
}

const depthOf = (x: number, z: number) => .35 * Math.sin(x * .31 + z * .2) + .22 * Math.sin(x * .7 - z * .43) + 2.3 * Math.max(0, (Math.abs(x) - 9) / 16) ** 1.5 - .9 * Math.exp(-(((x - z * .15) / 5) ** 2));

/** Only paint: whoever leaps through the open bay falls back to the start. */
function seabed() {
  const sand = stroke('Sable', { roughness: .95, glow: .05, recipe: { secondary: 4, mix: .2, size: .2, value: .1, impasto: .2, seed: 5 } });
  const crest = stroke('Crêtes', { roughness: .9, glow: .1, anisotropy: 2.3 }), net = stroke('Lumière au fond', { glow: .8, anisotropy: 1.8, effect: 2, effectAmount: .12 });
  const rng = randomSequence(55), pick = ['#2b6f7d', '#357f88', '#23606f', '#3f8c8d', '#2f6b80'];
  const normal = (x: number, z: number): Point3 => [depthOf(x - .2, z) - depthOf(x + .2, z), .4, depthOf(x, z - .2) - depthOf(x, z + .2)];
  for (let i = 0; i < 168; i++) for (let j = 0; j < 84; j++) {
    const x = (i + .5 * (j % 2) + .4 * rng()) / 168 * 62 - 31, z = -1 - (j + .4 * rng()) / 84 * 30;
    dot(sand, [x, depthOf(x, z), z], .31, pick[Math.floor(5 * rng())], normal(x, z), right);
  }
  for (let i = 0; i < 6500; i++) {
    const x = rng() * 52 - 26, z = -1.4 - 25 * rng(), ripple = Math.sin(z * 5.2 + .9 * Math.sin(x * .8) + x * .35);
    if (ripple < .55) continue;
    dot(crest, [x, depthOf(x, z) + .05, z], .1 + .07 * rng(), i % 3 ? '#66b3ab' : '#8fcbb9', normal(x, z), right, .8);
  }
  lightNet(net, 42, 24, 1.9, .125, .105, (x, z) => [x, depthOf(x, z - 12) + .09, z - 12], 29);
  return piece('ocean-bed', 'Fond du canyon', 1, [], [sand, crest, net]);
}

const rockFinish = { roughness: .86, profile: 1 as const, recipe: { secondary: 9 as const, mix: .3, size: .2, value: .11, impasto: .4, seed: 71 } };
function cliff(id: string, name: string, seed: number, height: number) {
  const rng = randomSequence(seed), colors = ['#24536a', '#2c6478', '#1d465d', '#336f7e'];
  const blocks = Array.from({ length: 11 }, (_, i) => {
    const t = i / 10, r = 1 - .55 * t, a = i * 2.4;
    return shape('Bloc ' + (i + 1), i % 3 ? 'box' : 'sphere', [Math.cos(a) * .55 * r, t * height, Math.sin(a) * .45 * r],
      [(.72 + .3 * rng()) * r, .27 + .2 * rng(), (.62 + .25 * rng()) * r], colors[i % 4], { ...rockFinish, blend: .05, rotate: [.3 * (rng() - .5), rng() * 3, .3 * (rng() - .5)] });
  });
  return weather(weather(crisp(piece(id, name, .74, blocks), .5), 'algues-claires', { color: [.11, .5, .42], glow: .07 }, { mode: 'top', slope: 34 }),
    'failles', { color: [.006, .03, .06] }, { mode: 'grooves', width: .12 });
}

function kelp(seed: number, height: number) {
  const leaves = stroke('Lames', { profile: 2, anisotropy: .36, effect: 1, effectAmount: .62, waxMetal: -.5, roughness: .45, glow: .2 });
  const stems = stroke('Stipes', { effect: 1, effectAmount: .3, roughness: .6, glow: .08 }), floats = stroke('Flotteurs', { glow: .6, effect: 1, effectAmount: .5, waxMetal: -.6 });
  const rng = randomSequence(seed);
  for (let k = 0; k < 7; k++) {
    const a0 = turn * rng(), h = height * (.6 + .4 * rng()), base = polar([0, 0, 0], .45 * rng(), a0);
    const at = (t: number): Point3 => [base[0] + .28 * Math.sin(t * 5 + k) * t + .3 * t * t, h * t, base[2] + .24 * Math.cos(t * 4 + k * 2) * t];
    for (let i = 0; i < h * 24; i++) dot(stems, at(i / (h * 24)), .035, '#5d7f2f', front, up);
    for (let i = 1; i < h * 8; i++) {
      const t = i / (h * 8), p = at(t), a = i * 2.4 + k, size = .2 + .14 * rng(), out: Point3 = [Math.cos(a), .75, Math.sin(a)];
      dot(leaves, [p[0] + out[0] * size * .7, p[1] + size * .5, p[2] + out[2] * size * .7], size, ['#8fae36', '#5f9a3c', '#c3bd45', '#3f8a4f'][Math.floor(4 * rng())],
        [-out[0] * .7, 1, -out[2] * .7], [out[2], 0, -out[0]]);
      if (i % 3 === 0) dot(floats, [p[0] + out[0] * .07, p[1], p[2] + out[2] * .07], .045, '#e0d765', out);
    }
  }
  return piece('ocean-kelp-' + seed, 'Laminaires', 1, [], [stems, leaves, floats]);
}

function branchCoral(id: string, name: string, hex: string, tip: string) {
  const rng = randomSequence(id.length * 97), glowing = stroke('Pointes lumineuses', { glow: 1.5, effect: 5, effectAmount: .35 });
  const arms: ReturnType<typeof rod>[] = [];
  const grow = (from: Point3, a: number, tilt: number, length: number, level: number) => {
    const to: Point3 = [from[0] + Math.cos(a) * Math.sin(tilt) * length, from[1] + Math.cos(tilt) * length, from[2] + Math.sin(a) * Math.sin(tilt) * length];
    arms.push(rod('Branche ' + (arms.length + 1), from, to, .062 - .012 * level, hex, { blend: .035, roughness: .7, waxMetal: -.35, glow: .18, profile: 4 }));
    if (level === 2) for (let i = 0; i < 9; i++) dot(glowing, [to[0] + .03 * Math.cos(i * 2), to[1] + .012 * i - .03, to[2] + .03 * Math.sin(i * 2)], .03, tip, [Math.cos(i * 2), .6, Math.sin(i * 2)]);
    else for (let i = 0; i < 3; i++) grow(to, a + (i - 1) * 1.5 + rng() * .5, tilt * .45 + .2 + .32 * rng(), length * .76, level + 1);
  };
  for (let i = 0; i < 4; i++) grow([0, -.05, 0], i * turn / 4, .45, .42, 0);
  return piece(id, name, .92, arms, [glowing]);
}

function plateCoral() {
  const rim = stroke('Bords phosphorescents', { glow: 1.35, effect: 5, effectAmount: .25 });
  const plates = Array.from({ length: 5 }, (_, i) => {
    const y = .12 + .23 * i, r = .72 - .1 * i, x = .2 * Math.cos(i * 2.2), z = .2 * Math.sin(i * 2.2);
    for (let k = 0; k < 58; k++) dot(rim, polar([x, y + .035, z], r * (.99 + .02 * Math.sin(k * 3)), turn * k / 58), .024, k % 2 ? '#ffb1e6' : '#ff6fc4', up);
    return shape('Plateau ' + (i + 1), 'cylinder', [x, y, z], [r, .035, r], i % 2 ? '#a03d8f' : '#c6519a', { waxMetal: -.4, roughness: .7, glow: .12, blend: .03 });
  });
  return piece('coral-plate', 'Corail en terrasses', .7, [shape('Pied', 'cone', [0, .5, 0], [.28, .6, .28], '#6b2f78', { blend: .06 }), ...plates], [rim]);
}

function anemone() {
  const arms = stroke('Tentacules', { effect: 1, effectAmount: .5, waxMetal: -.6, glow: .55, roughness: .4 }), heart = stroke('Cœur', { glow: 1.2, effect: 5, effectAmount: .3 });
  for (let i = 0; i < 64; i++) {
    const a = i * 2.39996, r = .06 + .24 * Math.sqrt(i / 64), tip = polar([0, .5 - r * .7, 0], r * 2.1, a, .04 * Math.sin(i));
    line(arms, polar([0, .05, 0], r, a), tip, .026, i % 3 ? '#ff8d6a' : '#ffcf7a', [Math.cos(a), .5, Math.sin(a)], .017);
    dot(heart, tip, .03, '#fff1b8', up);
  }
  return piece('ocean-anemone', 'Anémone', 1, [], [arms, heart]);
}

/** Bell, frills and trailing threads. Tanks and open water share the source. */
export function jellyfish(id: string, name: string, [dark, mid, pale]: [string, string, string]) {
  const bell = stroke('Ombrelle', { glow: .95, waxMetal: -.8, roughness: .25, effect: 5, effectAmount: .07 }), veins = stroke('Nervures', { glow: 1.6 });
  const frills = stroke('Bras', { glow: .8, waxMetal: -.6, effect: 1, effectAmount: .3, profile: 4 }), threads = stroke('Filaments', { glow: 1.1, effect: 1, effectAmount: .28 });
  const at = (v: number, a: number): Point3 => {
    const r = Math.sin(v * 1.78) * .5 * (1 + .05 * v * Math.cos(a * 8));
    return [r * Math.cos(a), .42 * Math.cos(v * 1.78) + .03 * v * Math.cos(a * 16), r * Math.sin(a)];
  };
  for (let j = 0; j < 20; j++) {
    const v = (j + .5) / 20, n = Math.ceil(6 + 62 * Math.sin(v * 1.78));
    for (let i = 0; i < n; i++) {
      const a = turn * (i + .5 * (j % 2)) / n, p = at(v, a);
      dot(bell, p, .043, v > .88 ? pale : v > .5 ? mid : i % 3 ? mid : pale, [p[0], p[1] + .15, p[2]], [-Math.sin(a), 0, Math.cos(a)], .52 + .2 * v);
    }
  }
  for (let i = 0; i < 16; i++) {
    const a = turn * i / 16;
    for (let j = 2; j < 26; j++) { const p = at(j / 26, a); dot(veins, [p[0] * 1.02, p[1] * 1.02, p[2] * 1.02], .011, pale, [p[0], p[1] + .1, p[2]], undefined, .85); }
  }
  const trail = (target: PaintStroke, a: number, r: number, length: number, size: number, hex: string) => {
    for (let i = 0; i < length / (size * .8); i++) {
      const t = i * size * .8 / length;
      dot(target, [r * (1 - .35 * t) * Math.cos(a) + .07 * t * Math.sin(t * 9 + a * 3), -.02 - length * t, r * (1 - .35 * t) * Math.sin(a) + .07 * t * Math.cos(t * 8 + a)],
        size * (1 - .55 * t), hex, [Math.cos(a), 0, Math.sin(a)], up, .9 - .5 * t);
    }
  };
  for (let i = 0; i < 5; i++) trail(frills, i * turn / 5, .13, .95, .062, i % 2 ? pale : mid);
  for (let i = 0; i < 18; i++) trail(threads, i * turn / 18, .45, 1.1 + .7 * ((i * .618) % 1), .013, i % 3 ? pale : dark);
  return piece(id, name, 1, [], [frills, threads, bell, veins]);
}

/** Fish follow a ring around the pivot, so one slow spin moves the school. */
function school(id: string, name: string, count: number, radius: number, height: number, colors: string[], size: number) {
  const bodies = stroke('Corps', { roughness: .22, waxMetal: .45, glow: .3, anisotropy: 2.3, effect: 1, effectAmount: .1 }), tails = stroke('Queues', { profile: 2, glow: .25, effect: 1, effectAmount: .45, anisotropy: .6 });
  const rng = randomSequence(count * 13);
  for (let i = 0; i < count; i++) {
    const a = turn * rng(), h = 2 * rng() - 1, r = radius * (.62 + .22 * h * h + .34 * (rng() - .5)), s = size * (.75 + .5 * rng());
    const p: Point3 = [r * Math.cos(a), h * height + .12 * Math.sin(a * 5), r * Math.sin(a)], t: Point3 = [Math.sin(a), 0, -Math.cos(a)];
    for (const side of [-1, 1]) {
      const n: Point3 = [side * Math.cos(a), .12, side * Math.sin(a)], lift = side * s * .16;
      for (let k = -1; k <= 1; k++) dot(bodies, [p[0] + t[0] * s * k * .62 + n[0] * Math.abs(lift), p[1] + s * .1, p[2] + t[2] * s * k * .62 + n[2] * Math.abs(lift)], s * (k ? .34 : .46), colors[i % colors.length], n, t);
      dot(bodies, [p[0] + n[0] * Math.abs(lift), p[1] - s * .14, p[2] + n[2] * Math.abs(lift)], s * .3, '#e6fbf4', n, t, .9);
      const back: Point3 = [p[0] - t[0] * s * 1.35, p[1], p[2] - t[2] * s * 1.35];
      dot(tails, back, s * .5, colors[(i + 1) % colors.length], n, [0, 1, 0]);
    }
  }
  return piece(id, name, 1, [], [tails, bodies]);
}

function bubbles() {
  const skin = stroke('Bulles', { roughness: .05, glow: .7, waxMetal: .2, effect: 4, effectAmount: 1 }), glints = stroke('Reflets', { glow: 1.8, effect: 4, effectAmount: 1 }), rng = randomSequence(404);
  for (let i = 0; i < 260; i++) {
    const t = rng(), p = polar([.3 * Math.sin(t * 7), t * 9, 0], .1 + .5 * t * rng(), turn * rng()), r = .018 + .05 * rng() ** 2;
    for (const n of [front, [0, 0, -1] as Point3]) dot(skin, p, r, i % 2 ? '#8fe9ee' : '#c8fbf6', n, right, .42);
    dot(glints, [p[0] - r * .3, p[1] + r * .35, p[2]], r * .3, '#ffffff', front);
  }
  return piece('ocean-bubbles', 'Colonne de bulles', 1, [], [skin, glints]);
}

function plankton() {
  const motes = stroke('Plancton', { glow: 1.1, effect: 4, effectAmount: .35 }), rng = randomSequence(1234);
  for (let i = 0; i < 2600; i++) dot(motes, [rng() * 30 - 15, rng() * 13 - 2.5, -1.4 - rng() * 17], .012 + .03 * rng() ** 3, i % 4 ? '#9fe9e6' : '#fff3c4', front, right, .5 + .4 * rng());
  return piece('ocean-plankton', 'Plancton', 1, [], [motes]);
}

export const WHALES = [
  { id: 'baleine', name: 'Baleine à bosse', at: [0, 3.7, -4.6] as Point3, scale: 1, lag: 0 },
  { id: 'baleineau', name: 'Baleineau', at: [-2.9, 1.95, -6.9] as Point3, scale: .46, lag: -4 },
];

export function ocean(b: PyramidBuilder) {
  const parts = { corps: whaleBody(), queue: whaleTail(), gauche: whaleFin(1), droite: whaleFin(-1) };
  const family = WHALES.map(({ id, name, at, scale }) => {
    const put = (key: keyof typeof parts, o: Point3) => b.place(parts[key], `${id}-${key}`, [at[0] + o[0] * scale, at[1] + o[1] * scale, at[2] + o[2] * scale], scale);
    return b.group(id, name, put('corps', [0, 0, 0]), put('queue', JOINT), put('gauche', SHOULDER), put('droite', [SHOULDER[0], SHOULDER[1], -SHOULDER[2]]));
  });
  const scenery = [
    b.place(backdrop(), 'lointain', [0, 0, 0], 1, { castShadow: false }), b.place(swell(), 'houle', [0, SURFACE, 0]),
    b.place(seabed(), 'fond', [0, BED, 0]), b.place(plankton(), 'plancton', [0, 0, 0], 1, { castShadow: false })];
  const spire = cliff('ocean-spire', 'Aiguille du canyon', 23, 2.1), ledge = cliff('ocean-ledge', 'Éperon du canyon', 86, 1.15);
  const rocks = ([
    [spire, -10.5, -13, 3.1, .3], [spire, 11.2, -14.5, 3.5, 2.1], [spire, -18.5, -9, 3.6, 1.2], [spire, 19, -8.5, 3.5, 4], [spire, -5.9, -19.5, 2.1, 3], [spire, 6.2, -21, 2.5, 5.1],
    [spire, -23, -17, 4.2, 2.6], [spire, 23.5, -17.5, 4.3, .7],
    [ledge, -7.2, -9.4, 1.75, 1], [ledge, 7.4, -9.8, 1.9, 3.3], [ledge, -13.3, -6.4, 1.8, 5], [ledge, 13.6, -6.2, 1.8, 2], [ledge, 1.6, -17.6, 1.5, 4.4], [ledge, -1.9, -13.6, .85, 1.7], [ledge, 4.2, -12.2, .7, .4],
  ] as const).map(([model, x, z, scale, spin], i) => b.place(model, 'roche-' + (i + 1), [x, BED + depthOf(x, z) - .25, z], scale, { rotationY: spin }));
  const forests = [kelp(31, 5.2), kelp(47, 3.4)], garden = [
    branchCoral('coral-rose', 'Corail branchu rose', '#d8447d', '#ffd1ea'), branchCoral('coral-orange', 'Corail branchu orange', '#e8703a', '#ffe59a'),
    branchCoral('coral-azure', 'Corail branchu azur', '#3c6fd0', '#9ff6ff'), plateCoral(), anemone()];
  const rng = randomSequence(99), weeds: string[] = [], corals: string[] = [];
  for (let i = 0; i < 30; i++) {
    const s = i % 2 ? 1 : -1, x = s * (5.6 + 15 * rng()), z = -6.6 - 15 * rng();
    weeds.push(b.place(forests[i % 3 ? 0 : 1], 'laminaires-' + (i + 1), [x, BED + depthOf(x, z), z], .8 + .55 * rng(), { rotationY: turn * rng(), castShadow: false }));
  }
  for (let i = 0; i < 64; i++) {
    const near = i < 30, x = near ? (rng() * 2 - 1) * 6.5 : (rng() * 2 - 1) * 15, z = near ? -6.3 - 5 * rng() : -6.5 - 11 * rng();
    corals.push(b.place(garden[i % 5], 'corail-' + (i + 1), [x, BED + depthOf(x, z) - .03, z], (near ? .9 : 1.2) + .8 * rng(), { rotationY: turn * rng(), castShadow: false }));
  }
  const vents = [[-4.6, -8.2], [5.4, -8.6], [9.5, -5.2], [-9.2, -5]].map(([x, z], i) => b.place(bubbles(), 'bulles-' + (i + 1), [x, BED + depthOf(x, z), z], 1, { rotationY: i * 2, castShadow: false }));
  const silver = school('fish-silver', 'Banc argenté', 620, 2.5, 1.9, ['#2f7fa6', '#57b0c9', '#1e5f88'], .135), gold = school('fish-gold', 'Banc doré', 150, 1.7, .7, ['#ffb13d', '#ff8735', '#ffd569'], .12);
  const schools = [b.place(silver, 'banc-argent', [-7.4, 4.2, -14.5], 1.25, { castShadow: false }), b.place(silver, 'banc-lointain', [8.6, 6.4, -18], 1.2, { castShadow: false }),
    b.place(gold, 'banc-dore-o', [-2.9, .4, -8.6], 1, { castShadow: false }), b.place(gold, 'banc-dore-e', [3.6, 1.7, -2.6], .62, { castShadow: false })];
  const moon = jellyfish('jelly-azure', 'Méduse azur', ['#2c7fe0', '#4fd6ff', '#d4fbff']);
  const jellies = [[-5.2, 7.2, -11, 1.5], [4.9, 6.6, -10.4, 1.15], [6.9, 3.6, -12.5, .9], [-9.8, 3.2, -8.2, 1.1], [1.8, 8.6, -14, 1.3], [12.3, 5.4, -9, 1.6]].map(([x, y, z, scale], i) =>
    b.place(moon, 'meduse-' + (i + 1), [x, y, z], scale, { rotationY: i, rotationZ: .16 * (i % 3 - 1), castShadow: false }));
  return b.group('ocean', 'Canyon', b.group('cetaces', 'Baleines', ...family), b.group('eau', 'Lumière et lointains', ...scenery),
    b.group('falaises', 'Falaises', ...rocks), bundle(b, 'laminaires', 'Forêt de laminaires', weeds), bundle(b, 'coraux', 'Jardin de corail', corals),
    b.group('bulles', 'Colonnes de bulles', ...vents), b.group('bancs', 'Bancs de poissons', ...schools), b.group('meduses', 'Méduses du large', ...jellies));
}
