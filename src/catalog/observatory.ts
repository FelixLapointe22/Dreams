import type { PaintStroke, Point3 } from '../types.ts';
import { dot, line, offset, polar, randomSequence, ring, stroke, turn, up, upright } from './marks.ts';

const gold = '#f9b85d', ice = '#9cfcff', blue = '#329be3';
const diagonal: Point3 = [1, 1, 0];
const inlay = { glow: 0.66, roughness: 0.36 };

export function moonDial(origin: Point3): PaintStroke[] {
  const circles = stroke('moon-dial', inlay);
  const compass = stroke('compass', { ...inlay, profile: 3, anisotropy: 0.32 });
  const chains = stroke('chains', { glow: 0.92 });
  const pendants = stroke('pendants', { profile: 3, glow: 0.92, effect: 5, effectAmount: 0.18 });
  const at = (y: number) => offset(origin, 0, y, 0);
  for (const r of [0.52, 1.32, 1.62, 1.99]) {
    ring(circles, origin, r, 0.018, r < 1.4 ? gold : ice, Math.ceil(r * 322));
  }
  ring(circles, at(-0.5), 2.07, 0.034, gold, 360);
  ring(circles, at(-0.94), 1.64, 0.024, ice, 312);
  ring(circles, at(-1.25), 0.938, 0.022, gold, 250);
  ring(circles, at(-1.42), 0.534, 0.026, gold, 128);

  for (let i = 0; i < 96; i++) {
    const a = i * turn / 96;
    const x = Math.cos(a), z = Math.sin(a);
    dot(compass, polar(origin, 1.815, a), i % 4 ? 0.055 : 0.129, gold, up, [-z, 0, x]);
    if (i % 4 !== 0) continue;
    const long = i % 12 === 0;
    const r = long ? 0.83 : 1.24;
    const p = polar(origin, r, a);
    line(circles, polar(origin, 1.56, a - 0.13), p, 0.015, gold, up);
    line(circles, polar(origin, 1.56, a + 0.13), p, 0.015, gold, up);
    dot(circles, p, long ? 0.067 : 0.032, ice, up);
    const normal: Point3 = [x, 0, z];
    const tilt: Point3 = [z, 1, -x];
    const edge = polar(origin, 2.206, a, -0.092);
    for (let j = 0; j < 18; j++) {
      const t = j / 18;
      const bend = 0.18 * Math.sin(Math.PI * t);
      dot(chains, polar(origin, 2.182, a + t * turn / 24, -0.08 - bend), 0.018, gold, normal);
    }
    const length = long ? 15 : 7 + i % 3;
    for (let k = 0; k < length; k++) {
      dot(chains, offset(edge, 0, -0.061 * k, 0), k === 0 ? 0.046 : 0.02, k % 3 ? gold : ice, normal);
    }
    const gem = offset(edge, 0, -0.061 * length, 0);
    dot(pendants, gem, long ? 0.098 : 0.056, gold, normal, tilt);
    dot(pendants, polar(gem, 0.014, a), long ? 0.07 : 0.033, long ? ice : blue, normal, tilt);
    if (long) dot(chains, offset(gem, 0, -0.19, 0), 0.041, ice);
  }
  return [circles, compass, chains, pendants];
}

export function astrolabe(origin: Point3, yaw: number): PaintStroke[] {
  const rim = stroke('brass-rings', inlay);
  const rays = stroke('meridians', { profile: 3, anisotropy: 0.24, glow: 0.83 });
  const sun = stroke('crown', { profile: 2, anisotropy: 0.63, glow: 0.69 });
  const stars = stroke('starlight', { profile: 3, glow: 1.13, effect: 5, effectAmount: 0.37 });
  const threads = stroke('constellations', { glow: 0.49 });
  const { point, tangent, normal } = upright(origin, yaw);
  const around = (a: number, r: number, depth = 0) => point(Math.cos(a) * r, Math.sin(a) * r, depth);
  for (let i = 0; i < 420; i++) {
    const a = turn * i / 420;
    for (const side of [-1, 1]) {
      dot(rim, around(a, 1.19, side * 0.329), 0.021, ice, normal);
      dot(rim, around(a, 1.464, side * 0.196), 0.024, gold, normal);
    }
    if (i % 5 !== 0) continue;
    const touch: Point3 = [tangent[0] * Math.sin(a), -Math.cos(a), tangent[2] * Math.sin(a)];
    dot(rays, around(a, 1.321, 0.308), i % 15 ? 0.044 : 0.094, gold, normal, touch);
    if (i > 210) continue;
    const size = i % 15 ? 0.094 : 0.186 + 0.075 * Math.sin(a);
    dot(sun, around(a, 1.505 + size, 0.038), size * 0.675, i % 15 ? gold : '#ffc475', normal, touch);
    if (i % 15 === 0) {
      dot(stars, around(a, 1.603 + size * 2, 0.038), 0.047, ice, normal, diagonal);
    }
  }
  // The constellation is built in depth behind the instrument, with a pendant star in the crescent.
  const random = randomSequence(75);
  for (const side of [-1, 1]) {
    let previous = point(side * 1.68, 0.58, -0.7);
    for (let i = 0; i < 6; i++) {
      const p = point(side * (1.84 + i * 0.24), 0.22 + random() * 1.19, -0.97 + random() * 0.7);
      line(threads, previous, p, 0.009, '#7796d5', normal);
      dot(stars, p, i % 3 ? 0.032 : 0.065, i % 3 ? ice : gold, normal, diagonal);
      previous = p;
    }
    for (let j = 0; j < 48; j++) {
      const p = point(side * (0.4 + random() * 2.75), random() * 2.44 - 0.63, -random() * 1.66);
      dot(rim, p, 0.009 + 0.015 * random(), j % 3 ? ice : gold, normal);
    }
  }
  const star = point(0.23, 0.63, 0.17);
  dot(stars, star, 0.084, ice, normal, diagonal);
  dot(rays, star, 0.169, '#ffffc2', normal, tangent);
  dot(rays, star, 0.13, '#ffffc2', normal, up);
  line(threads, point(-0.08, 0.94, 0.12), point(-0.08, 1.19, 0.12), 0.016, gold, normal);
  return [rim, rays, sun, stars, threads];
}

/** Use the same inclined frame for the latitude stripes and the open rings around each sphere. */
export function orbit(center: Point3, yaw: number, kind: 'jade' | 'coral'): PaintStroke[] {
  const jade = kind === 'jade';
  const angle = jade ? 0.38 : -0.37, c = Math.cos(angle), s = Math.sin(angle);
  const { point, tangent } = upright(center, yaw);
  const axis: Point3 = [-tangent[0] * s, c, -tangent[2] * s];
  const dust = stroke(kind + '-bands', { glow: 0.34, roughness: 0.33 });
  const rings = stroke(kind + '-rings', { glow: 0.87, roughness: 0.14 });
  const moons = stroke(kind + '-satellites', { glow: 0.82, effect: 5, effectAmount: 0.26 });
  const palette = jade ? ['#007f9b', '#4ce8de', '#b8fff6'] : ['#ab2852', '#ff9059', '#ffd887'];
  const at = (a: number, r: number, h = 0) => {
    const u = Math.cos(a) * r;
    return point(u * c - h * s, u * s + h * c, Math.sin(a) * r);
  };
  for (let i = 0; i < 180; i++) {
    const a = turn * i / 180;
    dot(rings, at(a, 0.588), 0.028, jade ? gold : ice, axis);
    dot(rings, at(a, 0.702), 0.015, gold, axis);
    if (i % 3 !== 0) continue;
    for (const [k, height] of [-0.238, -0.162, 0.101, 0.245, 0.282].entries()) {
      const h = height + Math.sin(a * 4 + k) * 0.012;
      const p = at(a, Math.sqrt(0.46 ** 2 - h ** 2), h);
      const n: Point3 = [p[0] - center[0], p[1] - center[1], p[2] - center[2]];
      dot(dust, p, k % 2 ? 0.034 : 0.053, palette[k % 3], n, axis, k % 2 ? 0.73 : 0.45);
    }
  }
  for (const a of [0.73, 2.91, 4.38]) {
    dot(moons, at(a, 0.706), 0.079, palette[2]);
    dot(moons, at(a + 0.18, 0.716), 0.029, gold);
  }
  return [dust, rings, moons];
}

export function spires(bases: Point3[]): PaintStroke[] {
  const bands = stroke('armillary-columns', inlay);
  const glow = stroke('spire-halos', { glow: 1.15, effect: 4, effectAmount: 0.55 });
  for (const p of bases) {
    for (const y of [0.46, 1.24, 1.44]) ring(bands, offset(p, 0, y, 0), 0.296, 0.026, gold, 65);
    for (let i = 0; i < 8; i++) {
      const a = turn * i / 8;
      const start = polar(p, 0.258, a, 0.51);
      line(bands, start, offset(start, 0, 0.68, 0), 0.015, i % 2 ? gold : ice, [Math.cos(a), 0, Math.sin(a)]);
      for (let j = 0; j < 4; j++) dot(glow, polar(p, 0.18, a + j, 1.56 + j * 0.084), 0.025, ice);
    }
  }
  return [bands, glow];
}
