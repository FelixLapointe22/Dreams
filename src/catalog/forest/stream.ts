import type { Point3 } from '../../types.ts';
import { dot, randomSequence, stroke, turn, up } from '../marks.ts';
import { type SceneBuilder, shape } from '../sceneBuilder.ts';
import { stone } from './ferns.ts';
import { grove, model, recipe, shade, tuft } from './paint.ts';
import { brook, curve } from './paths.ts';

function footbridge() {
  const rng = randomSequence(850);
  const bark = stroke('Écorce striée', { profile: 1, anisotropy: 3.48, glow: 0.21, recipe: recipe(7, 9) });
  const moss = stroke('Lichens des berges', { profile: 8, anisotropy: 1.28, glow: 0.33, recipe: recipe(607, 1) });
  const grain = stroke('Veines du cœur', {
    profile: 1,
    anisotropy: 3.61,
    roughness: 0.71,
    glow: 0.28,
    recipe: recipe(24, 8, 0.12),
  });
  const nails = stroke('Clous de cuivre', { profile: 1, glow: 0.44, roughness: 0.34, waxMetal: 0.74 });
  for (const side of [-1, 1]) {
    for (let j = 0; j < 14; j++) {
      const a = (j / 14) * Math.PI * 0.89;
      for (let i = 0; i <= 28; i++) {
        const t = i / 28,
          x = 4.4 * t - 2.2;
        const h = -0.085 - (1 - Math.cos(a)) * (0.36 - 0.236 * Math.sin(Math.PI * t));
        const z = side * (0.674 + 0.089 * Math.sin(a) + 0.049 * Math.sin(7 * t + j * 0.61));
        dot(
          bark,
          [x, h, z],
          0.048 + 0.03 * rng(),
          shade(['#382342', '#71405b', '#a36257', '#d98659'], 0.76 * rng() + 0.33 * Math.cos(a)),
          [0, Math.cos(a), side * Math.sin(a)],
          [1, 0.064 * Math.cos(t * 7), 0]
        );
      }
    }
    for (let j = 0; j < 23; j++) {
      if (j % 4 === 1) continue;
      const t = j / 22;
      tuft(
        moss,
        [(t - 0.5) * 4.23, 0.018 * rng(), side * (0.68 + 0.048 * Math.cos(17 * t))],
        [0.12 + 0.103 * rng(), 0.037 + 0.11 * rng(), 0.11],
        ['#265040', '#4e7037', '#83a237', '#ccc847', '#ebdb66'],
        24,
        rng
      );
    }
    for (const x of [-1.59, 1.59]) {
      dot(nails, [x, 0.029, side * 0.478], 0.061, '#643f3c', up);
      dot(nails, [x, 0.052, side * 0.478], 0.047, '#ffa344', up);
    }
  }
  const timberScale = ['#42233a', '#67344a', '#894046', '#af6058', '#d28361', '#e6a378'];
  for (let j = 0; j < 21; j++) {
    const z0 = (j - 10) * 0.061,
      color = shade(timberScale, rng());
    const grainZ = (x: number) => {
      const knot = Math.exp(-((x + 0.39) ** 2 / 0.14 + (z0 - 0.13) ** 2 / 0.032));
      return (
        z0 + 0.073 * Math.sin(2.16 * x + z0 * 4) + 0.016 * Math.cos(7 * x + j * 0.86) + Math.sign(z0 - 0.13) * 0.13 * knot
      );
    };
    for (let x = -2.09; x < 2.13; x += 0.106 + rng() * 0.095) {
      const z = grainZ(x);
      dot(
        grain,
        [x, 0.024 + 0.006 * rng(), z],
        0.021 + 0.036 * rng(),
        color,
        up,
        [1, 0, (grainZ(x + 0.02) - z) * 50],
        0.41 + 0.51 * rng()
      );
    }
  }
  for (let j = 1; j < 6; j++)
    for (let i = 0; i < 16; i++) {
      const a = (turn * i) / 16;
      dot(
        grain,
        [-0.39 + 0.047 * j * Math.cos(a), 0.044, 0.115 + 0.017 * j * Math.sin(a)],
        0.017,
        timberScale[j % 2 ? 1 : 4],
        up,
        [-2 * Math.sin(a), 0, Math.cos(a)]
      );
    }
  const timber = { profile: 1, roughness: 0.76, glow: 0.24, recipe: recipe(73, 9, 0.32, 0.43) } as const;
  const log = model(
    'tronc',
    'Tronc-pont · Bois de cœur',
    0.47,
    [
      shape('Tablier', 'box', [0, -0.27, 0], [2.2, 0.27, 0.78], '#a36962', timber),
      shape('Cintrage', 'sphere', [0, -0.73, 0], [2.18, 0.57, 1.12], '#4f3244', { ...timber, cut: true, blend: 0.039 }),
    ],
    [bark, moss, grain, nails]
  );
  log.edges = { strength: 0.68, angle: 51 };
  return log;
}

function current() {
  const rng = randomSequence(843);
  const water = stroke('Courant', {
    profile: 1,
    anisotropy: 1.85,
    glow: 0.27,
    roughness: 0.32,
    waxMetal: 0.18,
    recipe: recipe(62, 8),
  });
  const froth = stroke('Eau vive', {
    profile: 1,
    anisotropy: 3.68,
    effect: 3,
    effectAmount: 0.86,
    glow: 0.52,
    roughness: 0.27,
  });
  const pearls = stroke('Bouillons', { glow: 0.71, profile: 4, effect: 5, effectAmount: 0.34 });
  for (let j = 0; j < 15; j++)
    for (let i = 0; i < 18; i++) {
      const x = (j - 7) * 0.133 + 0.1 * (rng() - 0.5),
        z = (i - 8.5) * 0.18 + 0.17 * (rng() - 0.5);
      const d = x + 0.094 * Math.sin(z * 4 + j * 0.49);
      const p: Point3 = [d, 0.01 + 0.014 * rng(), z];
      const axis: Point3 = [0.37 * Math.cos(z * 4 + j * 0.49), 0, 1];
      const color = shade(['#182f84', '#005595', '#0085be', '#0ac2dd', '#53e6f3'], 0.23 + 0.54 * rng() - 0.24 * Math.abs(x));
      dot(water, p, 0.102 + 0.04 * rng(), color, [0.08 * rng() - 0.04, 1, 0.07 * Math.sin(i * 0.44)], axis);
      if (rng() > 0.31)
        dot(froth, [d, 0.036, z], 0.012 + 0.032 * rng(), rng() > 0.33 ? '#27bbea' : '#b3efff', up, axis, 0.43 + 0.41 * rng());
      if (Math.abs(z - 0.43 + 0.12 * Math.sin(x * 8)) < 0.128 || (Math.abs(x) > 0.81 && rng() > 0.6)) {
        dot(pearls, [d, 0.041, z], 0.046 + 0.078 * rng(), '#79daf7', up, axis, 0.67);
        for (let k = 0; k < 3; k++)
          dot(pearls, [d + 0.13 * rng(), 0.049, z + 0.22 * rng()], 0.015 + 0.043 * rng(), '#c3f9ff', up, axis, 0.74);
      }
    }
  return model('courant', 'Rapides du ruisseau', 1, [], [water, froth, pearls]);
}

export function stream(b: SceneBuilder) {
  const log = footbridge(),
    chunk = current(),
    ridge = stone(),
    rng = randomSequence(693);
  const path = curve(brook),
    rapids: string[] = [],
    stones: string[] = [];
  for (let i = 0; i < 11; i++) {
    const t = (i + 0.5) / 11,
      p = path.getPointAt(t),
      d = path.getTangentAt(t);
    rapids.push(
      b.place(chunk, 'rapide-' + i, [p.x, -0.107, p.z], 1, {
        scaleZ: 0.92,
        scaleX: 1 + 0.17 * rng(),
        rotationY: -Math.atan2(d.x, d.z),
        castShadow: false,
      })
    );
  }
  for (let i = 0; i < 36; i++) {
    const t = (i + 0.5) / 36,
      p = path.getPointAt(t),
      d = path.getTangentAt(t);
    for (const side of [-1, 1]) {
      const x = p.x + side * d.z * 1.06,
        z = p.z - side * d.x * 1.06;
      if (
        Math.abs(z + 7.3) < 1.18 ||
        Math.abs(z - 3) < 1.17 ||
        Math.hypot(x, z + 11) < 3.6 ||
        (x / 11.8) ** 2 + (z / 15.8) ** 2 > 0.97 ||
        (z > 4.19 && x > -4.84)
      )
        continue;
      const small = side < 0 && z > -6 && z < 3;
      stones.push(
        b.place(ridge, 'berge-' + stones.length, [x, -0.084, z], 0.75 + 0.65 * rng(), {
          rotationY: t * 24,
          scaleY: small ? 0.96 : 1 + 0.77 * rng(),
          tintHex: '#346f7e',
          tintAmount: 0.12,
        })
      );
    }
  }
  b.group(
    'ruisseau',
    'Ruisseau',
    b.group(
      'ponts',
      'Les deux ponts',
      b.place(log, 'pont-haut', [-6, 0.021, -7.3], 1, { tag: 'Pont de la cascade' }),
      b.place(log, 'pont-bas', [-6, 0.021, 3], 1, { rotationY: Math.PI, tag: 'Pont du retour' })
    ),
    b.group('rapides', 'Rapides', ...rapids),
    grove(b, 'berges', 'Berges', stones)
  );
}
