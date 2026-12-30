import type { PaintStroke, Point3 } from '../types.ts';
import { dot, line, offset, polar, randomSequence, ring, stroke, turn, up } from './marks.ts';

export const pool: Point3 = [0.56, -1.53, 2.37];

export function waterfall(): PaintStroke[] {
  const random = randomSequence(498);
  const water = { roughness: 0.13, waxMetal: 0.22, glow: 0.31 };
  const river = stroke('river', { ...water, profile: 1, anisotropy: 1.65 });
  const ripples = stroke('riffles', { ...water, anisotropy: 2.6, effect: 3, effectAmount: 0.58 });
  const veil = stroke('water-curtain', { ...water, profile: 1, anisotropy: 0.42 });
  const current = stroke('preset-waterfall', {
    ...water, profile: 1, anisotropy: 0.15, effect: 3, effectAmount: 0.98, glow: 0.49,
  });
  const spray = stroke('foam', { glow: 0.61, effect: 3, effectAmount: 0.85 });
  const mist = stroke('spray', { glow: 0.7, effect: 4, effectAmount: 0.75 });
  const blues = ['#0f5d9e', '#047eaf', '#118cc0', '#13b2cb', '#37e1df', '#b3ffff'];
  const across: Point3 = [1, 0, -0.16];
  const along: Point3 = [0.19, 0, 1];

  for (let i = 0; i < 22; i++) {
    const t = i / 21;
    const width = 0.28 + t * 0.21 + 0.115 * Math.sin(t * turn);
    const at: Point3 = [0.15 + 0.29 * t, 0.772 - 0.154 * t ** 1.36, 0.21 + t * 1.43];
    for (let j = -6; j <= 6; j++) {
      const p = offset(at, width * j / 6, 0.021 * random(), -0.015 * j);
      dot(river, p, 0.102, blues[1 + Math.floor(3 * random())], up, along);
      if (j % 2 || random() > 0.5) {
        dot(ripples, offset(p, 0, 0.027, 0), random() * 0.061 + 0.018, blues[j % 3 ? 4 : 5], up, along);
      }
    }
  }

  // A continuous body of water under the animated ribbons prevents gaps as each droplet fades.
  for (let lane = -10; lane <= 10; lane++) {
    const u = lane / 10;
    const phase = random() * turn, tint = Math.floor(random() * 3);
    const fall = (t: number): Point3 => [
      0.44 + 0.12 * t + u * (0.48 - 0.09 * Math.sin(Math.PI * t)) + 0.022 * Math.sin(phase + 7 * t),
      0.612 - 2.14 * t ** 1.72,
      1.64 + 0.75 * (1 - (1 - t) ** 2.4) - 0.16 * u + 0.046 * Math.cos(phase + 6 * t),
    ];
    for (let j = 0; j <= 21; j++) {
      const t = (j + random() * 0.62) / 22;
      const normal: Point3 = [0.16, 1 - Math.min(1, t * 2.7), Math.min(1, t * 3)];
      const p = fall(t);
      dot(veil, p, 0.156 + t * 0.122, blues[tint + (t < 0.3 ? 2 : 0)], normal, across, 0.9);
      const white = Math.abs(lane) === 10 || random() > 0.82;
      dot(current, offset(p, 0, 0.028, 0.044), 0.095 + 0.105 * t + 0.068 * random(),
        blues[white ? 5 : 2 + tint], normal, across, white ? 0.84 : 0.95);
    }
    for (let j = 0; j < 8; j++) {
      const t = random(), spread = random() * 0.21;
      const p = fall(t);
      dot(spray, offset(p, u * spread, 0.02, 0.14 + spread), 0.012 + 0.026 * random(), '#d2ffff', [0.16, 0, 1], across);
    }
  }
  for (let i = 0; i < 165; i++) {
    const a = i * 2.39996, r = 0.69 * Math.sqrt(random());
    dot(river, polar(pool, r, a, 0.009 * random()), 0.092, blues[r > 0.5 ? 1 : 3], up);
    const p = polar(pool, r * 0.96, a, 0.1 * random());
    dot(mist, p, i % 3 ? 0.04 + random() * 0.105 : 0.018, '#bfffff', undefined, undefined, i % 3 ? 0.52 : 0.98);
    dot(spray, p, 0.048 + random() * 0.088, i % 3 ? '#96ecff' : '#fffdf4', up);
  }
  ring(ripples, offset(pool, 0, 0.044, 0), 0.58, 0.027, '#b3ffff', 65);
  return [river, ripples, veil, current, spray, mist];
}

/** Paper lanterns hang from individual boughs, clear of the stepping stones. */
export function lanterns(): PaintStroke[] {
  const frame = stroke('lantern-frames', { roughness: 0.45 });
  const silk = stroke('lanterns', { profile: 1, glow: 0.72, effect: 5, effectAmount: 0.36 });
  const glints = stroke('fireflies', { glow: 1.35, effect: 4, effectAmount: 0.42 });
  const random = randomSequence(83);
  for (const center of [[-1.43, 1.45, 0.64], [-0.54, 1.62, 0.65], [0.71, 1.94, 0.14], [0.35, 1.57, -1.03]] as Point3[]) {
    line(frame, offset(center, 0, 0.11, 0), offset(center, 0, 0.82, 0), 0.012, '#74412a');
    for (const sign of [-1, 1]) ring(frame, offset(center, 0, sign * 0.119, 0), 0.064, 0.034, '#653229', 12);
    for (let j = 0; j < 14; j++) {
      const a = j / 14 * turn;
      const n: Point3 = [Math.cos(a), 0.22, Math.sin(a)];
      dot(silk, polar(center, 0.075, a), 0.096, j % 2 ? '#ff7535' : '#ffb532', n);
      dot(silk, polar(center, 0.1, a), 0.058, '#fff299', n);
    }
    line(frame, offset(center, 0, -0.12, 0), offset(center, 0, -0.23, 0), 0.02, '#eb5436');
    for (let j = 0; j < 13; j++) {
      dot(glints, polar(center, 0.63 * random(), turn * random(), random() * 0.7 - 0.65), 0.012 + 0.019 * random(), '#ffdc68');
    }
  }
  return [frame, silk, glints];
}

export function waterLilies(): PaintStroke[] {
  const reeds = stroke('reeds', { profile: 2, anisotropy: 0.24, effect: 1, effectAmount: 0.51 });
  const leaves = stroke('lily-pads', { profile: 4, anisotropy: 1.12, roughness: 0.42 });
  const lotus = stroke('water-lilies', { profile: 1, anisotropy: 0.55, glow: 0.35 });
  const random = randomSequence(75);
  for (const [angle, radius, height] of [[0.51, 0.8, 0.106], [0.28, 0.66, 0.138], [2.94, 0.61, 0.126]]) {
    const p = polar(pool, radius, angle, height);
    for (let i = 0; i < 15; i++) {
      const a = i * 2.39996;
      const x = Math.cos(a), z = Math.sin(a);
      const h = 0.049 + random() * 0.076;
      dot(reeds, polar(p, h * 0.68, a, h * 0.78), h, i % 3 ? '#108273' : '#a5e44c',
        [x, -0.28 - random() * 0.8, z], [z, 0, -x]);
    }
  }
  for (const [angle, r, size] of [[1.14, 0.645, 0.138], [1.51, 0.691, 0.091], [2.66, 0.68, 0.096]]) {
    const p = polar(pool, r, angle, 0.055);
    dot(leaves, p, size * 1.84, '#08754e', up);
    dot(leaves, offset(p, -0.043, 0.02, 0), size * 1.22, '#66c747', up);
    for (let j = 0; j < 12; j++) {
      const a = j * 2.39996;
      const x = Math.cos(a), z = Math.sin(a);
      const tip = polar(p, size * (j < 8 ? 0.58 : 0.25), a, size * (j < 8 ? 0.55 : 0.77));
      dot(lotus, tip, size * 0.67, j < 8 ? '#fc72a3' : '#ffe8df', [x, -0.92, z], [z, 0, -x]);
    }
  }
  return [reeds, leaves, lotus];
}
