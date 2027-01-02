import type { ObjectSource, PaintStroke, Point3 } from '../../types.ts';
import { randomSequence, stroke, turn } from '../marks.ts';
import { piece, shape, type PyramidBuilder } from '../pyramid/kit.ts';
import { core, cream, crust, dab, ivory, lathe, lerp, noise, outline, ruby, skin, smooth, spline, sponge, tone } from './skin.ts';

const soft = { roughness: .5, waxMetal: -.42, glow: .05 }, syrup = { roughness: .12, waxMetal: -.75, glow: .1 };
/** Plate and tiers are authored in the coordinates of the table. */
export const PLATE: Point3 = [1, 0, -1.15];
export const WICK: Point3 = [1.45, 4.5, -2.25];

interface Tier { id: string; name: string; corners: [number, number][]; base: number; top: number; seed: number }
const TIERS: Tier[] = [
  { id: 'tier-a', name: 'Étage du bas', corners: [[-1.9, 3.68], [2.7, 3.68], [4.2, -4.7], [-2.7, -4.7]], base: .2, top: 1.8, seed: 3 },
  { id: 'tier-b', name: 'Étage du milieu', corners: [[-1.2, 1.7], [3, 1.7], [3.8, -4.55], [-2.2, -4.55]], base: 1.72, top: 2.55, seed: 17 },
  { id: 'tier-c', name: 'Étage du haut', corners: [[-1.25, -.1], [2.75, -.1], [3.3, -4.4], [-1.7, -4.4]], base: 2.47, top: 3.25, seed: 29 },
];
const edges = TIERS.map(t => outline(t.corners, .42));

/** A cut layer: crumb, jam or cream between two wavy seams. */
function band(targets: { crumb: PaintStroke; pores: PaintStroke; jam: PaintStroke; filling: PaintStroke }, i: number, y0: number, y1: number, kind: 'crumb' | 'jam' | 'cream') {
  const edge = edges[i], { seed } = TIERS[i], tall = y1 - y0;
  const seam = (s: number, y: number) => y + .05 * (noise(s * 1.3, y * 9, seed) - .5) + .035 * (noise(s * 4, y * 9, seed + 5) - .5);
  const at = (u: number, v: number): Point3 => {
    const s = u * edge.length, y = lerp(seam(s, y0), seam(s, y1), v), arch = Math.sin(Math.PI * v);
    let out = 0;
    if (kind === 'jam') out = -.02 + .1 * arch ** .6 * (.55 + .9 * noise(s * 2.6, v, seed)) + .035 * noise(s * 9, y * 12, seed);
    else if (kind === 'cream') out = .09 * arch ** .5 * (.8 + .5 * noise(s * 1.9, 3, seed)) + .016 * Math.sin(s * 5 + v * 9);
    else {
      const hole = noise(s * 13, y * 15, seed), big = noise(s * 5.5, y * 7, seed + 9);
      out = .035 * (noise(s * 5, y * 5, seed) - .5) - .035 * smooth(.72, .86, hole) - .06 * smooth(.78, .88, big);
    }
    const [x, z] = edge.at(s, out);
    return [x, y, z];
  };
  const from = (_p: unknown, u: number): Point3 => { const [x, z] = edge.at(u * edge.length, -1); return [x, (y0 + y1) / 2, z]; };
  skin(at, { step: kind === 'crumb' ? .041 : .036, seed: seed + Math.round(y0 * 40), from }, ({ p, n, t, u, v, r, rng }) => {
    const s = u * edge.length;
    if (kind === 'jam') dab(targets.jam, p, r, tone('#d81d4f', '#7d0529', .25 + .75 * noise(s * 3.3, v * 2, seed)), n, t);
    else if (kind === 'cream') dab(targets.filling, p, r * 1.05, tone(ivory, '#ffdcb8', .8 * noise(s * 3, v * 3, seed + 2)), n, t);
    else {
      const hole = Math.max(smooth(.7, .88, noise(s * 13, p.y * 15, seed)), smooth(.77, .9, noise(s * 5.5, p.y * 7, seed + 9)));
      const rind = Math.max(smooth(.14 / tall, 0, v), smooth(1 - .1 / tall, 1, v));
      const light = .2 + .8 * noise(s * 8, p.y * 9, seed + 1);
      const color = hole > .35 ? tone('#d08a3a', '#9c5a20', hole) : rind > .25 ? tone(sponge, crust, rind * (.5 + .5 * rng())) : tone('#e9a94c', '#ffdf95', light);
      dab(targets.crumb, p, r * (.85 + .35 * rng()), color, n, t);
      // Loose crumbs catch the grazing light on the cut face.
      if (hole < .1 && rng() < .1) dab(targets.pores, [p.x + n.x * .018, p.y + n.y * .018, p.z + n.z * .018], .012 + .016 * rng(), tone('#ffe3a0', '#f0b45a', rng()), n, t);
    }
  });
}

/** Cream that rolls over the edge and hangs in uneven scallops. */
function drape(target: PaintStroke, i: number) {
  const edge = edges[i], { top, seed } = TIERS[i];
  const hang = (s: number) => .2 + .15 * (.5 + .5 * Math.sin(s * 3.05 + 1.6 * noise(s * .7, seed))) + .24 * smooth(.62, .86, noise(s * 1.05, seed + 4));
  const at = (u: number, v: number): Point3 => {
    const s = u * edge.length, l = hang(s), ribs = .022 * Math.sin(s * 9.5 + v * 7) * Math.sin(Math.PI * v);
    const path = spline([[-.5, top + .035, 0], [-.2, top + .05, 0], [.03, top + .005, 0], [.135, top - .12, 0], [.15, top - l * .6, 0], [.14, top - l + .03, 0], [.06, top - l - .035, 0], [-.03, top - l + .02, 0]]);
    const [out, y] = path(v), [x, z] = edge.at(s, out + ribs);
    return [x, y + (v < .3 ? ribs * .6 : 0), z];
  };
  const from = (_p: unknown, u: number, v: number): Point3 => { const s = u * edge.length, [x, z] = edge.at(s, -.12 - .3 * (1 - v)); return [x, top - Math.max(.16, hang(s) * .55), z]; };
  skin(at, { step: .034, seed: seed + 90, from }, ({ p, n, t, u, v, r, rng }) => {
    const s = u * edge.length;
    dab(target, p, r * 1.06, tone('#fffaf0', '#ffdcb2', .1 + .55 * smooth(.45, 1, v) + .3 * noise(s * 2.5, v * 3, seed) + .1 * rng()), n, t);
  });
}

/** Palette-knife arcs on the open part of a step. */
function icing(target: PaintStroke, i: number) {
  const edge = edges[i], above = edges[i + 1], { top, seed, corners } = TIERS[i];
  const xs = corners.map(c => c[0]), zs = corners.map(c => c[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const relief = (x: number, z: number) => {
    const cx = Math.round((x + seed) / 1.25) * 1.25 - seed, cz = Math.round((z + seed) / 1.1) * 1.1 - seed;
    return top + .016 + .02 * Math.sin(17 * Math.hypot(x - cx + .5, z - cz - .3)) + .03 * (noise(x * 1.7, z * 1.7, seed) - .5);
  };
  skin((u, v) => { const x = lerp(x0, x1, u), z = lerp(z0, z1, v); return [x, relief(x, z), z]; }, { step: .04, seed: seed + 60, from: [0, -50, 0] }, ({ p, n, t, r, rng }) => {
    if (edge.distance(p.x, p.z) > -.34 || above && above.distance(p.x, p.z) < -.12) return;
    dab(target, p, r * 1.05, tone('#fff8ea', '#ffe0bd', .12 + .6 * noise(p.x * 2.2, p.z * 2.2, seed + 8) + .1 * rng()), n, t);
  });
}

/** Syrup that pools on a step, then runs down the face in round-ended tongues. */
function runs(target: PaintStroke, i: number, drops: [number, number, number][]) {
  const edge = edges[i], { top, seed } = TIERS[i];
  for (const [s, width, length] of drops) {
    const at = (u: number, v: number): Point3 => {
      const a = u * Math.PI, l = length, w = width * (.8 + .28 * smooth(.6, .95, v) + .12 * Math.sin(v * 7 + s)) * Math.sqrt(Math.min(1, (1.0001 - v) * 7));
      const [out, y] = spline([[-.75, .05, 0], [-.3, .065, 0], [.06, .02, 0], [.19, -.14, 0], [.2, -l * .55, 0], [.2, -l, 0]])(v);
      const lift = .065 * Math.sin(a) * (1 + .7 * smooth(.7, .95, v)), [x, z] = edge.at(s + w * Math.cos(a), out + (v > .35 ? lift : 0));
      return [x, top + y + (v > .35 ? 0 : lift), z];
    };
    skin(at, { step: .027, seed: seed + Math.round(s * 100), from: (_p, u, v) => { const [x, z] = edge.at(s + width * .4 * Math.cos(u * Math.PI), -.35); return [x, top - (v > .35 ? length * v : .4), z]; } },
      ({ p, n, t, u, r, rng }) => dab(target, p, r, tone('#c9123f', '#71041f', .55 * Math.abs(u - .5) * 2 + .3 * rng()), n, t));
  }
}

function pool(target: PaintStroke, x: number, z: number, y: number, size: number, seed: number) {
  const reach = (a: number) => size * (.72 + .5 * noise(1.3 * Math.cos(a) + 5, 1.3 * Math.sin(a) + 5, seed));
  skin((u, v) => { const a = u * turn, r = v * reach(a); return [x + 1.25 * r * Math.cos(a), y + .075 * Math.sqrt(Math.max(0, 1 - v ** 4)), z + r * Math.sin(a)]; },
    { step: .034, seed, from: [x, -40, z] }, ({ p, n, t, v, r }) => dab(target, p, r, tone('#d2143f', '#7a0524', .15 + .8 * noise(p.x * 3, p.z * 3, seed) * (1 - .4 * v)), n, t));
}

function tier(i: number): ObjectSource {
  const { id, name, base, top, seed } = TIERS[i], tall = top - base;
  const crumb = stroke('Génoise', { roughness: .92, waxMetal: -.18, glow: .04, recipe: { secondary: 4, mix: .25, size: .25, value: .1, impasto: .3, seed } });
  const pores = stroke('Miettes', { roughness: .9, glow: .08 }), jam = stroke('Confiture', syrup), filling = stroke('Crème intérieure', soft);
  const mantle = stroke('Nappage de crème', { ...soft, recipe: { mix: 0, size: .1, value: .025, impasto: .12, seed } }), coulis = stroke('Coulis', syrup);
  const at = (k: number) => base + tall * k, layers = { crumb, pores, jam, filling };
  if (i === 0) {
    band(layers, i, at(0), at(.32), 'crumb'); band(layers, i, at(.32), at(.43), 'jam'); band(layers, i, at(.43), at(.54), 'cream'); band(layers, i, at(.54), at(.9), 'crumb');
  } else { band(layers, i, at(0), at(.42), 'crumb'); band(layers, i, at(.42), at(.58), 'jam'); band(layers, i, at(.58), at(.9), 'crumb'); }
  icing(mantle, i); drape(mantle, i);
  const front = (x: number) => { // Arc length of the front edge nearest to x.
    let best = 0, near = 9e9;
    for (let s = 0; s < edges[i].length; s += .04) { const [a, z] = edges[i].at(s), d = Math.hypot(a - x, z - TIERS[i].corners[0][1]); if (d < near) { near = d; best = s; } }
    return best;
  };
  if (i === 0) { runs(coulis, i, [[front(1.75), .2, .95], [front(2.12), .13, .6], [front(-1.3), .17, .8]]); pool(coulis, 2.0, 2.45, top + .035, .55, 7); pool(coulis, -1.35, 2.9, top + .035, .36, 9); }
  if (i === 1) { runs(coulis, i, [[front(-.55), .17, .5], [front(-.2), .12, .34], [front(2.75), .14, .42]]); pool(coulis, -.55, .75, top + .035, .42, 21); }
  if (i === 2) { runs(coulis, i, [[front(-.7), .15, .4], [front(2.25), .18, .5]]); pool(coulis, 2.1, -.85, top + .035, .42, 33); }
  return piece('picnic-' + id, name, 1, [], [crumb, pores, filling, mantle, jam, coulis]);
}

/** A star nozzle leaves ridges that twist up to a folded tip. */
function rosette() {
  const swirl = stroke('Chantilly', { ...soft, roughness: .44 });
  const at = (u: number, v: number): Point3 => {
    const a = u * turn, h = v, r = .5 * (1 - h) ** .62 * (1 + .17 * Math.cos(7 * (a + h * 2.6))) * (.86 + .2 * Math.sin(Math.min(1, h * 2.4) * Math.PI)) + .004;
    return [r * Math.cos(a) + .07 * h * h, .74 * h, r * Math.sin(a)];
  };
  skin(at, { step: .037, seed: 4, from: (_p, _u, v) => [.04 * v, .6 * v - .05, 0] }, ({ p, n, t, u, v, r }) =>
    dab(swirl, p, r, tone('#fffaf1', '#ffcf9f', .5 - .5 * Math.cos(7 * (u * turn + v * 2.6)) > .5 ? .05 : .5), n, t));
  return piece('picnic-rosette', 'Rosace de chantilly', .6, [shape('Cœur', 'cone', [0, .2, 0], [.3, .24, .3], cream, soft)], [swirl]);
}

function porcelain() {
  const white = stroke('Porcelaine', { roughness: .14, waxMetal: -.15, glow: .05 }), band = stroke('Filets dorés', { roughness: .2, waxMetal: .8, glow: .12 }), flowers = stroke('Décor peint', { roughness: .2, waxMetal: -.2 });
  const half = 5.45, n = 5, edge = (a: number) => 1 / (Math.abs(Math.cos(a)) ** n + Math.abs(Math.sin(a)) ** n) ** (1 / n);
  const silhouette = spline([[0, .15, 0], [.3, .15, 0], [.6, .15, 0], [.84, .15, 0], [.91, .22, 0], [.985, .36, 0], [1, .385, 0], [.995, .33, 0], [.9, .1, 0], [.84, .03, 0]]);
  const at = (u: number, v: number): Point3 => {
    const a = u * turn, [k, y] = silhouette(v), r = k * half * edge(a) * (1 + .012 * smooth(.84, 1, k) * Math.cos(a * 32));
    return [r * Math.cos(a), y, r * Math.sin(a)];
  };
  skin(at, { step: .062, seed: 8, from: (p, _u, v) => v > .66 ? [p.x * .8, .6, p.z * .8] : [p.x * .9, -3, p.z * .9] }, ({ p, n, t, u, v, r }) => {
    if (v < .36 && Math.abs(p.x) < 2.6 && Math.abs(p.z + .4) < 2.6) return; // Hidden under the cake.
    const fine = tone('#fffaf3', '#f6dfe0', .7 * noise(p.x, p.z, 4) + (v > .7 ? .4 : 0));
    dab(white, p, r, fine, n, t);
    if (v > .49 && v < .66 && Math.abs(Math.cos(u * turn * 16)) > .985) dab(flowers, [p.x + n.x * .01, p.y + n.y * .01, p.z + n.z * .01], .05, tone(ruby), n, t);
  });
  for (const [k, size] of [[.645, .034], [.455, .02]]) skin((u, v) => { const p = at(u, k + v * .004); p[1] += .012; return p; }, { step: .03, seed: 2, from: [0, -9, 0] }, ({ p, n, t }) => dab(band, p, size, tone('#f0bb55', '#fff0bd', noise(p.x * 2, p.z * 2)), n, t));
  // Five-petal sprigs around the rim, one brush pressure per petal.
  for (let i = 0; i < 48; i++) {
    const u = i / 48, q = at(u, .53), inward = at(u, .5), lift = .018;
    for (let k = 0; k < 5; k++) {
      const a = k * turn / 5, tx = -Math.sin(u * turn), tz = Math.cos(u * turn), ix = (inward[0] - q[0]) * 3, iy = (inward[1] - q[1]) * 3, iz = (inward[2] - q[2]) * 3, l = Math.hypot(ix, iy, iz) || 1, d = i % 2 ? .055 : .035;
      dab(flowers, [q[0] + d * (Math.cos(a) * tx + Math.sin(a) * ix / l), q[1] + lift + d * Math.sin(a) * iy / l, q[2] + d * (Math.cos(a) * tz + Math.sin(a) * iz / l)], i % 2 ? .042 : .024, tone(i % 2 ? '#e0567f' : '#6fae7a'), [-Math.cos(u * turn) * .5, 1, -Math.sin(u * turn) * .5]);
    }
    dab(flowers, [q[0], q[1] + lift + .006, q[2]], .024, tone('#f3c04e'), [0, 1, 0]);
  }
  return piece('picnic-plate', 'Assiette', 1, [], [white, band, flowers]);
}

function candle() {
  const wax = stroke('Cire torsadée', { roughness: .32, waxMetal: -.8, glow: .1 }), wick = stroke('Mèche', { roughness: .9 }), pool = stroke('Cire fondue', { roughness: .08, waxMetal: -.8, glow: .3 });
  const H = 1.12, R = .15;
  skin((u, v) => { const a = u * turn, y = v * H, r = R * (1 + .07 * Math.cos(3 * a + y * 13)) + .01 * noise(a * 2, y * 5); return [r * Math.cos(a), y, r * Math.sin(a)]; }, { step: .02, seed: 7, from: p => [0, p.y, 0] },
    ({ p, n, t, u, r }) => { const k = Math.cos(3 * u * turn + p.y * 13); dab(wax, p, r, k > .1 ? tone('#e3274f', '#ff6b80', p.y * .5) : tone('#fff6e2', '#ffdcae', p.y * .5), n, t); });
  skin((u, v) => { const a = u * turn, r = v * R * 1.03; return [r * Math.cos(a), H + .03 * v ** 3 - .012, r * Math.sin(a)]; }, { step: .018, seed: 9, from: [0, 0, 0] }, ({ p, n, t, r }) => dab(pool, p, r, tone('#ffe9ba', '#ffc277', noise(p.x * 9, p.z * 9)), n, t));
  for (const [a, l] of [[.5, .42], [2.1, .26], [3.6, .55], [5.1, .33]]) for (let k = 0; k < 24; k++) {
    const t = k / 23, c = Math.cos(a + .1 * Math.sin(t * 5)), s = Math.sin(a + .1 * Math.sin(t * 5));
    dab(wax, [c * (R + .012), H + .01 - l * t, s * (R + .012)], .026 + .018 * t ** 3, tone('#fff2d6', '#ffc99a', t), [c, .1, s], [0, 1, 0]);
  }
  for (let k = 0; k < 12; k++) for (let j = 0; j < 5; j++) { const a = j * turn / 5; dab(wick, [.014 * Math.cos(a) + .02 * (k / 12) ** 2, H + k * .012, .014 * Math.sin(a)], .016, tone('#3a211b', '#1a0d0c', k / 12), [Math.cos(a), 0, Math.sin(a)], [0, 1, 0]); }
  return piece('picnic-candle', 'Bougie', 1, [], [wax, pool, wick]);
}

/** Nested shells of light around the wick, with a blue root and rising sparks. */
export function flame() {
  const body = stroke('Corps de la flamme', { glow: 2.1, roughness: 1, effect: 2, effectAmount: .12 }), heart = stroke('Cœur blanc', { glow: 3, effect: 5, effectAmount: .3 });
  const tongue = stroke('Langues', { glow: 2.1, effect: 4, effectAmount: .22 }), sparks = stroke('Étincelles', { glow: 3, effect: 4, effectAmount: .9 }), halo = stroke('Halo', { glow: 1.2, effect: 5, effectAmount: .2 });
  const shell = (target: PaintStroke, R: number, H: number, y0: number, step: number, color: (v: number) => Point3, opacity: number) => skin((u, v) => {
    const a = u * turn, r = R * Math.sin(Math.PI * v ** .62) ** .8 * (1 - .15 * v); return [r * Math.cos(a) + .035 * v * v, y0 + H * v, r * Math.sin(a)];
  }, { step, seed: 5, from: p => [0, p.y - .05, 0] }, ({ p, n, t, v, r }) => dab(target, p, r, color(v), n, t, opacity));
  shell(body, .135, .62, 0, .02, v => v < .12 ? tone('#4467ff', '#ff8a2a', v * 8) : tone('#ffb030', '#ff5a10', smooth(.35, 1, v)), .5);
  shell(heart, .075, .4, .05, .018, v => tone('#fffbe0', '#ffd66a', v), .9);
  const rng = randomSequence(12);
  for (let i = 0; i < 26; i++) { const a = turn * rng(); dab(tongue, [.05 * Math.cos(a), .2 + .32 * rng(), .05 * Math.sin(a)], .04 + .03 * rng(), tone('#ffc14a', '#ff6a14', rng()), [Math.cos(a), .2, Math.sin(a)], [0, 1, 0], .6); }
  for (let i = 0; i < 40; i++) { const a = turn * rng(), r = .3 * rng(); dab(sparks, [r * Math.cos(a), .2 + 1.1 * rng(), r * Math.sin(a)], .008 + .012 * rng(), tone('#ffd978', '#ff9a3a', rng()), [Math.cos(a), 0, Math.sin(a)]); }
  for (let i = 0; i < 6; i++) dab(halo, [0, .26, 0], .2 + .07 * i, tone('#ffb04a'), [Math.cos(i * 1.05), 0, Math.sin(i * 1.05)], undefined, .07);
  return piece('picnic-flame', 'Flamme et étincelles', 1, [], [halo, body, tongue, heart, sparks]);
}

export function cake(b: PyramidBuilder, dress: (add: (place: () => string) => void) => void) {
  const supports = core(b, 'picnic-cake-core', 'Appuis du gâteau', [
    // Trapezoids become two turned boxes that stay inside the painted faces.
    ...TIERS.flatMap(({ corners: [[a, z], [c], [d, w], [e]], base, top }, i) => [-1, 1].map(s => {
      const skew = s > 0 ? (d - c) / (z - w) : (e - a) / (z - w), half = Math.min(c - a, d - e) / 2 - .06, mid = s > 0 ? (c + d) / 2 - half : (a + e) / 2 + half;
      return shape(`Appui ${i + 1}-${s}`, 'box', [mid - .05 * s, (base + top) / 2 - .01, (z + w) / 2], [half - .05, (top - base) / 2, (z - w) / 2 - .05], i ? '#fbe6c8' : '#f6dcb4', { rotate: [0, Math.atan(skew), 0], blend: .004 });
    })),
  ], [0, 0, 0], 3);
  const plate = b.place(porcelain(), 'assiette', PLATE, 1, { reflections: true, reflectionIntensity: .55 });
  const base = core(b, 'picnic-plate-core', 'Appui de l’assiette', [shape('Fond', 'box', [0, .06, 0], [4.55, .065, 4.55], '#f2e2de', { roughness: .4 })], PLATE, 4);
  const layers = TIERS.map((t, i) => b.place(tier(i), t.id === 'tier-a' ? 'etage-bas' : t.id === 'tier-b' ? 'etage-milieu' : 'etage-haut', [0, 0, 0]));
  const whip = rosette(), crown: string[] = [];
  let n = 0;
  const pipe = (x: number, y: number, z: number, scale: number) => crown.push(b.place(whip, 'rosace-' + ++n, [x, y, z], scale, { rotationY: n * 1.7 }));
  for (let i = 0; i < 6; i++) pipe(-1.42 - .05 * i, 3.24, -.75 - .62 * i, .62);
  for (let i = 0; i < 4; i++) pipe(2.72 + .09 * i, 3.24, -.75 - .66 * i, .62);
  for (let i = 0; i < 5; i++) pipe(-1.62 - .11 * i, 2.54, .95 - 1.15 * i, .5);
  for (let i = 0; i < 5; i++) pipe(3.28 + .1 * i, 2.54, .9 - 1.1 * i, .46);
  for (let i = 0; i < 7; i++) pipe(-1.95 - .09 * i, 1.79, 3.05 - 1.12 * i, .5);
  for (let i = 0; i < 6; i++) pipe(2.72 + .17 * i, 1.79, 2.95 - 1.1 * i, .48);
  const garnish: string[] = [];
  dress(place => garnish.push(place()));
  const light = b.group('bougie-entiere', 'Bougie', b.place(candle(), 'bougie', [WICK[0], 3.24, WICK[2]]), b.place(flame(), 'flamme', WICK, 1, { castShadow: false }));
  return b.group('gateau', 'Gâteau', b.group('part', 'Étages', ...layers, supports), b.group('service', 'Assiette', plate, base),
    b.group('chantilly', 'Chantilly', b.group('chantilly-haut', 'Rosaces du haut', ...crown.slice(0, 10)), b.group('chantilly-milieu', 'Rosaces du milieu', ...crown.slice(10, 20)), b.group('chantilly-bas', 'Rosaces du bas', ...crown.slice(20))),
    b.group('garniture', 'Fruits et garniture', ...garnish), light);
}
export { lathe };
