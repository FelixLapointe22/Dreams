import type { Point3 } from '../../types.ts';
import { dot, polar, randomSequence, stroke, turn } from '../marks.ts';
import { front, right, shape, type SceneBuilder } from '../sceneBuilder.ts';
import { hills } from './willows.ts';
import { bedding, stone, undergrowth } from './ferns.ts';
import { branch, grove, model, recipe, shade, tuft, type Knot } from './paint.ts';

export const bark = ['#201a37', '#362245', '#533051', '#733857', '#965064', '#ce8267'];
const shadow = ['#141334', '#211936', '#28234d', '#423163', '#5c3a69', '#7c5397'];
const canopy = ['#161640', '#272261', '#43358b', '#7843b1', '#af61da', '#f693e7'];
const lilac = ['#161845', '#272069', '#343591', '#5347bf', '#8665de'];

function sentinel() {
  const rng = randomSequence(570);
  const trunk = stroke('Écorce vrillée', { profile: 1, anisotropy: 1.89, glow: 0.31, recipe: recipe(54, 9, 0.22, 0.56) });
  const roots = stroke('Racines nouées', { profile: 1, anisotropy: 1.52, glow: 0.34, recipe: recipe(71, 9) });
  const crown = stroke('Ramure violette', { profile: 8, anisotropy: 1.14, glow: 0.39, recipe: recipe(46, 1, 0.33) });
  const buds = stroke('Pointes roses', { profile: 2, anisotropy: 1.7, glow: 0.48, effect: 1, effectAmount: 0.17 });
  branch(
    trunk,
    [
      [0, -0.2, 0, 0.53],
      [0, 0.39, -0.05, 0.37],
      [-0.19, 1.16, 0.04, 0.296],
      [0.11, 1.95, 0, 0.254],
      [0.03, 2.54, 0, 0.19],
      [0.27, 3, 0.03, 0.08],
    ],
    shadow,
    rng,
    13,
    1.47
  );
  for (let j = 0; j < 5; j++) {
    const a = (j * turn) / 5,
      c = Math.cos(a),
      s = Math.sin(a);
    branch(
      roots,
      [
        [-0.09, 0.72, 0, 0.21],
        [0.27 * c, 0.28, 0.29 * s, 0.196],
        [0.66 * c, 0.12, 0.73 * s, 0.123],
        [1.08 * c + 0.12 * s, -0.04, 1.07 * s, 0.053],
      ],
      j % 2 ? shadow : bark,
      rng,
      8
    );
    const x = 0.82 * c,
      z = 0.83 * s;
    const y = 2.19 + 0.55 * rng();
    branch(
      trunk,
      [
        [-0.12, 1.34, 0.02, 0.224],
        [0.32 * x, 1.74, 0.47 * z, 0.132],
        [0.94 * x, 1.92, 0.86 * z, 0.116],
        [x, y, z, 0.063],
      ],
      shadow,
      rng,
      7,
      0.84
    );
    tuft(crown, [x, y, z], [0.71, 0.46, 0.66], canopy, 94, rng);
    for (let k = 0; k < 3; k++) {
      const p = polar([x, y - 0.12, z], 0.44, a + (k - 1) * 0.89);
      tuft(crown, p, [0.36, 0.29, 0.39], canopy, 31, rng);
      for (let n = 0; n < 6; n++) {
        const th = a - 0.95 + 0.4 * n;
        dot(
          buds,
          polar(p, 0.38, th),
          0.081 + rng() * 0.046,
          shade(canopy, 0.35 + 0.36 * rng()),
          [Math.cos(th), 0.44, Math.sin(th)],
          [-Math.sin(th), 0, Math.cos(th)]
        );
      }
    }
  }
  tuft(crown, [0, 2.78, 0], [1.13, 0.72, 1.16], canopy, 214, rng);
  const collision = shape('Fût', 'cylinder', [0, 0.76, 0], [0.262, 0.98, 0.262], '#242250', { profile: 1, glow: 0.22 });
  return model('sentinelle', 'Charme fourchu', 0.41, [collision], [trunk, roots, crown, buds]);
}

function distantGrove() {
  const rng = randomSequence(501);
  const ink = stroke('Masses lointaines', { profile: 8, anisotropy: 1.39, glow: 0.38, recipe: recipe(571, 1) });
  const haze = stroke('Halo des cimes', { glow: 0.53 });
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.58 + rng() * 0.4,
      y = 0.55 + rng() * 1.42,
      z = rng() * 1.35 - 0.675;
    tuft(ink, [x, y * 0.45, z], [0.82, 0.59 + 0.4 * y, 0.79], shadow, 39, rng);
    tuft(ink, [x, y, z], [0.65, 0.49 + 0.52 * rng(), 0.66], lilac, 47, rng);
    tuft(ink, [x + 0.31, y * 0.78, z - 0.36], [0.46, 0.52, 0.43], canopy, 21, rng);
    dot(haze, [x, y, z], 1.6, '#533ce0', front, right, 0.27);
  }
  return model('lisiere', 'Bois en contre-jour', 1, [], [ink, haze]);
}

// Interleaved facets give the valley an underside when orbiting outside
// the playable area. The clefts taper to different depths like cooled lava.
function escarpment() {
  const rng = randomSequence(3764);
  const cliff = stroke('Orgues de basalte', { profile: 1, anisotropy: 1.93, glow: 0.28, recipe: recipe(864, 9) });
  const root = stroke('Racines suspendues', { profile: 2, anisotropy: 2.25, glow: 0.36 });
  const stars = stroke('Lucioles du ravin', { glow: 1.54, effect: 5, effectAmount: 0.78 });
  const indigo = ['#191431', '#201949', '#2b2568', '#403690', '#6354bc', '#9c6dd9'];
  for (let i = 0; i < 168; i++) {
    const t = (i * turn) / 168,
      c = Math.cos(t),
      s = Math.sin(t);
    const outer = 0.95 + 0.035 * Math.sin(7 * t) + 0.031 * Math.sin(19 * t) + 0.046 * rng();
    const split = Math.sin(3 * t) + 0.6 * Math.sin(13 * t) + 0.42 * Math.sin(35 * t);
    const tip = 0.39 + 0.21 * Math.pow(Math.sin(11 * t), 4) + 0.16 * rng();
    for (let j = 0; j <= 13; j++) {
      const f = j / 13,
        r = outer * Math.cos(1.571 * f);
      const y = 0.033 + 0.017 * split - Math.sin(f * 1.571) * (0.43 + (0.41 * tip + split * 0.026) * (1 - f));
      dot(
        cliff,
        [c * r, y, s * r],
        0.097 - 0.021 * f,
        shade(indigo, 0.49 - 0.58 * f + 0.097 * split + 0.3 * (rng() - 0.5)),
        [c * (1 - f), -f, s * (1 - f)],
        [-s, 0, c]
      );
    }
    if (i % 2)
      for (let j = 0; j < 6; j++) {
        const f = j / 6;
        dot(
          root,
          [c * outer, -0.07 - f * tip * 0.38, s * outer],
          0.02 * (1 - 0.72 * f),
          shade(lilac, 1 - f),
          [c, 0, s],
          [0.31 * Math.sin(2 * t + f * 6), -1, 0.19 * Math.cos(t + f * 6)]
        );
      }
    if (i % 3)
      dot(
        stars,
        [1.054 * c, -0.09 - rng() * 0.24, 1.054 * s],
        0.004 + 0.003 * rng(),
        i % 2 ? '#ffa449' : '#69e3f5',
        [c, 0, s],
        [0, 1, 0]
      );
  }
  return model('socle', 'Basaltes du vallon', 1, [], [cliff, root, stars]);
}

// Matching the three paths, from west to east. The colours appear when
// the corresponding prize is collected, even if approached in reverse.
export const pendants = [
  { name: 'azur', x: -0.55, y: 2.58, color: '#33ffff' },
  { name: 'ambre', x: 0, y: 3.06, color: '#ffb42e' },
  { name: 'rose', x: 0.55, y: 2.58, color: '#ff5497' },
];

function pendant() {
  const seed = stroke('Verre soufflé', { profile: 1, glow: 1.46, anisotropy: 1.45, roughness: 0.26, waxMetal: 0.37 });
  const sheen = stroke('Éclat', { glow: 2.8, effect: 5, effectAmount: 0.36 });
  for (let i = 0; i < 13; i++) {
    const t = (i + 0.5) / 13,
      r = 0.129 * Math.sin(Math.PI * t) * (0.83 + 0.52 * t);
    for (let j = 0; j < 18; j++) {
      const a = (turn * j) / 18,
        c = Math.cos(a),
        s = Math.sin(a);
      const tone = shade(
        ['#454878', '#8269ac', '#bf95cc', '#ffdba1', '#fffbcb'],
        0.21 + 0.52 * t + 0.15 * Math.cos(5 * a) + 0.18 * c
      );
      dot(seed, [r * c, 0.222 - t * 0.444, r * s], 0.032, tone, [c, 0.6 - t, s], [-s, 0, c]);
    }
  }
  for (const side of [-1, 1]) {
    dot(sheen, [0, 0, 0.167 * side], 0.248, '#ffc18b', [0, 0, side], right, 0.36);
    dot(sheen, [0, -0.03, 0.17 * side], 0.075, '#ffefac', [0, 0, side], right);
  }
  return model('pendeloque', 'Perle de mémoire', 1, [], [seed, sheen]);
}

function garland() {
  const chain = stroke('Chaînettes', { profile: 1, glow: 0.93, roughness: 0.24, waxMetal: 0.6, anisotropy: 1.49 });
  const ember = stroke('Graines de feu', { glow: 1.73, effect: 5, effectAmount: 0.35 });
  for (const side of [-1, 1]) {
    const normal: Point3 = [0, 0, side];
    for (const { x, y } of pendants) {
      for (let j = 0; j <= 56; j++) {
        const a = (turn * j) / 56,
          c = Math.cos(a),
          s = Math.sin(a);
        dot(chain, [x + 0.227 * c, y + 0.298 * s, 0.112 * side], 0.016, j % 4 ? '#ffb550' : '#fffac3', normal, [-s, c, 0]);
      }
      for (let j = 0; j <= 21; j++) {
        dot(chain, [x, y + 0.297 + j * 0.036, 0.112 * side], 0.017, '#ffc05a', normal, [0, 1, 0]);
      }
      for (let j = 0; j < 8; j++) {
        dot(ember, [x, y - 0.314 - 0.04 * j, 0.121 * side], j % 3 === 0 ? 0.027 : 0.012, '#ffcf55', normal, right);
      }
    }
    for (const sign of [-1, 1]) {
      for (let j = 0; j <= 92; j++) {
        const t = j / 92,
          x = t * 1.65,
          y = 3.51 - 1.18 * t + 0.12 * Math.sin(Math.PI * t * 3);
        const tangent: Point3 = [1, -0.72 * sign, 0];
        dot(chain, [sign * x, y, 0.41 * side], 0.016, j % 8 ? '#ce6727' : '#ffc009', normal, tangent);
        if (j % 6 === 0) {
          const h = 0.16 + 0.14 * Math.cos(2 * Math.PI * t);
          dot(ember, [sign * x, y - h, 0.417 * side], 0.026, '#ffce51', normal, right);
          for (let k = 0; k < 8; k++)
            dot(chain, [sign * x, y - (k * h) / 8, 0.414 * side], 0.009, '#ffa935', normal, [0, 1, 0]);
        }
      }
    }
  }
  return [chain, ember];
}

function arch() {
  const rng = randomSequence(418);
  const wood = stroke('Entrelacs', { profile: 1, anisotropy: 2.1, glow: 0.32, recipe: recipe(418, 9, 0.32, 0.62) });
  const fibre = stroke('Aubier', { profile: 9, anisotropy: 2.16, glow: 0.38, roughness: 0.58 });
  const moss = stroke('Barbe de lichen', { profile: 8, anisotropy: 1.35, glow: 0.4, recipe: recipe(261, 2, 0.18) });
  const berries = stroke('Perles du porche', { profile: 0, glow: 2.27, effect: 5, effectAmount: 0.38 });
  const n = 18;
  function arc(rad: number, depth: number, twist: number): Knot[] {
    const path: Knot[] = [];
    for (let j = 0; j <= n; j++) {
      const t = (turn * j) / (2 * n);
      const a = twist + 3.4 * t;
      const r = 1.772 + 0.17 * Math.cos(a);
      path.push([
        r * Math.cos(t),
        -0.13 + (4.23 + 0.17 * Math.cos(a)) * Math.sin(t),
        depth + 0.143 * Math.sin(a),
        rad * (1 - 0.21 * Math.sin(t)),
      ]);
    }
    return path;
  }
  branch(wood, arc(0.52, 0, 0.2), shadow, rng, 17, 1.89);
  for (let i = 0; i < 6; i++)
    branch(
      i % 2 ? wood : fibre,
      arc(0.15 + 0.051 * rng(), i % 2 ? 0.29 : -0.29, (turn * i) / 6),
      i % 3 ? bark : shadow,
      rng,
      10,
      0.49
    );
  for (const side of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const z = (j - 2.5) * 0.6;
      branch(
        wood,
        [
          [1.61 * side, 1.91, 0.02, 0.21],
          [1.84 * side, 0.99, z * 0.28, 0.32],
          [(1.91 + 0.14 * j) * side, 0.41, z * 0.64, 0.23],
          [(2.71 + 0.68 * rng()) * side, 0.04, z, 0.135],
          [(3.23 + rng()) * side, -0.09, z + 0.17, 0.059],
        ],
        j % 2 ? bark : shadow,
        rng,
        11
      );
    }
    for (let i = 0; i < 4; i++) {
      const t = 0.24 + 0.17 * i;
      const sideZ = i % 2 ? 0.54 : -0.54;
      const x = 1.72 * side * Math.cos(t),
        y = 3.87 * Math.sin(t);
      for (let k = 0; k < 10; k++)
        dot(berries, polar([x, y, sideZ], 0.084, k * 2.4, (rng() - 0.5) * 0.19), 0.052, '#ffad40', front, right);
    }
  }
  // A trail of pollen caught in the bark leads the eye up to the beads.
  for (const side of [-1, 1])
    for (let j = 0; j < 215; j++) {
      const v = rng(),
        t = v * 1.096 + 0.07;
      const x = side * ((1.82 + 0.23 * Math.cos(t * 13)) * Math.cos(t) + 0.51 * (rng() - 0.5));
      const y = 4.15 * Math.sin(t),
        z = -0.59 - 0.36 * rng();
      const r = 0.009 + 0.028 * rng() ** 3;
      dot(berries, [x, y, z], r, '#ffab2e', [0, 0, -1], right, 0.88);
      if (r > 0.03) dot(berries, [x, y, z + 0.01], r * 4, '#ff842f', [0, 0, -1], right, 0.17);
    }
  for (let i = 0; i < 26; i++) {
    const t = 0.68 + rng() * 1.75;
    tuft(
      moss,
      [2 * Math.cos(t), 4.45 * Math.sin(t), 0.48 * rng() - 0.24],
      [0.25, 0.14, 0.29],
      ['#26443f', '#427245', '#86b643', '#d7cf5f'],
      23,
      rng
    );
  }
  // The two pillars keep a camera boom out of the solid root bundles.
  return model(
    'porte',
    'L’arche des racines',
    0.62,
    [
      ...[-1, 1].map(s =>
        shape('Racine ' + s, 'cylinder', [1.73 * s, 0.95, 0], [0.46, 1.28, 0.34], '#432546', {
          profile: 1,
          glow: 0.24,
          rotate: [0, 0, 0.13 * s],
        })
      ),
      shape('Clé', 'sphere', [0, 4, 0], [0.84, 0.309, 0.31], '#4d2c49', { profile: 1, glow: 0.29 }),
    ],
    [wood, fibre, moss, berries, ...garland()]
  );
}

// Leave both banks, the arch and the opening towards the moon uncovered.
// The second ring provides depth through the gaps below the nearer crowns.
export function woods(b: SceneBuilder) {
  const ground = undergrowth(b);
  const tree = sentinel(),
    ridge = stone(),
    distant = distantGrove();
  const bead = pendant();
  const gate = b.group(
    'porche',
    'Porte des trois orbes',
    b.place(arch(), 'arche', [0, 0, 10.98]),
    ...pendants.map(({ name, x, y }) => b.place(bead, 'perle-' + name, [x, y, 10.98], 0.78, { castShadow: false }))
  );
  const end = b.group(
    'bout',
    'Fond du parvis',
    b.place(hills(), 'bosquet', [0, 0.18, 16.09], 1.09, { rotationY: Math.PI, scaleY: 1.28, castShadow: false }),
    ...[-1, 0, 1].map(j =>
      b.place(ridge, 'seuil-' + j, [j * 1.68, 0.02, 15.26 - 0.21 * j * j], 2.87, {
        scaleY: 1.36,
        rotationY: 0.51 * j,
        castShadow: false,
      })
    )
  );
  const cliff = b.place(escarpment(), 'falaises', [0, -1.05, 0], 13.48, { scaleZ: 1.29, castShadow: false });
  const rng = randomSequence(154);
  const crowns: string[] = [],
    horizon: string[] = [],
    border: string[] = [],
    lilacs: string[] = [];
  const bush = bedding('bruyere', 'Bruyère de nuit', canopy, 61);
  const palms: Point3[] = [
    [-5.04, 0, 10.33],
    [-8.72, 0, 8.15],
    [-10.41, 0, 4.99],
    [-11.08, 0, 0.39],
    [-11.39, 0, -6.05],
    [-9.22, 0, -9.14],
    [-6.51, 0, -11.34],
    [-4.76, 0, -14.28],
    [5.22, 0, -14.27],
    [6.4, 0, -11.82],
    [8.57, 0, -9.12],
    [9.95, 0, -5.18],
    [10.85, 0, -0.5],
    [10.63, 0, 4.36],
    [8.42, 0, 8.36],
    [5.77, 0, 11.33],
    [-4.74, 0, 13.04],
    [4.61, 0, 13.21],
  ];
  for (const [i, [x, , z]] of palms.entries()) {
    const k = (z > 10 ? 0.89 : 1.1) + 0.47 * rng();
    crowns.push(
      b.place(tree, 'charme-' + i, [x, 0, z], k, { rotationY: turn * rng(), scaleY: 1.18 + 0.53 * rng(), castShadow: false })
    );
  }
  const behindRidge = (x: number, z: number) => x < -9 && z > -6 && z < -2;
  for (let j = 0; j < 47; j++) {
    const a = (j / 47) * turn,
      x = 11.42 * Math.cos(a),
      z = 15.53 * Math.sin(a);
    if (Math.abs(x) < 2.12 && z > 10) continue;
    const close = Math.abs(x) < 3.9 && z < 0;
    // A recess behind the blue orb lets the follow camera back away
    // enough to show all three lanterns across the stream.
    const overlook = behindRidge(x, z);
    const scale = 2.05 + 1.69 * rng();
    border.push(
      b.place(ridge, 'roc-' + j, [overlook ? x - 0.84 : x, -0.19, z], scale, {
        scaleY: close ? 0.56 : 1.4 + rng() * 1.39,
        scaleX: 1.35,
        rotationY: rng() * turn,
        tintHex: '#38267b',
        tintAmount: 0.19,
      })
    );
    const bank = Math.abs(x) > 9 && z < 7.5;
    lilacs.push(
      b.place(
        bush,
        'bruyere-' + j,
        [x * (bank ? 1.068 : 0.97) - (overlook ? 0.49 : 0), 0.12, z * 0.97],
        1.57 + rng() * 0.84,
        {
          scaleY: close ? 0.39 : bank ? 0.58 : 1.13,
          rotationY: turn * rng(),
          castShadow: false,
        }
      )
    );
  }
  for (let i = 0; i < 18; i++) {
    const a = ((i + 0.5) * turn) / 18;
    const x = (12.18 + 1.36 * Math.sin(3 * a)) * Math.cos(a),
      z = (15.82 + 1.43 * Math.cos(5 * a)) * Math.sin(a);
    if ((Math.abs(x) < 6.4 && z < 0) || (Math.abs(x) < 4 && z > 0)) continue;
    horizon.push(
      b.place(distant, 'bois-' + i, [behindRidge(x, z) ? x - 2.05 : x, -1.12, z], 1.25 + 0.61 * rng(), {
        rotationY: Math.PI / 2 - a + 0.36 * Math.sin(4 * a),
        castShadow: false,
        scaleY: 0.68 + 0.83 * rng(),
      })
    );
  }
  b.group(
    'sous-bois',
    'Sous-bois',
    gate,
    end,
    ground,
    cliff,
    grove(b, 'charmes', 'Charmes fourchus', crowns),
    grove(b, 'coteaux', 'Rochers des coteaux', border),
    grove(b, 'bruyeres', 'Bruyères', lilacs),
    grove(b, 'lointains', 'Lisière', horizon)
  );
}
