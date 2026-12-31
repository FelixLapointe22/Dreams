import type { Point3 } from '../../types.ts';
import { dot, polar, stroke, randomSequence, turn, up } from '../marks.ts';
import { front, right, type SceneBuilder } from '../sceneBuilder.ts';
import { riverbank } from '../riverbank.ts';
import { STUDIO_FLOOR } from '../studioFloor.ts';
import { stone } from './ferns.ts';
import { willows } from './willows.ts';
import { moon, moonstone } from './moon.ts';
import { moth, chrysalis } from './moth.ts';
import { grove, model, recipe, shade } from './paint.ts';

const pool: Point3 = [0.1, -0.09, -11];
const aqua = ['#101a59', '#133079', '#1351a5', '#1368b6', '#1a9dcc', '#57ddf5', '#baf2fa'];

function reflections() {
  const rng = randomSequence(55);
  const ripples = stroke('Ondes indigo', { profile: 1, anisotropy: 3.52, glow: 0.34, roughness: 0.24, waxMetal: 0.24 });
  const light = stroke('Chemin de lune', {
    profile: 1,
    anisotropy: 4.83,
    glow: 1.12,
    roughness: 0.38,
    recipe: recipe(160, 9),
  });
  const glints = stroke('Reflets mouvants', {
    profile: 1,
    anisotropy: 4.14,
    glow: 0.9,
    roughness: 0.23,
    effect: 3,
    effectAmount: 0.47,
  });
  for (let i = 0; i < 2060; i++) {
    const a = turn * rng(),
      r = Math.sqrt(rng()) * 3.08;
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    const n: Point3 = [rng() * 0.11 - 0.055, 1, rng() * 0.12 - 0.06];
    const c = shade(aqua, 0.36 + 0.54 * rng() - (0.35 * r) / 3);
    dot(
      ripples,
      [x, 0.012 + 0.011 * rng(), z],
      0.025 + rng() * 0.048,
      c,
      n,
      [1, 0, 0.25 * Math.sin(z * 6)],
      0.32 + 0.51 * rng()
    );
    if (i % 8 === 0) dot(glints, [x, 0.041, z], rng() * 0.026 + 0.009, aqua[4], up, right, rng() * 0.48 + 0.11);
  }
  // The broken line remains visible from the bank even when the moon is
  // outside the screen-space reflection rays.
  for (let i = 0; i < 106; i++) {
    const t = i / 105,
      z = 1.72 - t * 4.69;
    const width = 0.21 + 0.28 * t + 0.132 * Math.sin(t * 36);
    const x = 0.09 + 0.31 * t + 0.081 * Math.sin(t * 15) + (rng() - 0.5) * width;
    const c = shade(['#598bea', '#9bdffa', '#fff4cf', '#fff4ba'], 0.34 + 0.65 * rng());
    dot(light, [x, 0.045, z], 0.012 + 0.106 * width * rng(), c, up, [1, 0, 0.061 * Math.cos(t * 88)], 0.48 + 0.49 * rng());
    dot(glints, [x - 0.11, 0.059, z], 0.011 + 0.051 * rng(), '#ffecb5', up, right, 0.66);
  }
  return model('onde', 'Ruban de lune', 1, [], [ripples, light, glints]);
}

function lotus() {
  const rng = randomSequence(53);
  const leaf = stroke('Feuilles flottantes', { profile: 1, roughness: 0.4, glow: 0.33, waxMetal: -0.23 });
  const petal = stroke('Corolle de nacre', { profile: 8, anisotropy: 1.05, glow: 0.51, waxMetal: -0.6, roughness: 0.57 });
  const heart = stroke('Pollen chaud', { glow: 1.52, effect: 5, effectAmount: 0.29 });
  for (const [x, z, r, angle] of [
    [0, 0, 0.4, 0.73],
    [-0.32, 0.37, 0.258, 0.73],
    [0.49, 0.03, 0.23, 2.7],
  ]) {
    for (let j = 0; j < 224; j++) {
      const t = j / 224,
        a = (j * 2.4) % turn;
      if (a < 0.34) continue;
      const c = Math.cos(a + angle),
        s = Math.sin(a + angle),
        d = r * Math.sqrt(t);
      const ink = shade(['#1c594d', '#277666', '#509650', '#a0be45', '#d1db6d'], 0.31 + 0.36 * rng() + 0.36 * t ** 2);
      dot(leaf, [x + d * c, 0.009 + t * t * 0.029, z + d * s], 0.168 * r, ink, [-c * 0.17, 1, -s * 0.17], [c, 0, s]);
    }
  }
  for (let ring = 0; ring < 3; ring++)
    for (let i = 0; i < 9 - ring * 2; i++) {
      const a = (turn * i) / (9 - ring * 2) + ring * 0.54;
      for (let j = 0; j < 6; j++) {
        const t = j / 6,
          r = (0.061 + 0.187 * t) * (1 - 0.24 * ring),
          h = 0.043 + 0.039 * ring + 0.163 * t * t + 0.065 * ring * t;
        const color = shade(
          ['#861755', '#dd387f', '#ff71aa', '#ffb1bc', '#ffe8c1'],
          0.12 + 0.68 * t + 0.12 * rng() + 0.054 * ring
        );
        const n: Point3 = [-Math.cos(a) * (t + 0.45 * ring), 0.81, -Math.sin(a) * (t + 0.45 * ring)];
        const tangent: Point3 = [-Math.sin(a), 0, Math.cos(a)];
        const p = polar([0, h, 0], r, a);
        const w = (0.039 + 0.043 * Math.sin(Math.PI * t)) * (1 - 0.18 * ring);
        dot(petal, p, w, color, n, tangent);
        dot(petal, p, w, color, [-n[0], -n[1], -n[2]], tangent);
      }
    }
  for (let j = 0; j < 23; j++) dot(heart, polar([0, 0.191 + 0.07 * rng(), 0], rng() * 0.054, rng() * turn), 0.026, '#ffcc52');
  return model('lotus', 'Lotus de lune', 1, [], [leaf, petal, heart]);
}

function falls() {
  const rng = randomSequence(872);
  const veil = stroke('Rideau d’eau', { profile: 1, anisotropy: 0.68, glow: 0.43, waxMetal: 0.21, roughness: 0.32 });
  const threads = stroke('Filets d’argent', { profile: 7, anisotropy: 0.31, glow: 0.55, effect: 3, effectAmount: 1 });
  const silver = stroke('Éclats de la chute', { profile: 1, anisotropy: 4.92, glow: 0.54, roughness: 0.35 });
  const spray = stroke('Embruns', { glow: 0.89, effect: 4, effectAmount: 0.77 });
  const foam = stroke('Moutons', { glow: 0.59, profile: 4, effect: 2, effectAmount: 0.38 });
  const rings = stroke('Remous', { profile: 1, anisotropy: 2.8, glow: 0.68 });
  for (let j = 0; j < 31; j++) {
    const x = 1.14 * (j / 30 - 0.5);
    const light = 0.24 + 0.41 * rng();
    for (let i = 0; i <= 36; i++) {
      const t = i / 36,
        y = 2.19 * (1 - t * t);
      const z =
        0.61 * t + 0.28 * Math.sin((t * Math.PI) / 2) + 0.074 * Math.sin(j * 1.32) + 0.021 * Math.cos(t * 16 + j * 0.72);
      const color = shade(aqua, light + 0.15 * rng() + 0.13 * Math.sin(3 * t));
      dot(veil, [x * (0.87 + t * 0.37), y, z], 0.082, color, [0, 1 - t ** 0.43, 1.64 * t], right, 0.92);
      if (i % 4 === 0)
        dot(
          threads,
          [x * (0.88 + t * 0.37), y + 0.037, z + 0.064],
          0.114,
          rng() > 0.46 ? '#95e8fc' : '#489aff',
          front,
          right,
          0.74
        );
      if (i > 2 && i % 2 === 0) {
        const c = j % 4 === 1 ? '#a7f5fc' : j % 3 === 2 ? '#3a99df' : '#065fbc';
        dot(
          silver,
          [x * (0.87 + t * 0.37), y + 0.02, z + 0.074],
          0.019 + 0.016 * rng(),
          c,
          [0, 1 - t ** 0.37, 1.64 * t],
          [0.17 * x, -4.38 * t, 0.65],
          0.48 + 0.35 * rng()
        );
      }
    }
  }
  for (let i = 0; i < 310; i++) {
    const a = rng() * turn,
      r = rng() * 0.74;
    const p = polar([0, 0.048, 0.89], r, a);
    dot(foam, p, 0.071 + 0.13 * rng(), i % 3 ? '#acecff' : '#ffffff', i % 2 ? front : up, right);
    dot(spray, polar([0, rng() * 0.15, 0.92], r, a), 0.013 + 0.033 * rng(), '#dcfaff', front, right);
  }
  for (const r of [0.74, 0.91, 1.18])
    for (let i = 0; i < 75; i++) {
      const a = (Math.PI * i) / 75;
      dot(
        rings,
        polar([0, 0.026, 0.91], r + 0.019 * Math.sin(a * 12), a),
        0.028 + 0.018 * rng(),
        '#68d9f4',
        up,
        [Math.sin(a), 0, -Math.cos(a)],
        0.5 + 0.21 * rng()
      );
    }
  return model('cascade', 'Cascade · Filaments et embruns', 1, [], [veil, threads, silver, spray, foam, rings]);
}

export function clearing(b: SceneBuilder) {
  const sky = b.place(moon(), 'pleine-lune', [1.64, 4.21, -22.12], 1.14, { castShadow: false });
  const slab = b.place(moonstone(), 'belvedere', [0, 0.024, -8]);
  const disk = b.place(STUDIO_FLOOR, 'cadran', [0, 0.044, -8], 1.572 / 16, {
    tintHex: '#dfb3e2',
    tintAmount: 1,
    tag: 'Cadran de lune',
    castShadow: false,
  });
  const water = b.place(STUDIO_FLOOR, 'bassin', pool, 3.13 / 16, {
    tintHex: '#236fcc',
    tintAmount: 1,
    castShadow: false,
    tag: 'Eau de lune',
    reflections: true,
    reflectionIntensity: 0.52,
  });
  const glints = b.place(reflections(), 'reflet', pool, 1, { castShadow: false });
  const flower = lotus(),
    flowers: string[] = [];
  for (const [j, [x, z, k]] of [
    [-1.39, -9.98, 0.81],
    [-2.03, -10.41, 0.47],
    [-0.98, -11.13, 0.56],
    [chrysalis[0], chrysalis[2], 0.91],
    [2.38, -10.73, 0.41],
    [1.67, -12.71, 0.52],
    [-0.73, -13.27, 0.46],
  ].entries())
    flowers.push(
      b.place(flower, j === 3 ? 'lotus-de-soie' : 'nenuphar-' + j, [x, -0.045, z], k, {
        rotationY: 2.39 * j,
        castShadow: false,
      })
    );
  const stoneModel = stone(),
    rim: string[] = [],
    wall: string[] = [];
  const rng = randomSequence(475);
  for (let j = 0; j < 37; j++) {
    const a = (turn * j) / 37;
    const r = 3.24 + 0.17 * rng();
    const x = 0.1 + r * Math.cos(a),
      z = -11 + r * Math.sin(a);
    if (Math.hypot(x, z + 8) < 1.96 || (x < -2 && z < -10.65)) continue;
    const size = 1.05 + 0.64 * rng(),
      height = 0.58 + 0.71 * rng(),
      rotationY = turn * rng();
    // Keep the full approach to the north bridge clear of the rock lip.
    if (x < -1.6 && z > -9.95) continue;
    rim.push(
      b.place(stoneModel, 'galet-' + j, [x, 0.015, z], size, {
        scaleY: height,
        rotationY,
        tintHex: '#386286',
        tintAmount: 0.32,
      })
    );
  }
  for (const [j, [x, y, z, scale, h]] of [
    [-3.3, 0.31, -13.55, 3.9, 1.6],
    [-4.1, 1.04, -13.18, 3.6, 1.85],
    [-2.84, 1.42, -13.94, 2.5, 1.14],
    [-1.57, 0.55, -14.12, 2.64, 1.58],
    [-4.5, 0.36, -11.97, 3.34, 1.59],
    [-3.11, 0.02, -11.64, 1.49, 0.95],
  ].entries())
    wall.push(b.place(stoneModel, 'chute-' + j, [x, y, z], scale, { scaleY: h, rotationY: j * 1.66 }));
  // Borrow two editable models from the offline riverbank collection.
  const reeds = riverbank('reeds'),
    silk = riverbank('glints');
  const shore = b.group(
    'joncs',
    'Roseaux et éclats',
    b.place(reeds, 'joncs-ouest', [-2.6, 0.03, -10.31], 1.01, {
      rotationY: 0.44,
      tintHex: '#3aa395',
      tintAmount: 0.6,
      castShadow: false,
    }),
    b.place(reeds, 'joncs-est', [2.89, 0.07, -11.33], 0.98, {
      rotationY: 2.31,
      tintHex: '#6f7fc5',
      tintAmount: 0.53,
      castShadow: false,
    }),
    b.place(reeds, 'joncs-nord', [-1.2, 0.09, -13.72], 0.78, {
      rotationY: 1.57,
      tintHex: '#64bdbe',
      tintAmount: 0.56,
      castShadow: false,
    }),
    b.place(silk, 'eclats-ouest', [-1.28, -0.038, -11.95], 0.91, { castShadow: false }),
    b.place(silk, 'eclats-est', [1.32, -0.036, -10.12], 0.83, { castShadow: false })
  );
  const stream = b.place(falls(), 'cascade-du-bois', [-2.94, -0.041, -12.86], 1.13, { rotationY: -0.48, castShadow: false });
  b.group(
    'clairiere',
    'Clairière',
    b.group('table', 'Pierre de lune', slab, disk),
    sky,
    willows(b),
    b.group(
      'etang',
      'Étang de lune',
      water,
      glints,
      shore,
      moth(b),
      grove(b, 'nenuphars', 'Nénuphars', flowers),
      grove(b, 'plage', 'Rochers de rive', rim)
    ),
    b.group('chute', 'La chute', stream, ...wall)
  );
}
