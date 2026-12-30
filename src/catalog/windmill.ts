import type { PaintStroke, Point3 } from '../types.ts';
import { dot, line, offset, polar, randomSequence, ring, stroke, turn, upright } from './marks.ts';
import { scenePrimitive } from './primitives.ts';

const site: Point3 = [-2, 0.47, 0.54];
const heading = 0.52;
const { point, normal, tangent } = upright(site, heading);
const timber = '#54283b';
const brass = '#ffb84a';

export const mill = [
  scenePrimitive('mill-foot', 'cylinder', 'add', point(0, 0.08), [0.73, 0.16, 0.73],
    [0.073, 0.05, 0.12], { blend: 0.045, profile: 1 }),
  scenePrimitive('mill-stucco', 'cylinder', 'add', point(0, 0.71), [0.63, 0.71, 0.63],
    [0.96, 0.69, 0.36], { blend: 0.056 }),
  scenePrimitive('mill-loft', 'cylinder', 'add', point(0, 1.43), [0.55, 0.28, 0.55],
    [0.93, 0.58, 0.26], { blend: 0.08 }),
  scenePrimitive('mill-eaves', 'cylinder', 'add', point(0, 1.65), [0.78, 0.079, 0.78],
    [0.037, 0.053, 0.13], { blend: 0.041 }),
  scenePrimitive('mill-cap', 'sphere', 'add', point(0, 1.71), [0.5, 0.48, 0.5],
    [0.031, 0.051, 0.15], { blend: 0.06, roughness: 0.32 }),
];

function sails(): PaintStroke[] {
  const frame = stroke('spars', { profile: 1, roughness: 0.6 });
  const cloth = stroke('sails', { profile: 3, anisotropy: 1.03, roughness: 0.71 });
  const axle = stroke('axle', { glow: 0.22, roughness: 0.4 });
  const hub = (depth: number) => point(0, 1.48, depth);
  line(frame, hub(0.4), hub(0.83), 0.118, timber);
  for (let blade = 0; blade < 4; blade++) {
    const a = 0.52 + blade * turn / 4, x = Math.cos(a), y = Math.sin(a);
    const along: Point3 = [x * tangent[0], y, x * tangent[2]];
    const onSail = (r: number, w: number, z = 0.79) => point(x * r - y * w, 1.48 + y * r + x * w, z);
    // Each canvas hangs from a radial beam, with a bound edge and a contrasting stripe.
    for (let i = 0; i < 19; i++) {
      const r = 0.365 + i * 0.046;
      const width = 0.146 + i * 0.006;
      for (let j = 0; j <= 5; j++) {
        const v = j / 5;
        const color = i >= 16 || i === 13 ? '#da3e2b' : (i + blade) % 4 ? '#ffefb6' : '#ffdf95';
        dot(cloth, onSail(r, -width * v, 0.78 + 0.036 * Math.sin(v * Math.PI)), 0.035, color, normal, along);
      }
    }
    line(frame, onSail(0, 0, 0.85), onSail(1.26, 0, 0.85), 0.041, timber, normal, 0.027);
    line(frame, onSail(0.33, -0.16, 0.81), onSail(1.23, -0.27, 0.81), 0.016, '#a0522b', normal);
    for (const r of [0.36, 0.6, 0.84, 1.22]) {
      line(frame, onSail(r, 0.022, 0.83), onSail(r, -0.134 - r * 0.126, 0.83), 0.016, '#88452c', normal);
    }
    dot(axle, onSail(1.23, 0, 0.876), 0.039, brass, normal);
  }
  dot(axle, hub(0.91), 0.202, '#3e273c', normal);
  dot(axle, hub(0.928), 0.152, brass, normal);
  dot(axle, hub(0.949), 0.09, '#ffe679', normal);
  dot(axle, hub(0.96), 0.049, '#594373', normal);
  return [frame, cloth, axle];
}

export function millDetails(): PaintStroke[] {
  const beams = stroke('timbers', { profile: 1, roughness: 0.68 });
  const tiles = stroke('slates', { profile: 1, roughness: 0.32, ruffle: 0.12 });
  const windows = stroke('lamplight', { profile: 3, glow: 0.68 });
  const random = randomSequence(518);
  for (const y of [0.24, 1.03, 1.28, 1.6]) {
    ring(beams, point(0, y), y > 1.5 ? 0.64 : 0.543, 0.049, timber, 96);
    ring(beams, point(0, y + 0.042), y > 1.5 ? 0.65 : 0.546, 0.022, brass, 128);
  }
  for (let i = 0; i < 8; i++) {
    const an = heading + turn * i / 8;
    const wall = upright(site, an);
    const post = upright(site, an + turn / 16);
    line(beams, post.point(0, 0.24, 0.53), post.point(0, 1.25, 0.53), 0.03, '#8e412c', post.normal);
    const door = i === 0;
    const height = door ? 0.56 : 0.72;
    const depth = 0.56;
    const pane = (x: number, y: number, d = 0) => wall.point(x, height + y, depth + d);
    line(beams, pane(0, door ? -0.35 : -0.058), pane(0, 0.074), door ? 0.164 : 0.123, timber, wall.normal);
    if (door) {
      line(beams, pane(0, -0.313, 0.025), pane(0, 0.064, 0.025), 0.127, '#346071', wall.normal);
      dot(windows, pane(0.062, -0.16, 0.05), 0.028, brass);
    }
    for (const u of [-0.042, 0.042]) {
      for (const v of [-0.046, 0.046]) {
        dot(windows, pane(u, v + 0.02, 0.053), 0.035, '#ffe286', wall.normal, wall.tangent);
      }
    }
    line(beams, pane(-0.139, -0.113), pane(0.139, -0.113), 0.026, '#54223c', wall.normal);
  }
  for (let row = 0; row < 10; row++) {
    const radius = 0.62 - row * 0.058;
    const n = Math.ceil(62 * radius);
    for (let j = 0; j < n; j++) {
      const a = (j + row * 0.5) / n * turn;
      const pos = polar(site, radius, a, 1.711 + row * 0.062);
      const tint = ['#21396b', '#216087', '#303e6c', '#2c82a0'][Math.floor(random() * 4)];
      dot(tiles, pos, 0.088, tint, [Math.cos(a), 0.88, Math.sin(a)], [-Math.sin(a), 0, Math.cos(a)]);
    }
  }
  line(beams, point(0, 2.25), point(0, 2.68), 0.035, timber, normal);
  dot(beams, point(0, 2.32), 0.098, brass);
  dot(beams, point(0, 2.68), 0.054, brass);
  return [beams, tiles, windows, ...sails()];
}

export function festival(): PaintStroke[] {
  const rope = stroke('rigging', { roughness: 0.88 });
  const flags = stroke('pennants', { profile: 3, effect: 1, effectAmount: 0.62 });
  const wheat = stroke('wheat', { profile: 2, anisotropy: 0.31, ruffle: 0.28, effect: 1, effectAmount: 0.74 });
  const seed = randomSequence(851);
  const colors = ['#e83431', '#ffcc60', '#23989c', '#ffe3b0'];
  for (let i = 0; i <= 23; i++) {
    const t = i / 23;
    const p = point(t * 0.78, 2.63 + 0.058 * Math.sin(7 * t), 0.09 * Math.sin(5 * t));
    line(flags, p, offset(p, 0, -0.17 * (1 - t), 0), 0.024, i < 4 ? brass : '#ec402b', normal);
  }
  const start: Point3 = [-2.39, 0.49, 1.09];
  const end: Point3 = [-0.64, 0.49, 1.47];
  const cord = (t: number) => offset(start, t * (end[0] - start[0]), 0.49 - 0.19 * Math.sin(Math.PI * t), t * (end[2] - start[2]));
  for (const foot of [start, end]) {
    line(rope, foot, offset(foot, 0, 0.55, 0), 0.036, timber);
    dot(rope, offset(foot, 0, 0.56, 0), 0.05, brass);
  }
  for (let i = 0; i <= 104; i++) dot(rope, cord(i / 104), 0.016, timber);
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 7; j++) {
      const p = cord((i + 0.5) / 8 + (j - 3) * 0.014);
      line(flags, p, offset(p, 0, -(4 - Math.abs(j - 3)) * 0.041, 0), 0.018, colors[i % 4], [0, 0, 1]);
    }
  }
  for (let i = 0; i < 115; i++) {
    const a = seed() * turn;
    const p = polar(site, 0.63 + seed() * 0.19, a);
    const h = 0.07 + seed() * 0.14;
    dot(wheat, offset(p, 0, h, 0), h * 0.66, i % 4 ? '#e59927' : '#ffe389', [0.5, 0.29, 1]);
    dot(wheat, offset(p, -0.03, h * 2.03, 0), 0.056, '#ffd55c');
  }
  return [rope, flags, wheat];
}
