import { Vector3 } from 'three';
import type { PaintStroke, Point3 } from '../../types.ts';
import { randomSequence, stroke, turn } from '../marks.ts';
import { piece, shape, type PyramidBuilder } from '../pyramid/kit.ts';
import { bundle, dab, lerp, noise, skin, smooth, tone } from './skin.ts';

const LAWN = -12.9, GOLDEN = 2.399963;

/** Very wide soft dabs behave like an unfocused lens, without any blur pass. */
function distance() {
  const haze = stroke('Haies floues', { glow: .24, roughness: 1, waxMetal: -.5 }), bokeh = stroke('Pastilles de lumière', { glow: .75, roughness: 1 }), lawn = stroke('Pelouse', { glow: .1, roughness: 1, waxMetal: -.5 });
  const rng = randomSequence(301);
  for (let i = 0; i < 5200; i++) {
    const a = i * GOLDEN, t = rng(), R = 44 + 9 * rng(), y = LAWN - 1 + 25 * t ** 1.3 * (.72 + .5 * noise(6 + 4 * Math.cos(a), 6 + 4 * Math.sin(a), 2)), k = noise(9 + 5 * Math.cos(a), 9 + 5 * Math.sin(a), y * .24);
    const bloom = noise(20 + 9 * Math.cos(a), 20 + 9 * Math.sin(a), y * .5 + 4) > .62;
    dab(haze, [R * Math.cos(a), y, R * Math.sin(a)], 1.5 + 1.7 * rng(), bloom ? tone('#e86f9c', '#ffc0d3', rng()) : tone(t > .5 ? '#6f9c62' : '#3c6f4c', t > .5 ? '#c9d49a' : '#86ad68', k), [-Math.cos(a), 0, -Math.sin(a)], undefined, .9);
  }
  for (let i = 0; i < 420; i++) {
    const a = turn * rng(), y = LAWN + 4 + 21 * rng(), R = 40 + 3 * rng();
    dab(bokeh, [R * Math.cos(a), y, R * Math.sin(a)], .5 + 1.15 * rng() ** 2, tone(i % 3 ? '#fff0b8' : '#ffc4d6', '#ffffff', .4 * rng()), [-Math.cos(a), 0, -Math.sin(a)], undefined, .2 + .3 * rng());
  }
  for (let i = 0; i < 9000; i++) {
    const r = 46 * Math.sqrt((i + .5) / 9000), a = i * GOLDEN, x = r * Math.cos(a), z = r * Math.sin(a), sun = noise(x * .16 + 30, z * .16 + 30);
    dab(lawn, [x, LAWN + .5 * rng(), z], .8 + .4 * rng(), rng() < .035 ? tone('#fff6e0', '#ffc2d6', rng()) : tone('#3c7a33', '#a9cf58', smooth(.25, .8, sun) * .85 + .15 * rng()), [.3 * (rng() - .5), 1, .3 * (rng() - .5)]);
  }
  return piece('picnic-distance', 'Jardin flou', 1, [], [haze, lawn, bokeh]);
}

/** Domed head of four-petalled florets, each one cupped and veined by tone. */
function hydrangea(id: string, name: string, pale: string, deep: string) {
  const petals = stroke('Fleurons', { roughness: .62, waxMetal: -.72, glow: .08 }), hearts = stroke('Cœurs', { roughness: .5, glow: .25 }), leaves = stroke('Feuilles', { roughness: .45, waxMetal: -.6, glow: .04 });
  const rng = randomSequence(id.length * 31), count = 92;
  for (let i = 0; i < count; i++) {
    const h = 1 - 1.25 * (i + .5) / count, a = i * GOLDEN, r = Math.sqrt(1 - h * h), n = new Vector3(r * Math.cos(a), h, r * Math.sin(a)), c = n.clone().multiplyScalar(1.5 + .09 * rng()), side = new Vector3(-Math.sin(a), 0, Math.cos(a)), up = new Vector3().crossVectors(n, side), spin = rng() * turn, mood = noise(n.x * 2 + 5, n.y * 2 + 5, n.z * 2 + 5);
    for (let k = 0; k < 4; k++) {
      const b = spin + k * turn / 4, out = side.clone().multiplyScalar(Math.cos(b)).addScaledVector(up, Math.sin(b)), across = new Vector3().crossVectors(n, out);
      for (let j = 0; j < 8; j++) {
        const q = .06 + .16 * ((j % 4) / 3), s = (j < 4 ? -1 : 1) * .055 * Math.sin(Math.PI * (.25 + .6 * (j % 4) / 3));
        dab(petals, c.clone().addScaledVector(out, q).addScaledVector(across, s).addScaledVector(n, .5 * q * q * 2.2), .082, tone(pale, deep, .75 * mood + .25 * (1 - q * 4)), n.clone().addScaledVector(out, -.45).addScaledVector(across, -s * 4), out);
      }
    }
    dab(hearts, c.clone().addScaledVector(n, .035), .03, tone('#fff3c4'), n);
  }
  for (let i = 0; i < 7; i++) {
    const a = i * turn / 7 + .3, tilt = -.15 - .3 * rng();
    for (const s of [1, -1]) skin((u, v) => { const w = .62 * Math.sin(Math.PI * v ** .8) * (u * 2 - 1), d = .6 + 1.9 * v, y = -.55 + tilt * v * 1.6 + .25 * Math.abs(u * 2 - 1) * Math.sin(Math.PI * v); return [d * Math.cos(a) - w * Math.sin(a), y, d * Math.sin(a) + w * Math.cos(a)]; }, { step: .1, seed: i, v: [.02, .98], from: p => [p.x, p.y - s * 9, p.z] },
      ({ p, n, t, u, v, r }) => dab(leaves, p, r, Math.abs(u - .5) < .05 ? tone('#b9db7d') : tone('#3b7c38', '#86b84c', noise(p.x * 3 + 9, v * 9, i) * .8), n, t));
  }
  return piece('picnic-' + id, name, .4, [shape('Cœur', 'sphere', [0, 0, 0], [1.25, 1.25, 1.25], deep)], [leaves, petals, hearts]);
}

/** Cherry branch. Petals are cups, so low light shines through their rims. */
function branch() {
  const bark = stroke('Écorce', { roughness: .9, profile: 9 }), petal = stroke('Pétales', { roughness: .6, waxMetal: -.8, glow: .12, effect: 1, effectAmount: .06 }), stamens = stroke('Étamines', { glow: .5, effect: 1, effectAmount: .06 }), leaves = stroke('Jeunes feuilles', { roughness: .4, waxMetal: -.7, glow: .08, effect: 1, effectAmount: .15, anisotropy: .5 });
  const rng = randomSequence(77), tips: [Vector3, Vector3][] = [];
  const grow = (from: Vector3, dir: Vector3, length: number, radius: number, level: number) => {
    const p = from.clone(), d = dir.clone(), steps = Math.ceil(length / .1);
    for (let i = 0; i < steps; i++) {
      d.x += .09 * (rng() - .5); d.y += .09 * (rng() - .5) - .006; d.z += .09 * (rng() - .5); d.normalize(); p.addScaledVector(d, .1);
      const r = radius * (1 - .6 * i / steps), side = new Vector3(0, 1, 0).cross(d).normalize(), up = new Vector3().crossVectors(d, side), n = Math.max(5, Math.ceil(r * 42));
      for (let k = 0; k < n; k++) { const a = turn * (k + .5 * (i % 2)) / n, o = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); dab(bark, p.clone().addScaledVector(o, r), .075, tone('#5b352b', '#a87661', .6 * rng() + .3 * o.y), o, d); }
      if (level < 2 && i > 3 && i % (level ? 6 : 7) === 0) grow(p.clone(), d.clone().addScaledVector(side, (i % 2 ? 1 : -1) * (.7 + .4 * rng())).addScaledVector(up, .5 * (rng() - .6)).normalize(), length * (.34 + .16 * rng()), r * .55, level + 1);
      if (level > 0 && i % 3 === 1 || level === 0 && i % 9 === 5) tips.push([p.clone().addScaledVector(up, (rng() - .5) * .3), up.clone().multiplyScalar(rng() < .5 ? 1 : -1).addScaledVector(side, 2 * rng() - 1).addScaledVector(d, .5).normalize()]);
    }
  };
  grow(new Vector3(0, 0, 0), new Vector3(1, -.12, .1).normalize(), 7.6, .2, 0);
  for (const [c, n] of tips) {
    const side = new Vector3(.3, 1, .2).cross(n).normalize(), up = new Vector3().crossVectors(n, side), s = .26 + .12 * rng(), warm = rng();
    for (let k = 0; k < 5; k++) { const a = k * turn / 5, out = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)), across = new Vector3().crossVectors(n, out);
      for (let j = 0; j < 6; j++) { const q = (.35 + .28 * (j >> 1)) * s, w = (j % 2 ? 1 : -1) * .2 * s * (j < 2 ? .5 : 1), pn = n.clone().addScaledVector(out, -.5); for (const f of [1, -1]) if (f > 0 || j > 1) dab(petal, c.clone().addScaledVector(out, q).addScaledVector(across, w).addScaledVector(n, q * q * 1.4), s * .3, tone('#f58fb2', '#fff1f4', q / s * .9 + .25 * warm), pn.clone().multiplyScalar(f), out); } }
    for (let k = 0; k < 5; k++) { const a = k * GOLDEN; dab(stamens, c.clone().addScaledVector(n, s * .3).addScaledVector(side, s * .16 * Math.cos(a)).addScaledVector(up, s * .16 * Math.sin(a)), .025, tone('#ffd05c', '#d8346a', k / 6), n); }
    if (rng() < .7) for (let k = 0; k < 3; k++) { const o = side.clone().multiplyScalar(rng() - .5).addScaledVector(up, rng() - .5).addScaledVector(n, -.3).normalize(); for (const f of [1, -1]) dab(leaves, c.clone().addScaledVector(o, .3), .13 + .07 * rng(), tone('#6ba33e', '#c9dd72', rng()), new Vector3().crossVectors(o, n).multiplyScalar(f), new Vector3().crossVectors(o, new Vector3().crossVectors(o, n))); }
  }
  return piece('picnic-branch', 'Branche de cerisier', 1, [], [bark, leaves, petal, stamens]);
}

function butterfly(id: string, name: string, inner: string, outer: string) {
  const wings = stroke('Ailes', { roughness: .4, waxMetal: -.7, glow: .28, effect: 1, effectAmount: .5 }), body = stroke('Corps', { roughness: .6 }), dust = stroke('Ocelles', { glow: .5, roughness: .2, effect: 1, effectAmount: .5 });
  for (const s of [-1, 1]) for (const [a0, size, z] of [[.5, .5, -.1], [-.75, .36, .12]]) for (let i = 0; i < 110; i++) {
    const q = Math.sqrt((i + .5) / 110), a = i * GOLDEN, along = .52 + .5 * q * Math.cos(a), w = .36 * q * Math.sin(a) * (.5 + along * .6), x = size * (along * Math.cos(a0) - w * Math.sin(a0)), zz = z - size * (along * Math.sin(a0) + w * Math.cos(a0));
    const border = q > .84, p: Point3 = [s * x, .5 * x, zz];
    for (const f of [1, -1]) dab(border ? dust : wings, [p[0], p[1] + f * .004, p[2]], .036, border ? tone('#4a2436', outer, .25) : tone(inner, outer, along * 1.1), [-s * .45 * f, f, 0], [s, .5, 0]);
  }
  for (let i = 0; i < 26; i++) for (let k = 0; k < 5; k++) { const a = k * turn / 5, r = .03 * Math.sin(Math.PI * (i + 1) / 27) + .008; dab(body, [r * Math.cos(a), r * Math.sin(a), -.24 + .019 * i], .022, tone('#3a222b', '#7a5344', i / 26), [Math.cos(a), Math.sin(a), 0]); }
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) dab(body, [s * .014 * i, .012 * i, -.24 - .025 * i], .011, tone('#3a222b'), [0, 1, 0]);
  return piece('picnic-' + id, name, 1, [], [wings, dust, body]);
}

/** Petals drift on a slow carousel, dust stays in the sunbeams. */
function petals() {
  const fall = stroke('Pétales au vent', { roughness: .5, waxMetal: -.8, glow: .15, effect: 1, effectAmount: .7 }), rng = randomSequence(512);
  for (let i = 0; i < 240; i++) { const a = turn * rng(), r = 3 + 13 * Math.sqrt(rng()), p: Point3 = [r * Math.cos(a), 9 * rng() - 4.2, r * Math.sin(a)], n: Point3 = [rng() - .5, rng() - .3, rng() - .5], t: Point3 = [rng() - .5, rng() - .5, rng() - .5]; for (const f of [1, -1]) dab(fall, p, .07 + .06 * rng(), tone('#ffd7e2', '#f285a9', rng()), [n[0] * f, n[1] * f, n[2] * f], t); }
  return piece('picnic-petals', 'Ronde de pétales', 1, [], [fall]);
}
function motes() {
  const gold = stroke('Poussière dorée', { glow: 1.3, effect: 4, effectAmount: .3 }), rng = randomSequence(91);
  for (let i = 0; i < 1500; i++) dab(gold, [rng() * 24 - 12, .3 + 8 * rng(), rng() * 24 - 12], .008 + .022 * rng() ** 3, tone('#fff0b0', '#ffc77a', rng()), [0, 0, 1], undefined, .5 + .4 * rng());
  return piece('picnic-motes', 'Poussière dorée', 1, [], [gold]);
}
function fallen() {
  const petal = stroke('Pétales tombés', { roughness: .6, waxMetal: -.6, glow: .05 }), sprinkles = stroke('Perles de sucre', { roughness: .15, waxMetal: -.3, glow: .12 }), rng = randomSequence(1204);
  for (let i = 0; i < 260; i++) { const x = 21 * rng() - 10.5, z = 23 * rng() - 11.5; if (Math.abs(x - 1) < 5.8 && Math.abs(z + 1.15) < 5.8 || Math.hypot(x, z - 5.7) < 1.6) continue; const t: Point3 = [rng() - .5, 0, rng() - .5]; for (let k = 0; k < 3; k++) dab(petal, [x + (k - 1) * .07 * t[0], .045 + .012 * k, z + (k - 1) * .07 * t[2]], .1, tone('#ffdbe5', '#f493b3', .3 * k + .3 * rng()), [.3 * (k - 1), 1, .2 * (rng() - .5)], t); }
  for (let i = 0; i < 420; i++) { const a = turn * rng(), r = 1.4 * Math.sqrt(rng()); dab(sprinkles, [8.9 + r * Math.cos(a) * 1.2, .05, 9.3 + r * Math.sin(a)], .034, [tone('#fff2dd'), tone('#f0608a'), tone('#8fd6c0'), tone('#f3c04e')][i % 4], [0, 1, .2]); }
  return piece('picnic-fallen', 'Pétales et perles', 1, [], [petal, sprinkles]);
}

/** Ribbed paper globe with folded caps and a tassel. */
function lantern(id: string, name: string, pale: string, deep: string) {
  const paper = stroke('Papier', { roughness: .8, waxMetal: -.8, glow: .1 }), trim = stroke('Armature', { roughness: .4, waxMetal: .5, glow: .05 });
  skin((u, v) => { const a = u * turn, b = .2 + v * (Math.PI - .4), r = (1 - .035 * Math.abs(Math.sin(v * 31))) * Math.sin(b); return [r * Math.cos(a), .9 * Math.cos(b), r * Math.sin(a)]; }, { step: .058, seed: 5, from: [0, 0, 0] }, ({ p, n, t, u, v, r }) => dab(paper, p, r, tone(pale, deep, .55 * Math.abs(Math.sin(v * 31)) ** 6 + .35 * v + .15 * noise(u * 30, v * 20)), n, t));
  for (const y of [-.89, .89]) for (let i = 0; i < 70; i++) { const a = turn * i / 70; for (let k = 0; k < 2; k++) dab(trim, [.22 * Math.cos(a), y + .035 * k, .22 * Math.sin(a)], .032, tone('#c98c35', '#ffe0a0', k), [Math.cos(a), .3, Math.sin(a)]); }
  for (let i = 0; i < 20; i++) for (let k = 0; k < 9; k++) { const a = i * turn / 20, r = .07 + .02 * k / 9; dab(trim, [r * Math.cos(a), -.98 - .07 * k, r * Math.sin(a)], .03, tone('#d9476f', '#ffb3c4', k / 9), [Math.cos(a), 0, Math.sin(a)], [0, 1, 0]); }
  return piece('picnic-' + id, name, 1, [], [paper, trim]);
}
/** The light is a separate shell, asleep at the centre of the paper. */
function glowBall() {
  const light = stroke('Lumière', { glow: 1.25, roughness: 1, effect: 5, effectAmount: .06 }), halo = stroke('Halo', { glow: .9, effect: 5, effectAmount: .12 });
  skin((u, v) => { const a = u * turn, b = .2 + v * (Math.PI - .4), r = 1.03 * Math.sin(b); return [r * Math.cos(a), .93 * Math.cos(b), r * Math.sin(a)]; }, { step: .085, seed: 6, from: [0, 0, 0] }, ({ p, n, t, v, r }) => dab(light, p, r, tone('#ffe9ab', '#ff9a4d', .15 + .65 * Math.abs(v - .45) * 2), n, t, .62));
  for (let i = 0; i < 9; i++) { const a = i * turn / 9; dab(halo, [0, 0, 0], 1.7, tone('#ffb25c'), [Math.cos(a), 0, Math.sin(a)], undefined, .05); }
  return piece('picnic-glow', 'Lumière de lanterne', 1, [], [light, halo]);
}

function mast() {
  const paint = stroke('Ruban torsadé', { roughness: .55, anisotropy: 2 });
  skin((u, v) => [.15 * Math.cos(u * turn), lerp(9.1, -5, v), .15 * Math.sin(u * turn)], { step: .05, along: 1, seed: 3, from: p => [0, p.y, 0] }, ({ p, n, u }) => dab(paint, p, .05, Math.cos(u * turn + p.y * 2.4) > 0 ? tone('#fff4e4', '#ffe0d2', .5) : tone('#e8809d', '#d2557b', .5), n, [0, 1, 0]));
  return piece('picnic-mast', 'Mât de fête', 1, [], [paint]);
}

const SPAN = 14;
const sag = (t: number): Point3 => [(t - .5) * SPAN, 1.9 * (2 * t - 1) ** 2, 0];
function wire() {
  const cable = stroke('Fil torsadé', { roughness: .8 }), caps = stroke('Douilles', { roughness: .3, waxMetal: .7 }), glass = stroke('Ampoules', { roughness: .05, waxMetal: -.5, glow: .12 });
  for (let i = 0; i < 260; i++) dab(cable, sag(i / 259), .032, tone('#6f4a40', '#a3705c', i % 2), [0, .4, 1], [1, 0, 0]);
  bulbs((c, i) => { for (let k = 0; k < 14; k++) { const a = k * GOLDEN; dab(caps, [c[0] + .05 * Math.cos(a), c[1] + .17 - .008 * k, c[2] + .05 * Math.sin(a)], .03, tone('#d8a24a'), [Math.cos(a), .2, Math.sin(a)]); } ball(glass, c, .12, 60, i % 2 ? '#ffe3ec' : '#fff6da', .028, .75); });
  return piece('picnic-wire', 'Guirlande éteinte', 1, [], [cable, caps, glass]);
}
const bulbs = (each: (c: Point3, i: number) => void) => { for (let i = 0; i < 17; i++) { const [x, y] = sag((i + .5) / 17); each([x, y - .26, 0], i); } };
const ball = (target: PaintStroke, [x, y, z]: Point3, R: number, count: number, hex: string, size: number, opacity = 1) => { for (let k = 0; k < count; k++) { const h = 1 - 2 * (k + .5) / count, r = Math.sqrt(1 - h * h), a = k * GOLDEN, n: Point3 = [r * Math.cos(a), h, r * Math.sin(a)]; dab(target, [x + n[0] * R, y + n[1] * R * 1.2, z + n[2] * R], size, tone(hex), n, undefined, opacity); } };
function lit() {
  const glow = stroke('Ampoules allumées', { glow: 2.5, roughness: 1, effect: 5, effectAmount: .1 }), halo = stroke('Halos', { glow: 1, effect: 5, effectAmount: .25 });
  bulbs((c, i) => { const hex = ['#ffd27a', '#ff9dba', '#fff0c0', '#ffb45c'][i % 4]; ball(glow, c, .14, 50, hex, .04); for (let k = 0; k < 6; k++) dab(halo, c, .5, tone(hex), [Math.cos(k * 1.05), 0, Math.sin(k * 1.05)], undefined, .09); });
  return piece('picnic-lit', 'Guirlande allumée', 1, [], [glow, halo]);
}

function fireflies() {
  const sparks = stroke('Lucioles', { glow: 2.6, effect: 5, effectAmount: 1.4 }), trails = stroke('Traînées', { glow: 1.1, effect: 4, effectAmount: .5 }), rng = randomSequence(640);
  for (let i = 0; i < 420; i++) { const a = turn * rng(), r = 4 + 17 * Math.sqrt(rng()), p: Point3 = [r * Math.cos(a), 8 * rng(), r * Math.sin(a)]; for (let k = 0; k < 3; k++) dab(sparks, p, .035 + .035 * rng(), tone('#f6ffa0', '#ffd34f', rng()), [Math.cos(k * 1.05), 0, Math.sin(k * 1.05)]); dab(trails, p, .1, tone('#e9ff8a'), [-Math.cos(a), 0, -Math.sin(a)], undefined, .3); }
  return piece('picnic-fireflies', 'Lucioles', 1, [], [sparks, trails]);
}
/** One frozen burst. A looping clock opens it, then lets the colour die. */
function firework(id: string, name: string, heart: string, tip: string, seed: number) {
  const trails = stroke('Gerbe', { glow: 2.3, roughness: 1, anisotropy: 1.9 }), stars = stroke('Étoiles', { glow: 3, effect: 5, effectAmount: .8 }), rng = randomSequence(seed), rays = 120;
  for (let i = 0; i < rays; i++) {
    const h = 1 - 2 * (i + .5) / rays, r = Math.sqrt(1 - h * h), a = i * GOLDEN, d = new Vector3(r * Math.cos(a), h, r * Math.sin(a)), R = 5.4 * (.8 + .25 * rng());
    for (let k = 0; k < 15; k++) { const t = .3 + .7 * k / 14, p = d.clone().multiplyScalar(R * t); p.y -= 1.1 * t * t; dab(trails, p, .035 + .05 * t, tone(heart, tip, t), new Vector3().crossVectors(d, new Vector3(-d.z, .2, d.x)), d, .25 + .7 * t); }
    const e = d.clone().multiplyScalar(R * 1.03); e.y -= 1.15; for (let k = 0; k < 3; k++) dab(stars, e, .12 + .06 * rng(), tone('#fffbe2', tip, .4), [Math.cos(k * 1.05), 0, Math.sin(k * 1.05)]);
  }
  return piece('picnic-firework-' + id, name, 1, [], [trails, stars]);
}

/** Resting place of everything that belongs to the evening. */
export const BACKSTAGE = -45;
export const WIRES: { id: string; at: Point3; yaw: number }[] = [
  { id: 'nord', at: [0, 6.9, -11.5], yaw: 0 }, { id: 'ouest', at: [-11.5, 6.9, 0], yaw: Math.PI / 2 }, { id: 'est', at: [11.5, 6.9, 0], yaw: Math.PI / 2 },
  { id: 'croix-1', at: [-2, 8.3, -3.5], yaw: .78 }, { id: 'croix-2', at: [3.5, 8.6, -4], yaw: -.78 },
];
export const LANTERNS: { at: Point3; size: number; kind: number }[] = [
  { at: [-5.4, 6.7, -6.4], size: 1.05, kind: 0 }, { at: [5.9, 6.2, -6.9], size: 1.2, kind: 1 }, { at: [-9.2, 7.5, -10.2], size: 1.25, kind: 2 }, { at: [9.6, 7.9, -11], size: 1.35, kind: 0 },
  { at: [.9, 8.6, -12.2], size: 1.3, kind: 1 }, { at: [-10.4, 6.3, 3.6], size: 1, kind: 1 }, { at: [10.6, 6.6, 2.5], size: 1.1, kind: 2 },
];
export const BURSTS: { id: string; at: Point3; seconds: number }[] = [
  { id: 'rose', at: [-10, 13.5, -30], seconds: 2.9 }, { id: 'or', at: [3, 18, -33], seconds: 3.6 }, { id: 'menthe', at: [14.5, 12.5, -29], seconds: 3.2 },
  { id: 'lilas', at: [-22, 17, -22], seconds: 4.1 },
];

export function garden(b: PyramidBuilder) {
  const shade = { castShadow: false }, heads = [hydrangea('hydrangea-rose', 'Hortensia rose', '#ffd3df', '#ec6f9b'), hydrangea('hydrangea-blue', 'Hortensia bleu', '#dfe4ff', '#8592e0'), hydrangea('hydrangea-cream', 'Hortensia crème', '#fffbe9', '#f0c8b0')];
  const rng = randomSequence(33), bushes: string[] = [];
  for (let i = 0; i < 38; i++) {
    const a = i * turn / 38 + .1 * rng(), ring = i % 3, R = [17.5, 20, 23.5][ring] + 2 * rng(), x = R * Math.cos(a) * .95, z = R * Math.sin(a);
    bushes.push(b.place(heads[(i * 7 + (i >> 2)) % 3], 'hortensia-' + (i + 1), [x, [-4.2, -3.1, -1.9][ring] + 1.8 * rng(), z], 1.1 + .55 * rng(), { ...shade, rotationY: turn * rng(), rotationX: .25 * (rng() - .5) }));
  }
  const limb = branch(), limbs = ([
    [-16.5, 8.2, -9, 1.1, -.35, 0], [16.5, 9, -10.5, 1.2, Math.PI + .3, 0], [-17, 10.2, 3, 1.15, .15, .1], [17, 10, 4.5, 1.1, Math.PI - .2, -.1], [-9, 12.6, -18.5, 1.3, -1.0, 0], [8.5, 12.8, -19, 1.3, -2.1, 0],
  ] as const).map(([x, y, z, s, yaw, roll], i) => b.place(limb, 'cerisier-' + (i + 1), [x, y, z], s, { ...shade, rotationY: yaw, rotationZ: roll }));
  const coral = butterfly('butterfly-coral', 'Papillon corail', '#ffd36b', '#ff6f4a'), azure = butterfly('butterfly-azure', 'Papillon azur', '#d8f7ff', '#4f8fe8');
  const flying = ([['papillon-1', coral, [-2.6, 4.5, 2.4], 1], ['papillon-2', azure, [4.4, 4.9, .5], 1.1], ['papillon-3', azure, [-5.1, 4.1, 1.6], .8], ['papillon-4', coral, [7.9, 3.6, -6.5], .9]] as const)
    .map(([id, model, p, s], i) => b.place(model, id, [...p], s, { ...shade, rotationY: i * 1.9 + .5, rotationX: .35 }));
  const globes = [lantern('lantern-rose', 'Lanterne rose', '#ffe1e6', '#f08fab'), lantern('lantern-honey', 'Lanterne miel', '#fff3d2', '#f2bd72'), lantern('lantern-mint', 'Lanterne menthe', '#eafff2', '#8fd2b8')];
  const light = glowBall(), cable = wire(), lights = lit();
  const lanterns = LANTERNS.map(({ at, size, kind }, i) => b.place(globes[kind], 'lanterne-' + (i + 1), [...at], size, shade)), souls = LANTERNS.map(({ at, size }, i) => b.place(light, 'lueur-' + (i + 1), [...at], .05 * size, shade));
  const wires = WIRES.map(({ id, at, yaw }) => b.place(cable, 'guirlande-' + id, [...at], 1, { ...shade, rotationY: yaw })), glowing = WIRES.map(({ id, at, yaw }) => b.place(lights, 'eclat-' + id, [at[0], BACKSTAGE, at[2]], 1, { ...shade, rotationY: yaw }));
  const pole = mast(), poles = [[-11.9, -12], [11.9, -12], [-11.9, 8.2], [11.9, 8.2]].map(([x, z], i) => b.place(pole, 'mat-' + (i + 1), [x, 0, z], 1, shade));
  const shells = [firework('rose', 'Gerbe rose', '#fff3d0', '#ff5d94', 5), firework('or', 'Gerbe dorée', '#fffbe0', '#ffb02e', 6), firework('menthe', 'Gerbe menthe', '#f4ffe6', '#4fe0b5', 7), firework('lilas', 'Gerbe lilas', '#ffe9ff', '#b07cff', 8)];
  const bursts = BURSTS.map(({ id, at }, i) => b.place(shells[i], 'feu-' + id, [at[0], BACKSTAGE, at[2]], .02, shade));
  return b.group('jardin', 'Jardin et fête', b.group('verger', 'Verger', b.place(distance(), 'lointain', [0, 0, 0], 1, shade), b.group('cerisiers', 'Branches de cerisier', ...limbs), bundle(b, 'hortensias', 'Hortensias', bushes)),
    b.group('air', 'Vie dans l’air', ...flying, b.place(petals(), 'petales', [0, 3.5, 0], 1, shade), b.place(motes(), 'poussiere', [0, 0, 0], 1, shade), b.place(fallen(), 'petales-tombes', [0, 0, 0], 1, shade)),
    b.group('lanternes', 'Lanternes', ...lanterns, ...souls), b.group('guirlandes', 'Guirlandes', ...poles, ...wires, ...glowing),
    b.group('soiree', 'Feux de la soirée', ...bursts, b.place(fireflies(), 'lucioles', [0, BACKSTAGE, 0], 1, shade)));
}
