import { Vector3 } from 'three';
import type { ObjectSource, Point3 } from '../../types.ts';
import { randomSequence, stroke, turn } from '../marks.ts';
import { piece, shape } from '../pyramid/kit.ts';
import { clamp, dab, lerp, noise, skin, smooth, tone } from './skin.ts';

const GOLDEN = 2.399963;

/** Every drupelet is a small translucent lens with its own highlight. */
export function raspberry(): ObjectSource {
  const juice = stroke('Drupéoles', { roughness: .16, waxMetal: -.85, glow: .09 }), bloom = stroke('Duvet', { roughness: .8, glow: .12 }), hairs = stroke('Poils dorés', { roughness: .5, glow: .25 });
  const rng = randomSequence(71), count = 74;
  for (let i = 0; i < count; i++) {
    const h = 1 - 1.86 * (i + .5) / count, a = i * GOLDEN, taper = Math.sqrt(Math.max(0, 1 - h * h)) * (h > 0 ? 1 - .2 * h : 1);
    const axis = new Vector3(taper * Math.cos(a), h * .9, taper * Math.sin(a)).normalize(), c = new Vector3(.43 * taper * Math.cos(a), .52 + .5 * h, .43 * taper * Math.sin(a));
    const size = .116 * (.9 + .2 * rng()), side = new Vector3(0, 1, 0).cross(axis);
    if (side.lengthSq() < .001) side.set(1, 0, 0);
    side.normalize();
    const other = new Vector3().crossVectors(axis, side), hue = rng();
    for (let k = 0; k < 64; k++) {
      const z = 1 - 1.05 * (k + .5) / 64, r = Math.sqrt(1 - z * z), b = k * GOLDEN;
      const n = axis.clone().multiplyScalar(z).addScaledVector(side, r * Math.cos(b)).addScaledVector(other, r * Math.sin(b));
      dab(juice, c.clone().addScaledVector(n, size), .035, tone(hue > .5 ? '#f0204f' : '#d81543', '#6e0220', smooth(.75, -.05, z) * .9), n, side);
    }
    for (let k = 0; k < 2; k++) { const n = axis.clone().addScaledVector(side, rng() - .5).addScaledVector(other, rng() - .5).normalize(); dab(bloom, c.clone().addScaledVector(n, size + .004), .02, tone('#ff9db5'), n, side, .45); }
    if (i % 2) { const n = axis.clone().addScaledVector(other, .5).normalize(); for (let k = 0; k < 4; k++) dab(hairs, c.clone().addScaledVector(n, size + .016 * k), .0055, tone('#ffd69a'), side, n, .9); }
  }
  return piece('picnic-raspberry', 'Framboise', .6, [shape('Cœur', 'sphere', [0, .52, 0], [.38, .46, .38], '#7d0526', { roughness: .4, waxMetal: -.6 })], [juice, bloom, hairs]);
}

export function blueberry(): ObjectSource {
  const peel = stroke('Peau pruinée', { roughness: .42, waxMetal: -.25, glow: .04 });
  const at = (u: number, v: number): Point3 => {
    const a = u * turn, b = v * Math.PI, crown = smooth(.2, .1, v), r = .36 * Math.sin(b) * (1 + .3 * crown * Math.cos(a * 5)), dip = .1 * smooth(.16, 0, v);
    return [r * Math.cos(a), .33 + .33 * Math.cos(b) - dip + .05 * Math.exp(-(((v - .13) / .035) ** 2)) * (.6 + .4 * Math.cos(a * 5)), r * Math.sin(a)];
  };
  skin(at, { step: .031, seed: 3, from: (_p, _u, v) => [0, v < .1 ? -.5 : .33, 0] }, ({ p, n, t, v, r, rng }) =>
    dab(peel, p, r, v < .1 ? tone('#1b1f45', '#34396e', rng()) : tone('#3c4f9e', '#8ea4dd', .9 * noise(p.x * 7, p.y * 7, p.z * 7) * (.5 + .5 * clamp(n.y))), n, t));
  return piece('picnic-blueberry', 'Myrtille', .5, [], [peel]);
}

/** Serrated mint, folded along a sunken rib. Painted on both faces. */
export function mintLeaf(): ObjectSource {
  const blade = stroke('Limbe', { roughness: .34, waxMetal: -.7, glow: .06 }), veins = stroke('Nervures', { roughness: .4, waxMetal: -.5, glow: .12 });
  const L = 1, spine = (t: number): Point3 => [0, .34 * Math.sin(t * 2.3) * t ** .6, L * t];
  const width = (t: number) => .29 * Math.sin(Math.PI * t ** .72) ** .8 * (1 + .09 * Math.abs(((t * 11) % 1) * 2 - 1)) + .004;
  const at = (u: number, v: number): Point3 => { const [x, y, z] = spine(v), s = u * 2 - 1, w = width(v); return [x + s * w, y + .13 * Math.abs(s) ** 1.3 * w * 3 + .016 * Math.sin((v * 11 - Math.abs(s) * 2.6) * turn) * (1 - Math.abs(s) ** 4), z + .1 * Math.abs(s) * w]; };
  for (const side of [1, -1]) skin(at, { step: .023, seed: 6 + side, from: p => [p.x, p.y - side * 5, p.z] }, ({ p, n, t, u, v, r }) => {
    const s = Math.abs(u * 2 - 1), rib = Math.abs((((v * 11 - s * 2.6) % 1) + 1) % 1 - .5) < .07;
    const shade = tone('#2f8a35', '#8fd24a', .15 + .6 * noise(p.x * 9, p.z * 9, 2) + .35 * s);
    dab(blade, [p.x, p.y + side * .006, p.z], r, side < 0 ? tone('#79b76a', '#a8d78f', noise(p.x * 8, p.z * 8)) : shade, n, t);
    if (side > 0 && (s < .05 || rib)) dab(veins, [p.x + n.x * .012, p.y + n.y * .012, p.z + n.z * .012], .013, tone('#c9ee8d'), n, t, .85);
  });
  return piece('picnic-mint-leaf', 'Feuille de menthe', 1, [], [blade, veins]);
}

/** Two shells with ruffled feet around a pale ganache. */
export function macaron(id: string, name: string, light: string, dark: string, filling: string): ObjectSource {
  const shell = stroke('Coques', { roughness: .5, waxMetal: -.35, glow: .04 }), foot = stroke('Collerettes', { roughness: .9, waxMetal: -.3, glow: .05, profile: 4 }), cream = stroke('Ganache', { roughness: .35, waxMetal: -.5 });
  const R = .62;
  for (const s of [-1, 1]) {
    skin((u, v) => { const a = u * turn, r = R * Math.sin(v * 1.5) / Math.sin(1.5); return [r * Math.cos(a), .38 + s * (.13 + .23 * Math.cos(v * 1.5) ** .75), r * Math.sin(a)]; }, { v: [.01, 1], step: .038, seed: 8 + s, from: [0, .38, 0] },
      ({ p, n, t, v, r }) => dab(shell, p, r, tone(light, dark, .55 * noise(p.x * 4, p.y * 4, p.z * 4) + .4 * smooth(.75, 1, v)), n, t));
    for (let i = 0; i < 320; i++) { const a = i * GOLDEN, y = .38 + s * (.07 + .09 * ((i * .618) % 1)), r = R * (1 + .05 * noise(a * 9, y * 30)); dab(foot, [r * Math.cos(a), y, r * Math.sin(a)], .034, tone(light, dark, .3 + .7 * noise(a * 7, y * 20)), [Math.cos(a), .2 * s, Math.sin(a)]); }
  }
  for (let i = 0; i < 340; i++) { const a = i * GOLDEN, k = (i * .618) % 1 * 2 - 1, r = R * .93 + .04 * Math.sqrt(1 - k * k); dab(cream, [r * Math.cos(a), .38 + .075 * k, r * Math.sin(a)], .036, tone(filling, '#ffffff', .3 * noise(a * 3, k * 3)), [Math.cos(a), k * .6, Math.sin(a)]); }
  return piece('picnic-' + id, name, .5, [shape('Cœur', 'cylinder', [0, .37, 0], [.5, .3, .5], light, { roughness: .6 })], [cream, foot, shell]);
}

/** Crystals on a cube: most are matte, a few flash as the camera turns. */
export function sugarCube(): ObjectSource {
  const grain = stroke('Cristaux', { profile: 3, roughness: .35, waxMetal: -.5, glow: .1, ruffle: .7 }), flash = stroke('Facettes', { profile: 3, roughness: .04, waxMetal: -.1, glow: .55, effect: 5, effectAmount: .25 });
  const half = .41, rng = randomSequence(19);
  for (let f = 0; f < 6; f++) for (let i = 0; i < 640; i++) {
    const axis = f >> 1, s = f % 2 ? 1 : -1, q = [0, 0, 0], a = ((i * .618) % 1) * 2 - 1, b = 2 * (i + .5) / 640 - 1;
    q[axis] = s * half; q[(axis + 1) % 3] = a * half; q[(axis + 2) % 3] = b * half;
    // Soft, chipped edges.
    const wear = Math.max(0, Math.abs(a) + Math.abs(b) - 1.5) * .12 + .03 * smooth(.85, 1, Math.max(Math.abs(a), Math.abs(b))) + .035 * (noise(q[0] * 9 + 9, q[1] * 9 + 9, q[2] * 9 + 9) - .5);
    const n: Point3 = [(rng() - .5) * .9, (rng() - .5) * .9, (rng() - .5) * .9]; n[axis] += s;
    const p: Point3 = [q[0] * (1 - wear), q[1] * (1 - wear) + half, q[2] * (1 - wear)];
    dab(grain, p, .03 + .014 * rng(), tone('#f6eef0', '#dccdd6', rng()), n, [rng() - .5, rng() - .5, rng() - .5]);
    if (rng() < .045) { p[axis === 1 ? 1 : axis] += s * .014; dab(flash, p, .013 + .01 * rng(), tone('#ffffff', '#ffe6f0', rng()), n); }
  }
  return piece('picnic-sugar', 'Morceau de sucre', .5, [shape('Cube', 'box', [0, half, 0], [.385, .385, .385], '#f8eef0', { roughness: .6 })], [grain, flash]);
}

/** Scalloped shortbread with pricked holes and toasted edges. */
export function biscuit(): ObjectSource {
  const dough = stroke('Biscuit', { roughness: .88, waxMetal: -.15, glow: .04, recipe: { secondary: 4, mix: .25, size: .2, value: .07, impasto: .25, seed: 9 } }), sugar = stroke('Grains de sucre', { roughness: .2, glow: .35 });
  const R = (a: number) => 1.12 * (1 + .055 * Math.abs(Math.cos(a * 9))), H = .36;
  const at = (u: number, v: number): Point3 => {
    const a = u * turn, k = v < .62 ? v / .62 : 1, r = R(a) * (v < .62 ? k * .95 : .95 + .05 * Math.sin((v - .62) / .38 * Math.PI));
    const ring = .03 * Math.exp(-(((k - .78) / .035) ** 2)), holes = .07 * smooth(.055, .03, Math.hypot(((r * Math.cos(a) + 5) % .42) - .21, ((r * Math.sin(a) + 5) % .42) - .21)) * smooth(.72, .6, k);
    return [r * Math.cos(a), v < .62 ? H - ring - holes + .012 * noise(r * 9 * Math.cos(a) + 20, r * 9 * Math.sin(a) + 20) : lerp(H, 0, (v - .62) / .38), r * Math.sin(a)];
  };
  skin(at, { step: .042, seed: 5, from: (p, _u, v) => v < .62 ? [p.x, -5, p.z] : [0, H / 2, 0] }, ({ p, n, t, v, r, rng }) => {
    const toast = smooth(.45, .64, v) * .7 + smooth(H - .035, H - .07, p.y) * (v < .6 ? 1 : 0);
    dab(dough, p, r, tone('#f3c779', '#b56d2b', .15 * rng() + .35 * noise(p.x * 4 + 9, p.z * 4 + 9) + toast * .7), n, t);
    if (v < .6 && rng() < .06) dab(sugar, [p.x, p.y + .015, p.z], .012 + .012 * rng(), tone('#fff7ea'), [rng() - .5, 1, rng() - .5]);
  });
  return piece('picnic-biscuit', 'Sablé', .5, [{ ...shape('Fond', 'cylinder', [0, H / 2 - .02, 0], [1.04, H / 2 - .03, 1.04], '#cf9146'), looseness: .2 }], [dough, sugar]);
}
