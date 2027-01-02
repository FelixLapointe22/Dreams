import { Vector3 } from 'three';
import type { PaintStroke, Point3, SculptPrimitive } from '../../types.ts';
import { randomSequence, stroke, turn } from '../marks.ts';
import { piece, shape, type PyramidBuilder } from '../pyramid/kit.ts';
import { rock } from './isles.ts';
import { bar, block, cloth, core, dab, lerp, noise, skin, smooth, tone } from './kit.ts';
import { sack, crate, keg } from './harvest.ts';

const timber = { roughness: .76, recipe: { mix: 0, size: .12, value: .06, impasto: .25, seed: 12 } };
/** Supports stay just under the painted boards of the same moving piece. */
const hidden = (s: SculptPrimitive) => ({ ...s, looseness: .02 });

/** Planks laid along X. Grooves are painted, so no foot can catch. */
function boards(target: PaintStroke, [x, y, z]: Point3, a: number, c: number, count: number, step = .05, dark = '#96602f', light = '#e9b673') {
  const nx = Math.ceil(2 * a / step), nz = Math.ceil(2 * c / step);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const u = (i + .5) / nx, v = (j + .5) / nz, k = Math.floor(v * count), f = v * count - k, gap = Math.min(f, 1 - f) * 2 * c / count < .022, grain = noise(u * 2 * a * 2.2 + k * 9, f * 7 + k * 5), knot = noise(u * 2 * a * 1.1 + k * 31, k * 3.3 + f * 2) > .8;
    dab(target, [x - a + 2 * a * u, y - (gap ? .012 : 0), z - c + 2 * c * v], step * 1.6, gap ? tone('#4f2f1b') : knot ? tone('#8a5429') : tone(dark, light, .12 + .28 * noise(k * 5.3, 2) + .62 * grain), [0, 1, 0], [(i + j) % 2 ? -1 : 1, 0, 0]);
  }
}

function crystals(target: PaintStroke, glow: PaintStroke, seed: number, y: number, spread: number) {
  const rng = randomSequence(seed);
  for (let k = 0; k < 7; k++) {
    const a = turn * k / 7 + rng(), d = new Vector3(Math.cos(a) * .55 * rng(), -1, Math.sin(a) * .55 * rng()).normalize(), o: Point3 = [Math.cos(a) * spread * rng(), y, Math.sin(a) * spread * rng()], l = .45 + .5 * rng(), r = .08 + .06 * rng(), side = new Vector3(1, 0, 0).cross(d).normalize(), up = new Vector3().crossVectors(d, side);
    for (let f = 0; f < 6; f++) { const b = f * turn / 6, n = side.clone().multiplyScalar(Math.cos(b)).addScaledVector(up, Math.sin(b)); for (let i = 0; i < 14; i++) for (let j = -1; j <= 1; j++) { const t = i / 13, w = r * (t < .7 ? 1 : (1 - t) / .3), q = new Vector3().crossVectors(d, n); dab(target, new Vector3(...o).addScaledVector(d, l * t).addScaledVector(n, w * .87).addScaledVector(q, j * w * .36), .045, tone('#1fa7b8', '#b6fff2', .15 + .13 * f + .3 * t), n, d); } }
    for (let i = 0; i < 3; i++) dab(glow, new Vector3(...o).addScaledVector(d, l * .6), .5, tone('#58f0e0'), [Math.cos(i * 1.05), 0, Math.sin(i * 1.05)], undefined, .07);
  }
}

/** One flying slab: three boards, four rivets, rock and its lifting crystal. */
function slab(id: string, name: string, a: number, c: number) {
  const wood = stroke('Planches', timber), iron = stroke('Rivets', { roughness: .3, waxMetal: .65, glow: .04 }), ivory = stroke('Repères ivoire', { roughness: .7, glow: .08 }), stone = stroke('Roche', { roughness: .92, profile: 1, recipe: { secondary: 0, mix: .35, size: .2, value: .07, impasto: .3, seed: 6 } }), gem = stroke('Cristal porteur', { roughness: .12, waxMetal: -.6, glow: .55, effect: 5, effectAmount: .08 }), halo = stroke('Lueur du cristal', { glow: .9, effect: 5, effectAmount: .2 });
  boards(wood, [0, 0, 0], a, c, 5, .046);
  for (const s of [-1, 1]) { block(wood, [0, -.13, s * (c - .03)], [a, .12, .05], '#7d4c27', '#c68a4f', .05); block(wood, [s * (a - .03), -.13, 0], [.05, .12, c - .06], '#7d4c27', '#c68a4f', .05); }
  for (const s of [-1, 1]) for (const q of [-1, 1]) skin((u, v) => { const r = .15 * Math.cos(v * 1.57), b = u * turn; return [s * (a - .24) + r * Math.cos(b), .01 + .075 * Math.sin(v * 1.57), q * (c - .24) + r * Math.sin(b)]; }, { step: .026, from: [s * (a - .24), -.1, q * (c - .24)] }, m => dab(iron, m.p, m.r, tone('#b9c0cc', '#ffffff', m.v), m.n, m.t));
  for (const [z, w] of [[c - .1, .03], [-c + .1, .03], [-c + .22, .03]]) for (let x = -a + .5; x < a - .5; x += .035) for (const o of [-w / 2, w / 2]) if (noise(x * 9, z * 30) > .18) dab(ivory, [x, .014, z + o], .032, tone('#f4e6cb', '#fffdf2', noise(x * 14, 3)), [0, 1, 0]);
  block(wood, [0, -.2, 0], [a - .05, .03, c - .05], '#6b4028', '#a56c3c', .09);
  rock(stone, a * .82, c * .82, 1.15, a * 10, .085);
  for (const m of stone.samples) m.position[1] -= .12;
  crystals(gem, halo, a * 31, -1, .45);
  return piece('mill-slab-' + id, name, .5, [hidden(shape('Appui', 'box', [0, -.1, 0], [a - .03, .09, c - .03], '#a8703c'))], [stone, wood, iron, ivory, gem, halo]);
}

const posts = (target: PaintStroke, rope: PaintStroke, list: [number, number][], y: number) => {
  for (const [x, z] of list) { bar(target, [x, y - .55, z], [x, y + .62, z], .1, '#7d4c27', '#d39a5d', .055); for (let i = 0; i < 12; i++) dab(target, [x + .06 * Math.cos(i * 2.4), y + .64, z + .06 * Math.sin(i * 2.4)], .06, tone('#e0b077', '#fbe0ae', i / 12), [0, 1, 0]); for (const h of [.34, .4, .46]) for (let i = 0; i < 14; i++) { const a = turn * i / 14; dab(rope, [x + .11 * Math.cos(a), y + h, z + .11 * Math.sin(a)], .035, tone('#d8bd88', '#fff0cc', i % 2), [Math.cos(a), 0, Math.sin(a)]); } }
};
const swag = (rope: PaintStroke, from: Point3, to: Point3, dip: number) => { const n = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / .035); for (let i = 0; i <= n; i++) { const t = i / n, p: Point3 = [lerp(from[0], to[0], t), lerp(from[1], to[1], t) - dip * 4 * t * (1 - t), lerp(from[2], to[2], t)]; for (let k = 0; k < 4; k++) { const a = k * turn / 4 + i; dab(rope, [p[0], p[1] + .02 * Math.cos(a), p[2] + .02 * Math.sin(a)], .03, tone('#c9a871', '#fff0cc', .5 + .5 * Math.cos(a)), [0, Math.cos(a), Math.sin(a)]); } } };

/** Wharf: 3.2 m wide, running along Z from the turf towards the void. */
function dock(length: number) {
  const wood = stroke('Ponton', timber), rope = stroke('Cordages', { roughness: .85 }), h = length / 2;
  boards(wood, [0, 0, 0], h, 1.6, 8, .055); // turned below
  for (const s of [-1, 1]) { block(wood, [0, -.14, s * 1.56], [h, .12, .06], '#7d4c27', '#c68a4f', .06); block(wood, [s * (h - .04), -.14, 0], [.05, .12, 1.54], '#7d4c27', '#c68a4f', .06); }
  posts(wood, rope, [[h - .12, 1.5], [h - .12, -1.5], [-h + .25, 1.5], [-h + .25, -1.5]], 0);
  for (const s of [-1, 1]) { swag(rope, [h - .12, .42, 1.5 * s], [-h + .25, .42, 1.5 * s], .14); bar(wood, [h - .5, -.2, 1.3 * s], [-h + .2, -1.5, 1.1 * s], .07, '#6b4028', '#b27747', .06); }
  return piece('mill-dock', 'Ponton', 1, [], [wood, rope]);
}

/** Boards hang in a slight curve while the support stays level below. */
function footbridge(id: string, length: number) {
  const wood = stroke('Lames du pont', timber), rope = stroke('Mains courantes', { roughness: .85 }), n = Math.round(length / .24);
  for (let i = 0; i < n; i++) { const x = (i + .5) / n * length - length / 2; block(wood, [x, -.03 + .006 * (i % 3), .02 * (i % 2)], [.095, .03, .86 + .03 * (i % 3)], i % 4 ? '#9a6232' : '#83502a', i % 3 ? '#e3ae6c' : '#cf9757', .048, .03 * (i % 3 - 1)); }
  const e = length / 2;
  posts(wood, rope, [[e, .92], [e, -.92], [-e, .92], [-e, -.92]], 0);
  for (const s of [-1, 1]) { swag(rope, [e, .5, .92 * s], [-e, .5, .92 * s], .2); swag(rope, [e, -.06, .8 * s], [-e, -.06, .8 * s], .03); for (let i = 1; i < 2 * e / .5; i++) { const t = i * .5 / length, x = e - t * length; swag(rope, [x, .5 - .8 * t * (1 - t), .92 * s], [x + .01, -.04, .82 * s], 0); for (let k = 0; k < 12; k++) dab(rope, [x, lerp(-.04, .5 - .8 * t * (1 - t), k / 12), lerp(.82, .92, k / 12) * s], .024, tone('#c9a871', '#fff0cc', k % 2), [0, 0, s]); } }
  return piece('mill-footbridge-' + id, 'Passerelle de corde', 1, [], [wood, rope]);
}

/** The flour ferry: a broad hull, a striped turquoise sail and four lamps. */
function ferry() {
  const wood = stroke('Coque', timber), trim = stroke('Liston', { roughness: .6, glow: .03 }), sail = stroke('Voile turquoise', { roughness: .8, waxMetal: -.65, glow: .06, recipe: { secondary: 7, mix: .2, size: .1, value: .04, impasto: .2, seed: 2 } }), rope = stroke('Gréement', { roughness: .85 }), iron = stroke('Lampes', { roughness: .35, waxMetal: .6 }), light = stroke('Flammes', { glow: 2.2, effect: 5, effectAmount: .2 }), gem = stroke('Cristal porteur', { roughness: .12, waxMetal: -.6, glow: .55, effect: 5, effectAmount: .08 }), halo = stroke('Lueur du cristal', { glow: .9, effect: 5, effectAmount: .2 }), mark = stroke('Cercle d’embarquement', { roughness: .6, glow: .2 });
  const A = 1.72, C = 1.8;
  const deck = stroke('Pont', timber); boards(deck, [0, 0, 0], A, C, 9, .05);
  // Strakes run from stem to stern and close under the keel.
  skin((u, v) => { const z = (u * 2 - 1), q = v * Math.PI, pinch = 1 - .1 * z * z, x = -Math.cos(q) * (A + .16) * pinch, y = .18 * Math.abs(z) ** 2.5 * smooth(.4, 0, Math.sin(q)) - 1.15 * Math.sin(q) ** .62 * (1 - .42 * Math.abs(z) ** 3); return [x, y + .12 * (1 - Math.sin(q)), z * (C + .1 - .35 * Math.sin(q))]; }, { step: .058, seed: 7, from: p => [0, p.y * .25, p.z] }, ({ p, n, t, v, r }) => { const s = v * 17, gap = s % 1 < .13; dab(wood, p, r, gap ? tone('#4f2f1b') : Math.abs(v - .5) > .44 ? tone('#1f8f8a', '#63d2c0', noise(p.z * 4, v * 30)) : tone('#8a5229', '#daa05c', .15 + .3 * noise(Math.floor(s) * 3, 1) + .5 * noise(p.z * 2.2 + 20, s * 3)), n, t); });
  // Inner planks close the bulwark as seen from the deck.
  for (const s of [-1, 1]) skin((u, v) => { const z = u * 2 - 1; return [s * (A + .11) * (1 - .1 * z * z), lerp(-.06, .13 + .18 * Math.abs(z) ** 2.5, v), z * (C + .1)]; }, { step: .05, seed: 9, from: p => [s * 9, p.y, p.z] }, ({ p, n, t, u, v, r }) => dab(wood, p, r, tone('#7d4c27', '#d39a5d', .2 + .6 * noise(u * 7, Math.floor(v * 3) * 5 + 2)), n, t));
  for (const s of [-1, 1]) for (let k = 0; k < 9; k++) bar(wood, [-1.5 + k * .375, -.05 - .6 * Math.sqrt(1 - ((k - 4) / 4.6) ** 2), s * (C - .1)], [-1.5 + k * .375 + .01, -.05, s * (C - .02)], .1, '#7d4c27', '#c68a4f', .08);
  for (const s of [-1, 1]) { bar(wood, [s * (A + .06), .36, -C], [s * (A + .06), .36, C], .055, '#8a5229', '#e9b673', .05); for (let k = 0; k < 6; k++) bar(wood, [s * (A + .05), 0, -C + .2 + k * .64], [s * (A + .06), .36, -C + .2 + k * .64], .04, '#7d4c27', '#d39a5d', .05); }
  // Mast and yard stand on the eastern side, clear of both gangways.
  const X = 1.38, yard = 4.3;
  bar(wood, [X, 0, 0], [X, 4.9, 0], .085, '#7d4c27', '#e0a869', .06, .055); bar(wood, [X - 1.75, yard + .1, .1], [X + 1.35, yard - .1, .1], .055, '#7d4c27', '#e0a869', .05); bar(wood, [X - 1.45, 2.12, .12], [X + 1.1, 2.0, .12], .045, '#7d4c27', '#e0a869', .05);
  cloth((u, v) => { const w = lerp(1.68, 1.4, v), x = X - .2 + (u * 2 - 1) * w; return [x, lerp(yard - .02, 2.1, v) + .08 * (1 - u), .12 + .55 * Math.sin(v * Math.PI * .95) * (1 - .55 * (u * 2 - 1) ** 2) + .025 * Math.sin(u * 30)]; }, [0, 0, 1], { step: .05, seed: 3 }, ({ p, n, t, u, v, r }) => {
    const stripe = (u * 5 + 10) % 2 < 1, hem = Math.min(u, 1 - u, v, 1 - v) < .03, d = Math.hypot((u - .5) * 3.1, (v - .5) * 2.2), ear = d < .5 && Math.abs(Math.sin(Math.atan2(v - .5, u - .5) * 4)) > .35 || d < .15;
    dab(sail, p, r, hem ? tone('#0f6d70') : ear && d < .46 ? tone('#ffd66e', '#fff3c0', noise(u * 20, v * 20)) : stripe ? tone('#179c9c', '#4fd6c4', .2 + .6 * noise(u * 7, v * 5)) : tone('#c9f2e4', '#f6fff5', noise(u * 7, v * 5)), n, t);
  });
  for (const s of [-1, 1]) for (const q of [-1, 1]) swag(rope, [X, 4.75, 0], [s > 0 ? A : -.2, .4 + (s < 0 ? 3.75 : 0), q * (s > 0 ? 1.7 : .1)], .04);
  for (let i = 0; i < 240; i++) { const t = i / 240, z = -t * 1.5, w = .15 * (1 - t); for (const f of [1, -1]) dab(sail, [X + .1 * Math.sin(t * 8), 4.95 + .1 * Math.sin(t * 9 + 1) + w * ((i * .618) % 1 * 2 - 1), z], .055, tone('#ef522d', '#ff9a58', t), [f, 0, 0]); }
  for (const s of [-1, 1]) for (const q of [-1, 1]) {
    const x = s * (A + .06), z = q * (C - .08); bar(wood, [x, .3, z], [x, 1.05, z], .045, '#7d4c27', '#d39a5d', .05);
    for (const h of [1.06, 1.36]) block(iron, [x, h, z], [.1, .018, .1], '#4a4450', '#c9a25a', .04);
    for (const a of [-1, 1]) for (const c of [-1, 1]) bar(iron, [x + .08 * a, 1.07, z + .08 * c], [x + .08 * a, 1.35, z + .08 * c], .012, '#4a4450', '#c9a25a', .025);
    for (let i = 0; i < 26; i++) { const h = 1 - 2 * (i + .5) / 26, e = Math.sqrt(1 - h * h), a = i * 2.4; dab(light, [x + .05 * e * Math.cos(a), 1.2 + .08 * h, z + .05 * e * Math.sin(a)], .035, tone('#ffc566', '#fff3c4', i / 26), [e * Math.cos(a), h, e * Math.sin(a)]); }
    for (let i = 0; i < 3; i++) dab(light, [x, 1.2, z], .3, tone('#ffb65c'), [Math.cos(i * 1.05), 0, Math.sin(i * 1.05)], undefined, .07);
  }
  for (let r = .62; r < .7; r += .035) for (let i = 0; i < 120; i++) { const a = turn * i / 120; dab(mark, [r * Math.cos(a) - .25, .016, r * Math.sin(a)], .032, tone('#26b5ad', '#a6f4e2', noise(i * .5, r * 20)), [0, 1, 0]); }
  for (const [x, z, s] of [[1.3, -.95, 1], [1.28, -1.42, .9], [1.25, .85, 1.05]]) sack({ cloth: trim, tie: rope }, [x, 0, z], .3 * s, x * 9 + z);
  sack({ cloth: trim, tie: rope }, [1.3, .44, -1.15], .27, 5);
  keg({ wood, iron }, [1.35, 0, 1.42], .24, .58);
  crystals(gem, halo, 77, -1.0, .6);
  return piece('mill-ferry', 'Bac à farine', .5, [hidden(shape('Pont', 'box', [0, -.1, 0], [A, .09, C], '#a8703c')), hidden(shape('Cargaison', 'box', [1.36, .3, 0], [.16, .26, 1.5], '#e8d6b4')), hidden(shape('Bord', 'box', [-A - .06, .2, 0], [.05, .2, C], '#a8703c'))], [deck, wood, trim, mark, rope, sail, iron, light, gem, halo]);
}

export const FERRY: Point3 = [14.1, .8, -10.55], FERRY_TRIP: Point3 = [0, -.8, 15.5];
export const LIFT: Point3 = [.3, .15, .6], SHUTTLE: Point3 = [.5, .75, -6];
export function crossing(b: PyramidBuilder) {
  const pad = slab('broad', 'Dalle de planches', 1.35, 1.1), wharf = dock(2.2), quay = (id: string, at: Point3, yaw: number) => b.group(id, 'Quai', b.place(wharf, id + '-planches', at, 1, { rotationY: yaw }), core(b, 'mill-core-' + id, 'Appui du quai', [shape('Ponton', 'box', [0, -.1, 0], [1.58, .09, 1.1], '#a8703c')], at));
  const bridge = (id: string, at: Point3, length: number) => b.group(id, 'Passerelle', b.place(footbridge(id, length), id + '-lames', at), core(b, 'mill-core-' + id, 'Appui de la passerelle', [shape('Passerelle', 'box', [0, -.1, 0], [length / 2 + .15, .08, .84], '#a8703c')], at));
  return b.group('traversee', 'Traversée',
    b.group('dalles-volantes', 'Dalles volantes', b.place(pad, 'dalle-fixe', [0, .15, 3.55]), b.place(pad, 'ascenseur', LIFT), b.place(pad, 'navette', SHUTTLE)),
    b.place(ferry(), 'bac', FERRY),
    quay('quai-nord', [14.1, .8, -13.65], Math.PI / 2), quay('quai-sud', [14.1, 0, 8.0], Math.PI / 2),
    bridge('passerelle-nord', [11, .8, -17], 1.9), bridge('passerelle-sud', [7.8, 0, 10.4], 5),
    b.group('caisses', 'Fret', ...[[12.6, .8, -18.7, 1], [13.5, .8, -18.9, .85], [12.9, 1.55, -18.8, .8], [15.4, 0, 12, 1], [16.1, 0, 11.4, .8]].map(([x, y, z, s], i) => b.place(crate(), 'caisse-' + (i + 1), [x, y, z], s, { rotationY: i * .7 }))));
}
