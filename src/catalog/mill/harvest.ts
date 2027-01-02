import { Vector3 } from 'three';
import type { PaintStroke, Point3 } from '../../types.ts';
import { randomSequence, stroke, turn } from '../marks.ts';
import { piece, shape, type PyramidBuilder } from '../pyramid/kit.ts';
import { DELIVERY, inside, inWheat, ISLES, LOOKOUT, MILL, MILLER, RELAY, START, TOWER, toPath, toStream } from './isles.ts';
import { bar, block, bundle, cloth, dab, lerp, noise, skin, smooth, tone } from './kit.ts';

const GOLDEN = 2.399963, leaf = { roughness: .7, waxMetal: -.65, glow: .03, effect: 1 as const };
const timber = { roughness: .78, recipe: { mix: 0, size: .12, value: .06, impasto: .25, seed: 31 } };

/** Plump linen with a gathered neck and a stencilled ear of wheat. */
export function sack({ cloth: linen, tie }: { cloth: PaintStroke; tie: PaintStroke }, [x, y, z]: Point3, size: number, seed: number) {
  const ring = (v: number) => v < .72 ? size * (.86 + .2 * Math.sin(v * 4.2)) * Math.min(1, v * 9 + .35) : size * lerp(.98, .3, smooth(.72, .84, v)) * (v > .86 ? 1 + 2.6 * (v - .86) * 3 : 1), height = size * 1.95;
  skin((u, v) => { const a = u * turn, r = ring(v) * (1 + .05 * Math.sin(a * 3 + seed) + (v > .74 ? .09 * Math.sin(a * 9) : 0)); return [x + r * Math.cos(a), y + height * v, z + r * Math.sin(a) * .88]; }, { step: size * .135, seed: Math.abs(Math.round(seed * 7)) + 1, from: p => [x, Math.min(p.y, y + height * .8), z] }, ({ p, n, t, u, v, r }) => dab(linen, p, r, Math.hypot(((u * 2) % 1 - .5) * 3.4, v - .42) < .13 ? tone('#c98a34') : tone('#cdb48b', '#fff5dc', .2 + .6 * noise(u * 12 + seed + 20, v * 7) + .2 * n.y), n, t));
  for (let i = 0; i < 26; i++) { const a = turn * i / 26, r = size * .36; dab(tie, [x + r * Math.cos(a), y + height * .845, z + r * .9 * Math.sin(a)], size * .1, tone('#a9503a', '#e08a5c', i % 2), [Math.cos(a), 0, Math.sin(a)]); }
}
export function keg({ wood, iron }: { wood: PaintStroke; iron: PaintStroke }, [x, y, z]: Point3, r: number, h: number) {
  skin((u, v) => { const a = u * turn, q = r * (1 + .17 * Math.sin(v * Math.PI)); return [x + q * Math.cos(a), y + h * v, z + q * Math.sin(a)]; }, { step: .034, from: p => [x, p.y, z] }, ({ p, n, t, u, v, r: s }) => { const hoop = Math.abs(v - .16) < .045 || Math.abs(v - .84) < .045; dab(hoop ? iron : wood, p, s, hoop ? tone('#4f4a55', '#a89f9a', noise(u * 30, v)) : (u * 14) % 1 < .12 ? tone('#5b3720') : tone('#9a6232', '#dba568', noise(Math.floor(u * 14) * 3, v * 5)), n, t); });
  for (let i = 0; i < 90; i++) { const q = r * .95 * Math.sqrt(i / 90), a = i * GOLDEN; dab(wood, [x + q * Math.cos(a), y + h * .97, z + q * Math.sin(a)], .055, tone('#8a5429', '#dba568', noise(q * 20 * Math.cos(a) + 9, 2)), [0, 1, 0], [i % 2 ? -1 : 1, 0, 0]); }
}
let box: ReturnType<typeof piece> | undefined;
export function crate() {
  if (box) return box;
  const wood = stroke('Caisse', timber), s = .36;
  block(wood, [0, s, 0], [s - .03, s - .03, s - .03], '#a56c36', '#e7b678', .045);
  for (const a of [-1, 1]) for (const c of [-1, 1]) { block(wood, [a * s, s, c * s], [.045, s, .045], '#7f4e29', '#d09658', .036); block(wood, [0, s + a * (s - .04), c * s], [s, .045, .03], '#7f4e29', '#d09658', .036); block(wood, [a * s, s + c * (s - .04), 0], [.03, .045, s], '#7f4e29', '#d09658', .036); }
  return box = piece('mill-crate', 'Caisse', .5, [{ ...shape('Caisse', 'box', [0, s, 0], [s - .07, s - .07, s - .07], '#b57d45'), looseness: .2 }], [wood]);
}

/** Each ear carries two rows of grains and long pale whiskers. */
function wheat(seed: number) {
  const stems = stroke('Tiges', { ...leaf, profile: 2, anisotropy: .07, effectAmount: .42 }), ears = stroke('Épis', { ...leaf, glow: .08, effectAmount: .1, anisotropy: .55 }), beards = stroke('Barbes', { ...leaf, profile: 2, anisotropy: .09, glow: .14, effectAmount: .2 }), rng = randomSequence(seed);
  for (let i = 0; i < 62; i++) {
    const r = .5 * Math.sqrt((i + .5) / 62), a = i * GOLDEN, x = r * Math.cos(a) + .03 * rng(), z = r * Math.sin(a) + .03 * rng(), h = .62 + .2 * rng(), b = rng() * turn, lx = .1 + .07 * rng(), lz = .03 * (rng() - .5), dir = new Vector3(lx, .2, lz).normalize();
    for (const s of [0, Math.PI]) dab(stems, [x + lx * .4, h * .5, z + lz * .4], h * .56, tone('#a98a2e', '#ecc95a', rng()), [Math.cos(b + s), .2, Math.sin(b + s)], [Math.sin(b + s), 0, -Math.cos(b + s)]);
    if (i % 3 === 0) dab(stems, [x + .05, h * .3, z], .2, tone('#8ea03c', '#d8c95a', rng()), [Math.cos(b), .7, Math.sin(b)], [Math.sin(b), 0, -Math.cos(b)]);
    for (let k = 0; k < 7; k++) { const t = k / 6, c = k * 2.4 + b, n: Point3 = [Math.cos(c), .25, Math.sin(c)]; dab(ears, [x + lx + dir.x * .17 * t + .018 * n[0], h + dir.y * .2 * t, z + lz + .018 * n[2]], .042 * (1.1 - .45 * t), tone('#d99a2b', '#ffe08a', .2 + .5 * t + .3 * rng()), n, [0, 1, 0]); }
    for (let k = 0; k < 2; k++) { const c = b + k * Math.PI; dab(beards, [x + lx * 1.5, h + .22, z + lz], .15, tone('#f3cf70', '#fff0b4', rng()), [Math.cos(c), .1, Math.sin(c)], [Math.sin(c), 0, -Math.cos(c)]); }
  }
  return piece('mill-wheat-' + seed, 'Blé mûr', 1, [], [stems, ears, beards]);
}
function lavender() {
  const stems = stroke('Tiges', { ...leaf, profile: 2, anisotropy: .07, effectAmount: .3 }), bloom = stroke('Lavande', { ...leaf, glow: .1, effectAmount: .12 }), rng = randomSequence(41);
  for (let i = 0; i < 46; i++) {
    const a = i * GOLDEN, r = .3 * Math.sqrt(i / 46), h = .3 + .17 * rng(), out = r * 1.1, x = r * Math.cos(a), z = r * Math.sin(a), b = rng() * turn;
    dab(stems, [x + .5 * out * Math.cos(a), h * .5, z + .5 * out * Math.sin(a)], h * .6, tone('#5b7f4a', '#a6bf7c', rng()), [Math.cos(b), .25, Math.sin(b)], [Math.sin(b), 0, -Math.cos(b)]);
    for (let k = 0; k < 8; k++) { const c = k * 2.4, n: Point3 = [Math.cos(c), .35, Math.sin(c)]; dab(bloom, [x + out * Math.cos(a) * (1 + .03 * k) + .018 * n[0], h + .022 * k, z + out * Math.sin(a) * (1 + .03 * k) + .018 * n[2]], .034 * (1.15 - .07 * k), tone('#6a45c2', '#c9a4ff', .1 + .08 * k + .35 * rng()), n); }
  }
  return piece('mill-lavender', 'Lavande', 1, [], [stems, bloom]);
}
function posy(id: string, name: string, petals: [string, string], heart: string, count: number) {
  const stems = stroke('Tiges', { ...leaf, profile: 2, anisotropy: .08, effectAmount: .3 }), flower = stroke('Pétales', { ...leaf, glow: .1, effectAmount: .1 }), hearts = stroke('Cœurs', { ...leaf, glow: .2, effectAmount: .1 }), rng = randomSequence(id.length * 51);
  for (let i = 0; i < 11; i++) {
    const a = i * GOLDEN, r = .42 * Math.sqrt((i + .4) / 11), x = r * Math.cos(a), z = r * Math.sin(a), h = .15 + .14 * rng(), n = new Vector3(.5 * (rng() - .5), 1, .5 * (rng() - .5) + .25).normalize(), side = new Vector3(1, 0, 0).cross(n).normalize(), up = new Vector3().crossVectors(n, side), s = .07 + .03 * rng();
    dab(stems, [x, h * .5, z], h * .6, tone('#4b8434', '#9cc255', rng()), [Math.cos(a), .2, Math.sin(a)], [Math.sin(a), 0, -Math.cos(a)]);
    for (let k = 0; k < count; k++) for (const q of [.55, 1]) { const c = k * turn / count, o = side.clone().multiplyScalar(Math.cos(c)).addScaledVector(up, Math.sin(c)); dab(flower, new Vector3(x, h, z).addScaledVector(o, s * q * .8), s * (count > 6 ? .36 : .6), tone(petals[0], petals[1], .6 * q + .4 * rng()), n.clone().addScaledVector(o, -.35), o); }
    for (let k = 0; k < 5; k++) dab(hearts, new Vector3(x, h + .012, z).addScaledVector(side, .016 * Math.cos(k * 2.4)).addScaledVector(up, .016 * Math.sin(k * 2.4)), .024, tone(heart), n);
  }
  return piece('mill-' + id, name, 1, [], [stems, flower, hearts]);
}

/** Leaf clusters on a branching frame. Light passes through their edges. */
function tree(id: string, name: string, seed: number, [dark, mid, pale]: [string, string, string], tall: boolean) {
  const bark = stroke('Écorce', { roughness: .9 }), leaves = stroke('Feuillage', { ...leaf, profile: 1, effectAmount: .1, recipe: { secondary: 2, mix: .25, size: .25, value: .06, impasto: .1, seed } }), rng = randomSequence(seed), balls: { c: Vector3; r: number }[] = [];
  if (tall) { bar(bark, [0, -.1, 0], [.03, .7, 0], .09, '#6b4630', '#b28560', .05); for (let i = 0; i < 9; i++) { const t = i / 8; balls.push({ c: new Vector3(.06 * Math.sin(i * 2), .55 + 2.15 * t, .06 * Math.cos(i * 3)), r: .4 * Math.sin(Math.PI * (.2 + .76 * t)) ** .8 + .06 }); } }
  else {
    bar(bark, [0, -.1, 0], [.08, .95, .03], .15, '#6b4630', '#b28560', .06, .1);
    for (let i = 0; i < 6; i++) { const a = i * GOLDEN, e: Point3 = [.72 * Math.cos(a), 1.55 + .25 * (i % 2), .72 * Math.sin(a)]; bar(bark, [.08, .9, .03], e, .07, '#6b4630', '#b28560', .05, .035); balls.push({ c: new Vector3(e[0], e[1] + .15, e[2]), r: .52 + .14 * rng() }); }
    balls.push({ c: new Vector3(.05, 2.2, 0), r: .68 }, { c: new Vector3(-.1, 1.75, .1), r: .75 });
  }
  for (const { c, r } of balls) {
    const count = Math.ceil(980 * r * r / (tall ? .6 : 1) * (tall ? 1.5 : 1.7));
    for (let i = 0; i < count; i++) {
      const h = 1 - 2 * (i + .5) / count, s = Math.sqrt(1 - h * h), a = i * GOLDEN + rng() * .3, n = new Vector3(s * Math.cos(a), h, s * Math.sin(a)), lump = noise(n.x * 3 + 9 + c.x, n.y * 3 + 9 + c.y, n.z * 3 + 9), p = n.clone().multiplyScalar(r * (.8 + .32 * lump)).add(c);
      if (balls.some(o => o.c !== c && o.c.distanceTo(p) < o.r * .8)) continue;
      const light = .18 + .32 * n.y + .55 * lump + .2 * (rng() - .5) + .12 * (p.y - 1.5);
      dab(leaves, p, .058 + .042 * rng(), light < .5 ? tone(dark, mid, light * 2) : tone(mid, pale, light * 2 - 1), n.clone().add(new Vector3(rng() - .5, .5 * rng(), rng() - .5).multiplyScalar(.9)), [rng() - .5, rng() - .5, rng() - .5]);
    }
  }
  return piece('mill-' + id, name, 1, [], [bark, leaves]);
}

function fence() {
  const wood = stroke('Clôture', timber);
  for (const x of [-.8, .8]) { bar(wood, [x, -.15, 0], [x + .02, .58, 0], .06, '#8a5a34', '#e0b27c', .045); dab(wood, [x + .02, .6, 0], .08, tone('#f0cc98'), [0, 1, 0]); }
  for (const y of [.24, .46]) bar(wood, [-.92, y + .02, .05], [.92, y - .01, .05], .038, '#97653a', '#ecc08a', .042);
  return piece('mill-fence', 'Clôture', 1, [], [wood]);
}
function boulder() {
  const stone = stroke('Rocher', { roughness: .9, profile: 1, recipe: { secondary: 0, mix: .35, size: .2, value: .06, impasto: .3, seed: 3 } });
  skin((u, v) => { const a = u * turn, h = Math.cos(v * 1.75), s = Math.sin(v * 1.75), k = .46 * (.8 + .45 * noise(3 + 1.6 * s * Math.cos(a), 3 + 1.6 * h, 3 + 1.6 * s * Math.sin(a))); return [k * s * Math.cos(a) * 1.2, k * h * .8, k * s * Math.sin(a)]; }, { step: .048, from: [0, -.1, 0] }, ({ p, n, t, r }) => { const moss = n.y > .5 && noise(p.x * 5 + 20, p.z * 5 + 20) > .52; dab(stone, p, r * 1.1, moss ? tone('#63893c', '#b7c763', noise(p.x * 15 + 30, p.z * 15 + 30)) : tone('#8d829c', '#f3dfcf', .1 + .45 * n.y + .5 * noise(p.x * 6 + 30, p.y * 6 + 30, p.z * 6 + 30)), n, t); });
  return piece('mill-boulder', 'Rocher moussu', 1, [], [stone]);
}

/** Two-wheeled flour cart, tipped onto its shafts. */
function cart() {
  const wood = stroke('Charrette', timber), iron = stroke('Ferrures', { roughness: .4, waxMetal: .55 }), linen = stroke('Sacs de farine', { roughness: .9, waxMetal: -.2 }), tie = stroke('Liens', { roughness: .8 });
  block(wood, [0, .62, 0], [.95, .05, .55], '#8f5a2f', '#dca665', .05);
  for (const s of [-1, 1]) { for (const y of [.78, .95]) block(wood, [0, y, s * .55], [.97, .065, .03], '#8f5a2f', '#e2ae6e', .042); for (const x of [-.85, 0, .85]) block(wood, [x, .84, s * .6], [.045, .24, .03], '#744522', '#c48a50', .036); block(wood, [s * .95, .86, 0], [.03, .17, .55], '#8f5a2f', '#dca665', .045); bar(wood, [.9, .6, s * .4], [2.1, .2, s * .33], .045, '#8f5a2f', '#dca665', .045, .035); }
  for (const s of [-1, 1]) {
    const z = s * .76, R = .5;
    for (let i = 0; i < 150; i++) for (let k = 0; k < 6; k++) { const a = turn * i / 150, b = k * turn / 6, r = R + .045 * Math.cos(b); dab(k === 0 ? iron : wood, [r * Math.cos(a), .5 + r * Math.sin(a), z + .045 * Math.sin(b)], .032, k === 0 ? tone('#5b5660', '#b6aeb0', noise(i, 2)) : tone('#7f4e29', '#cf9556', noise(i * .3, k)), [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)]); }
    for (let i = 0; i < 10; i++) { const a = turn * i / 10; bar(wood, [0, .5, z], [R * Math.cos(a), .5 + R * Math.sin(a), z], .028, '#7f4e29', '#dca665', .035); }
    bar(wood, [0, .5, z - .1], [0, .5, z + .1], .09, '#744522', '#c48a50', .04);
  }
  for (const [x, z, s] of [[-.55, -.2, .31], [-.5, .28, .29], [.1, 0, .33], [.6, .22, .28], [.62, -.25, .29]]) sack({ cloth: linen, tie }, [x, .68, z], s, x * 11 + z * 5);
  sack({ cloth: linen, tie }, [-.2, 1.13, .02], .28, 8);
  return piece('mill-cart', 'Charrette à farine', .5, [{ ...shape('Charge', 'box', [0, .5, 0], [.84, .14, .46], '#8f5a2f'), looseness: .2 }], [wood, iron, linen, tie]);
}
function bale() {
  const straw = stroke('Paille', { roughness: .85, waxMetal: -.3, glow: .04, profile: 7, recipe: { mix: 0, size: .25, value: .08, impasto: .3, seed: 5 } }), twine = stroke('Ficelle', { roughness: .8 });
  block(straw, [0, .28, 0], [.52, .27, .33], '#c38f2d', '#ffe18a', .06);
  const rng = randomSequence(4); for (let i = 0; i < 500; i++) { const f = i % 3, a = rng() * 2 - 1, c = rng() * 2 - 1, p: Point3 = f === 0 ? [a * .52, .56, c * .33] : f === 1 ? [a * .52, .28 + c * .27, .34 * (i % 2 ? 1 : -1)] : [.53 * (i % 2 ? 1 : -1), .28 + a * .27, c * .33]; dab(straw, p, .07, tone('#dba93c', '#fff0ac', rng()), f === 0 ? [0, 1, 0] : f === 1 ? [0, 0, i % 2 ? 1 : -1] : [i % 2 ? 1 : -1, 0, 0], [rng(), .4 * rng(), rng()]); }
  for (const x of [-.24, .24]) for (let i = 0; i < 60; i++) { const a = turn * i / 60, c = Math.cos(a), s = Math.sin(a), k = Math.min(.35 / Math.abs(c || 1e-6), .29 / Math.abs(s || 1e-6)); dab(twine, [x, .28 + k * s, k * c], .022, tone('#b0523a', '#e58a62', i % 2), [0, s, c]); }
  return piece('mill-bale', 'Botte de paille', .5, [{ ...shape('Botte', 'box', [0, .26, 0], [.44, .21, .26], '#d6a63f'), looseness: .2 }], [straw, twine]);
}
const pouch = () => { const linen = stroke('Lin', { roughness: .9, waxMetal: -.2 }), tie = stroke('Lien', { roughness: .8 }); sack({ cloth: linen, tie }, [0, 0, 0], .32, 3); return piece('mill-sack', 'Sac de farine', .5, [{ ...shape('Sac', 'capsule', [0, .27, 0], [.18, .22, .16], '#e8d6b4'), looseness: .2 }], [linen, tie]); };

function pennant() {
  const wood = stroke('Mât', timber), flag = stroke('Fanion', { roughness: .75, waxMetal: -.65, glow: .08, effect: 1, effectAmount: .16 });
  bar(wood, [0, -.1, 0], [0, 2.3, 0], .05, '#8a5632', '#f0cc98', .045, .035);
  cloth((u, v) => [.04 + 1.05 * u, 2.2 - .62 * (v * (1 - u) + u * .5), .12 * Math.sin(u * 6) * u], [0, 0, 1], { step: .034, u: [0, .98] }, ({ p, n, t, u, v, r }) => dab(flag, p, r, Math.hypot((u - .28) * 1.05, (v - .5) * .62 * (1 - u)) < .11 ? tone('#fff6dc') : tone('#f0a91e', '#ffe06a', noise(u * 6, v * 4)), n, t));
  return piece('mill-pennant', 'Fanion du relais', 1, [], [wood, flag]);
}
/** Striped cone held open by a hoop, pointing down the wind. */
function windsock() {
  const wood = stroke('Mât', timber), cone = stroke('Manche à air', { roughness: .8, waxMetal: -.65, glow: .06, effect: 1, effectAmount: .08 });
  bar(wood, [0, -.1, 0], [0, 3.6, 0], .07, '#8a5632', '#f0cc98', .05, .045);
  const at = (u: number, v: number): Point3 => { const a = u * turn, r = lerp(.3, .14, v) * (1 + .05 * Math.sin(v * 20)), x = .12 + 1.9 * v, drop = -.55 * v * v + .09 * Math.sin(v * 7); return [x, 3.35 + drop + r * Math.cos(a), .25 * Math.sin(v * 3) * v + r * Math.sin(a)]; };
  for (const inner of [false, true]) skin(at, { step: .045, from: (p, _u, v) => { const c: Point3 = [.12 + 1.9 * v, 3.35 - .55 * v * v + .09 * Math.sin(v * 7), .25 * Math.sin(v * 3) * v]; return inner ? [2 * p.x - c[0], 2 * p.y - c[1], 2 * p.z - c[2]] : c; } }, ({ p, n, t, v, r }) => dab(cone, p, r, Math.floor(v * 6) % 2 ? tone('#fff3df', '#ffffff', noise(p.x * 5, p.y * 5)) : tone('#e0431f', '#ff8148', noise(p.x * 5, p.y * 5)), n, t));
  return piece('mill-windsock', 'Manche à air', 1, [], [wood, cone]);
}
/** Round lookout with a brass telescope on a tripod. */
function lookout() {
  const wood = stroke('Belvédère', timber), brass = stroke('Longue-vue', { roughness: .2, waxMetal: .8, glow: .06 }), R = 1.5;
  skin((u, v) => [R * v * Math.cos(u * turn), .05, R * v * Math.sin(u * turn)], { step: .05, from: [0, -9, 0] }, ({ p, n, r }) => { const s = (p.x + 9) / .22; dab(wood, p, r, s % 1 < .12 ? tone('#5b3720') : tone('#9a6232', '#eabb7d', .1 + .3 * noise(Math.floor(s) * 3, 1) + .6 * noise(p.z * 2.4 + 20, s * 3)), n, [0, 0, 1]); });
  for (let i = 0; i < 13; i++) { const a = -1.1 - i * 3.9 / 13 + .35, e = a - 3.9 / 13, q = R - .07; bar(wood, [q * Math.cos(a), -.25, q * Math.sin(a)], [q * Math.cos(a), .72, q * Math.sin(a)], .045, '#8a5632', '#e0b27c', .045); if (i < 12) for (const y of [.4, .72]) bar(wood, [q * Math.cos(a), y, q * Math.sin(a)], [q * Math.cos(e), y, q * Math.sin(e)], .035, '#97653a', '#ecc08a', .042); }
  for (let k = 0; k < 3; k++) bar(wood, [-.55 + .3 * Math.cos(k * turn / 3), .05, -.4 + .3 * Math.sin(k * turn / 3)], [-.55, .95, -.4], .03, '#6b4028', '#b98350', .035);
  const from = new Vector3(-.2, .92, -.55), to = new Vector3(-1.15, 1.35, -.15); for (const [a, c, r] of [[0, .4, .055], [.36, .75, .075], [.7, 1.02, .1]]) bar(brass, from.clone().lerp(to, a).toArray() as Point3, from.clone().lerp(to, c).toArray() as Point3, r, '#b87a2c', '#ffe9a6', .028);
  return piece('mill-lookout', 'Belvédère et longue-vue', 1, [], [wood, brass]);
}

export function harvest(b: PyramidBuilder) {
  const shade = { castShadow: false }, rng = randomSequence(2027), ears = [wheat(5), wheat(6)], rows: string[] = [], violet: string[] = [], flowers: string[] = [], woods: string[] = [], rails: string[] = [], stones: string[] = [];
  for (let x = 5; x < 10.3; x += .58) for (let z = -22.6; z < -16.8; z += .58) { const px = x + .2 * (rng() - .5), pz = z + .2 * (rng() - .5); if (inWheat(px, pz) && inside(MILL, px, pz) < .95) rows.push(b.place(ears[rows.length % 2], 'ble-' + (rows.length + 1), [px, MILL.at[1], pz], .85 + .3 * rng(), { ...shade, rotationY: .5 * (rng() - .5) })); }
  const scent = lavender();
  const hedge = (x0: number, z0: number, x1: number, z1: number, y: number) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / .42); for (let i = 0; i <= n; i++) violet.push(b.place(scent, 'lavande-' + (violet.length + 1), [lerp(x0, x1, i / n), y, lerp(z0, z1, i / n)], .95 + .35 * rng(), { ...shade, rotationY: turn * rng() })); };
  for (const k of [0, 1, 2]) { hedge(-4.9 + .3 * k, -19.4 - .75 * k, -2.6, -19.6 - .75 * k, .8); hedge(15.3 + .1 * k, -15.3 - .7 * k, 17.1 - .15 * k, -15.3 - .7 * k, .8); }
  hedge(-4.6, 9.2, -4.1, 11.9, 0); hedge(-3.8, 9, -3.3, 12.3, 0); hedge(15.2, 8.8, 16.4, 9.9, 0);
  const buds = [posy('daisy', 'Marguerites', ['#ffffff', '#fff3e2'], '#f4b32c', 8), posy('poppy', 'Coquelicots', ['#e5341c', '#ff7a4a'], '#3a2430', 5), posy('bluet', 'Bleuets', ['#3f6fe0', '#9dbcff'], '#fff0b0', 7)];
  for (let i = 0; i < 1500 && flowers.length < 118; i++) { const isle = ISLES[i % 9 < 4 ? 2 : [0, 0, 0, 3, 4][i % 5]], x = isle.at[0] + isle.rx * (rng() * 2 - 1), z = isle.at[2] + isle.rz * (rng() * 2 - 1); if (inside(isle, x, z) > .93 || toPath(x, z) < .25 || isle === MILL && (toStream(x, z) < .3 || inWheat(x, z) || Math.hypot(x - TOWER[0], z - TOWER[2]) < 2.6 || Math.hypot(x - LOOKOUT[0], z - LOOKOUT[2]) < 1.8)) continue; flowers.push(b.place(buds[Math.floor(3 * noise(x * .5 + 80, z * .5 + 80) + rng() * .9) % 3], 'fleurs-' + (flowers.length + 1), [x, isle.at[1], z], .8 + .5 * rng(), { ...shade, rotationY: .8 * (rng() - .5) })); }
  flowers.push(b.place(buds[0], 'fleurs-relais', [-.7, RELAY.at[1], -3], 1, shade));
  const kinds = [tree('cypress', 'Cyprès', 61, ['#1f4b34', '#3f7a3c', '#a3bf58'], true), tree('oak', 'Arbre rond', 72, ['#2c5f34', '#5f9a3a', '#d3dc66'], false), tree('blossom', 'Arbre en fleurs', 83, ['#b04f86', '#f193b4', '#ffe6e4'], false)];
  for (const [k, x, y, z, s] of [[0, -4.4, .8, -21.4, 1.15], [0, -3.5, .8, -22.5, 1.35], [0, 1, .8, -23.6, 1.5], [0, 6.4, .8, -23.4, 1.3], [0, 9.4, .8, -15.1, 1.05], [1, -1.2, .8, -23.2, 1.25], [2, -5.2, .8, -15.6, .95], [2, 7.4, .8, -14.1, 1], [1, 16.6, .8, -18.6, 1.15], [2, 14.4, .8, -19.2, 1.1], [0, 17.3, .8, -17.2, .95], [1, -4.1, 0, 7.9, 1.05], [0, -5, 0, 8.9, .95], [2, 3.8, 0, 12.6, 1.15], [0, 4.7, 0, 8.3, .9], [1, 16.2, 0, 8.6, .95], [2, 11.6, 0, 12.4, 1.05], [0, 16.7, 0, 10.6, .95]] as const) woods.push(b.place(kinds[k], 'arbre-' + (woods.length + 1), [x, y, z], s, { rotationY: turn * rng() }));
  const rail = fence(), ring = (i: typeof MILL, a0: number, a1: number, n: number) => { for (let k = 0; k < n; k++) { const a = lerp(a0, a1, (k + .5) / n), x = i.at[0] + i.rx * .93 * Math.cos(a), z = i.at[2] + i.rz * .93 * Math.sin(a); rails.push(b.place(rail, 'cloture-' + (rails.length + 1), [x, i.at[1], z], 1, { rotationY: Math.atan2(-i.rz * Math.cos(a), -i.rx * Math.sin(a)) })); } };
  ring(MILL, -2.75, -.35, 9); ring(START, .5, 1.25, 2); ring(START, 2.0, 3.2, 3); ring(MILLER, -1.7, .7, 4); ring(DELIVERY, .1, 1.9, 4);
  const mossy = boulder(); for (const [x, y, z, s] of [[-2.5, 0, 7, 1], [2.3, 0, 6.9, .7], [5, 0, 11.9, .9], [-1.3, .8, -12.8, .85], [2.6, .8, -12.7, .6], [9.9, .8, -19.2, .9], [-5.6, .8, -19.6, .8], [1.6, .75, -2.4, .5], [12, 0, 8.6, .75], [16.9, .8, -14.9, .7]]) stones.push(b.place(mossy, 'rocher-' + (stones.length + 1), [x, y, z], s, { rotationY: turn * rng() }));
  const hay = bale(), flour = pouch(), sock = windsock();
  return b.group('vie-des-iles', 'Cultures et vie des îles', bundle(b, 'champ', 'Champ de blé', rows), bundle(b, 'lavandes', 'Rangs de lavande', violet), bundle(b, 'fleurs', 'Fleurs des prés', flowers), bundle(b, 'arbres', 'Arbres', woods), bundle(b, 'clotures', 'Clôtures', rails), b.group('rochers', 'Rochers', ...stones),
    b.group('hangar', 'Départ de la farine', b.place(cart(), 'charrette', [-2.6, 0, 9.5], 1, { rotationY: .9 }), b.place(hay, 'paille-1', [2.4, 0, 12.2], 1, { rotationY: .4 }), b.place(hay, 'paille-2', [3.2, 0, 11.6], 1, { rotationY: 1.2 }), b.place(hay, 'paille-3', [2.75, .55, 11.9], .95, { rotationY: .8 }),
      ...[[-3.9, 0, 10.3], [-1.6, 0, 7.9], [14.9, .8, -14.9], [13, .8, -15.1], [12.4, 0, 12], [12.1, 0, 11.3], [5.5, .8, -17.9], [5.2, .8, -17.3]].map((p, i) => b.place(flour, 'sac-' + (i + 1), p as Point3, .95 + .1 * (i % 3), { rotationY: i * 1.3 }))),
    b.group('reperes', 'Repères du vent', b.place(pennant(), 'fanion', [1.55, .75, -3.1], 1, { rotationY: .15 }), b.place(sock, 'manche-a-air', [4.7, .8, -13.1], 1, { rotationY: .1 }), b.place(lookout(), 'belvedere', LOOKOUT)));
}
