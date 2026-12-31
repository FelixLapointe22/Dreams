import type { PaintStroke, Point3 } from '../../types.ts';
import { dot, polar, randomSequence, stroke, turn, up } from '../marks.ts';
import { front, right, shape, type SceneBuilder } from '../sceneBuilder.ts';
import { banks, brook, curve, spur, trail, type Plan } from './paths.ts';
import { branch, grove, model, recipe, shade, tuft, type Knot } from './paint.ts';
import { stations } from './lanterns.ts';

const lagoon = ['#091b43', '#063155', '#074f69', '#077588', '#0ba2a3', '#37ccbc', '#6de4d2', '#b0f9db'];
const jade = ['#0c2448', '#134951', '#246368', '#40836a', '#65b074', '#93d56d', '#c6df6f', '#e5f99e'];
const bilberry = ['#121337', '#211a47', '#322467', '#493294', '#743cba', '#a956df', '#d681ff'];
const deep = ['#0e1037', '#161f48', '#142a51', '#12395d', '#19506b', '#267386', '#2fa39e'];

// A leaf is a folded pair of strokes which share a midrib. The tip can
// flutter, while the dense lower blades and the coiled stem stay rooted.
function fan(
  leaf: PaintStroke,
  tips: PaintStroke,
  root: Point3,
  reach: number,
  rise: number,
  angle: number,
  palette: string[],
  rng: () => number
) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const width = 0.096 + 0.062 * rng(),
    bend = 0.21 + 0.23 * rng();
  for (let j = 0; j < 7; j++) {
    const t = (j + 0.5) / 7;
    const slope = rise + bend * Math.PI * Math.cos(t * Math.PI);
    const normal: Point3 = [-c * slope, reach, -s * slope];
    const axis: Point3 = [c * reach, slope, s * reach];
    const span = width * (0.41 + 0.63 * Math.sin(t * Math.PI));
    for (const side of [-1, 1]) {
      const r = 0.42 * side * span;
      const p = polar(root, t * reach, angle, rise * t + bend * Math.sin(t * Math.PI));
      p[0] -= r * s;
      p[2] += r * c;
      const color = shade(palette, 0.07 + 0.58 * t + 0.116 * side + 0.149 * rng() + 0.08 * Math.sin(4 * angle + t));
      dot(j === 6 ? tips : leaf, p, span * 0.53, color, [normal[0] - s * r * 2, reach, normal[2] + c * r * 2], axis);
    }
  }
}

function fern(gold: boolean) {
  const rng = randomSequence(gold ? 621 : 652);
  const palette = gold ? jade : lagoon;
  const stem = stroke('Crosse', {
    profile: 1,
    anisotropy: 2.02,
    glow: 0.36,
    roughness: 0.68,
    recipe: recipe(9, 8, 0.18, 0.42),
  });
  const leaf = stroke('Pennes', {
    profile: 8,
    anisotropy: 2.04,
    glow: 0.27,
    roughness: 0.66,
    recipe: recipe(71, 1, 0.31, 0.46),
  });
  const tips = stroke('Pointes au vent', { profile: 8, anisotropy: 2.44, glow: 0.39, effect: 1, effectAmount: 0.36 });
  const highlights = stroke('Filet de rosée', { profile: 7, anisotropy: 0.78, glow: 0.55, roughness: 0.37 });
  const gem = stroke('Gouttes', { profile: 1, glow: 1.21, roughness: 0.22, waxMetal: 0.28 });
  for (const [side, scale, z] of [
    [1, 1, 0],
    [-1, 0.675, 0.095],
  ]) {
    const knots: Knot[] = [
      [0, 0.01, z, 0.114],
      [0.017 * side, 0.51 * scale, z, 0.099 * scale],
    ];
    for (let k = 0; k <= 22; k++) {
      const a = Math.PI - k * 0.312,
        r = 0.404 * Math.exp(-k * 0.082);
      const x = side * scale * (0.358 + r * Math.cos(a));
      const y = scale * (1.063 + r * Math.sin(a));
      const w = scale * (0.112 - 0.00356 * k);
      knots.push([x, y, z, w]);
      const nx = Math.cos(a) * side,
        ny = Math.sin(a);
      // A fine stroke along each side of the inner and outer curl.
      for (const face of [-1, 1]) {
        dot(
          highlights,
          [x + 0.44 * w * nx, y + 0.44 * w * ny, z + w * 0.94 * face],
          w * 0.41,
          palette[6],
          [nx * 0.44, ny * 0.44, face],
          [nx, ny, 0],
          0.63
        );
        if (k === 5 || k === 10 || k === 21)
          dot(
            gem,
            [x + 0.62 * w * nx, y + 0.62 * w * ny, z + w * 0.925 * face],
            0.018 * scale,
            palette[7],
            [nx * 0.41, ny * 0.41, face],
            [nx, ny, 0]
          );
      }
    }
    branch(stem, knots, palette, rng, 11, 0.69);
  }
  for (let j = 0; j < 10; j++) {
    const u = j / 10;
    fan(leaf, tips, [0, 0.04, 0], 0.68 - 0.41 * u, 0.12 + 0.56 * u, 2.399 * j, palette, rng);
  }
  // The pale line follows the curled path, including its hidden inside turn.
  const end = highlights.samples[32];
  highlights.surfaceStrokes = [
    {
      id: 'Pointe givrée',
      action: 'apply',
      hardness: 0.38,
      values: { glow: 0.79, roughness: 0.19, waxMetal: 0.24 },
      samples: [{ anchor: highlights.id, position: end.position, normal: front, radius: 0.47, strength: 0.85, segment: 32 }],
    },
  ];
  return model(
    gold ? 'crosse-doree' : 'crosse-bleue',
    gold ? 'Crosse · Anis' : 'Crosse · Turquoise',
    1,
    [],
    [stem, leaf, tips, highlights, gem]
  );
}

export function bedding(id: string, name: string, palette: string[], seed: number) {
  const rng = randomSequence(seed);
  const base = stroke('Sous les feuilles', {
    profile: 8,
    anisotropy: 1.2,
    glow: 0.26,
    roughness: 0.77,
    recipe: recipe(seed, 1, 0.31),
  });
  const leaves = stroke('Feuilles imbriquées', {
    profile: 8,
    anisotropy: 2.12,
    glow: 0.32,
    roughness: 0.78,
    recipe: recipe(seed, 1, 0.34, 0.51),
  });
  const tips = stroke('Franges', { profile: 8, anisotropy: 2.52, glow: 0.37, effect: 1, effectAmount: 0.27 });
  for (let j = 0; j < 4; j++) {
    const a = (turn * j) / 4,
      r = 0.32 + 0.064 * rng();
    const p = polar([0, 0.051, 0], 0.335, a);
    tuft(base, p, [r * 1.12, 0.226, r], palette.slice(0, 5), 19, rng);
  }
  for (let j = 0; j < 10; j++) {
    const a = j * 2.399,
      t = j / 10;
    fan(leaves, tips, [0, 0.082, 0], 0.827 - 0.45 * t, 0.051 + 0.315 * t, a, palette, rng);
  }
  return model(id, name, 1, [], [base, leaves, tips]);
}

function bells() {
  const rng = randomSequence(381);
  const leaves = stroke('Herbes', { profile: 2, anisotropy: 0.47, glow: 0.25, effect: 1, effectAmount: 0.62 });
  const heads = stroke('Étoiles à cinq pétales', { profile: 8, anisotropy: 0.89, glow: 0.66, roughness: 0.64 });
  const pollen = stroke('Étamines', { glow: 1.47, effect: 5, effectAmount: 0.31 });
  for (let j = 0; j < 16; j++) {
    const x = rng() * 0.83 - 0.414,
      z = rng() * 0.42 - 0.21,
      h = 0.16 + rng() * 0.26;
    for (let k = 0; k < 3; k++) {
      const a = rng() * turn;
      dot(
        leaves,
        [x, 0.49 * h, z],
        h * 0.34,
        shade(lagoon, 0.28 + 0.34 * rng()),
        [Math.sin(a), 0.32, Math.cos(a)],
        [Math.cos(a), 0, -Math.sin(a)]
      );
    }
    if (j % 2) continue;
    for (let i = 0; i < 5; i++) {
      const a = (turn * i) / 5,
        p: Point3 = [x + 0.031 * Math.cos(a), h + 0.024 * Math.sin(a), z - 0.019 * Math.sin(a)];
      dot(heads, p, 0.026, i % 2 ? '#f9c1ff' : '#c68fff', [0, 0.58, 1], [-Math.sin(a), Math.cos(a), 0]);
    }
    dot(pollen, [x, h + 0.005, z + 0.012], 0.027, '#ffca3e', front, right);
    dot(pollen, [x, h + 0.015, z], 0.027, '#ffcf65', up, right);
  }
  return model('campanules', 'Campanules étoilées', 1, [], [leaves, heads, pollen]);
}

export function stone() {
  const ink = stroke('Mousse', { profile: 8, glow: 0.24, recipe: recipe(93, 9, 0.18) });
  const rng = randomSequence(730);
  for (let j = 0; j < 4; j++) {
    const a = 0.94 * j;
    tuft(ink, polar([0, 0.215, 0], 0.136, a), [0.103, 0.045, 0.09], ['#32433a', '#648136', '#c1cc4d'], 12, rng);
  }
  const granite = { profile: 1, glow: 0.21, roughness: 0.93, recipe: recipe(19, 9) } as const;
  return model(
    'roche',
    'Schiste à mousse',
    0.45,
    [
      shape('Schiste', 'sphere', [0, 0.016, 0], [0.4, 0.25, 0.336], '#55558a', { ...granite, rotate: [0.23, 0, 0.13] }),
      shape('Cassure', 'box', [0.19, 0.004, -0.074], [0.19, 0.177, 0.205], '#473f79', {
        ...granite,
        rotate: [0.2, 0.11, -0.27],
        blend: 0.075,
      }),
    ],
    [ink]
  );
}

function distance(x: number, z: number, route: Plan[]) {
  let best = Infinity;
  for (let j = 1; j < route.length; j++) {
    const [a, b] = route[j - 1],
      dx = route[j][0] - a,
      dz = route[j][1] - b;
    const t = Math.min(1, Math.max(0, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - a - t * dx, z - b - t * dz));
  }
  return best;
}

export function undergrowth(b: SceneBuilder) {
  const rng = randomSequence(1321);
  const cyan = fern(false),
    green = fern(true),
    flowers = bells(),
    rock = stone();
  const beds = [
    bedding('myrtille', 'Myrtillier', bilberry, 73),
    bedding('canard', 'Berce indigo', deep, 371),
    bedding('pervenche', 'Pervenche', lagoon, 374),
  ];
  const tufts: string[] = [],
    lilac: string[] = [],
    wild: string[] = [],
    boulders: string[] = [];
  // Follow the paths, leaving sight lines to their junctions. All the loose
  // foliage is paint, so its flutter never deflects the controller or camera.
  const open = (x: number, z: number, r: number) =>
    distance(x, z, trail) > r + 0.72 &&
    distance(x, z, spur) > r + 0.52 &&
    distance(x, z, banks) > r + 0.56 &&
    distance(x, z, brook) > r + 0.81 &&
    Math.hypot(x - 7, z - 3.5) > r + 1.95 &&
    Math.hypot(x - 0.1, z + 11) > r + 3.07 &&
    Math.hypot(x, z + 8) > r + 1.55 &&
    stations.every(([a, , c]) => Math.hypot(x - a, z - c) > r + 0.84);
  for (let x = -10; x <= 10; x += 1.13)
    for (let z = -13; z < 13; z += 1.14) {
      const a = x + rng() * 0.62,
        c = z + rng() * 0.62;
      if ((a / 11.42) ** 2 + (c / 15.54) ** 2 > 1 || !open(a, c, 0.4) || (c > 9.5 && Math.abs(a) < 1.62)) continue;
      const size = 0.87 + 0.46 * rng();
      const turnY = turn * rng();
      if (rng() < 0.18 && open(a, c, 0.68)) {
        boulders.push(
          b.place(rock, 'schiste-' + boulders.length, [a, -0.08, c], size * 1.27, {
            rotationY: turnY,
            scaleY: 0.83 + 0.78 * rng(),
          })
        );
      } else {
        const which = rng() < 0.28 ? 0 : 1,
          ids = which ? tufts : lilac;
        ids.push(
          b.place(beds[which], 'massif-' + which + '-' + ids.length, [a, 0.013, c], size, {
            rotationY: turnY,
            castShadow: false,
            scaleY: 0.5 + 0.54 * rng(),
          })
        );
      }
    }
  for (const route of [trail, spur, banks]) {
    const path = curve(route);
    const count = Math.floor(path.getLength() * 1.61);
    for (let i = 0; i < count; i++) {
      const t = i / count,
        p = path.getPointAt(t),
        d = path.getTangentAt(t),
        side = i % 2 ? 1 : -1;
      const w = side * ((route === trail ? 1.29 : 1.04) + 0.21 * rng());
      const a = p.x + w * d.z,
        c = p.z - w * d.x;
      if (!open(a, c, 0.035)) continue;
      if (Math.abs(a + 6) < 2.08 && (Math.abs(c + 7.3) < 1.05 || Math.abs(c - 3) < 1.05)) continue;
      const size = 0.44 + 0.29 * rng();
      const species = i % 6 === 1 ? 0 : i % 3 === 0 ? 2 : 1;
      const bed = beds[species];
      tufts.push(
        b.place(bed, 'bord-' + tufts.length, [a, 0, c], size, {
          rotationY: turn * rng(),
          scaleY: 0.54 + 0.35 * rng(),
          castShadow: false,
        })
      );
      if (rng() < 0.42)
        wild.push(
          b.place(flowers, 'campanules-' + wild.length, [a, 0.16, c], size, { rotationY: rng() * 2 - 1, castShadow: false })
        );
    }
  }
  const curls = [
    [-1.49, 8.07, 0.67, 0.25],
    [1.61, 8.09, 0.73, -0.2],
    [-1.16, 5.01, 0.65, -0.32],
    [2.44, 5.53, 0.84, 0.83],
    [2.87, 2.29, 0.72, 0.12],
    [-0.57, 2.31, 0.82, -0.54],
    [0.02, -0.57, 0.46, 1.4],
    [2.3, -1.46, 0.74, -0.14],
    [-1.55, -2.07, 0.84, 0.18],
    [1.29, -3.68, 0.92, -0.53],
    [-2.54, -4.37, 0.94, -0.3],
    [1.07, -5.74, 0.83, -0.18],
    [-1.82, -6.98, 0.67, 0.37],
    [1.87, -7.24, 1.01, -0.6],
    [-2.9, -10.35, 0.75, 0.23],
    [2.75, -8.8, 0.79, 2],
    [3.8, 5.98, 0.93, 0.47],
    [5.11, 5.31, 0.81, 0.13],
    [8.75, 5.4, 1.13, -0.86],
    [5.86, 1.81, 0.69, 1.14],
    [8.61, 1, 0.9, -0.26],
    [6.97, -2.65, 0.87, 1.38],
    [4.4, -3.69, 0.65, 0.48],
    [4.61, -1.27, 1.11, 0.74],
    [-8.1, -6.13, 0.77, 1.12],
    [-9.6, -2.55, 0.43, 1.72],
    [-7.36, -2.82, 0.44, -1.4],
    [-9.22, 1.75, 0.76, 1.62],
    [-8.08, 4.11, 0.88, 1.53],
    [-4.22, 1.82, 0.95, 1.9],
    [-2.54, 4.42, 0.56, -0.37],
    [-4.31, 7.89, 0.98, -1.73],
    [-1.84, 11.61, 0.96, 0.25],
    [1.81, 11.61, 1.03, -0.4],
    [-1.72, 13.44, 0.59, 0.65],
    [1.49, 13.08, 0.63, -0.15],
  ];
  const fronds = curls.map(([x, z, scale, rotationY], i) =>
    b.place(i % 5 === 2 ? green : cyan, 'fougere-' + i, [x, 0.035, z], scale, {
      rotationY,
      rotationZ: 0.11 * Math.sin(6.76 * i),
      castShadow: false,
    })
  );
  return b.group(
    'fougeres',
    'Fougères et tapis de feuilles',
    grove(b, 'crosses', 'Crosses', fronds),
    grove(b, 'berces', 'Berces', tufts),
    grove(b, 'myrtilles', 'Myrtilliers', lilac),
    grove(b, 'fleurs', 'Campanules', wild),
    grove(b, 'schistes', 'Rochers', boulders)
  );
}
