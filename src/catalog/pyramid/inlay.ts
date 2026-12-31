import { dot, line, stroke, turn } from '../marks.ts';
import { coral, front, gilt, gold, lapis, right, turquoise } from './kit.ts';
import type { PaintStroke, Point3 } from '../../types.ts';

// A small shared vocabulary for the cartouches, friezes and jewels.
// Each motif is painted in the front plane of its own editable model.
export function path(ink: PaintStroke, z: number, color: string, width: number, ...xy: number[]) {
  for (let i = 2; i < xy.length; i += 2) {
    line(ink, [xy[i - 2], xy[i - 1], z], [xy[i], xy[i + 1], z], width, color, front);
  }
}

export function oval(ink: PaintStroke, [x, y, z]: Point3, rx: number, ry: number, width: number, color: string) {
  const n = Math.ceil(turn * Math.max(rx, ry) / width);
  for (let j = 0; j < n; j++) {
    const a = j * turn / n;
    dot(ink, [x + rx * Math.cos(a), y + ry * Math.sin(a), z], width, color, front, right);
  }
}

export function ankh(ink: PaintStroke, [x, y, z]: Point3, r: number, color = gold) {
  oval(ink, [x, y + .49 * r, z], r * .36, r * .48, r * .129, color);
  path(ink, z, color, r * .136, x, y + r * .03, x, y - r);
  path(ink, z, color, r * .136, x - r * .58, y, x + r * .58, y);
}

export function cartouche(y: number, z: number, r: number) {
  const ink = stroke('Signes du cartouche', { ...gilt, glow: .22 });
  const p = (x: number, v: number) => [x * r, y + v * r, z] as Point3;
  oval(ink, p(0, 3.8), .68 * r, .68 * r, .12 * r, gold);
  dot(ink, p(0, 3.8), .49 * r, coral, front, right);
  for (const k of [-1, 1]) {
    line(ink, p(.82 * k, 2.53), p(.22 * k, 2.53), .1 * r, turquoise, front);
    line(ink, p(.82 * k, -3.69), p(.02 * k, -4.23), .16 * r, turquoise, front);
    line(ink, p(.68 * k, -3.22), p(.02 * k, -3.86), .1 * r, gold, front);
  }
  ankh(ink, p(0, .83), 1.23 * r);
  for (let j = 0; j < 2; j++) {
    const h = -1.04 - j * .61;
    for (let i = 0; i < 4; i++) {
      line(ink, p((i - 2) * .44, h - (i % 2) * .32), p((i - 1) * .44, h - (1 - i % 2) * .32),
        .105 * r, turquoise, front);
    }
  }
  dot(ink, p(0, -2.69), .35 * r, coral, front, right);
  return ink;
}

/** The feathers share a rhythm with the striped headdress inside. */
export function wings(y: number, z: number, r: number) {
  const ink = stroke('Ailes du Soleil', { ...gilt, glow: .24 });
  for (const side of [-1, 1]) {
    const p = (x: number, v: number) => [side * x * r, y + v * r, z] as Point3;
    for (let j = 0; j < 13; j++) {
      const t = j / 12, x = .22 + .64 * t;
      line(ink, p(x, .09 * t), p(x + .04 + .084 * t, -.18 + .155 * t),
        .037 * r, j % 3 === 0 ? gold : j % 3 === 1 ? turquoise : '#2175ab', front, .022 * r);
    }
    line(ink, p(.14, .08), p(.93, .168), .038 * r, gold, front);
    line(ink, p(.16, .025), p(.879, .115), .023 * r, coral, front);
  }
  return ink;
}

export function eye(ink: PaintStroke, [x, y, z]: Point3, r: number, tint = lapis) {
  const contour = (...points: number[]) =>
    path(ink, z, tint, r * .091, ...points.map((v, i) => (i % 2 ? y : x) + v * r));
  contour(-.92, 0, -.47, .24, -.1, .31, .41, .25, 1.08, -.04);
  contour(-.92, 0, -.51, -.17, -.04, -.24, .46, -.16, .79, .02);
  contour(-.98, .31, -.49, .55, -.03, .6, .54, .51, 1.1, .32);
  dot(ink, [x, y + r * .03, z], r * .32, tint, front, right);
  contour(.15, -.22, .06, -.85, -.08, -.27);
  contour(-.39, -.19, -.53, -.57, -.75, -.74, -1, -.63, -.94, -.48);
}
