import { Vector3 } from 'three';
import type { PaintStroke, Point3 } from '../../types.ts';
import { randomSequence, stroke, turn } from '../marks.ts';
import { piece, shape, type PyramidBuilder } from '../pyramid/kit.ts';
import { TOWER } from './isles.ts';
import { bar, block, clamp, cloth, core, dab, lerp, noise, skin, smooth, tone } from './kit.ts';

const wood = { roughness: .78, recipe: { mix: 0, size: .15, value: .07, impasto: .25, seed: 5 } };
const H = 6.6, R0 = 2.15, R1 = 1.5;
const radius = (y: number) => lerp(R0, R1, y / H) + .12 * smooth(.9, 0, y);
/** Nothing of the wall is painted where the joinery stands. */
const OPENINGS: [number, number, number, number][] = [[Math.PI / 2, .95, .62, 1.0], [Math.PI / 2 - 1.05, 3.1, .3, .45], [Math.PI / 2 + 1.05, 2.5, .3, .45], [.1, 1.7, .3, .45], [Math.PI - .2, 4.3, .28, .4], [Math.PI / 2 - .5, 4.9, .24, .34], [-1.6, 2.2, .3, .45]];
const arch = (x: number, y: number, w: number, h: number) => y > h - w ? Math.hypot(x, y - h + w) - w : Math.max(Math.abs(x) - w, -h - y);

/** Limewash over field stones, worn through in places. */
function walls() {
  const lime = stroke('Chaux', { roughness: .92, waxMetal: -.15, glow: .03, recipe: { secondary: 1, mix: .35, size: .2, value: .04, impasto: .3, seed: 21 } }), stones = stroke('Moellons', { roughness: .85, profile: 1, recipe: { secondary: 0, mix: .3, size: .15, value: .07, impasto: .35, seed: 4 } });
  skin((u, v) => { const a = u * turn, y = v * H, r = radius(y) + .035 * noise(a * 7, y * 2.2, 4); return [r * Math.cos(a), y, r * Math.sin(a)]; }, { step: .056, seed: 11, from: p => [0, p.y, 0] }, ({ p, n, t, r, rng }) => {
    const a = Math.atan2(p.z, p.x), R = Math.hypot(p.x, p.z);
    for (const [b, y, w, h] of OPENINGS) { const d = Math.atan2(Math.sin(a - b), Math.cos(a - b)); if (Math.abs(d) < 1 && arch(d * R, p.y - y, w, h) < -.01) return; }
    const wear = noise(a * 2.6 + 20, p.y * 1.1, 7) * .7 + noise(a * 9 + 20, p.y * 4, 9) * .3, bare = wear > .63 || p.y < .5 + .35 * noise(a * 5, 3);
    if (bare) {
      const row = Math.floor(p.y / .2), c = a * 9 + (row % 2) * .5 + .3 * noise(row, 2), g = noise(Math.floor(c) * 3.7, row * 5.1), joint = Math.min(c - Math.floor(c), 1 - c + Math.floor(c)) < .1 || (p.y / .2) % 1 < .14;
      if (joint) dab(lime, [p.x * .985, p.y, p.z * .985], r, tone('#a08a86', '#cdb9a8', rng()), n, t);
      else dab(stones, p, r, tone(g > .6 ? '#b98a6c' : '#a893a0', '#ecd6bd', .2 + .6 * g + .25 * noise(a * 30, p.y * 12)), n, t);
    } else dab(lime, [p.x * 1.012, p.y, p.z * 1.012], r, tone('#e9d5cb', '#fffaf0', .25 + .6 * noise(a * 4 + 9, p.y * 2.3, 2) + .25 * (.5 - Math.abs(wear - .5))), n, t);
  });
  return [lime, stones];
}

/** A wall piece in flat coordinates, wrapped around the tower. */
const wrap = (b: number, y0: number) => (x: number, y: number, out: number): { p: Point3; n: Point3; t: Point3 } => {
  const r = radius(y0 + y), a = b - x / r;
  return { p: [(r + out) * Math.cos(a), y0 + y, (r + out) * Math.sin(a)], n: [Math.cos(a), .08, Math.sin(a)], t: [Math.sin(a), 0, -Math.cos(a)] };
};
function joinery() {
  const planks = stroke('Menuiserie', wood), frame = stroke('Encadrements', { roughness: .8, profile: 1, recipe: { secondary: 0, mix: .4, size: .1, value: .05, impasto: .3, seed: 3 } }), iron = stroke('Ferrures', { roughness: .35, waxMetal: .7 }), panes = stroke('Vitres', { roughness: .08, waxMetal: -.3, glow: .35 });
  for (const [k, [b, y0, w, h]] of OPENINGS.entries()) {
    const at = wrap(b, y0), step = .042, door = k === 0;
    for (let x = -w; x <= w; x += step) for (let y = -h; y <= h; y += step) {
      if (arch(x, y, w, h) > 0) continue;
      const q = at(x, y, door ? -.06 : -.1), cross = Math.abs(x) < .025 || Math.abs(y + .04) < .025;
      if (door) { const plank = Math.floor((x + w) / .2), gap = ((x + w) / .2) % 1 < .16; dab(planks, q.p, step * 1.5, gap ? tone('#3d2417') : tone('#8a4c28', '#c98448', .15 + .3 * noise(plank * 7, 1) + .5 * noise(x * 22, y * 2.5 + 30)), q.n, q.t); }
      else if (cross) { const o = at(x, y, -.07); dab(planks, o.p, step * 1.3, tone('#f6ecdc'), o.n, o.t); }
      else dab(panes, q.p, step * 1.5, tone('#3b7ca6', '#ffd79a', .25 + .6 * noise(x * 6 + 9, y * 5 + 9, k)), q.n, q.t);
    }
    // Voussoirs, one pale wedge after the other.
    const inner = h - w, length = Math.PI * w, total = length + 2 * (h + inner);
    for (let s = 0; s < total; s += .034) for (let j = 0; j < 4; j++) {
      const o = .02 + j * .04, side = h + inner; let x: number, y: number;
      if (s < side) { x = -w - o; y = -h + s; } else if (s > side + length) { x = w + o; y = -h + total - s; } else { const c = Math.PI - (s - side) / w; x = (w + o) * Math.cos(c); y = inner + (w + o) * Math.sin(c); }
      const wedge = Math.floor(s / .2), q = at(x, y, .05 - .02 * (s / .2 % 1 < .15 ? 1 : 0));
      dab(frame, q.p, .042, s / .2 % 1 < .15 ? tone('#a98f84') : tone('#dcb896', '#fff0d8', .2 + .7 * noise(wedge * 3.1, k * 5)), q.n, q.t);
    }
    if (door) {
      for (const y of [-.55, .35]) for (let x = -w + .05; x < w * .75; x += .03) for (const o of [-.025, .025]) { const q = at(x, y + o, -.03); dab(iron, q.p, .035, tone('#4d5160', '#a7adbd', noise(x * 20, 4)), q.n, q.t); }
      for (let a = 0; a < 20; a++) { const q = at(.38 + .07 * Math.cos(a / 20 * turn), -.1 + .07 * Math.sin(a / 20 * turn), 0); dab(iron, q.p, .022, tone('#f0c26a'), q.n, q.t); }
    } else for (const side of [-1, 1]) for (let x = .03; x < w * 1.05; x += .036) for (let y = -h; y < h * .8; y += .036) {
      const q = at(side * (w + .15 + x), y, .06), slat = (y * 9 + 20) % 1 < .25, rim = x < .07 || x > w * 1.05 - .07;
      dab(planks, q.p, .05, rim ? tone('#1f8f8a', '#55c9b8', .5) : slat ? tone('#12605f') : tone('#1f8f8a', '#6bd8c4', .2 + .6 * noise(x * 20, y * 20)), q.n, q.t);
    }
  }
  return [planks, frame, iron, panes];
}

/** Rounded coral tiles, laid in courses from the eaves to the tip. */
function roof() {
  const tiles = stroke('Tuiles corail', { roughness: .6, waxMetal: -.1, glow: .02, recipe: { secondary: 0, mix: .2, size: .15, value: .05, impasto: .25, seed: 8 } }), under = stroke('Avant-toit', wood), gold = stroke('Girouette dorée', { roughness: .2, waxMetal: .8, glow: .12 }), E = R1 + .5, T = 2.5, rng = randomSequence(63);
  const slope = (t: number): [number, number] => [E * Math.max(0, 1 - t) ** .9 + .03, T * t - .1 * Math.sin(Math.PI * t)];
  for (let c = 0; c < 21; c++) {
    const [r, y] = slope(c / 21), [r2, y2] = slope((c + 1.25) / 21), n = Math.max(7, Math.round(r * 24));
    for (let i = 0; i < n; i++) {
      const a = turn * (i + .5 * (c % 2)) / n, g = rng(), half = .58 * turn * r / n, lift = .02 * rng();
      for (let q = 0; q < 6; q++) for (let j = -2; j <= 2; j++) {
        const t = q / 5, s = j / 2, out = .05 * (1 - s * s) + .05 * (1 - t) + lift, R = lerp(r, r2, t) + out * .8, b = a + s * half * (q === 0 ? .8 : 1) / r, d = new Vector3(Math.cos(b), .55, Math.sin(b)).addScaledVector(new Vector3(-Math.sin(b), 0, Math.cos(b)), s * .7);
        dab(tiles, [R * Math.cos(b), lerp(y, y2, t) + out * .6 - (q === 0 ? .03 * (1 - s * s) : 0), R * Math.sin(b)], .058 * clamp(r + .3), tone(g > .8 ? '#d98a4a' : '#b8392b', g > .75 ? '#ffc08a' : '#f58a5e', .15 + .5 * g + .25 * (1 - t)), d, [Math.sin(b), 0, -Math.cos(b)]);
      }
    }
  }
  skin((u, v) => { const a = u * turn, r = lerp(E + .02, R1 - .15, v); return [r * Math.cos(a), -.03 - .22 * v, r * Math.sin(a)]; }, { step: .07, seed: 2, from: [0, 9, 0] }, ({ p, n, t, u, r }) => dab(under, p, r, tone('#6d4028', '#b8794a', (u * 60) % 1 < .2 ? 0 : .3 + .5 * noise(u * 60, 3)), n, t));
  bar(gold, [0, T - .1, 0], [0, T + 1, 0], .035, '#c68a2f', '#ffe7a0');
  for (let i = 0; i < 90; i++) { const h = 1 - 2 * (i + .5) / 90, s = Math.sqrt(1 - h * h), a = i * 2.4, n: Point3 = [s * Math.cos(a), h, s * Math.sin(a)]; dab(gold, [n[0] * .12, T + .12 + h * .12, n[2] * .12], .035, tone('#e5a63c', '#fff0b4', .5 + .5 * h), n); }
  // A swallow turns with the wind, cut from a thin gilded sheet.
  for (const z of [1, -1]) for (let i = 0; i < 900; i++) { const x = rng() * 1.1 - .55, y = rng() * .5 - .25, wing = Math.abs(y - .1 * x) < .05 + .035 * Math.cos(x * 5) || Math.abs(x + .05 - .5 * Math.abs(y)) < .07 && Math.abs(y) < .24 || x < -.3 && Math.abs(Math.abs(y) - .18 * (-x - .3) * 3) < .03; if (wing) dab(gold, [x, T + .92 + y, .012 * z], .026, tone('#e0a039', '#fff2bd', rng()), [0, 0, z]); }
  return [under, tiles, gold];
}

/** Open gallery under the cap, with a brace below every post. */
function gallery() {
  const deck = stroke('Galerie', wood), y = 5.15, r = radius(y), out = r + .62;
  skin((u, v) => { const a = u * turn, q = lerp(r - .05, out, v); return [q * Math.cos(a), y, q * Math.sin(a)]; }, { step: .05, seed: 4, from: [0, -9, 0] }, ({ p, n, t, u, r: s }) => dab(deck, p, s, tone('#8d5a34', '#dba46c', (u * 64) % 1 < .14 ? 0 : .25 + .6 * noise(Math.floor(u * 64) * 3.3, 2)), n, t));
  skin((u, v) => { const a = u * turn; return [(out + .02) * Math.cos(a), y - .12 * v, (out + .02) * Math.sin(a)]; }, { step: .045, seed: 5, from: p => [0, p.y, 0] }, ({ p, n, t, r: s }) => dab(deck, p, s, tone('#7a4a2b', '#b9804e', noise(p.x * 9, p.z * 9)), n, t));
  skin((u, v) => { const a = u * turn, q = lerp(out, r - .05, v); return [q * Math.cos(a), y - .1, q * Math.sin(a)]; }, { step: .08, seed: 6, from: [0, 99, 0] }, ({ p, n, t, r: s }) => dab(deck, p, s, tone('#5f3a26', '#8d5c3a', noise(p.x * 5, p.z * 5)), n, t));
  for (let i = 0; i < 20; i++) {
    const a = turn * (i + .5) / 20, b = turn * (i + 1.5) / 20, c = Math.cos(a), s = Math.sin(a), q = out - .06;
    bar(deck, [q * c, y, q * s], [q * c, y + .62, q * s], .035, '#8a5632', '#d9a066', .045);
    for (const h of [.34, .62]) bar(deck, [q * c, y + h, q * s], [q * Math.cos(b), y + h, q * Math.sin(b)], h > .5 ? .038 : .022, '#8a5632', '#e2ad74', .045);
    if (i % 2) bar(deck, [q * c, y - .1, q * s], [radius(4.5) * c, 4.5, radius(4.5) * s], .045, '#6b4028', '#b27747', .05);
  }
  return deck;
}

export const HUB: Point3 = [TOWER[0], TOWER[1] + 6.15, TOWER[2] + 2.75];
/** Four identical arms, so a quarter turn can loop without a visible seam. */
function rotor() {
  const spar = stroke('Vergues', wood), canvas = stroke('Toile vermillon', { roughness: .82, waxMetal: -.62, glow: .05, recipe: { secondary: 7, mix: .2, size: .1, value: .04, impasto: .2, seed: 15 } }), rope = stroke('Cordages', { roughness: .8 }), brass = stroke('Moyeu', { roughness: .25, waxMetal: .75, glow: .06 });
  const L = 4.5, wide = (r: number) => lerp(.85, 1.42, (r - .9) / (L - .9));
  for (let k = 0; k < 4; k++) {
    const marks: [PaintStroke, number][] = [spar, canvas, rope, brass].map(s => [s, s.samples.length]);
    bar(spar, [0, 0, 0], [L + .12, 0, 0], .1, '#7c4a2a', '#d99a5c', .06, .05);
    // Pale lattice behind a loose sail, pinned to the spar.
    for (let i = 0; i < 11; i++) { const r = 1 + i * (L - 1.1) / 10; bar(spar, [r, -.16, -.03], [r, wide(r) + .04, -.05], .022, '#b0773f', '#f0c88c', .04); }
    for (const q of [.34, .68, 1]) bar(spar, [.95, wide(.95) * q, -.05], [L - .05, wide(L) * q, -.05], .022, '#b0773f', '#f0c88c', .04);
    const at = (u: number, v: number): Point3 => { const r = lerp(1.02, L - .06, u), w = lerp(.02, wide(r) - .03, v) - .05 * Math.sin(u * Math.PI) * v; return [r, w, .07 + .2 * Math.sin(v * Math.PI) * Math.sin(u * Math.PI * .96 + .1) + .02 * Math.sin(u * 40)]; };
    cloth(at, [0, 0, 1], { step: .047, seed: 9 }, ({ p, n, t, u, v, r }) => {
      const band = u > .72 && u < .8 || u > .9 && u < .94, seam = Math.abs(v * 3 - Math.round(v * 3)) < .035 || Math.min(u, 1 - u, v, 1 - v) < .025;
      dab(canvas, p, r, band ? tone('#ffe9cd', '#fff8ea', noise(u * 30, v * 9)) : seam ? tone('#a82a17') : tone('#dd3a1c', '#ff7a3d', .15 + .7 * noise(u * 5 + 3, v * 3 + 3, 1)), n, t);
    });
    for (let i = 0; i < 12; i++) { const r = 1.05 + i * (L - 1.2) / 11; for (let j = 0; j < 8; j++) { const a = j / 8 * turn; dab(rope, [r, .09 * Math.cos(a), .1 * Math.sin(a)], .026, tone('#e9cf9c', '#fff3d4', j / 8), [0, Math.cos(a), Math.sin(a)]); } }
    const c = [1, 0, -1, 0][k], s = [0, 1, 0, -1][k], q = ([x, y, z]: Point3): Point3 => [x * c - y * s, x * s + y * c, z];
    for (const [target, from] of marks) for (let i = from; i < target.samples.length; i++) { const m = target.samples[i]; m.position = q(m.position); m.normal = q(m.normal); m.tangent = q(m.tangent); }
  }
  for (let k = 0; k < 4; k++) { const a = (k + .5) * turn / 4, b = a + turn / 4; for (const r of [2.3]) bar(rope, [r * Math.cos(a - turn / 8), r * Math.sin(a - turn / 8), .1], [r * Math.cos(b - turn / 8), r * Math.sin(b - turn / 8), .1], .012, '#d9bd8c', '#fff0cf', .03); }
  skin((u, v) => { const a = u * turn, r = .36 * Math.cos(v * 1.45) + .02 * Math.cos(a * 8) * (1 - v); return [r * Math.cos(a), r * Math.sin(a), .08 + .34 * Math.sin(v * 1.5)]; }, { step: .03, seed: 2, from: [0, 0, 0] }, ({ p, n, t, v, r }) => dab(brass, p, r, tone('#c9822e', '#ffe9a6', .3 + .6 * v), n, t));
  bar(spar, [0, 0, -1.7], [0, 0, .1], .19, '#5f3822', '#a46c3f', .07);
  return piece('mill-rotor', 'Ailes du moulin', 1, [], [spar, rope, canvas, brass]);
}

/** Lanterns beside the door and their separate warm light. */
function porch() {
  const body = stroke('Lanternes', { roughness: .4, waxMetal: .5 }), steps = stroke('Marches', { roughness: .85 });
  for (const s of [-1, 1]) { const x = s * 1.02, z = 2.28; bar(body, [x, 1.9, 1.95], [x, 2.05, z], .025, '#3e3a46', '#8f8a98', .03); bar(body, [x, 2.05, z], [x, 1.9, z], .012, '#3e3a46', '#8f8a98', .02); for (const y of [1.55, 1.88]) block(body, [x, y, z], [.11, .02, .11], '#3e3a46', '#b9a06a', .035); for (const a of [-1, 1]) for (const c of [-1, 1]) bar(body, [x + .09 * a, 1.56, z + .09 * c], [x + .09 * a, 1.88, z + .09 * c], .012, '#3e3a46', '#8f8a98', .022); }
  block(steps, [0, .05, 2.5], [.85, .06, .36], '#a99292', '#f3dfc8', .055);
  return piece('mill-porch', 'Lanternes du porche', 1, [], [steps, body]);
}
function flame() {
  const light = stroke('Lumière du porche', { glow: 2.4, roughness: 1, effect: 5, effectAmount: .25 });
  for (const s of [-1, 1]) for (let i = 0; i < 60; i++) { const h = 1 - 2 * (i + .5) / 60, q = Math.sqrt(1 - h * h), a = i * 2.4, n: Point3 = [q * Math.cos(a), h, q * Math.sin(a)]; dab(light, [s * 1.02 + n[0] * .06, 1.7 + h * .1, 2.28 + n[2] * .06], .035, tone('#ffd076', '#fff3c4', rng01(i)), n); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) dab(light, [s * 1.02, 1.7, 2.28], .55, tone('#ffb65c'), [Math.cos(i * 1.05), 0, Math.sin(i * 1.05)], undefined, .06);
  return piece('mill-flame', 'Lumière du porche', 1, [], [light]);
}
const rng01 = (i: number) => (i * .618) % 1;

export function mill(b: PyramidBuilder) {
  const top: Point3 = [TOWER[0], TOWER[1] + H, TOWER[2]];
  return b.group('le-moulin', 'Moulin',
    core(b, 'mill-core-tower', 'Cœur de la tour', [shape('Tour', 'cylinder', [0, H / 2, 0], [1.42, H / 2, 1.42], '#d9c4b4'), shape('Pied', 'cylinder', [0, 1.1, 0], [1.95, 1.2, 1.95], '#d9c4b4'), shape('Comble', 'cone', [0, H + 1, 0], [1.5, 1.05, 1.5], '#a8392b')], TOWER),
    b.place(piece('mill-walls', 'Tour blanchie à la chaux', 1, [], [...walls(), ...joinery()]), 'tour', TOWER),
    b.place(piece('mill-gallery', 'Galerie', 1, [], [gallery()]), 'galerie', TOWER),
    b.place(piece('mill-roof', 'Toit de tuiles', 1, [], roof()), 'toit', top),
    b.place(rotor(), 'ailes', HUB), b.place(porch(), 'porche', TOWER), b.place(flame(), 'lueur-du-porche', TOWER, 1, { castShadow: false }));
}
