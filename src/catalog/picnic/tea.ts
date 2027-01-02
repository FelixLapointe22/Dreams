import type { Point3 } from '../../types.ts';
import { randomSequence, stroke, turn } from '../marks.ts';
import { piece, shape, type PyramidBuilder } from '../pyramid/kit.ts';
import { sugarCube } from './fruit.ts';
import { core, dab, lathe, lerp, mint, noise, skin, smooth, spline, tone } from './skin.ts';

export const CUP: Point3 = [-6.95, 0, -.5];
const glaze = { roughness: .15, waxMetal: -.22, glow: .05 };
const DOTS = Array.from({ length: 30 }, (_, i) => [(i * .381966) % 1, .12 + .74 * (i + .5) / 30] as const);

function cup() {
  const china = stroke('Émail menthe', glaze), white = stroke('Pois et lèvre', { ...glaze, glow: .1 }), gilt = stroke('Filet doré', { roughness: .2, waxMetal: .8, glow: .12 });
  const outer = spline([[.9, .0, 0], [.95, .1, 0], [1.28, .3, 0], [1.62, .9, 0], [1.76, 1.7, 0], [1.86, 2.55, 0], [1.93, 2.66, 0], [1.84, 2.7, 0]]);
  const at = (u: number, v: number): Point3 => { const [r, y] = outer(v); return [r * Math.cos(u * turn), y, r * Math.sin(u * turn)]; };
  skin(at, { step: .043, seed: 2, from: p => [0, Math.min(1.8, p.y), 0] }, ({ p, n, t, u, v, r, rng }) => {
    let dotted = false;
    for (const [a, h] of DOTS) { const d = Math.abs(u - a); if (Math.hypot(Math.min(d, 1 - d) * 10.5, p.y - 2.6 * h) < .17 + .07 * noise(a * 40, h * 20)) dotted = true; }
    const lip = v > .9;
    dab(dotted || lip ? white : china, p, r, dotted || lip ? tone('#fffaf0', '#f4e3d6', rng() * .6) : tone('#5fb9a3', '#9fe0cb', .15 + .7 * noise(u * 24, v * 7, 3)), n, t);
    if (Math.abs(v - .885) < .008 || Math.abs(v - .13) < .008) dab(gilt, [p.x + n.x * .012, p.y + n.y * .012, p.z + n.z * .012], .03, tone('#f0bb55', '#ffe9a8', rng()), n, t);
  });
  skin((u, v) => { const r = lerp(1.84, 1.6, v ** .6); return [r * Math.cos(u * turn), lerp(2.7, 1.9, v), r * Math.sin(u * turn)]; }, { step: .05, seed: 4, from: p => [p.x * 2, p.y, p.z * 2] }, ({ p, n, t, v, r }) => dab(white, p, r, tone('#fff8ec', '#d9cfa4', smooth(.3, .8, v)), n, t));
  // The handle faces the sugar steps.
  const bar = spline([[1.66, 2.25, 0], [2.2, 2.48, 0], [2.72, 2.1, 0], [2.62, 1.45, 0], [2.12, .95, 0], [1.52, .78, 0]]), yaw = 2.5;
  skin((u, v) => {
    const c = bar(v), q = bar(Math.min(1, v + .01)), p0 = bar(Math.max(0, v - .01)), tx = q[0] - p0[0], ty = q[1] - p0[1], l = Math.hypot(tx, ty), a = u * turn, w = .15 + .09 * Math.abs(v * 2 - 1) ** 2;
    const r = c[0] + ty / l * w * Math.cos(a), y = c[1] - tx / l * w * Math.cos(a), side = w * 1.25 * Math.sin(a);
    return [r * Math.cos(yaw) - side * Math.sin(yaw), y, r * Math.sin(yaw) + side * Math.cos(yaw)];
  }, { step: .036, seed: 3, from: (_p, _u, v) => { const c = bar(v); return [c[0] * Math.cos(yaw), c[1], c[0] * Math.sin(yaw)]; } }, ({ p, n, t, v, r }) => dab(china, p, r, tone('#5fb9a3', '#a9e6d3', .2 + .6 * noise(v * 12, p.y * 4)), n, t));
  return piece('picnic-cup', 'Tasse à pois', .4, [shape('Cœur', 'cylinder', [0, 1, 0], [1.1, .9, 1.1], '#4f9f8d')], [china, white, gilt]);
}

function saucer() {
  const china = stroke('Soucoupe', glaze), gilt = stroke('Filet doré', { roughness: .2, waxMetal: .8, glow: .12 }), flowers = stroke('Guirlande peinte', { roughness: .25, glow: .08 });
  const path = lathe([[1.55, 0], [1.5, .12], [1.0, .4], [1.25, .66], [2.1, .88], [2.5, 1.02], [2.53, 1.08], [2.4, 1.09], [1.7, 1.03], [1.1, .98], [.1, .98]]);
  const at = (u: number, v: number): Point3 => { const p = path(u, v), k = 1 + .016 * smooth(2, 2.5, Math.hypot(p[0], p[2])) * Math.cos(u * turn * 18); return [p[0] * k, p[1], p[2] * k]; };
  skin(at, { step: .048, seed: 5, from: (p, _u, v) => v < .3 ? [0, .3, 0] : v < .62 ? [p.x * .9, 3, p.z * .9] : [p.x, -3, p.z] }, ({ p, n, t, u, v, r, rng }) => {
    dab(china, p, r, tone('#74c8b2', '#b5ecd9', .1 + .7 * noise(u * 20, v * 9, 8)), n, t);
    const R = Math.hypot(p.x, p.z);
    if (v > .6 && Math.abs(R - 2.36) < .03) dab(gilt, [p.x, p.y + .014, p.z], .03, tone('#f0bb55', '#ffe9a8', rng()), n, t);
    if (v > .62 && R > 1.9 && R < 2.25 && Math.cos(u * turn * 22 + 4 * (R - 2.07)) > .93) dab(flowers, [p.x, p.y + .016, p.z], .034, rng() < .5 ? tone('#e0567f') : tone('#fff3dd'), n, t);
  });
  return piece('picnic-saucer', 'Soucoupe sur pied', 1, [], [china, gilt, flowers]);
}

/** Clear amber depth, a bright meniscus and rings that keep spreading. */
function tea() {
  const liquid = stroke('Thé vert', { roughness: .05, waxMetal: -.6, glow: .18 }), rings = stroke('Ondes', { roughness: .05, glow: .5, effect: 5, effectAmount: .5 }), foam = stroke('Bulles', { roughness: .05, glow: .5 });
  skin((u, v) => { const r = 1.72 * v; return [r * Math.cos(u * turn), .012 * Math.sin(r * 11) * (1 - v) + .03 * smooth(.95, 1, v), r * Math.sin(u * turn)]; }, { step: .05, seed: 3, from: [0, -30, 0] }, ({ p, n, t, v, r }) =>
    dab(liquid, p, r * 1.05, tone('#8a8f1f', '#e0bb3c', .25 + .5 * smooth(.6, 1, v) + .3 * noise(p.x * 2 + 9, p.z * 2 + 9)), n, t));
  for (const R of [.55, .95, 1.35]) for (let i = 0; i < R * 90; i++) { const a = turn * i / (R * 90); dab(rings, [.3 + R * Math.cos(a) * .9, .024, -.2 + R * Math.sin(a) * .9], .018, tone('#fff3b0'), [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)], .45); }
  const rng = randomSequence(5);
  for (let i = 0; i < 80; i++) { const a = 1.2 + 1.5 * rng(), r = 1.66 - .24 * rng() ** 2; dab(foam, [r * Math.cos(a), .035, r * Math.sin(a)], .016 + .03 * rng(), tone('#fff6c8', '#e6cf70', rng()), [rng() - .5, 1, rng() - .5], undefined, .8); }
  return piece('picnic-tea', 'Thé', .4, [shape('Fond', 'cylinder', [0, -.16, 0], [1.66, .1, 1.66], '#80831f')], [liquid, rings, foam]);
}

/** Wide translucent dabs on two slow, twisting ribbons. */
function steam() {
  const veil = stroke('Vapeur', { glow: .32, roughness: 1, waxMetal: -.8, effect: 4, effectAmount: .34, looseness: 1.1 }), rng = randomSequence(44);
  for (let i = 0; i < 900; i++) {
    const t = rng(), k = i % 3, a = t * 4.4 + k * 2.1, w = .18 + .6 * t, s = (rng() - .5) * (.35 + .6 * t), y = 5.6 * t;
    dab(veil, [w * Math.cos(a) + s * Math.cos(a * .6) + .5 * t * t, y, w * .7 * Math.sin(a) + s * Math.sin(a * .6)], .12 + .26 * t * rng(), tone('#fffaf3', '#ffe2e6', rng()), [Math.sin(a), .1, 1], [Math.cos(a), 0, 0], .2 * (1 - t) ** .8 * smooth(0, .06, t) + .015);
  }
  return piece('picnic-steam', 'Volutes de vapeur', 1, [], [veil]);
}

export function teaTime(b: PyramidBuilder, mintSprig: (id: string, p: Point3, s: number) => string) {
  const [x, , z] = CUP, cube = sugarCube(), cubes: string[] = [];
  let n = 0;
  const sugar = (p: Point3, yaw: number, scale: number | Point3) => {
    const [sx, sy, sz] = typeof scale === 'number' ? [scale, scale, scale] : scale;
    cubes.push(b.place(cube, 'sucre-' + ++n, p, 1, { rotationY: yaw, scaleX: sx, scaleY: sy, scaleZ: sz }));
  };
  // Three pairs of cubes climb by 35 cm towards the saucer.
  for (const [row, cz] of [[1, 5.75], [2, 4.45], [3, 3.15]]) for (const cx of [-8.9, -7.95]) {
    if (row === 1) sugar([cx, -.36, cz], (cx + 8.4) * .05, [1.12, .87, 1.4]);
    else if (row === 2) sugar([cx, -.01, cz], (cx + 8.4) * -.07, [1.12, .87, 1.4]);
    else sugar([cx, .0, cz], (cx + 8.4) * .05, [1.12, 1.28, 1.4]);
  }
  for (const [cx, cz, yaw, s] of [[-10, 6.9, .7, .8], [-3.3, 8.9, .4, .85], [-4.15, 9.35, 1.3, .8], [3.3, 9.9, .9, .75], [8.8, 7.9, .3, .9], [9.3, 6.9, 1.1, .85], [-9.9, -5.6, .6, 1], [-9.1, -6.4, 1.2, 1]]) sugar([cx, 0, cz], yaw, s);
  const grains = stroke('Sucre renversé', { profile: 3, roughness: .1, glow: .4, ruffle: .8 }), rng = randomSequence(64);
  for (let i = 0; i < 1500; i++) { const [cx, cz, w] = [[-8.4, 5.8, 1.9], [-3.6, 8.7, 1.4], [3.2, 9.4, 1.3]][i % 3], a = turn * rng(), r = w * rng() ** .7; dab(grains, [cx + r * Math.cos(a), .035, cz + r * Math.sin(a) * .8], .012 + .02 * rng(), tone('#ffffff', '#ffe5ee', rng()), [rng() - .5, 1, rng() - .5], [rng() - .5, 0, rng() - .5]); }
  const walls = core(b, 'picnic-tea-core', 'Appuis du service à thé', [
    shape('Plateau', 'cylinder', [0, .98, 0], [2.42, .07, 2.42], mint, glaze), shape('Pied', 'cylinder', [0, .45, 0], [.95, .45, .95], '#58a897', glaze),
  ], [x, 0, z], 3);
  const china = b.group('service-a-the', 'Service à thé', b.place(saucer(), 'soucoupe', [x, 0, z], 1, { reflections: true, reflectionIntensity: .5 }),
    b.place(cup(), 'tasse', [x, 1.02, z], 1, { reflections: true, reflectionIntensity: .4 }), b.place(tea(), 'the', [x, 3.42, z], 1, { reflections: true, reflectionIntensity: .9 }),
    mintSprig('menthe-du-the', [x + .25, 3.46, z + .5], .62), b.place(steam(), 'vapeur', [x, 3.5, z], 1, { castShadow: false }), walls);
  return b.group('the-et-sucre', 'Thé et sucres', china, b.group('sucres', 'Sucres', ...cubes, b.place(piece('picnic-sugar-spill', 'Sucre renversé', 1, [], [grains]), 'sucre-renverse', [0, 0, 0], 1, { castShadow: false })));
}
