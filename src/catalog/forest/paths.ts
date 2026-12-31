import { CatmullRomCurve3, Vector3 } from 'three';
import type { SurfaceStroke } from '../../quality.ts';
import { dot, randomSequence, stroke, turn, up } from '../marks.ts';
import { shape, type SceneBuilder } from '../sceneBuilder.ts';
import { STUDIO_FLOOR } from '../studioFloor.ts';
import { grove, model, pigment, recipe, shade, tuft } from './paint.ts';

export type Plan = [number, number];
export const trail: Plan[] = [
  [0, 10],
  [0, 6],
  [0.9, 3.6],
  [1.2, 0],
  [0.48, -2.5],
  [-0.6, -6],
  [0, -8],
];
export const spur: Plan[] = [
  [0, 6],
  [2.3, 7.6],
  [5.8, 6.4],
  [7, 3.5],
  [6.7, 0.45],
  [5.7, -2.1],
  [2.7, -2.6],
  [0.48, -2.5],
];
export const banks: Plan[] = [
  [0, -8],
  [-2.7, -9],
  [-4, -7.3],
  [-8.2, -7.3],
  [-8.25, -3.5],
  [-8.4, 3],
  [-3.65, 3],
  [-3.65, 6.3],
  [-2.35, 8.4],
  [0, 9.1],
];
export const brook: Plan[] = [
  [-3.9, -13.8],
  [-2.3, -11.5],
  [-5.5, -9],
  [-6, -5],
  [-5.6, -2],
  [-6, 3],
  [-5.5, 6],
  [-7, 8],
  [-9, 11],
];
export function curve(plan: Plan[]) {
  return new CatmullRomCurve3(plan.map(([x, z]) => new Vector3(x, 0, z)));
}

// The analytic ground writes depth. No large soil dab can cover the small
// stones when looking almost parallel to the path. The lowest disc extends
// under every bank and both bridges so a missed turn is always recoverable.
function earth(b: SceneBuilder) {
  const ids = [
    ['Fond du ruisseau', 0, -0.12, 0, 11.8, 15.83, '#152939'],
    ['Sentier central', 0.1, 0, 1.66, 4.96, 9.7, '#234358'],
    ['Parvis', 0.1, 0, 9.6, 4.1, 5.93, '#234358'],
    ['Chemin de la souche', 5.74, 0, 2, 5.31, 8.86, '#234358'],
    ['Rive des fougères', -9.08, 0, -2.07, 2, 8.34, '#234358'],
    ['Tête de pont', -2.22, 0, -6.91, 2.56, 2, '#234358'],
    ['Berge du retour', -3.37, 0, 4.05, 1.6, 3.69, '#234358'],
  ] as const;
  return b.group(
    'talus',
    'Terre et lit du ruisseau',
    ...ids.map(([tag, x, y, z, w, d, tintHex], i) =>
      b.place(STUDIO_FLOOR, 'sol-' + i, [x, y, z], w / 16, { scaleZ: d / w, tintAmount: 1, tintHex, castShadow: false, tag })
    )
  );
}

// A reusable patch of fallen leaves covers the seams between flagstones.
// Its two darker margins disappear beneath the planted banks. It is paint,
// so the player still walks on the authored floor and stone surfaces.
function litter() {
  const rng = randomSequence(204);
  const peat = stroke('Terre de bruyère', { profile: 1, anisotropy: 1.57, glow: 0.23, roughness: 1, recipe: recipe(89, 8) });
  const leaves = stroke('Feuilles tombées', { profile: 8, anisotropy: 2.25, glow: 0.34, roughness: 0.86 });
  const grass = stroke('Herbes fines', { profile: 7, anisotropy: 0.56, glow: 0.36, effect: 1, effectAmount: 0.37 });
  for (let j = -5; j <= 5; j++)
    for (let k = 0; k < 11; k++) {
      const x = 0.31 * j + 0.21 * (rng() - 0.5),
        z = (k - 5) * 0.238 + 0.19 * (rng() - 0.5);
      if (Math.abs(x) < 0.97) continue;
      const tone = shade(
        ['#182545', '#27325b', '#3f4562', '#535171', '#784f79', '#995976'],
        0.91 - 0.6 * Math.abs(x) + 0.41 * (rng() - 0.5)
      );
      dot(peat, [x, 0.004 + 0.006 * rng(), z], 0.169 + 0.067 * rng(), tone, up, [1, 0, 0.28 * Math.sin(z * 4)]);
      const a = turn * rng();
      const c = shade(['#0c384e', '#155960', '#218472', '#8aac50', '#efbd4f'], rng() ** 1.5);
      dot(leaves, [x, 0.014, z], 0.023 + rng() * 0.058, c, [0.05, 1, 0.04], [Math.cos(a), 0, Math.sin(a)], 0.89);
      if (rng() < 0.67) continue;
      for (let i = 0; i < 3; i++) {
        const h = 0.057 + rng() * 0.056,
          d = a + 0.48 * i;
        dot(
          grass,
          [x + Math.sin(d) * 0.034, h * 0.58, z + Math.cos(d) * 0.039],
          h * 0.62,
          c,
          [Math.sin(d), 0.46, Math.cos(d)],
          [Math.cos(d), 0.13 * (i - 1), -Math.sin(d)]
        );
      }
    }
  return model('humus', 'Litière de feuilles', 1, [], [peat, leaves, grass]);
}

function slab(variant: number) {
  const rng = randomSequence(107 + variant);
  const x = variant ? 0.84 : 0.88,
    z = variant ? 0.474 : 0.44;
  const chips = stroke('Inclusions', { profile: 1, anisotropy: 1.79, glow: 0.29, recipe: recipe(6, 8) });
  const moss = stroke('Lichen doré', { profile: 8, anisotropy: 1.22, glow: 0.29, recipe: recipe(45, 1) });
  for (let i = 0; i < 30; i++) {
    const a = rng() * turn,
      r = 0.16 + rng() * 0.74;
    dot(
      chips,
      [r * x * Math.cos(a), 0.016, r * z * Math.sin(a)],
      0.009 + 0.046 * rng(),
      shade(['#a16586', '#ea9a95', '#ffd0ac'], rng()),
      up,
      [0.9, 0, 0.3],
      0.56
    );
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const a = -0.61 + 0.23 * j + rng() * 0.21;
      const r = 0.93 - 0.17 * rng();
      tuft(
        moss,
        [side * r * x * Math.cos(a), -0.021, z * Math.sin(a)],
        [0.06 + 0.041 * rng(), 0.042, 0.072],
        ['#365045', '#617936', '#a6ae37', '#debd49'],
        8,
        rng
      );
    }
  }
  const paving = model(
    'dalle-' + variant,
    variant ? 'Dalle de lilas' : 'Dalle de bruyère',
    0.523,
    [
      shape('Pierre', 'cylinder', [0, -0.132, 0], [x, 0.132, z], variant ? '#aa88a6' : '#967aa8', {
        profile: 1,
        recipe: recipe(201, 9),
        glow: 0.245,
        roughness: 0.8,
      }),
    ],
    [chips, moss]
  );
  paving.edges = { strength: 0.64, angle: 41 };
  paving.surfaceStrokes = [
    {
      id: 'Passage poli',
      action: 'apply',
      hardness: 0.4,
      mask: { mode: 'top', up, sensitivity: 0.6, invert: false, width: 0.11, slope: 35 },
      values: { color: pigment('#d4adc9'), roughness: 0.58, glow: 0.3 },
      samples: [{ anchor: 'Pierre', normal: up, position: [0, 0, 0], radius: 0.74, strength: 0.74 }],
    },
  ];
  return paving;
}

function patina(side: number): SurfaceStroke[] {
  return [
    {
      id: 'Mousse de rive',
      action: 'apply',
      hardness: 0.46,
      values: { color: pigment('#a4c23c'), roughness: 1, profile: 8, recipe: recipe(31, 4, 0.19) },
      samples: [{ anchor: 'Pierre', position: [side * 0.64, 0, 0.1], normal: up, radius: 0.25, strength: 0.94 }],
    },
  ];
}

export function paths(b: SceneBuilder) {
  const stones = [slab(0), slab(1)],
    ground = litter(),
    humus: string[] = [];
  const rng = randomSequence(64);
  function lay(id: string, name: string, route: Plan[], count: number, width: number, depth: number, primary = false) {
    const path = curve(route),
      ids: string[] = [];
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count,
        { x, z } = path.getPointAt(t),
        aim = path.getTangentAt(t);
      const s = i % 2 ? 1 : -1;
      ids.push(
        b.place(stones[i % 2], id + '-pierre-' + i, [x + s * 0.045, 0.028, z], 1, {
          scaleX: width * (0.89 + 0.135 * rng()),
          scaleZ: depth * (0.91 + 0.12 * rng()),
          rotationY: Math.atan2(aim.x, -aim.z) + 0.26 * (rng() - 0.5),
          tintHex: primary ? '#fab291' : '#93c5c4',
          tintAmount: 0.025 + 0.095 * rng(),
          castShadow: false,
          ...(primary && i % 3 === 1 ? { surfaceStrokes: patina(s) } : {}),
        })
      );
    }
    const beds = Math.ceil(path.getLength() / 2.3);
    for (let i = 0; i < beds; i++) {
      const t = (i + 0.5) / beds,
        p = path.getPointAt(t),
        d = path.getTangentAt(t);
      const riverbank = id === 'rive';
      humus.push(
        b.place(ground, id + '-feuilles-' + i, [p.x, 0, p.z], 1, {
          rotationY: Math.atan2(d.x, -d.z) + Math.PI * (i % 2),
          castShadow: false,
          scaleX: riverbank ? 0.61 : width,
          scaleZ: path.getLength() / beds / 2.26,
          ...(id === 'pas-roses' ? { tintHex: '#ad7161', tintAmount: 0.21 } : {}),
        })
      );
    }
    return grove(b, id, name, ids);
  }
  const main = lay('dalles', 'Dalles du sentier', [[0, 10.58], ...trail.slice(1, -1), [-0.55, -6.37]], 17, 1.06, 1.04, true);
  const east = lay('pas-roses', 'Petits pas · Pépinière', [[1, 6.67], ...spur.slice(1, -1), [1.34, -2.59]], 26, 0.71, 0.69);
  const west = b.group(
    'retour',
    'Retour par les troncs',
    lay('haute-rive', 'Vers la cascade', [[-1.32, -8.55], banks[1], [-3.93, -7.34]], 5, 0.67, 0.69),
    lay('rive', 'Rive des fougères', banks.slice(3, 6), 15, 0.69, 0.65),
    lay('basse-rive', 'Vers le porche', [[-3.91, 3], ...banks.slice(6, -1), [-0.89, 9.05]], 12, 0.66, 0.7)
  );
  const entrance = lay(
    'entree',
    'Sous l’arche',
    [
      [-0.29, 14.85],
      [-0.09, 12.5],
      [0, 10.48],
    ],
    5,
    1.28,
    1.05,
    true
  );
  b.group('chemin', 'Chemin', entrance, main, east, west, earth(b), grove(b, 'lisieres', 'Le long des chemins', humus));
}
