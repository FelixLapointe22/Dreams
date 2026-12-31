import type { Point3 } from '../../types.ts';
import { dot, polar, randomSequence, stroke, turn, up } from '../marks.ts';
import { front, right, type SceneBuilder, shape } from '../sceneBuilder.ts';
import { branch, grove, model, recipe, shade, tuft, type Knot } from './paint.ts';
import { bark } from './woods.ts';

const moss = ['#283634', '#627533', '#9db735', '#d1d852', '#f5da60'];
const origin: Point3 = [7, 0, 3.5];

function hollow() {
  const rng = randomSequence(101);
  const roots = stroke('Contreforts', { profile: 1, anisotropy: 1.83, glow: 0.21, recipe: recipe(233, 9, 0.29, 0.6) });
  const grain = stroke('Cernes de croissance', { profile: 1, anisotropy: 2.38, glow: 0.3 });
  const strands = stroke('Aubier et écorce', { profile: 7, anisotropy: 0.61, glow: 0.22 });
  const mosses = stroke('Mousses suspendues', { profile: 8, glow: 0.33, roughness: 0.74, recipe: recipe(16, 2) });
  const polypores = stroke('Polypores en étages', { profile: 1, anisotropy: 1.36, glow: 0.34, roughness: 0.69 });
  const gold = stroke('Liserés d’or', { profile: 1, anisotropy: 1.67, glow: 0.47, roughness: 0.44, waxMetal: 0.46 });
  const rind = { profile: 1, roughness: 0.92, glow: 0.16, recipe: recipe(813, 9, 0.24, 0.53) } as const;
  const cut = { ...rind, cut: true, blend: 0.11 };
  const shell = [
    shape('Souche', 'cylinder', [0, 1.53, 0], [2.05, 1.77, 2.05], '#723e4b', rind),
    shape('Bois tendre', 'cylinder', [0, 3.26, 0], [1.94, 0.061, 1.94], '#ca8762', { ...rind, blend: 0.083 }),
    shape('Chambre', 'cylinder', [0, 1.11, 0], [1.425, 1.967, 1.425], '#955659', cut),
    shape('Lanterneau', 'cylinder', [0, 3.24, 0], [0.608, 0.51, 0.608], '#c4885d', cut),
    shape('Seuils', 'box', [-0.09, 0.67, 0], [1.06, 1.12, 4.65], '#834655', cut),
    shape('Portes', 'cylinder', [-0.09, 1.7, 0], [1.06, 4.55, 0.958], '#99555a', { ...cut, rotate: [Math.PI / 2, 0, 0] }),
    shape('Œil de bœuf', 'cylinder', [-1.41, 1.96, -0.94], [0.43, 0.78, 0.47], '#cf8855', {
      ...cut,
      rotate: [Math.PI / 2, 0.98, 0],
    }),
  ];

  for (let i = 0; i < 112; i++) {
    const a = (turn * i) / 112,
      c = Math.cos(a),
      s = Math.sin(a);
    for (let j = 0; j < 8; j++) {
      const r = 0.68 + 0.17 * j + 0.033 * Math.sin(a * 3 + j * 0.25);
      dot(grain, polar([0, 3.346, 0], r, a), 0.037, j % 3 ? '#915048' : '#f1ac68', up, [-s, 0, c]);
    }
    if (i % 3 === 0 && rng() > 0.36)
      tuft(mosses, polar([0, 3.23, 0], 2.03, a), [0.22, 0.09 + 0.29 * rng(), 0.24], moss, 32, rng);
    for (let k = 0; k < 14; k++) {
      const y = k * 0.22 + 0.119 * rng();
      for (const side of [-1, 1]) {
        const r = side > 0 ? 2.068 : 1.398;
        const angle = a + 0.057 * Math.sin(y * 2 + 3 * a);
        const p = polar([0, y, 0], r, angle);
        if ((Math.abs(p[0]) < 1.045 && y < 2.83) || Math.hypot(p[0] + 1.41, y - 1.96, p[2] + 0.94) < 0.79) continue;
        const value = 0.35 + 0.18 * Math.sin(19 * a) + 0.29 * rng();
        dot(strands, p, 0.13, shade(bark, value), [side * c, 0, side * s], [s, 0, -c], 0.65);
      }
    }
  }
  for (const side of [-1, 1]) {
    const doorway: Knot[] = [];
    for (let j = 0; j <= 18; j++) {
      const a = (j / 18) * Math.PI,
        x = 1.153 * Math.cos(a);
      doorway.push([x, 1.51 + 1.31 * Math.sin(a), side * Math.sqrt(4.24 - x * x), 0.147]);
    }
    doorway.unshift([1.55, 0.03, side * 1.96, 0.23], [1.25, 0.72, side * 1.66, 0.17]);
    doorway.push([-1.25, 0.7, side * 1.68, 0.17], [-1.55, 0.03, side * 1.96, 0.22]);
    branch(roots, doorway, bark, rng, 12, 1.21);
    for (let i = 0; i < 6; i++) {
      const a = (side > 0 ? 0 : Math.PI) - 0.82 + i * 0.335;
      const x = Math.cos(a),
        z = Math.sin(a);
      if (side === -1 && z < -0.35) continue;
      branch(
        roots,
        [
          [x * 1.93, 2.61, z * 1.93, 0.19],
          [x * 2.06, 1.54, z * 2.06, 0.22],
          [x * 2.2, 0.62, z * 2.2, 0.33],
          [x * 2.73, 0.28, z * 2.73, 0.274],
          [x * (2.9 + 0.44 * rng()), -0.15, z * 3.12, 0.135],
        ],
        bark,
        rng,
        10
      );
      for (let j = 0; j < 3; j++) {
        const y = 1.58 + 0.49 * rng() + 0.21 * j;
        const foot = polar([0, y, 0], 2.11, a);
        for (let k = 0; k < 41; k++) {
          const q = turn * rng(),
            d = 0.29 * rng();
          if (k % 2 === 0) {
            const n: Point3 = [Math.cos(q), 0.25, Math.sin(q)];
            const tangent: Point3 = [-Math.sin(q), 0, Math.cos(q)];
            dot(polypores, polar(foot, 0.245, q, -0.048), 0.082, j % 2 ? '#743746' : '#913d42', n, tangent);
            dot(polypores, polar(foot, 0.267, q, 0.016), 0.054, j % 2 ? '#e97952' : '#ffc168', n, tangent);
          }
          dot(
            polypores,
            polar(foot, d, q, 0.09 - d * 0.26),
            0.071,
            d > 0.223 ? '#ffb465' : j % 2 ? '#c26452' : '#ae5046',
            up,
            [z, 0, -x]
          );
        }
      }
    }
  }
  // The gold ring sits just inside the cut and points at lantern B.
  for (let i = 0; i < 50; i++) {
    const a = (turn * i) / 50,
      c = Math.cos(a),
      s = Math.sin(a);
    const dx = -1.41 + 0.321 * c,
      dz = -0.94 - 0.468 * c,
      r = 1.36 / Math.hypot(dx, dz);
    const p: Point3 = [dx * r, 1.96 + 0.535 * s, dz * r],
      n: Point3 = [-dx, 0, -dz];
    dot(roots, p, 0.062, i % 6 ? '#a95b48' : '#e78650', n, [-0.57 * s, c, 0.82 * s]);
    if (i % 4 === 0) dot(gold, [p[0] * 0.94, p[1], p[2] * 0.94], 0.037, '#ffcd54', n, [-0.57 * s, c, 0.82 * s]);
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const a = k * 0.164,
        r = 1.35 - 0.024 * k;
      const p: Knot[] = [];
      for (let j = 0; j <= 12; j++) {
        const angle = a + 0.098 * Math.sin(j * 0.71 + k * 0.51);
        p.push([side * r * Math.cos(angle), 0.24 * j, -r * Math.sin(angle), 0.102 - 0.005 * j]);
      }
      if (side > 0 || k < 2) branch(roots, p, bark, rng, 7, 0.61);
    }
    for (let j = 0; j < 9; j++) {
      const z = 0.31 * (j - 4),
        pos: Point3 = [0.731 * side, 0.032, z];
      tuft(mosses, pos, [0.182, 0.105, 0.203], moss, 23, rng);
    }
  }
  return model('souche', 'Souche · Puits de lumière', 0.58, shell, [grain, strands, roots, mosses, polypores, gold]);
}

function shelf() {
  const rng = randomSequence(777);
  const velvet = stroke('Mousses de pépinière', { profile: 8, glow: 0.38, roughness: 0.81, recipe: recipe(604, 2) });
  const overhang = stroke('Franges de mousse', { profile: 8, glow: 0.36, anisotropy: 0.73 });
  const bands = stroke('Anneaux d’écorce', { profile: 1, glow: 0.28, anisotropy: 2.37, roughness: 0.79 });
  const pearls = stroke('Gouttes de miel', { profile: 8, glow: 1.08, roughness: 0.38, waxMetal: 0.3 });
  for (let i = 0; i < 350; i++) {
    const a = turn * rng(),
      k = Math.sqrt(rng());
    const x = 0.47 * k * Math.cos(a),
      z = 0.931 * k * Math.sin(a);
    dot(velvet, [x, 0.018 + rng() * 0.03, z], 0.064, shade(moss, 0.18 + 0.72 * rng()), up);
  }
  // Curve the turf over the lip. The amber droplets and wood fibres
  // remain visible from below the upper shelves as well as from above.
  for (let i = 0; i < 90; i++) {
    const a = (turn * i) / 90,
      c = Math.cos(a),
      s = Math.sin(a);
    const height = 0.054 + 0.048 * Math.cos(13 * a) + 0.026 * rng();
    const normal: Point3 = [c, 0, s * 0.55],
      tangent: Point3 = [-0.55 * s, 0.11 * Math.sin(a * 9), c];
    for (let k = 0; k < 3; k++) {
      const y = -0.127 - 0.052 * k + 0.018 * Math.sin(11 * a + k * 0.51);
      dot(
        bands,
        [0.49 * c, y, 0.935 * s],
        0.038,
        shade(['#47243a', '#713444', '#944b42', '#d37a47'], 0.64 - 0.18 * k + 0.39 * (rng() - 0.5)),
        normal,
        tangent
      );
    }
    dot(
      overhang,
      [0.508 * c, -height * 0.43, 0.953 * s],
      0.041 + height * 0.45,
      shade(moss, 0.24 + 0.38 * rng()),
      normal,
      tangent
    );
    dot(velvet, [0.49 * c, 0.033, 0.936 * s], 0.069, shade(moss, 0.48 + 0.39 * rng()), [c, 0.92, s * 0.55], tangent);
    if (i % 7 === 0) {
      tuft(overhang, [0.495 * c, -0.013, 0.949 * s], [0.061, 0.086, 0.069], moss, 14, rng);
      dot(pearls, [0.527 * c, -height - 0.055, 0.978 * s], 0.024, '#ffc53a', normal, tangent);
    }
  }
  return model(
    'console',
    'Étagère de mousse',
    0.69,
    [
      shape('Étagère', 'cylinder', [0, -0.139, 0], [0.481, 0.139, 0.932], '#855042', { profile: 1, glow: 0.22 }),
      shape('Sous-face', 'sphere', [0, -0.195, 0], [0.39, 0.139, 0.781], '#543143', { profile: 1, glow: 0.18, blend: 0.054 }),
    ],
    [bands, velvet, overhang, pearls]
  );
}

// A linked miniature with its own palette, tiny luminous gills, and a
// curved stem. The nursery has three sizes of this single editable model.
function seedling() {
  const rng = randomSequence(182);
  const cap = stroke('Parasol de rose', { profile: 1, glow: 0.52, roughness: 0.47, waxMetal: -0.48, recipe: recipe(311, 8) });
  const spots = stroke('Constellations de crème', { profile: 1, glow: 0.63, anisotropy: 1.35 });
  const stem = stroke('Tige courbe', { profile: 1, anisotropy: 1.25, glow: 0.72 });
  const gills = stroke('Lamelles de lait', { profile: 1, anisotropy: 1.51, glow: 1.48 });
  branch(
    stem,
    [
      [0, 0, 0, 0.053],
      [-0.017, 0.094, 0, 0.042],
      [0.018, 0.245, 0.007, 0.029],
      [0.022, 0.33, 0, 0.051],
    ],
    ['#d55b6a', '#f9885e', '#ffb354', '#ffdd99', '#fff7c9'],
    rng,
    7
  );
  for (let i = 0; i < 158; i++) {
    const a = i * 2.39996,
      t = i / 158,
      k = Math.sqrt(1 - t * t);
    const n: Point3 = [k * Math.cos(a), t, k * Math.sin(a)];
    const p = polar([0.024, 0.311 + 0.165 * t, 0], 0.192 * k, a);
    const tone = shade(['#cc2363', '#ff3f78', '#ff72a3', '#ffafc4'], 0.81 * t + 0.33 * rng());
    dot(cap, p, 0.042, tone, n, [Math.sin(a), 0, -Math.cos(a)]);
  }
  for (let i = 0; i < 21; i++) {
    const a = 2.4 * i,
      t = 0.31 + (0.67 * i) / 20,
      r = Math.sqrt(1 - t * t);
    const c = Math.cos(a),
      s = Math.sin(a);
    dot(
      spots,
      [0.024 + 0.206 * r * c, 0.311 + 0.184 * t, 0.206 * r * s],
      0.013 + rng() * 0.013,
      i % 2 ? '#ffc5c6' : '#fff6d1',
      [c * r, t, s * r],
      [s, 0, -c]
    );
  }
  for (let j = 0; j < 19; j++) {
    const a = (j * turn) / 19;
    dot(
      gills,
      polar([0.024, 0.306, 0], 0.103, a),
      0.052,
      j % 2 ? '#ffee7e' : '#ff9841',
      [Math.cos(a), -1.8, Math.sin(a)],
      [Math.cos(a), 0.1, Math.sin(a)]
    );
  }
  return model('pousse', 'Pousse de veilleuse', 1, [], [stem, cap, spots, gills]);
}

function dust() {
  const rng = randomSequence(41);
  const pollen = stroke('Poussière dorée', { profile: 0, glow: 2.66, effect: 4, effectAmount: 0.79 });
  const rays = stroke('Rayons du lanterneau', { profile: 0, glow: 1.08, anisotropy: 0.087 });
  const crown = stroke('Couronne de bois', { profile: 1, anisotropy: 2.04, glow: 0.42, recipe: recipe(142, 6, 0.28) });
  const nectar = stroke('Fleur de lumière', { glow: 1.34 });
  for (let i = 0; i < 196; i++) {
    const p = polar([0, rng() * 2.45, 0], rng() * 1.1, turn * rng());
    dot(pollen, p, 0.009 + 0.015 * rng(), '#ffd944', i % 3 ? front : right);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * turn) / 12;
    dot(
      rays,
      polar([0, 2.09 + rng() * 0.29, 0], 0.29, a),
      1.313,
      '#ffac49',
      [Math.cos(a), 0.25, Math.sin(a)],
      [-Math.sin(a), 0, Math.cos(a)],
      0.14
    );
  }
  for (let j = 0; j < 4; j++) {
    const n = 42 + j * 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * turn;
      const r = 0.622 + 0.129 * j + 0.044 * Math.sin(6 * a + j);
      const y = 3.03 - 0.029 * Math.cos(6 * a + j);
      dot(
        crown,
        polar([0, y, 0], r, a),
        0.072,
        shade(['#ffce69', '#ec7f43', '#b44439', '#792941'], 0.26 * j + 0.23 * rng()),
        [-Math.cos(a) * 0.5, -1, -Math.sin(a) * 0.5],
        [-Math.sin(a), 0, Math.cos(a)]
      );
      if (!j && i % 3 === 0) dot(nectar, polar([0, 2.97, 0], r, a), 0.065, '#ffe16c', [0, -1, 0], right);
    }
  }
  for (const r of [0.98, 0.73, 0.41]) dot(nectar, [0, 3.52, 0], r, '#ffc63e', [0, -1, 0], right, 0.48);
  return model('rayons', 'Poussière du matin', 1, [], [crown, nectar, rays, pollen]);
}

export function nursery(b: SceneBuilder) {
  const shell = b.place(hollow(), 'souche', origin);
  const supports = shelf(),
    rose = seedling(),
    rng = randomSequence(56);
  const levels: string[] = [],
    rows: string[] = [];
  for (const side of [-1, 1])
    for (let level = 0; level < 2; level++) {
      const x = 7 + 1.158 * side,
        y = 0.405 + 0.719 * level,
        z = 3.5 + (level === 0 ? -0.09 : 0.096) * side;
      const name = (side === 1 ? 'est' : 'ouest') + '-' + level,
        sprouts: string[] = [];
      const base = b.place(supports, 'tablette-' + name, [x, y, z]);
      for (let j = 0; j < 9; j++) {
        const id = side === 1 && level === 1 && j === 2 ? 'veilleuse-rose' : 'pousse-' + name + '-' + j;
        const k = [0.39, 0.66, 0.88][(j + level) % 3];
        sprouts.push(
          b.place(rose, id, [x + side * (j % 2 ? 0.058 : -0.197), y + 0.037, z - 0.674 + 0.169 * j], k, {
            rotationY: rng() * turn,
            castShadow: false,
          })
        );
      }
      levels.push(
        b.group('rangee-' + name, (level ? 'Haut' : 'Bas') + (side === 1 ? ' · Est' : ' · Ouest'), base, ...sprouts)
      );
    }
  for (const [i, [x, z]] of [
    [1.45, 6.37],
    [2.19, 8.12],
    [3.31, 6.89],
    [4.25, 7.55],
    [5.46, 5.98],
    [6.89, 6.34],
    [7.92, 5.53],
    [6.31, 1.31],
    [5.25, -1.68],
    [3.95, -3.01],
  ].entries()) {
    for (let j = 0; j < 3; j++)
      rows.push(
        b.place(rose, 'indice-' + i + '-' + j, [x + j * 0.185, 0.04, z + 0.14 * Math.sin(j * 4)], [0.39, 0.88, 0.66][j], {
          rotationY: rng() * turn,
          castShadow: false,
        })
      );
  }
  b.group(
    'pepiniere',
    'Pépinière',
    shell,
    ...levels,
    grove(b, 'pousses', 'Les pousses du détour', rows),
    b.place(dust(), 'poussiere', origin, 1, { castShadow: false })
  );
}
