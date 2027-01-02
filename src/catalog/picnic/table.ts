import { Quaternion, Euler, Vector3 } from 'three';
import type { PaintStroke, Point3 } from '../../types.ts';
import { randomSequence, stroke, turn } from '../marks.ts';
import { piece, shape, type PyramidBuilder } from '../pyramid/kit.ts';
import { biscuit } from './fruit.ts';
import { bundle, core, dab, lerp, noise, skin, smooth, spline, tone } from './skin.ts';

const linen = { roughness: .86, waxMetal: -.28, glow: .03 };
/** Crossing stripes of one metre: pale, pink and raspberry. */
function gingham(x: number, z: number, k: number): Point3 {
  const a = ((Math.floor(x) % 2) + 2) % 2, b = ((Math.floor(z) % 2) + 2) % 2;
  return a && b ? tone('#c93161', '#dd4f7c', k) : a || b ? tone('#ea88a6', '#f6abc0', k) : tone('#fff0ec', '#ffe0e3', k);
}

function tile() {
  const weave = stroke('Vichy', { ...linen, recipe: { mix: 0, size: .12, value: .07, impasto: .35, seed: 3 } }), rng = randomSequence(31), n = 36, step = 2 / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = -1 + (i + .5) * step, z = -1 + (j + .5) * step, over = (i + j) % 2;
    dab(weave, [x, .012 + .006 * over, z], step * .95, gingham(x + 2, z + 2, rng()), [.1 * (rng() - .5), 1, .1 * (rng() - .5)], over ? [1, 0, 0] : [0, 0, 1]);
  }
  return piece('picnic-cloth', 'Carré de vichy', 1, [], [weave]);
}

/** One repeat of the overhang, two metres wide, with a scalloped lace hem. */
function overhang() {
  const weave = stroke('Retombée', linen), lace = stroke('Dentelle', { roughness: .8, waxMetal: -.5, glow: .08 }), rng = randomSequence(7), H = 3.3;
  const at = (x: number, d: number): Point3 => { const k = smooth(.1, 2.4, d); return [x, d < .3 ? .01 - .2 * (d / .3) ** 2 : -.2 - (d - .3), .16 * Math.sin(Math.min(1, d / .3) * 1.57) + k * (.26 * Math.sin(x * Math.PI) + .12 * Math.sin(x * turn + 1)) + .1 * k]; };
  skin((u, v) => at(u * 2 - 1, v * H), { step: .08, seed: 3, from: p => [p.x, p.y - .6, -6] }, ({ p, n, t, v, r }) => dab(weave, p, r, gingham(p.x + 2, v * H + 1, rng()), n, t));
  for (let i = 0; i < 8; i++) for (let k = 0; k < 34; k++) {
    const a = Math.PI * (k % 17) / 16, R = k < 17 ? .125 : .075, x = -1 + (i + .5) * .25 + R * Math.cos(a), q = at(Math.max(-1, Math.min(1, x)), H + R * Math.sin(a) * 1.5);
    dab(lace, [x, q[1], q[2] + .02], .03, tone('#fffaf2', '#ffe3e6', rng()), [0, .1, 1]);
  }
  return piece('picnic-hem', 'Retombée de nappe', 1, [], [weave, lace]);
}

const MIDDLE: Point3 = [0, 0, 5.7];
/** Polished bowl, tapered neck and a long engraved handle, as one moving piece. */
function spoon() {
  const steel = stroke('Métal poli', { roughness: .11, waxMetal: .9, glow: .03 }), engraved = stroke('Gravure', { roughness: .4, waxMetal: .5 }), edge = stroke('Arêtes polies', { roughness: .11, waxMetal: .9, glow: .03, anisotropy: 3 });
  const A = 1.34, B = 1.2, dir = new Vector3(-6.85, 0, 2.1).normalize(), yaw = Math.atan2(dir.z, dir.x);
  // Local X runs towards the handle. The floor of the bowl is almost flat.
  const turnTo = ([x, y, z]: Point3): Point3 => [x * Math.cos(yaw) - z * Math.sin(yaw), y, x * Math.sin(yaw) + z * Math.cos(yaw)];
  const dish = (k: number) => .012 + .15 * smooth(.66, 1, k) ** 1.4;
  const rim = (a: number) => 1 + .1 * smooth(.6, 1, Math.cos(a)) ;
  const color = (m: { p: Vector3 }) => tone('#a9b9d0', '#e3ebf7', .25 + .6 * noise(m.p.x * 1.2 + 9, m.p.z * 1.2 + 9));
  skin((u, v) => { const a = u * turn, k = v; return turnTo([A * k * rim(a) * Math.cos(a), dish(k), B * k * Math.sin(a)]); }, { step: .036, seed: 1, from: p => [p.x * .6, 30, p.z * .6].map((c, i) => i === 1 ? -30 : c) as Point3 }, m => dab(steel, m.p, m.r, color(m), m.n, m.t));
  skin((u, v) => { const a = u * turn, k = 1 + .035 * Math.sin(v * Math.PI); return turnTo([A * k * rim(a) * Math.cos(a), dish(1) - .01 - .035 * (1 - Math.cos(v * Math.PI)) / 2, B * k * Math.sin(a)]); }, { step: .013, along: 3, seed: 2, from: p => [p.x * .96, .135, p.z * .96] }, m => dab(edge, m.p, m.r, color(m), m.n, m.t));
  skin((u, v) => { const a = u * turn, k = 1 - v * .98; return turnTo([A * k * rim(a) * Math.cos(a), dish(1) - .07 - .2 * smooth(0, .5, v), B * k * Math.sin(a)]); }, { step: .05, seed: 3, from: [0, 1, 0] }, m => dab(steel, m.p, m.r, color(m), m.n, m.t));
  // The flat handle swells towards a rounded end.
  const line = spline([[1.3, .12, 0], [1.75, .3, 0], [2.5, .62, 0], [3.7, .74, 0], [5.2, .55, 0], [6.5, .3, 0], [7.25, .24, 0]]), half = (v: number) => (.2 + .12 * smooth(.4, .05, v) + .26 * smooth(.35, .9, v)) * Math.sqrt(Math.min(1, (1.002 - v) * 9));
  skin((u, v) => { const [x, y] = line(v), a = u * turn, c = Math.cos(a), s = Math.sin(a), w = half(v); return turnTo([x, y + .075 * Math.sign(s) * Math.abs(s) ** .6 * (1 - .22 * Math.exp(-((c / .5) ** 2)) * smooth(.4, .6, v)), w * Math.sign(c) * Math.abs(c) ** .7]); },
    { v: [0, 1], step: .034, seed: 4, from: (_p, u, v) => { const [x, y] = line(v); return turnTo([x, y, half(v) * .6 * Math.cos(u * turn)]); } }, m => dab(steel, m.p, m.r, color(m), m.n, m.t));
  // A narrow lay of long dabs keeps the sides of the handle crisp.
  for (const s of [-1, 1]) for (let i = 0; i < 420; i++) for (let k = 0; k < 9; k++) {
    const v = i / 419, a = (k / 8 - .5) * Math.PI, [x, y] = line(v), w = half(v);
    dab(edge, turnTo([x, y + .07 * Math.sin(a), s * (w - .03 + .045 * Math.cos(a))]), .016, tone('#b9c8dd', '#eef4ff', .5 + .5 * Math.sin(a)), turnTo([0, Math.sin(a), s * Math.cos(a)]), turnTo([1, 0, 0]));
  }
  for (const s of [-1, 1]) for (let i = 0; i < 170; i++) { const v = .5 + .46 * i / 170, [x, y] = line(v); dab(engraved, turnTo([x, y + .083, s * half(v) * .68]), .018, tone('#59677f'), [0, 1, 0], turnTo([1, 0, 0]), .8); }
  for (let i = 0; i < 9; i++) for (let k = 0; k < 9; k++) { const v = .6 + .035 * i, [x, y] = line(v), a = k * turn / 9, r = .07 * (1 - i * .05); dab(engraved, turnTo([x + r * Math.cos(a), y + .084, r * Math.sin(a)]), .014, tone('#59677f'), [0, 1, 0]); }
  const q = (z = 0) => new Quaternion().setFromEuler(new Euler(0, -yaw, z, 'YXZ')).toArray(), solids = [
    { ...shape('Fond du bol', 'cylinder', [0, -.05, 0], [1.2, .05, 1.1], '#9fb0c8', { roughness: .12, waxMetal: .85 }), quaternion: q() },
    ...[0, 1, 2, 3, 4].map(i => { const a = line(.1 + i * .18), c = line(.28 + i * .18), l = Math.hypot(c[0] - a[0], c[1] - a[1]), at = turnTo([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - .01, 0]);
      return { ...shape('Manche ' + (i + 1), 'box', at, [l / 2, .05, half(.19 + i * .17) * .7], '#9fb0c8', { roughness: .12, waxMetal: .85 }), quaternion: q(Math.atan2(c[1] - a[1], c[0] - a[0])) }; }),
  ];
  return piece('picnic-spoon', 'Cuillère', .6, solids, [steel, edge, engraved]);
}

/** A glass jar: jam behind a faint skin, vertical glints and a thick rim. */
function jar() {
  const jam = stroke('Confiture du pot', { roughness: .1, waxMetal: -.85, glow: .1 }), glass = stroke('Verre', { roughness: .03, waxMetal: .25, glow: .06 }), glint = stroke('Reflets du verre', { roughness: .02, glow: .9, anisotropy: 2.6 }), label = stroke('Étiquette', { roughness: .8, waxMetal: -.2, glow: .05 }), ink = stroke('Écriture', { roughness: .7 });
  const R = 1.62, body = (r: number) => spline([[r * .78, .08, 0], [r * .97, .22, 0], [r, .7, 0], [r, 1.9, 0], [r * .96, 2.25, 0], [r * .84, 2.5, 0], [r * .83, 2.8, 0]]);
  const spin = (path: (t: number) => Point3) => (u: number, v: number): Point3 => { const [r, y] = path(v); return [r * Math.cos(u * turn), y, r * Math.sin(u * turn)]; };
  skin(spin(body(R * .93)), { v: [0, .86], step: .052, seed: 3, from: p => [0, p.y, 0] }, ({ p, n, t, r, rng }) => dab(jam, p, r, tone('#d5143f', '#6c031f', noise(p.x * 2.2 + 9, p.y * 2.2, p.z * 2.2 + 9) * .9 + .15 * rng()), n, t));
  skin((u, v) => { const r = R * .8 * v, x = r * Math.cos(u * turn), z = r * Math.sin(u * turn); return [x, 2.42 + .12 * noise(x * 2.4 + 9, z * 2.4 + 9) + .05 * v, z]; }, { step: .045, seed: 4, from: [0, -9, 0] }, ({ p, n, t, r }) => dab(jam, p, r, tone('#e8214f', '#7c0524', noise(p.x * 3 + 9, p.z * 3 + 9)), n, t));
  skin(spin(body(R)), { step: .075, seed: 5, size: 1.4, from: p => [0, p.y, 0] }, ({ p, n, t, r }) => dab(glass, p, r, tone('#ffe9ef'), n, t, .13));
  for (const [y, size, r] of [[2.86, .075, R * .84], [2.62, .045, R * .87], [.1, .05, R * .8]]) skin((u, v) => { const a = u * turn, c = v * turn; return [(r + size * Math.cos(c)) * Math.cos(a), y + size * Math.sin(c), (r + size * Math.cos(c)) * Math.sin(a)]; }, { step: .036, seed: 6, from: (_p, u) => [r * Math.cos(u * turn), y, r * Math.sin(u * turn)] }, ({ p, n, t, r: d }) => dab(glass, p, d, tone('#fff2f4', '#f3b9c6', .5 - .5 * n.y), n, t, .6));
  for (const [a0, w, o] of [[2.15, .05, .7], [2.32, .014, .5], [.55, .03, .5], [1.0, .012, .35]]) skin((u, v) => { const [r, y] = body(R + .014)(.22 + .5 * v), a = a0 + (u - .5) * w * 3; return [r * Math.cos(a), y, r * Math.sin(a)]; }, { step: .022, seed: 7, from: p => [0, p.y, 0] }, ({ p, n, v }) => dab(glint, p, .022, tone('#ffffff'), n, [0, 1, 0], o * Math.sin(Math.PI * v) ** .5));
  skin((u, v) => { const a = 1.57 + (u - .5) * 1.15, y = .75 + v * .95; return [(R + .03) * Math.cos(a), y, (R + .03) * Math.sin(a)]; }, { step: .042, seed: 8, from: [0, 1.2, 0] }, ({ p, n, t, u, v, r }) => { const edge = Math.min(u, 1 - u, v, 1 - v) < .07; dab(label, p, r, edge ? tone('#d4456d') : tone('#fff6e2', '#f6e2bd', noise(p.x * 4 + 5, p.y * 4)), n, t); });
  // A raspberry and two lines of handwriting.
  const onLabel = (x: number, y: number, size: number, c: string) => { const a = 1.57 - x / R; dab(ink, [(R + .05) * Math.cos(a), y, (R + .05) * Math.sin(a)], size, tone(c), [Math.cos(a), 0, Math.sin(a)]); };
  for (let i = 0; i < 26; i++) { const q = .17 * Math.sqrt(i / 26), a = i * 2.4; onLabel(q * Math.cos(a), 1.37 + q * Math.sin(a), .04, i % 3 ? '#d21c4b' : '#f2587e'); }
  for (let i = 0; i < 5; i++) onLabel(.06 * (i - 2), 1.56 + .03 * (i % 2), .035, '#5b9a46');
  for (const [y, w] of [[1.06, .5], [.93, .34]]) for (let i = 0; i < 70; i++) { const x = (i / 69 * 2 - 1) * w; onLabel(x, y + .035 * Math.sin(x * 34) * Math.cos(x * 11), .013, '#7a3148'); }
  return piece('picnic-jar', 'Pot de confiture', .5, [shape('Cœur', 'cylinder', [0, 1.2, 0], [1.3, 1.08, 1.3], '#7c0826', { roughness: .3, waxMetal: -.5 })].map(s => ({ ...s, looseness: .2 })), [jam, label, ink, glass, glint]);
}

export const RAMP: Point3[] = [[.3, 3.25, -2.95], [1.65, 3.25, -4.3], [3.2, 3.08, -4.85], [4.8, 2.82, -4.55], [6.95, 2.3, -2.7], [7.9, 1.7, .25], [7.1, 1.05, 3.5], [5.5, .45, 6.45], [3.9, .06, 7.9]];
/** The towel is a wide walkway whose sides pour down to the table in folds. */
function napkin(b: PyramidBuilder) {
  const cloth = stroke('Lin ivoire', { roughness: .82, waxMetal: -.32, glow: .03, recipe: { secondary: 7, mix: .2, size: .12, value: .04, impasto: .3, seed: 6 } }), seam = stroke('Broderie', { roughness: .6, glow: .08 }), print = stroke('Semis de framboises', { roughness: .7, glow: .05 });
  const path = spline(RAMP), W = 1.16;
  const frame = (t: number) => { const p = path(t), a = path(Math.max(0, t - .004)), c = path(Math.min(1, t + .004)), l = Math.hypot(c[0] - a[0], c[2] - a[2]); return { p, nx: -(c[2] - a[2]) / l, nz: (c[0] - a[0]) / l }; };
  const at = (u: number, v: number): Point3 => {
    const { p: [x, y, z], nx, nz } = frame(v), s = u * 2 - 1, k = Math.abs(s), side = Math.sign(s), long = v * 24, drop = Math.max(.02, y - .01);
    if (k < .5) { const w = k * 2 * W * side; return [x + nx * w, y + .03 + .03 * k ** 2 * Math.sin(long * 1.3) + .05 * smooth(.38, .5, k), z + nz * w]; }
    const d = (k - .5) * 2, fold = Math.sin(long * 2.1 + side) * .2 + .1 * Math.sin(long * 4.7), out = W + .1 * Math.sin(Math.min(1, d * 5) * 1.57) + smooth(.05, .8, d) * (.22 + fold) * Math.min(1, drop) ;
    return [x + nx * out * side, y + .07 - drop * (d < .12 ? d * d * 4 : lerp(.0576, 1, (d - .12) / .88)), z + nz * out * side];
  };
  skin(at, { step: .058, seed: 12, from: (p, u, v) => { const { p: c } = frame(v), k = Math.abs(u * 2 - 1); return k < .5 ? [p.x, c[1] - 3, p.z] : [lerp(p.x, c[0], .9), c[1] - .7, lerp(p.z, c[2], .9)]; } }, ({ p, n, t, u, v, r, rng }) => {
    const k = Math.abs(u * 2 - 1), stripe = k > .36 && k < .4 || k > .43 && k < .445;
    dab(cloth, p, r, stripe ? tone('#cf3a64', '#e26486', rng()) : tone('#fffaee', '#f0d9b8', .1 + .45 * noise(p.x * 2 + 30, p.y * 2, p.z * 2 + 30) + (k > .5 ? .25 : 0)), n, t);
    if (k > .32 && k < .345 && (v * 140) % 1 < .55) dab(seam, [p.x, p.y + .018, p.z], .024, tone('#b3123f'), n, t);
  });
  for (let i = 0; i < 27; i++) {
    const v = .05 + .9 * i / 27, { p: [x, y, z], nx, nz } = frame(v), w = ((i * .618) % 1 - .5) * 1.25;
    for (let k = 0; k < 8; k++) { const a = k * 2.4, q = .075 * Math.sqrt(k); dab(print, [x + nx * w + q * Math.cos(a), y + .048, z + nz * w + q * Math.sin(a)], .06, tone(k === 7 ? '#6ba352' : '#dd4a73'), [0, 1, 0]); }
  }
  const spans = 22, steps = Array.from({ length: spans }, (_, i) => {
    const a = new Vector3(...path(i / spans)), c = new Vector3(...path((i + 1) / spans)), d = c.clone().sub(a), l = d.length(), flat = Math.hypot(d.x, d.z);
    return { ...shape('Appui ' + (i + 1), 'box', a.add(c).multiplyScalar(.5).add(new Vector3(0, -.12, 0)).toArray() as Point3, [l / 2 + .13, .12, W - .08], '#efdcc0'), quaternion: new Quaternion().setFromEuler(new Euler(0, Math.atan2(-d.z, d.x), Math.atan2(d.y, flat), 'YZX')).toArray() };
  });
  return b.group('serviette-entiere', 'Serviette', b.place(piece('picnic-napkin', 'Serviette brodée', 1, [], [cloth, seam, print]), 'serviette', [0, 0, 0]), core(b, 'picnic-napkin-core', 'Appuis de la serviette', steps, [0, 0, 0], 3));
}

function crumbs(target: PaintStroke) {
  const rng = randomSequence(81);
  for (let i = 0; i < 900; i++) { const a = turn * rng(), r = 2.1 * rng() ** .8; dab(target, [7.4 + r * Math.cos(a), .03, -8.9 + r * Math.sin(a) + 1], .02 + .05 * rng() ** 3, tone('#e9b566', '#a8652a', rng()), [rng() - .5, 1, rng() - .5]); }
}

export function table(b: PyramidBuilder) {
  const square = tile(), hem = overhang(), squares: string[] = [], hems: string[] = [];
  for (let i = 0; i < 11; i++) for (let j = 0; j < 12; j++) squares.push(b.place(square, `vichy-${i + 1}-${j + 1}`, [-10 + 2 * i, 0, -11 + 2 * j], 1, { castShadow: false }));
  for (let i = 0; i < 11; i++) { hems.push(b.place(hem, 'retombee-avant-' + (i + 1), [-10 + 2 * i, 0, 12], 1, { castShadow: false })); hems.push(b.place(hem, 'retombee-fond-' + (i + 1), [-10 + 2 * i, 0, -12], 1, { rotationY: Math.PI, castShadow: false })); }
  for (let i = 0; i < 12; i++) { hems.push(b.place(hem, 'retombee-droite-' + (i + 1), [11, 0, -11 + 2 * i], 1, { rotationY: Math.PI / 2, castShadow: false })); hems.push(b.place(hem, 'retombee-gauche-' + (i + 1), [-11, 0, -11 + 2 * i], 1, { rotationY: -Math.PI / 2, castShadow: false })); }
  const wood = { roughness: .75, profile: 7 as const }, top = core(b, 'picnic-table', 'Plateau de table', [shape('Plateau', 'box', [0, -.16, 0], [11.02, .16, 12.02], '#e58ba6'),
    ...[-1, 1].flatMap(x => [-1, 1].map(z => shape(`Pied ${x} ${z}`, 'box', [x * 9.6, -6.6, z * 10.6], [.55, 6.3, .55], '#8a5230', wood)))], [0, 0, 0], 4);
  const loose = stroke('Miettes', { roughness: .9 }); crumbs(loose);
  const cookie = biscuit(), cookies = [b.place(cookie, 'sable-1', [7.5, 0, -9]), b.place(cookie, 'sable-2', [7.7, .35, -8.85], 1, { rotationY: .5 }), b.place(cookie, 'sable-3', [7.4, .7, -9.05], 1, { rotationY: 1.1 }), b.place(cookie, 'sable-4', [9.1, .62, -7.85], .95, { rotationX: 1.12, rotationY: .6 }), b.place(piece('picnic-crumbs', 'Miettes', 1, [], [loose]), 'miettes', [0, 0, 0], 1, { castShadow: false })];
  const silver = b.place(spoon(), 'cuillere', [MIDDLE[0], .1, MIDDLE[2]], 1, { reflections: true, reflectionIntensity: 1 });
  return b.group('table', 'Table', b.group('nappe', 'Nappe', top, bundle(b, 'vichy', 'Carrés de vichy', squares), bundle(b, 'retombees', 'Retombées de nappe', hems)),
    silver, napkin(b), b.group('gourmandises', 'Pot et sablés', b.place(jar(), 'pot', [4.1, 0, -8.7], 1, { reflections: true, reflectionIntensity: .25, rotationY: -.75 }), ...cookies));
}
