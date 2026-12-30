import type { PaintStroke, Point3 } from '../types.ts';
import { dot, line, offset, polar, randomSequence, ring, stroke, turn, up } from './marks.ts';

// All coordinates below are local to the object. Keep the middle of each landing pad clear.
export function padGarden(): PaintStroke[] {
  const random = randomSequence(22);
  const clover = stroke('clover', { profile: 4, ruffle: 0.18, effect: 1, effectAmount: 0.24 });
  const grass = stroke('grass', { profile: 2, anisotropy: 0.38, effect: 1, effectAmount: 0.53 });
  const buds = stroke('buttercups', { glow: 0.45 });
  const stone: Point3 = [0, 0.17, 0];
  // Follow the bulge of the moss, then tuck the ends against the narrower stone below.
  const edge = [0.782, 0.819, 0.815, 0.775, 0.732, 0.733, 0.708, 0.614];
  for (let i = 0; i < 25; i++) {
    const a = (i + 0.6 * random()) * turn / 25;
    const x = Math.cos(a), z = Math.sin(a);
    const p = polar(stone, 0.465 + random() * 0.095, a);
    dot(clover, p, 0.078 + 0.063 * random(), i % 2 ? '#3f8e45' : '#85bb38', up);
    for (let k = 0; k < 3; k++) {
      const q = polar(p, 0.055 * k, a + 1.57, random() * 0.048 + 0.026);
      dot(grass, q, 0.043, k === 1 ? '#b3e86b' : '#489146', [x, -0.32, z], [z, 0, -x]);
      if (k === 1 && i % 3 !== 2) dot(buds, offset(q, 0, 0.07, 0), 0.033, i % 2 ? '#fff7b7' : '#ffc039');
    }
    if (i % 2 === 0) continue;
    const count = 3 + Math.floor(random() * (edge.length - 2));
    for (let j = 0; j < count; j++) {
      const q = polar(stone, edge[j], a + (j % 2 ? 0.05 : -0.04), -0.055 * j - 0.04);
      dot(clover, q, 0.086 - j * 0.006, j % 3 ? '#349144' : '#9acc40', [x, 0.29, z]);
    }
  }
  return [clover, grass, buds];
}

export function beacon(): PaintStroke[] {
  const fittings = stroke('brass', { glow: 0.27, roughness: 0.29 });
  const gems = stroke('shards', { profile: 3, glow: 0.73, effect: 5, effectAmount: 0.32 });
  const sparks = stroke('sparks', { glow: 1.25, effect: 4, effectAmount: 0.49 });
  ring(fittings, [0, 0.233, 0], 0.238, 0.034, '#fdbf47', 48);
  ring(fittings, [0, 0.075, 0], 0.254, 0.022, '#ffdb86', 64);
  for (let i = 0; i < 6; i++) {
    const a = turn * i / 6;
    const h = i % 2 ? 0.56 : 0.43;
    const base = polar([0, 0.245, 0], 0.15, a);
    const tip = polar([0, h, 0], 0.256, a);
    line(gems, base, tip, 0.06, i % 2 ? '#4ad2ec' : '#277fe0', undefined, 0.023);
    dot(fittings, polar([0, 0.159, 0], 0.247, a), 0.05, '#ffdf74');
    for (let k = 0; k < 5; k++) {
      dot(sparks, polar([0, 0.41 + k * 0.095, 0], 0.27, a + k * 0.24), 0.022, '#cafff6');
    }
  }
  return [fittings, gems, sparks];
}

export function portal(): PaintStroke[] {
  const rim = stroke('inlay', { glow: 0.95 });
  const runes = stroke('sun-rays', { profile: 3, glow: 0.85, anisotropy: 0.45 });
  const crown = stroke('sun-crown', { profile: 3, glow: 0.58, roughness: 0.3 });
  const gem = stroke('keystone', { profile: 3, glow: 0.82, effect: 5, effectAmount: 0.15 });
  const n: Point3 = [0, 0, 1];
  const diagonal: Point3 = [1, 1, 0];
  for (let i = 0; i < 220; i++) {
    const a = (i / 219 * 1.14 - 0.07) * Math.PI;
    const x = Math.cos(a), y = Math.sin(a);
    const at = (r: number, depth: number): Point3 => [r * x, 0.95 + r * y, depth];
    dot(rim, at(0.656, 0.313), 0.028, '#ffdc66', n);
    dot(rim, at(0.85, 0.272), 0.019, '#ffdc66', n);
    if (i % 6 === 0) dot(runes, at(0.76, 0.323), i % 18 ? 0.033 : 0.068, '#ffdc66', n, [y, -x, 0]);
  }
  for (let i = -5; i <= 5; i++) {
    const a = Math.PI / 2 + 0.125 * i;
    const r = (i % 2 ? 1.04 : 1.12) - Math.abs(i) * 0.015;
    const at = (radius: number): Point3 => [Math.cos(a) * radius, 0.95 + Math.sin(a) * radius, 0];
    line(crown, at(0.904), at(r), 0.036, '#edac31', n, 0.015);
  }
  for (const side of [-1, 1]) {
    dot(crown, [0, 1.831, side * 0.272], 0.148, '#ffe48a', n, diagonal);
    dot(crown, [0, 1.831, side * 0.292], 0.114, '#402555', n, diagonal);
    dot(gem, [0, 1.831, side * 0.304], 0.073, '#69ffed', n, diagonal);
  }
  return [rim, runes, crown, gem];
}

export function pillarTrim(): PaintStroke[] {
  const trim = stroke('gilt-bands', { glow: 0.82, roughness: 0.35 });
  const lock = stroke('pillar-medallion', { profile: 3, glow: 0.86 });
  for (const y of [0.354, 1.206]) ring(trim, [0, y, 0], 0.282, 0.028, '#ffca6a', 60);
  for (let i = 0; i < 4; i++) {
    const a = i * turn / 4, x = Math.cos(a), z = Math.sin(a);
    const face: Point3 = [x, 0, z], tilt: Point3 = [z, 1, -x];
    const center: Point3 = [0, 0.77, 0];
    const origin = polar(center, 0.28, a);
    line(trim, offset(origin, 0, -0.37, 0), offset(origin, 0, 0.37, 0), 0.017, '#ffbd50', face);
    dot(lock, origin, 0.143, '#ffdd7a', face, tilt);
    dot(lock, polar(center, 0.296, a), 0.099, '#183765', face, tilt);
    dot(lock, polar(center, 0.307, a), 0.06, '#83f7ff', face, tilt);
  }
  return [trim, lock];
}
