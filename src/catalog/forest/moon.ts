import { dot, polar, randomSequence, stroke, turn, up } from '../marks.ts';
import { front, right, shape } from '../sceneBuilder.ts';
import { model, recipe, shade, tuft } from './paint.ts';

// A complete sphere keeps the moon round from the arch and the aerial
// plan. A tilted second wash keeps the corona visible from above.
export function moon() {
  const rng = randomSequence(873);
  const halo = stroke('Couronne bleue', { glow: 0.84 });
  const maria = stroke('Mers de la lune', { profile: 1, glow: 0.78, anisotropy: 1.24, recipe: recipe(858, 8, 0.15) });
  const stars = stroke('Poussière des astres', { glow: 2.12, effect: 5, effectAmount: 0.59 });
  for (const [r, color, opacity] of [
    [17, '#352f94', 0.46],
    [10, '#3639c2', 0.37],
    [6, '#5445e2', 0.34],
    [3.4, '#b394fa', 0.44],
    [2.1, '#ffd2a0', 0.36],
  ] as const) {
    dot(halo, [0, 0, -0.82], r, color, front, right, opacity * 0.88);
    dot(halo, [0, 0, -0.09], r, color, [0.66, 0.68, 0.32], [0.705, -0.692, 0], opacity * 0.61);
  }
  const n = 2376;
  for (let j = 0; j < n; j++) {
    const y = (2 * (j + 0.5)) / n - 1,
      k = Math.sqrt(1 - y * y),
      a = j * 2.399963;
    const x = k * Math.cos(a),
      z = k * Math.sin(a);
    const sea = Math.sin(x * 8 - y * 4) * Math.cos(y * 7 + x * 2) + Math.cos(6 * x + 3 * y) + 0.39 * Math.sin(y * 21 - z);
    const c = shade(
      ['#f79056', '#ffbe86', '#fff0bd', '#fffad8', '#fffdea'],
      0.39 + 0.24 * sea + 0.26 * rng() - 0.17 * x + 0.4 * k * (1 - z * z)
    );
    dot(maria, [x * 0.98, y * 0.98, z * 0.98], 0.074 + rng() * 0.018, c, [x, y, z], [Math.sin(a), 0, -Math.cos(a)]);
  }
  for (let j = 0; j < 230; j++) {
    const a = rng() * turn,
      r = 1.13 + 10 * rng();
    dot(
      stars,
      [r * Math.cos(a), 0.76 * r * Math.sin(a), -0.44],
      0.012 + 0.032 * rng(),
      j % 3 ? '#c1d8ff' : '#ffe8bd',
      front,
      right
    );
  }
  return model('lune', 'Pleine lune · Mers et cratères', 1, [], [halo, maria, stars]);
}

export function moonstone() {
  const rng = randomSequence(925);
  const gilding = stroke('Marqueterie de laiton', {
    profile: 1,
    anisotropy: 1.61,
    roughness: 0.42,
    glow: 0.73,
    waxMetal: 0.48,
  });
  const etch = stroke('Gravure', { profile: 1, roughness: 0.93, anisotropy: 1.53, glow: 0.14 });
  const lichen = stroke('Mousse de la rive', { profile: 8, glow: 0.37, recipe: recipe(71, 2, 0.24) });
  const center: [number, number, number] = [0, 0.074, 0];
  for (const [radius, size, gold] of [
    [0.29, 0.022, 0],
    [0.33, 0.016, 1],
    [1.28, 0.028, 0],
    [1.33, 0.016, 1],
    [1.49, 0.018, 1],
  ]) {
    const n = Math.ceil((turn * radius) / (size * 2));
    for (let j = 0; j < n; j++) {
      const a = (turn * j) / n;
      dot(gold ? gilding : etch, polar(center, radius, a), size, gold ? '#ffc966' : '#573458', up, [
        -Math.sin(a),
        0,
        Math.cos(a),
      ]);
    }
  }
  for (let j = 0; j < 4; j++) {
    const a = (j * turn) / 4,
      c = Math.cos(a),
      s = Math.sin(a);
    // A taper gives each crescent two clean points.
    for (let k = 0; k <= 52; k++) {
      const t = k / 52,
        q = (t - 0.5) * 4.68,
        dx = Math.cos(a + q),
        dz = Math.sin(a + q);
      const axis: [number, number, number] = [dz, 0, -dx];
      const w = 0.003 + 0.086 * Math.sin(t * Math.PI);
      // Fine parallel rows keep a continuous bevel at a grazing angle.
      // A single broad gilt stroke would sort into the dark underlay.
      for (const sign of [-1, 1]) {
        const r = 0.32 + sign * (w + 0.016);
        dot(etch, [c * 0.73 + r * dx, 0.069, s * 0.73 + r * dz], 0.019, '#43294b', up, axis);
      }
      for (let i = -3; i <= 3; i++) {
        const r = 0.32 + (w * i) / 3;
        const tint = i === 3 ? '#fff0b2' : i <= -2 ? '#df8835' : i === 1 ? '#ffde8f' : '#ffc860';
        dot(gilding, [c * 0.73 + r * dx, 0.078, s * 0.73 + r * dz], 0.012 + w * 0.132, tint, up, axis);
      }
    }
    for (let k = 0; k < 38; k++) {
      const angle = a + Math.PI / 4;
      const p = polar(center, 0.23 + k * 0.039, angle);
      if (k < 34) dot(etch, p, 0.013, '#512e4e', up, [Math.cos(angle), 0, Math.sin(angle)]);
      if (k === 21 || k === 30)
        dot(gilding, [p[0], 0.085, p[2]], 0.049, '#ffdd96', up, [Math.cos(angle), 0, Math.sin(angle)]);
    }
  }
  for (let j = 0; j < 40; j++) {
    const a = turn * rng();
    tuft(lichen, polar([0, -0.068, 0], 1.69, a), [0.17, 0.109, 0.161], ['#355640', '#799b3b', '#e2c540'], 13, rng);
  }
  const slab = model(
    'belvedere',
    'Belvédère · Les quatre croissants',
    0.57,
    [
      shape('Disque', 'cylinder', [0, -0.17, 0], [1.8, 0.17, 1.8], '#a17e9a', {
        profile: 1,
        glow: 0.26,
        roughness: 0.73,
        recipe: recipe(113, 9),
      }),
    ],
    [etch, gilding, lichen]
  );
  slab.edges = { angle: 46, strength: 0.71 };
  slab.detailStrokes = [{ level: 1, samples: [{ anchor: 'Disque', position: [0, 0, 1.54], normal: up, radius: 0.36 }] }];
  return slab;
}
