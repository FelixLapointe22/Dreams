import { Vector3 } from 'three';
import type { PaintStroke, Point3 } from '../../types.ts';
import { dot, randomSequence, stroke, turn } from '../marks.ts';
import { piece } from '../pyramid/kit.ts';

const smooth = (a: number, b: number, t: number) => { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Interpolate authored stations. The humpback is 6.4 m long, head towards +X. */
function curve(keys: [number, number][]) {
  return (u: number) => {
    let i = 1;
    while (i < keys.length - 1 && u > keys[i][0]) i++;
    const [a, p] = keys[i - 1], [b, q] = keys[i], t = Math.max(0, Math.min(1, (u - a) / (b - a)));
    // Catmull-Rom slopes keep the long back free of visible joints.
    const before = keys[Math.max(0, i - 2)], after = keys[Math.min(keys.length - 1, i + 1)], h = b - a;
    const m = (q - before[1]) / (b - before[0]) * h, n = (after[1] - p) / (after[0] - a) * h;
    return p + t * m + t * t * (3 * (q - p) - 2 * m - n) + t * t * t * (m + n - 2 * (q - p));
  };
}
const top = curve([[0, .02], [.03, .17], [.1, .27], [.2, .4], [.32, .55], [.45, .6], [.58, .53], [.7, .38], [.82, .25], [.92, .18], [1, .13]]);
const belly = curve([[0, -.1], [.03, -.26], [.1, -.47], [.2, -.69], [.32, -.79], [.45, -.7], [.58, -.5], [.7, -.3], [.82, -.16], [.92, -.08], [1, -.05]]);
const half = curve([[0, .03], [.03, .2], [.1, .36], [.2, .5], [.32, .6], [.45, .58], [.58, .44], [.7, .28], [.82, .155], [.92, .1], [1, .07]]);
const LENGTH = 6, NOSE = 2.95;
export const JOINT: Point3 = [NOSE - .7 * LENGTH, .04, 0];
export const SHOULDER: Point3 = [NOSE - .31 * LENGTH, -.3, .5];

/** Angle 0 is the left flank, a quarter turn is the back. Pleats groove the
 * throat, so the low sun draws them as real relief. */
function skin(u: number, a: number): Vector3 {
  const t = top(u), d = belly(u), middle = (t * .42 + d * .58), c = Math.cos(a), s = Math.sin(a);
  let y = middle + (s > 0 ? (t - middle) * s : (middle - d) * s);
  let z = half(u) * Math.sign(c) * Math.abs(c) ** .92;
  const throat = smooth(.03, .09, u) * (1 - smooth(.44, .56, u)) * smooth(.12, .3, -s);
  const pleat = throat * .026 * Math.cos(a * 30);
  y += s * pleat; z += c * pleat;
  // A low dorsal hump two thirds of the way back.
  if (s > 0) y += .17 * Math.exp(-(((u - .645) / .03) ** 2)) * Math.exp(-((z / .07) ** 2)) + .035 * Math.exp(-(((u - .69) / .035) ** 2)) * s;
  return new Vector3(NOSE - u * LENGTH, y, z);
}

const back = ['#0f3f66', '#124a74', '#0c3557', '#175a86'], flank = ['#1d6a95', '#195f8b', '#2478a3'], pale = ['#d8eef0', '#c2e0e6', '#eaf6f2', '#a9d2de'];

const pleats = ['#e2f3f1', '#cfe6ea', '#b0d3dd', '#8dbccc', '#6ba4ba', '#4f8ba6'];

function body(from: number, to: number, origin: Point3): PaintStroke[] {
  const hide = stroke('Peau', { roughness: .4, waxMetal: -.22, glow: .17, recipe: { secondary: 9, mix: .22, size: .16, value: .05, impasto: .12, seed: 31 } });
  const marks = stroke('Mouchetures', { roughness: .5, glow: .3, profile: 1, ruffle: .4 }), rng = randomSequence(2024);
  const step = .0235, e = .004;
  for (let u = from; u < to; u += step / LENGTH) {
    const around = Math.PI * (half(u) + (top(u) - belly(u)) / 2) * 1.05, n = Math.max(10, Math.ceil(around / step)), shift = rng();
    for (let i = 0; i < n; i++) {
      const a = turn * (i + shift) / n, s = Math.sin(a), at = Math.min(to, Math.max(from, u + (rng() - .5) * step / LENGTH));
      const p = skin(at, a), du = skin(Math.min(1, at + e), a).sub(skin(Math.max(0, at - e), a)), da = skin(at, a + .02).sub(skin(at, a - .02));
      const normal = da.cross(du).normalize();
      if (normal.dot(new Vector3(0, s, Math.cos(a))) < 0) normal.negate();
      const throat = smooth(.02, .06, at) * (1 - smooth(.5, .74, at)), edge = -.2 - .17 * Math.sin(at * 9) + .07 * Math.sin(at * 61 + 2);
      const light = throat * smooth(edge + .07, edge - .13, s), groove = smooth(.55, .95, .5 - .5 * Math.cos(a * 30)) * smooth(.3, .6, throat);
      let hex = s > .38 + .1 * Math.sin(at * 23) ? back[i * 7 % 4] : flank[i * 5 % 3];
      if (light > .5 || light > .1 && rng() < light) hex = pleats[Math.round(groove * 5)];
      // A dark, slightly smiling mouth line rises towards the eye.
      const mouth = Math.sin(a) + .05 - .22 * smooth(.02, .2, at) + .3 * smooth(.16, .23, at);
      if (at > .012 && at < .225 && Math.abs(mouth) < .055) hex = '#08243c';
      dot(hide, [p.x - origin[0], p.y - origin[1], p.z - origin[2]], step * 1.28, hex, normal.toArray() as Point3, du.normalize().toArray() as Point3);
      if (rng() < (s > .2 ? .016 : .008)) dot(marks, [p.x - origin[0] + normal.x * .008, p.y - origin[1] + normal.y * .008, p.z - origin[2] + normal.z * .008],
        .01 + .03 * rng() ** 2, s > 0 ? '#3f93b8' : '#bfe2e6', normal.toArray() as Point3, undefined, .8);
    }
  }
  return [hide, marks];
}

/** A flat blade between a leading and a trailing edge, painted on both faces. */
function blade(hide: PaintStroke, rim: PaintStroke, span: number, point: (t: number, c: number) => Vector3, face: Vector3, white: (t: number, c: number) => boolean, chord: number, seed: number) {
  const rng = randomSequence(seed), step = .022;
  for (let t = 0; t <= 1; t += step / span) for (let c = 0; c <= 1; c += step / chord) for (const s of [-1, 1]) {
    const p = point(t, c), thick = .05 * (1 - t * .7) * Math.sin(Math.PI * Math.min(1, .12 + c * .88)) ** .7;
    const n = face.clone().multiplyScalar(s).add(point(t, Math.min(1, c + .02)).sub(point(t, Math.max(0, c - .02))).normalize().multiplyScalar((c - .4) * .7)).normalize();
    p.addScaledVector(face, s * thick);
    const along = point(Math.min(1, t + .02), c).sub(point(Math.max(0, t - .02), c)).normalize();
    dot(white(t, c) || (s < 0 && rng() > .12) ? rim : hide, p.toArray() as Point3, step * 1.35, white(t, c) || s < 0 ? pale[Math.floor(rng() * 4)] : back[Math.floor(rng() * 4)], n.toArray() as Point3, along.toArray() as Point3);
  }
}

const finish = { roughness: .42, waxMetal: -.25, glow: .17 };
const bright = { roughness: .5, waxMetal: -.3, glow: .3 };

export function whaleBody() {
  const strokes = body(0, .715, [0, 0, 0]), knobs = stroke('Tubercules', { ...finish, glow: .22 }), eye = stroke('Œil', { roughness: .08, glow: .12 });
  const shells = stroke('Balanes', { profile: 8, roughness: .8, glow: .3 }), rng = randomSequence(88);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 34; i++) {
      const u = .015 + .19 * (i % 17) / 17, a = i < 17 ? .62 + .2 * Math.sin(i) : 1.2 + .15 * Math.cos(i * 2), p = skin(u, s > 0 ? a : Math.PI - a);
      const n = new Vector3(0, Math.sin(a), s * Math.cos(a)).normalize();
      for (let k = 0; k < 5; k++) dot(knobs, [p.x + .016 * Math.cos(k * 1.26), p.y + .012, p.z + .016 * Math.sin(k * 1.26)], .026, k ? '#1f6a92' : '#4ea0c0', n.toArray() as Point3);
    }
    const a = -.06, p = skin(.222, s > 0 ? a : Math.PI - a), n: Point3 = [.12, .1, s];
    for (let k = 0; k < 90; k++) {
      const q = .128 * Math.sqrt(k / 90), b = k * 2.4;
      dot(eye, [p.x + q * Math.cos(b) * 1.25, p.y + .7 * q * Math.sin(b), p.z + s * (.022 + .02 * (1 - q / .128))], .022, q > .104 ? '#a9dfe6' : q > .066 ? '#2b6f92' : q > .058 ? '#0a2238' : '#05080f', n);
    }
    dot(eye, [p.x + .026, p.y + .026, p.z + s * .056], .019, '#ffffff', n);
    for (let i = 0; i < 44; i++) {
      const u = i % 2 ? .05 + .07 * rng() : .3 + .06 * rng(), b = (i % 2 ? -1.1 : -.5) + .3 * rng(), q = skin(u, s > 0 ? b : Math.PI - b);
      dot(shells, [q.x, q.y, q.z + s * .012], .008 + .009 * rng(), '#b9d2c8', [0, -.3, s]);
    }
  }
  return piece('whale-body', 'Corps de la baleine', 1, [], [...strokes, knobs, eye, shells]);
}

/** The flukes pivot at the last third, where the body already narrows. */
export function whaleTail() {
  const strokes = body(.685, 1, JOINT), hide = stroke('Nageoire caudale', finish), rim = stroke('Dessous clair', bright);
  const root = NOSE - LENGTH - JOINT[0] + .12;
  for (const s of [-1, 1]) blade(hide, rim, 1.15, (t, c) => {
    const sweep = .62 * t ** 1.35, chord = (.62 * (1 - t) ** .75 + .05) * (1 + .035 * Math.sin(t * 34));
    return new Vector3(root - sweep - c * chord + .1 * (1 - t), .05 + .2 * t * t, s * (.02 + 1.12 * t));
  }, new Vector3(0, 1, 0), (t, c) => c > .9 - .05 * Math.sin(t * 40), .5, 5 + s);
  return piece('whale-tail', 'Queue de la baleine', 1, [], [...strokes, hide, rim]);
}

/** Long scalloped pectorals, white on their edge and underside. */
export function whaleFin(s: 1 | -1) {
  const hide = stroke('Nageoire', finish), rim = stroke('Bord blanc', bright), warts = stroke('Nodules', bright);
  const point = (t: number, c: number) => {
    const chord = .46 * (1 - .72 * t ** 1.5) + .035 * Math.sin(t * 27) * (1 - c);
    // The chord tilts, so the broad face turns towards the observers.
    return new Vector3(.2 - .9 * t ** 1.25 - c * chord * .88, -.95 * t - .25 * t * t + c * chord * .42, s * (1.2 * t - .1 * t * t - c * chord * .1));
  };
  blade(hide, rim, 1.95, point, new Vector3(.2, .6, s * .77).normalize(), (t, c) => c < .13 + .05 * Math.sin(t * 50) || t > .93, .42, 40 + s);
  for (let i = 0; i < 9; i++) for (let k = 0; k < 6; k++) {
    const p = point(.1 + i * .1, 0);
    dot(warts, [p.x + .02 * Math.cos(k), p.y + .02 * Math.sin(k), p.z], .034, '#eef8f4', [1, .2, s * .3]);
  }
  return piece(s > 0 ? 'whale-fin-left' : 'whale-fin-right', s > 0 ? 'Pectorale gauche' : 'Pectorale droite', 1, [], [hide, rim, warts]);
}
