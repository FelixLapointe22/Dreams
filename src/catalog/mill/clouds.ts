import { Vector3 } from 'three';
import type { Point3 } from '../../types.ts';
import { randomSequence, stroke, turn } from '../marks.ts';
import { piece, type PyramidBuilder } from '../pyramid/kit.ts';
import { clamp, dab, lerp, noise, smooth, tone } from './kit.ts';

const GOLDEN = 2.399963;
const vapour = { roughness: 1, waxMetal: -.5, glow: .05 };
/** Milky tops, peach flanks and violet hollows, as in the first sun of the day. */
const pigment = (light: number, warm: number): Point3 => light > .5
  ? tone(warm > .5 ? '#f7c3ae' : '#e3c3dc', '#fff4e6', (light - .5) * 2) : tone('#5f7cc4', warm > .5 ? '#f7c3ae' : '#e3c3dc', light * 2);

interface Puff { c: Vector3; r: number }
/** Spheres bud from spheres. Only their common skin is painted, which keeps
 * the cauliflower relief without spending a single dab inside. */
function cumulus(id: string, name: string, seed: number, width: number, height: number, lobes: number) {
  const rng = randomSequence(seed), puffs: Puff[] = [], bud = (from: Puff, count: number, ratio: number, depth: number) => {
    for (let i = 0; i < count; i++) {
      const h = 1 - 1.15 * (i + rng()) / count, a = i * GOLDEN + rng() * .8, s = Math.sqrt(Math.max(0, 1 - h * h)), r = from.r * ratio * (.75 + .5 * rng());
      const p = { c: new Vector3(s * Math.cos(a), h, s * Math.sin(a)).multiplyScalar(from.r * .86).add(from.c), r };
      if (p.c.y < -.15) continue;
      puffs.push(p);
      if (depth) bud(p, r > .55 ? 8 : 5, .44, r > 1.1 ? depth : depth - 1);
    }
  };
  for (let i = 0; i < lobes; i++) {
    const t = lobes > 1 ? i / (lobes - 1) * 2 - 1 : 0, r = height * (.34 + .3 * (1 - t * t)) * (.8 + .35 * rng()), root = { c: new Vector3(t * width * .5, r * .42 + height * .3 * (1 - t * t) * rng(), (rng() - .5) * width * .34), r };
    puffs.push(root);
    bud(root, 11, .48, 1);
  }
  const body = stroke('Volutes', { ...vapour, profile: 1, recipe: { secondary: 0, mix: .55, size: .25, value: .03, impasto: .12, seed } }), veil = stroke('Franges', { ...vapour, glow: .09 });
  const n = new Vector3(), p = new Vector3();
  for (const { c, r } of puffs) {
    const step = lerp(.085, .2, clamp(r / 1.6)), count = Math.ceil(12.6 * r * r / (step * step)), near = puffs.filter(o => o.c.distanceTo(c) < o.r + r && !(o.c === c));
    for (let i = 0; i < count; i++) {
      const h = 1 - 2 * (i + .5) / count, s = Math.sqrt(1 - h * h), a = i * GOLDEN;
      p.copy(n.set(s * Math.cos(a), h, s * Math.sin(a))).multiplyScalar(r * (.95 + .2 * (noise(c.x * 5 + n.x * 2.6 + 30, c.y * 5 + n.y * 2.6 + 30, n.z * 2.6 + 30) - .5) + .07 * (noise(n.x * 7 + 30, n.y * 7 + 30, n.z * 7 + c.x + 30) - .5))).add(c);
      let crease = 1;
      for (const o of near) { crease = Math.min(crease, (p.distanceTo(o.c) - o.r * .97) / (r * .5)); if (crease < 0) break; }
      if (crease < 0 || p.y < -.25) continue;
      const light = clamp(.08 + .36 * p.y / height + .22 * n.y + .36 * smooth(0, .8, crease) + .16 * (noise(p.x * .9 + 20, p.y * .9, p.z * .9 + 20) - .5)), warm = noise(p.x * .35 + 9, p.y * .5, p.z * .35 + 9);
      // Softer normals keep the whole cloud lit as one volume.
      const soft = n.clone().multiplyScalar(.75).add(new Vector3(0, .22, 0)), t: Point3 = [n.z + .3, .35 * (rng() - .5), -n.x];
      dab(body, p, step * 1.75, pigment(light, warm), soft, t);
      if (i % 9 === 0) dab(veil, p.clone().addScaledVector(n, step * .8), step * 3.4, pigment(Math.min(1, light + .12), warm), soft, t, .2);
    }
  }
  return piece('mill-' + id, name, 1, [], [body, veil]);
}

const SEA = { x: 46, near: 33, far: -60 };
const cell = (x: number, z: number, k: number) => { const s = Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
/** Rounded heads on a jittered grid. */
function billow(x: number, z: number, size: number, k: number) {
  const u = x / size, v = z / size, a = Math.floor(u), b = Math.floor(v);
  let top = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const r = .62 + .5 * cell(a + i, b + j, k), d = Math.hypot(a + i + .2 + .6 * cell(a + i, b + j, k + 1) - u, b + j + .2 + .6 * cell(a + i, b + j, k + 2) - v) / r;
    if (d < 1) top = Math.max(top, Math.sqrt(1 - d * d) * r);
  }
  return top;
}
export const LEVEL = -11.4;
const sea = (x: number, z: number) => 1.9 * billow(x, z, 6.5, 3) + .85 * billow(x + 40, z, 2.6, 11) + .32 * billow(x, z + 70, 1.05, 23) + 2.4 * noise(x * .07 + 40, z * .07 + 40) + 2.2 * smooth(24, 46, Math.hypot(x, (z + 13) * .9));

/** An ocean of vapour, denser near the islands than at the horizon. */
function ocean() {
  const swell = stroke('Mer de nuages', { ...vapour, profile: 1, recipe: { secondary: 0, mix: .6, size: .25, value: .03, impasto: .1, seed: 4 } }), veil = stroke('Brume des crêtes', { ...vapour, glow: .09 }), rng = randomSequence(77);
  const n = new Vector3();
  for (let z = SEA.near; z > SEA.far;) {
    const far = smooth(4, 42, Math.abs(z + 8)), step = lerp(.36, .62, far);
    for (let x = -SEA.x; x < SEA.x; x += step * (1 + .7 * smooth(18, 46, Math.abs(x)))) {
      const px = x + step * .7 * (rng() - .5), pz = z + step * .7 * (rng() - .5), y = sea(px, pz), e = .22;
      n.set(sea(px - e, pz) - sea(px + e, pz), 2 * e, sea(px, pz - e) - sea(px, pz + e)).normalize();
      const around = (sea(px + 1.3, pz) + sea(px - 1.3, pz) + sea(px, pz + 1.3) + sea(px, pz - 1.3)) / 4, light = clamp(.46 + .62 * (y - around) + .17 * (n.y - .5) + .05 * (y - 4)), warm = noise(px * .12 + 30, pz * .12 + 30);
      n.y += .35;
      const size = step * 1.75 * (1 + .55 * smooth(18, 46, Math.abs(x)));
      dab(swell, [px, LEVEL + y, pz], size, pigment(light, warm), n, [1, 0, .2 * (rng() - .5)]);
      if (rng() < .1) dab(veil, [px, LEVEL + y + .25, pz], size * 2.4, pigment(Math.min(1, light + .15), warm), [n.x, n.y + .6, n.z], [1, 0, 0], .2);
    }
    z -= step * .9;
  }
  return piece('mill-sea', 'Mer de nuages', 1, [], [swell, veil]);
}

/** Torn shreds on a wide ring. One slow spin makes them cross the scene. */
function shreds(seed: number, count: number, inner: number, outer: number) {
  const wisps = stroke('Lambeaux', { ...vapour, profile: 4, glow: .28, waxMetal: -.8 }), soft = stroke('Voile', { ...vapour, glow: .28 }), rng = randomSequence(seed);
  for (let i = 0; i < count; i++) {
    const a = turn * (i + rng()) / count, R = lerp(inner, outer, rng()), y = 1.4 * (rng() - .5), long = 1.5 + 2.2 * rng();
    for (let k = 0; k < 130; k++) {
      const t = (rng() + rng() - 1), w = (1 - t * t) * .5, b = a + t * long / R, r = R + w * 1.5 * (rng() - .5), q = .12 + .2 * rng() * (1 - .5 * Math.abs(t)), s = k % 2 ? 1 : -1;
      dab(k % 3 ? soft : wisps, [r * Math.cos(b), y + w * (rng() - .35) + .14 * Math.sin(t * 5 + i), r * Math.sin(b)], q * (k % 3 ? 1.6 : 1), tone('#e6c4d6', '#fff6ec', .3 + .7 * rng()), [s * Math.cos(b), .5, s * Math.sin(b)], undefined, .12 + .2 * rng());
    }
  }
  return piece('mill-shreds-' + seed, 'Lambeaux de brume', 1, [], [wisps, soft]);
}

export function clouds(b: PyramidBuilder) {
  const shade = { castShadow: false }, models = [cumulus('cumulus', 'Cumulus', 5, 7.5, 3.4, 5), cumulus('tower', 'Nuage bourgeonnant', 18, 5.2, 6.2, 4), cumulus('bank', 'Banc de nuages', 31, 11, 2.5, 7), cumulus('tuft', 'Petit nuage', 44, 2.9, 1.4, 3)];
  const place = (list: readonly (readonly [number, number, number, number, number, number])[], key: string) => list.map(([m, x, y, z, s, yaw], i) => b.place(models[m], `${key}-${i + 1}`, [x, y, z], s, { ...shade, rotationY: yaw }));
  const towers = place([
    [1, -27, -8.5, -40, 2.5, .2], [1, 25, -8.5, -47, 3, 1.9], [1, -40, -9, -20, 2.5, 2.4], [1, 41, -9, -22, 2.4, .9], [0, -12, -8.5, -52, 2.6, .1], [0, 9, -8.6, -56, 2.5, .3],
    [2, -33, -8.2, 3, 2.1, 1.3], [2, 36, -8.2, 2, 2.1, 1.7], [0, -24, -9, 25, 2, .7], [0, 27, -9, 24, 2, 2.3], [2, 3, -9.2, 31, 2.1, 0],
  ], 'colosse');
  const near = place([
    [0, -11.5, -8.7, -8, 1.05, .6], [2, 7.2, -9, -7.5, .8, .4], [0, 21, -8.8, -8, 1.15, 2.1], [0, -12.5, -8.8, 10, 1.1, 2.6], [2, 5.5, -9.3, 14, .85, .2], [0, 22, -8.8, 10, 1.1, .2], [1, -15.5, -8.8, -22, 1.15, .7], [1, 23.5, -8.8, -23, 1.2, 2.2],
    [3, -5.8, -6.4, 1.2, 1.1, .2], [3, 6.3, -5.8, -2.6, 1, 1.9], [3, 18.5, -4.6, -1.5, 1.2, 2.7], [3, -10.5, -3.6, -2.5, 1.1, 1],
  ], 'nuage');
  const high = place([[2, -24, 13.5, -49, 1.35, .15], [0, 21, 16, -50, 1.1, -.2], [3, 2.5, 18.5, -46, 1.9, .2], [3, -35, 9.5, -33, 1.9, .9], [3, 35, 9, -36, 2.1, -.7], [2, 31, 12, 13, 1.1, 1.6], [2, -31, 11, 15, 1.1, 1.5]], 'altitude');
  const drift = [b.place(shreds(61, 30, 11, 21), 'brume-basse', [4, -4.6, -7], 1, shade), b.place(shreds(83, 20, 20, 33), 'brume-haute', [4, -7.4, -10], 1.1, shade)];
  return b.group('nuages', 'Nuages', b.place(ocean(), 'mer-de-nuages', [0, 0, 0], 1, shade), b.group('colosses', 'Grands cumulus', ...towers), b.group('nuages-proches', 'Nuages entre les îles', ...near), b.group('nuages-hauts', 'Nuages d’altitude', ...high), b.group('brumes', 'Brumes en mouvement', ...drift));
}
