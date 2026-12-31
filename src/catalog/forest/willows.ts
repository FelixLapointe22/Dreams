import type { Point3 } from '../../types.ts';
import { dot, polar, randomSequence, stroke, turn, up } from '../marks.ts';
import { front, right, type SceneBuilder } from '../sceneBuilder.ts';
import { branch, model, recipe, shade, tuft } from './paint.ts';

const grain = ['#161734', '#2a1e47', '#432658', '#613463', '#8b456c', '#b96a83', '#e49788'];
const canopy = ['#131538', '#1b2157', '#363188', '#5536a5', '#9748c8', '#ca71e2'];

// A tree grows out over the lake, curls back towards the bank and splits
// into two long limbs. The apron of roots runs down the face of the rock.
function willow() {
  const rng = randomSequence(947);
  const bark = stroke('Bois de violette', {
    profile: 1,
    anisotropy: 1.94,
    glow: 0.38,
    roughness: 0.89,
    recipe: recipe(8, 8, 0.22, 0.48),
  });
  const vines = stroke('Lianes tressées', { profile: 1, anisotropy: 1.61, glow: 0.4, roughness: 0.64 });
  const boughs = stroke('Feuilles du saule', { profile: 8, anisotropy: 1.13, glow: 0.32, recipe: recipe(33, 1) });
  const tassels = stroke('Grappes au vent', { profile: 8, anisotropy: 0.78, glow: 0.5, effect: 1, effectAmount: 0.45 });
  const lantern = stroke('Pétales de verre', { profile: 8, anisotropy: 0.8, glow: 0.96, roughness: 0.44, waxMetal: -0.34 });
  const gloss = stroke('Lumière des gouttes', { glow: 1.44, effect: 5, effectAmount: 0.39 });
  const lichen = stroke('Mousse bleue', { profile: 8, glow: 0.28, roughness: 0.79, recipe: recipe(104, 1) });
  branch(
    bark,
    [
      [0.22, 0.62, 0, 1.01],
      [0.03, 1.39, 0.065, 0.66],
      [-0.258, 2.19, 0.093, 0.43],
      [-0.006, 3.2, -0.183, 0.36],
      [0.566, 4.29, -0.31, 0.29],
      [0.49, 5.47, 0.09, 0.235],
      [0.18, 6.14, 0.07, 0.13],
    ],
    grain,
    rng,
    16,
    2.29
  );
  branch(
    bark,
    [
      [-0.18, 2.26, 0.082, 0.36],
      [-0.59, 3.1, -0.011, 0.29],
      [-1.53, 3.71, 0.17, 0.208],
      [-1.79, 4.53, 0.43, 0.164],
      [-2.29, 5.1, 0.29, 0.083],
      [-3.12, 5.27, 0.19, 0.045],
    ],
    grain,
    rng,
    13,
    1.54
  );
  branch(
    bark,
    [
      [0.44, 4.12, -0.13, 0.274],
      [1.37, 4.63, 0.17, 0.241],
      [2.05, 4.4, 0.84, 0.17],
      [2.82, 4.67, 1.46, 0.09],
      [3.3, 5.18, 1.6, 0.05],
    ],
    grain,
    rng,
    11
  );
  for (let i = 0; i < 8; i++) {
    const a = i * 0.48 - 0.1,
      x = Math.cos(a),
      z = Math.sin(a);
    const spread = 1.48 + 0.58 * rng();
    branch(
      bark,
      [
        [0.13 * x, 2.62, 0.07 * z, 0.278],
        [x * 0.45 - 0.13, 1.71, 0.41 * z, 0.265],
        [x * 0.79, 1.08, 0.94 * z, 0.236],
        [x * 1.23, 0.79, 1.38 * z, 0.17],
        [x * spread, 0.18, 1.64 * z, 0.118],
        [x * (spread + 0.37), -0.12, 1.92 * z, 0.042],
      ],
      grain,
      rng,
      11,
      1.18
    );
    if (i % 2 === 0) continue;
    branch(
      vines,
      [
        [x * 0.5, 1.53, 0.56 * z, 0.074],
        [x * 0.73 + 0.24, 0.92, 1.08 * z, 0.102],
        [x * 1.47 + 0.11, 0.48, 1.16 * z, 0.069],
        [x * 2.04, 0.006, 0.95 * z, 0.025],
      ],
      grain,
      rng,
      7,
      0.91
    );
    tuft(
      lichen,
      [x * 1.16, 0.817, z * 1.37],
      [0.31, 0.13, 0.25],
      ['#102a45', '#18505f', '#337961', '#81b357', '#d0d85d'],
      47,
      rng
    );
  }
  // Leaves hang down from thread-like growths. The smaller gold tips use
  // the animated brush and remain just above head height.
  for (const [x, y, z, s] of [
    [-2.56, 5.26, 0.17, 1.14],
    [-1.71, 4.8, 0.41, 1.31],
    [-0.29, 6, 0.31, 1.67],
    [0.76, 5.54, 0.18, 1.36],
    [2.52, 4.87, 1.31, 1.38],
  ]) {
    tuft(boughs, [x, y, z], [s, 0.59 * s, 0.88 * s], canopy, 124, rng);
    for (let i = 0; i < 3; i++) {
      const a = i * 1.7 + 0.7,
        h = 0.56 + rng() * 0.77;
      const foot = polar([x, y - 0.19, z], s * 0.71, a);
      let tip: Point3 = foot;
      for (let j = 0; j < 15; j++) {
        const t = j / 14;
        tip = [foot[0] + 0.08 * Math.sin(a + t * 4), foot[1] - h * t, foot[2] + 0.105 * Math.cos(a + t * 6)];
        const c = shade(['#15345a', '#215178', '#3e8e94', '#7cd19e'], t * 0.55 + 0.24 * rng());
        dot(tassels, tip, 0.092 - 0.054 * t, c, front, [1, 0.31 * (j % 2 ? 1 : -1), 0]);
      }
      for (let j = 0; j < 5; j++) {
        const angle = (turn * j) / 5;
        dot(
          lantern,
          polar(tip, 0.041, angle, -0.057),
          0.056,
          j % 2 ? '#ff9655' : '#ffe69a',
          [Math.cos(angle), -0.21, Math.sin(angle)],
          [-Math.sin(angle), 0, Math.cos(angle)]
        );
      }
      dot(gloss, [tip[0], tip[1] - 0.096, tip[2] + 0.03], 0.19, '#ff9629', front, right, 0.31);
      dot(gloss, [tip[0], tip[1] - 0.138, tip[2]], 0.041, '#ffdb61', front, right);
    }
  }
  return model('saule', 'Saule aux grelots', 1, [], [bark, vines, boughs, tassels, lantern, gloss, lichen]);
}

export function hills() {
  const rng = randomSequence(528);
  const trees = stroke('Bosquets bleus', { profile: 8, anisotropy: 1.41, glow: 0.41, recipe: recipe(76, 1) });
  const heather = stroke('Reflets sur les collines', { profile: 7, anisotropy: 0.54, glow: 0.36 });
  for (let i = 0; i < 19; i++) {
    const x = (i - 9) * 0.46,
      y = 0.48 + 0.84 * rng(),
      z = -rng() * 0.84;
    const r = 0.39 + 0.66 * rng();
    tuft(trees, [x, y, z], [r, 0.53 * r, r], canopy, 44, rng);
    tuft(trees, [x, y * 0.38, z + 0.46], [r, 0.57 * r, 0.79 * r], ['#171a48', '#26245c', '#313a86', '#4963b0'], 38, rng);
    for (let j = 0; j < 9; j++) {
      const a = turn * rng();
      dot(heather, polar([x, y + 0.46 * r, z], r * 0.42, a), 0.12, '#af62cd', up, [Math.cos(a), 0, Math.sin(a)], 0.58);
    }
  }
  return model('horizon', 'Dernières collines', 1, [], [trees, heather]);
}

export function willows(b: SceneBuilder) {
  const tree = willow();
  return b.group(
    'saules',
    'Saules et lointains',
    b.place(tree, 'saule-est', [3.78, 0, -12.67], 1.14, { rotationY: -0.46, castShadow: false }),
    b.place(tree, 'saule-ouest', [-1.93, 0.11, -14.77], 0.89, { rotationY: 0.69, scaleY: 1.17, castShadow: false }),
    b.place(hills(), 'dernier-bois', [0.56, 0.17, -17.66], 1.16, { castShadow: false })
  );
}
