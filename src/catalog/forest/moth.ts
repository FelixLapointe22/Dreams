import { CatmullRomCurve3, Vector3 } from 'three';
import type { Point3 } from '../../types.ts';
import { dot, randomSequence, stroke, turn } from '../marks.ts';
import { front, right, type SceneBuilder } from '../sceneBuilder.ts';
import { branch, model, recipe, shade } from './paint.ts';

const gold = '#ffcf63',
  cream = '#fff4be',
  iris = '#18133f';
const blues = ['#1e2461', '#194481', '#156ead', '#14b2cd', '#6fecdc', '#d3fcbe'];
const lilacs = ['#252064', '#4b318a', '#8145d1', '#bc6bdb', '#ee91e9', '#ffe3b3'];

// Paint one double-sided wing from its hinge outwards. The two instances
// rotate in opposite directions around that same hinge. The patterns, veins
// and eyespots line up on the reverse, including when seen across the lake.
function wing() {
  const rng = randomSequence(152);
  const scales = stroke('Écailles de soie', {
    profile: 1,
    anisotropy: 1.34,
    glow: 0.72,
    waxMetal: -0.4,
    roughness: 0.44,
    recipe: recipe(507, 8, 0.15),
  });
  const veins = stroke('Nervures et franges', { profile: 1, anisotropy: 1.66, glow: 0.62, roughness: 0.53 });
  const satin = stroke('Ocelles de nuit', { profile: 1, anisotropy: 1.37, glow: 0.52, roughness: 0.32, waxMetal: 0.21 });
  const gilt = stroke('Croissants de lumière', { profile: 1, anisotropy: 1.29, glow: 1.32, roughness: 0.26, waxMetal: 0.33 });
  const taper = stroke('Queues d’hirondelle', { profile: 1, anisotropy: 1.54, glow: 0.59 });
  const panels: Point3[][] = [
    [
      [0.043, 0.18, 0.01],
      [0.27, 0.401, 0.054],
      [0.61, 0.58, 0.019],
      [0.966, 0.644, -0.057],
      [0.93, 0.461, -0.033],
      [0.846, 0.264, 0.002],
      [0.754, 0.157, 0.029],
      [0.669, 0.035, 0.012],
      [0.466, -0.055, 0.032],
      [0.238, -0.062, 0.027],
      [0.061, -0.029, 0],
    ],
    [
      [0.583, 0.023, -0.011],
      [0.592, -0.114, 0.017],
      [0.494, -0.231, 0.028],
      [0.422, -0.325, 0.007],
      [0.351, -0.372, -0.011],
      [0.234, -0.337, 0.014],
      [0.147, -0.287, 0.031],
      [0.081, -0.202, 0.012],
      [0.041, -0.071, 0],
    ],
  ];
  for (const [j, points] of panels.entries()) {
    const rim = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
    const n = j ? 37 : 68;
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        p = rim.getPointAt(u),
        tangent = rim.getTangentAt(u);
      const root = j ? -0.035 : 0.046,
        length = Math.hypot(p.x, p.y - root);
      const along: Point3 = [p.x, p.y - root, p.z];
      const count = Math.ceil(length / 0.034);
      for (let k = 1; k <= count; k++) {
        const t = k / count,
          x = t * p.x,
          y = root + (p.y - root) * t;
        const z = t * p.z + 0.046 * Math.sin(t * Math.PI) + (j ? -0.024 : 0.014);
        const band = t + 0.038 * Math.sin(28 * u + j) + 0.024 * Math.sin(u * 51 + t * 3);
        const tone = 0.26 + 0.54 * Math.sin(Math.PI * t) + 0.12 * Math.cos(u * 33) + 0.23 * (rng() - 0.5);
        const c = band > 0.91 ? iris : band > 0.845 ? (j ? '#f896c7' : '#bdf7d5') : shade(j ? lilacs : blues, tone);
        for (const face of [-1, 1]) {
          const normal: Point3 = [0.1 * (t - 0.5) * face, 0.025 * face, face];
          dot(scales, [x, y, z], 0.018 + t * 0.011, c, normal, along);
          if (i % 7 === 0) dot(veins, [x, y, z + 0.009 * face], 0.012, iris, normal, along, 0.61);
          if (k === count) {
            dot(veins, [x, y, z + 0.013 * face], 0.013, gold, normal, tangent.toArray());
            if (i % 4 === 0) dot(gilt, [x * 0.955, y * 0.948, z + 0.018 * face], 0.013, cream, normal, tangent.toArray());
          }
        }
      }
    }
  }
  for (const [x, y, r, z] of [
    [0.584, 0.314, 0.155, 0.066],
    [0.329, -0.176, 0.104, 0.061],
  ]) {
    for (let k = 0; k < 187; k++) {
      const a = k * 2.4,
        d = Math.sqrt(k / 187),
        dx = d * Math.cos(a),
        dy = d * Math.sin(a);
      const color = d > 0.94 ? iris : d > 0.84 ? gold : d > 0.72 ? '#9c4b90' : d > 0.62 ? '#43318b' : iris;
      const moon = d < 0.565 && Math.hypot(dx - 0.29, dy - 0.14) > 0.479;
      const star = Math.hypot(dx - 0.29, dy - 0.13) < 0.125;
      for (const face of [-1, 1]) {
        const ink = moon || star ? gilt : satin;
        dot(
          ink,
          [x + r * dx, y + r * dy, z * face + 0.027],
          0.137 * r,
          star ? cream : moon ? gold : color,
          [0, 0, face],
          [Math.sin(a), -Math.cos(a), 0]
        );
      }
    }
  }
  branch(
    taper,
    [
      [0.38, -0.258, 0, 0.046],
      [0.343, -0.398, -0.01, 0.028],
      [0.405, -0.56, -0.076, 0.019],
      [0.484, -0.653, -0.066, 0.026],
      [0.482, -0.69, -0.046, 0.008],
    ],
    blues,
    rng,
    7
  );
  for (const face of [-1, 1]) dot(gilt, [0.481, -0.663, -0.066 + 0.021 * face], 0.022, gold, [0, 0, face], [0.21, -1, 0]);
  return model('aile', 'Aile de lune · Deux ocelles', 1, [], [scales, veins, satin, gilt, taper]);
}

function thorax() {
  const rng = randomSequence(159);
  const down = stroke('Duvet de nacre', { profile: 8, anisotropy: 1.27, glow: 0.6, waxMetal: -0.48, recipe: recipe(377, 1) });
  const feelers = stroke('Antennes de cuivre', { profile: 1, anisotropy: 1.49, glow: 0.77, waxMetal: 0.64 });
  const eyes = stroke('Perles d’ambre', { glow: 1.93, profile: 1, effect: 5, effectAmount: 0.37 });
  const motes = stroke('Sillage de poussière', { glow: 1.63, effect: 4, effectAmount: 0.64 });
  branch(
    down,
    [
      [0, -0.296, 0, 0.015],
      [0, -0.205, 0.044, 0.033],
      [0, -0.09, 0.056, 0.05],
      [0, 0.029, 0.042, 0.073],
      [0, 0.126, 0.043, 0.042],
      [0, 0.187, 0.058, 0.053],
      [0, 0.213, 0.064, 0.016],
    ],
    [iris, '#592e7e', '#de815e', gold, cream],
    rng,
    13,
    0.85
  );
  for (const side of [-1, 1]) {
    branch(
      feelers,
      [
        [side * 0.021, 0.174, 0.061, 0.012],
        [side * 0.067, 0.303, 0.108, 0.009],
        [side * 0.174, 0.399, 0.064, 0.007],
        [side * 0.215, 0.424, 0.031, 0.012],
      ],
      ['#b44843', gold, cream],
      rng,
      5
    );
    dot(eyes, [side * 0.217, 0.428, 0.036], 0.021, cream, front, right);
    dot(eyes, [side * 0.045, 0.175, 0.091], 0.022, '#ffb630', front, right);
  }
  for (let i = 0; i < 61; i++) {
    const q = rng() * turn;
    dot(
      motes,
      [0.3 * Math.cos(q), -0.25 - 0.44 * rng(), 0.21 * Math.sin(q)],
      0.008 + 0.01 * rng(),
      i % 3 ? gold : '#81fffb',
      front,
      right
    );
  }
  return model('papillon', 'La fileuse de lune', 1, [], [down, feelers, eyes, motes]);
}

export const chrysalis: Point3 = [1.53, 0.397, -10.86];
export const flight: Point3 = [1.48, 1.135, -10.63];
export const wings = ['aile-gauche', 'aile-droite'];

export function moth(b: SceneBuilder) {
  const feathers = wing();
  const pose = { rotationY: 0.32, castShadow: false };
  const body = b.place(thorax(), 'fileuse', [...chrysalis], 0.27, { ...pose, tag: 'Fileuse' });
  const left = b.place(feathers, wings[0], [...chrysalis], 0.27, { ...pose, rotationY: 0.32 + Math.PI + 0.19 });
  const right = b.place(feathers, wings[1], [...chrysalis], 0.27, { ...pose, rotationY: 0.32 - 0.19 });
  return b.group('papillon', 'La fileuse de lune', body, left, right);
}
