import type { Point3 } from '../../types.ts';
import { dot, polar, randomSequence, stroke, turn, up } from '../marks.ts';
import { front, right, shape, type SceneBuilder } from '../sceneBuilder.ts';
import { model, recipe, shade, tuft } from './paint.ts';

export const stations: Point3[] = [
  [-1.8, 0, 6],
  [3, 0, 0],
  [-2.4, 0, -6],
];
const carmine = '#ee2467',
  velvet = '#a41151';
const skin = { profile: 1, roughness: 0.68, waxMetal: -0.38, glow: 0.32, recipe: recipe(124, 8, 0.23, 0.47) } as const;

// Build every freckle on the actual ellipsoid, including the ones that
// straddle the rolled lip. They survive orbiting, painting and duplication.
function cap() {
  const rng = randomSequence(1001);
  const cream = stroke('Écailles nacrées', {
    profile: 8,
    waxMetal: -0.28,
    glow: 0.35,
    roughness: 0.56,
    anisotropy: 1.53,
    recipe: recipe(91, 1, 0.28),
  });
  const glaze = stroke('Glacis de framboise', { profile: 1, roughness: 0.71, glow: 0.3, anisotropy: 1.9 });
  const lip = stroke('Ourlet grenat', { profile: 1, anisotropy: 1.74, waxMetal: -0.35, glow: 0.24 });
  const dome = (a: number, b: number, lift: number) => {
    const c = Math.cos(a),
      s = Math.sin(a),
      r = Math.cos(b),
      y = Math.sin(b);
    const position: Point3 = [c * r * (2.55 + lift), 0.22 + y * (1.61 + lift), s * r * (2.55 + lift)];
    const normal: Point3 = [(c * r) / 2.55, y / 1.61, (s * r) / 2.55];
    const tangent: Point3 = [s, 0, -c];
    return { position, normal, tangent };
  };
  for (let i = 0; i < 1200; i++) {
    const a = rng() * turn,
      b = Math.asin(rng());
    const { position, normal, tangent } = dome(a, b, 0.023);
    dot(
      glaze,
      position,
      0.045 + rng() * 0.106,
      shade([velvet, '#f12765', '#ff5081', '#ff70a5'], 0.8 * rng() + 0.27 * b),
      normal,
      tangent,
      0.38 + rng() * 0.39
    );
  }
  for (const [latitude, count, radius, offset] of [
    [0.22, 11, 0.236, 0.04],
    [0.56, 9, 0.35, 0.34],
    [0.96, 7, 0.265, 0.72],
    [1.34, 4, 0.195, 0.1],
  ]) {
    for (let j = 0; j < count; j++) {
      const a = (turn * j) / count + offset + 0.085 * rng(),
        b = latitude + 0.13 * (rng() - 0.5);
      const size = radius * (0.78 + 0.5 * rng()),
        rose = (j + count) % 3 === 0;
      const colors = rose ? ['#f3559c', '#ff72c0', '#ff91c2'] : ['#ff96b0', '#ffd1d6', '#fff1dd'];
      for (let k = 0; k < 37; k++) {
        const d = Math.sqrt(k / 38) * size,
          x = Math.cos(k * 2.4) * d,
          y = 0.84 * Math.sin(k * 2.4) * d;
        const { position, normal, tangent } = dome(a + x / (2.56 * Math.cos(b)), b + y / 1.94, 0.065 + 0.018 * rng());
        dot(
          cream,
          position,
          size * (0.17 + 0.08 * rng()),
          shade(colors, 0.56 + (0.49 * y) / size + 0.5 * (rng() - 0.5)),
          normal,
          tangent
        );
      }
      const fleck = dome(a + size * 0.69, b - 0.08, 0.053);
      dot(cream, fleck.position, size * 0.24, rose ? '#ff80bc' : '#fff1e1', fleck.normal, fleck.tangent);
    }
  }
  for (let i = 0; i < 165; i++) {
    const a = (i * turn) / 165,
      h = Math.cos(a * 8) * 0.014;
    for (let k = 0; k < 3; k++) {
      const theta = k * 0.82;
      dot(
        lip,
        polar([0, 0.08 + h - 0.114 * Math.sin(theta), 0], 2.438 + 0.1 * Math.cos(theta), a),
        0.085,
        ['#dc1f5a', '#c91d44', '#ee4b37'][k],
        [Math.cos(theta) * Math.cos(a), -Math.sin(theta), Math.cos(theta) * Math.sin(a)],
        [Math.sin(a), 0, -Math.cos(a)]
      );
    }
  }
  return model(
    'chapeau',
    'Chapeau · Fraise des bois',
    0.77,
    [
      shape('Dôme', 'sphere', [0, 0.22, 0], [2.55, 1.61, 2.55], carmine, skin),
      shape('Assise', 'box', [0, -1.13, 0], [2.8, 1.15, 2.8], velvet, { ...skin, cut: true, blend: 0.112 }),
      shape('Voûte', 'sphere', [0, -0.14, 0], [2.43, 0.67, 2.43], '#b23631', { ...skin, cut: true, blend: 0.064 }),
    ],
    [glaze, cream, lip]
  );
}

// Each of the sixteen folded vanes is a separate stroke. The ridges and
// hollows have different normals, so the point light sweeps across them.
function gills() {
  const rng = randomSequence(311);
  const fans = Array.from({ length: 16 }, (_, j) =>
    stroke('Lamelle ' + (j + 1), {
      profile: 1,
      anisotropy: 1.45,
      roughness: 0.78,
      waxMetal: -0.65,
      glow: 0.31,
      recipe: recipe(j, 9, 0.16, 0.42),
    })
  );
  const threads = stroke('Soies de miel', { profile: 7, anisotropy: 0.37, glow: 0.39, roughness: 0.7 });
  for (const [j, fan] of fans.entries()) {
    for (let k = 0; k <= 24; k++) {
      const t = k / 24,
        r = 0.395 + t * 2.03;
      for (let i = -5; i <= 5; i++) {
        const q = i / 5,
          a = ((j + 0.5 * q) * turn) / 16 + 0.044 * Math.sin(3 * t);
        const c = Math.cos(a),
          s = Math.sin(a),
          h = Math.cos(q * Math.PI);
        const lift = 0.035 + 0.03 * t - (0.108 + 0.09 * h) * Math.sin(t * Math.PI) - 0.079 * h;
        const slope = -0.94 * Math.sin(q * Math.PI),
          m = (t - 0.5) * 0.32;
        const n: Point3 = [m * c + slope * s, -1, m * s - slope * c];
        const tangent: Point3 = [c, m, s];
        const p: Point3 = [r * c, lift, r * s];
        const tone = 0.51 + 0.39 * h + 0.18 * (rng() - 0.5) - 0.24 * t;
        dot(fan, p, 0.047 + 0.024 * r, shade(['#91312d', '#d84b1f', '#f58527', '#ffbc4b', '#ffe18d'], tone), n, tangent);
        if (i % 3 === 0)
          dot(threads, [p[0], lift - 0.009, p[2]], 0.047, i === 0 ? '#fff39c' : '#ffa02b', n, [-s, 0, c], 0.71);
      }
    }
  }
  return model('lamelles', 'Rosace · Seize lamelles de miel', 1, [], [...fans, threads]);
}

function stem() {
  const rng = randomSequence(552);
  const fibres = stroke('Fibres du pied', { profile: 7, anisotropy: 0.55, glow: 0.26, roughness: 0.84 });
  const velvet = stroke('Jupon de mousse', { profile: 8, glow: 0.25, anisotropy: 1.25, recipe: recipe(452, 1) });
  const bark = { glow: 0.21, waxMetal: -0.36, roughness: 0.75, profile: 1, recipe: recipe(34, 9) } as const;
  for (let j = 0; j < 86; j++) {
    const a = (j * turn) / 86,
      value = rng();
    for (let k = 0; k < 14; k++) {
      const t = (k + 0.43 * rng()) / 14,
        h = t * 2.78;
      const r = Math.max(0.486, (1.055 * (4.72 - h)) / 4.94) + 0.016 + 0.028 * Math.sin(Math.PI * t);
      const th = a + 0.069 * Math.sin(t * 4 + a);
      const tone = value * 0.53 + t * 0.34 + 0.28 * rng();
      dot(
        fibres,
        polar([0, h, 0], r, th),
        0.085 + 0.05 * rng(),
        shade(['#9c537b', '#d37392', '#ffa394', '#ffdcaf', '#ffb436'], tone),
        [Math.cos(th), 0.16, Math.sin(th)],
        [Math.sin(th), 0, -Math.cos(th)],
        0.55 + 0.41 * rng()
      );
    }
    if (j % 3 === 0)
      tuft(
        velvet,
        polar([0, 0.05, 0], 0.966, a),
        [0.187, 0.15 + 0.21 * rng(), 0.185],
        ['#253324', '#4e6d2d', '#9bb726', '#f2cf3c'],
        24,
        rng
      );
  }
  const base = model(
    'pied',
    'Pied de soie',
    0.83,
    [
      shape('Pied évasé', 'cone', [0, 2.25, 0], [1.055, 2.47, 1.055], '#f0a09a', bark),
      shape('Col', 'cylinder', [0, 1.86, 0], [0.473, 1.34, 0.473], '#ffcfab', { ...bark, blend: 0.24 }),
      shape('Collerette', 'sphere', [0, 2.93, 0], [0.735, 0.193, 0.735], '#ffad57', { ...bark, blend: 0.106 }),
    ],
    [fibres, velvet]
  );
  base.surfaceStrokes = [
    {
      id: 'Stries de la collerette',
      action: 'apply',
      hardness: 0.56,
      values: { comb: { alignment: 0.95, spread: 9 }, glow: 0.32, profile: 9, recipe: recipe(117, 1) },
      samples: Array.from({ length: 12 }, (_, i) => {
        const a = (turn * i) / 12;
        return {
          anchor: 'Col',
          position: polar([0, 2.39, 0], 0.473, a),
          normal: [Math.cos(a), 0, Math.sin(a)],
          radius: 0.61,
          strength: 1,
          direction: up,
        };
      }),
    },
  ];
  return base;
}

function spores() {
  const rng = randomSequence(897);
  const drifting = stroke('Pollen montant', { profile: 8, glow: 3.15, effect: 4, effectAmount: 0.78, anisotropy: 1.4 });
  const motes = stroke('Points d’or', { glow: 2.9, effect: 5, effectAmount: 0.83 });
  const soft = stroke('Auréoles', { glow: 1.15 });
  for (let i = 0; i < 131; i++) {
    const a = turn * rng(),
      r = 0.85 + 1.44 * rng(),
      h = 0.22 + 2.33 * rng();
    const p = polar([0, h, 0], r, a);
    const size = 0.006 + 0.017 * rng() ** 2;
    const color = i % 3 ? '#ffb827' : '#ffdc56';
    if (i % 4) dot(drifting, p, size, color, front, right);
    else {
      for (const n of [front, right, up]) dot(motes, p, size * 1.49, color, n);
      dot(soft, p, size * 5.6, '#ff991a', front, right, 0.19);
    }
  }
  return model('spores', 'Spirale de lucioles', 1, [], [drifting, motes, soft]);
}

export function lanterns(b: SceneBuilder) {
  const capModel = cap(),
    stemModel = stem(),
    gillModel = gills(),
    points = spores();
  const clouds: string[] = [];
  const lights = stations.map(([x, y, z], i) => {
    const letter = 'abc'[i];
    // A gentle tilt exposes the red lip from the gate. The smaller
    // far silhouettes leave a window for the moon between B and C.
    const lift: Point3 = [x, i === 0 ? 3.205 : i === 1 ? 3.04 : 3.13, z];
    const width = [1, 0.959, 0.927][i];
    const canopy = { scaleX: width, scaleZ: width, rotationX: i === 0 ? 0.119 : 0 };
    clouds.push(b.place(points, 'spores-' + letter, [x, y, z], 1, { rotationY: i * 2, castShadow: false }));
    return b.group(
      'veilleuse-' + letter,
      ['A · Le porche', 'B · Le virage', 'C · La clairière'][i],
      b.place(stemModel, 'pied-' + letter, [x, y, z], 1, { rotationY: i * 1.34 }),
      b.place(capModel, 'chapeau-' + letter, lift, 1, { ...canopy, rotationY: [0, -0.15, 1.53][i] }),
      b.place(gillModel, 'lamelles-' + letter, lift, 1, {
        ...canopy,
        castShadow: false,
        tintHex: '#ffac33',
        tintAmount: i === 0 ? 0.17 : 0,
      })
    );
  });
  b.group('veilleuses', 'Veilleuses', ...lights);
  b.group('spores', 'Pollen des trois veilleuses', ...clouds);
}
