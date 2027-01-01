import type { ObjectSource, Point3 } from '../../types.ts';
import { dot, line, randomSequence, stroke, turn, up } from '../marks.ts';
import { STUDIO_FLOOR } from '../studioFloor.ts';
import { dune, gravel, mesa, ripples, rocks } from '../pyramid/desert.ts';
import { front, gold, piece, right, shape, type PyramidBuilder } from '../pyramid/kit.ts';
import { bundle, chisel, electrum, weather } from './finish.ts';

const sand = '#e79a5c';

/** Same silhouettes as the first valley, sampled finely enough for a close walk. */
function finer(source: ObjectSource, id: string, detail: number, profile: 1 | 9): ObjectSource {
  return { ...source, id: `object-sun-${id}`, sculptureDetail: detail,
    sculptEdits: source.sculptEdits.map(p => ({ ...p, profile, recipe: { ...chisel(17, 7), impasto: profile === 9 ? .2 : .4 } })) };
}

const crest = (() => {
  const model = finer(dune, 'dusk-dune', .42, 9);
  // Comb the grain along the wind, then catch the last light on the ridge.
  return weather(weather(model, 'vent', { profile: 9, recipe: { secondary: 7, mix: .4, size: .15, value: .07, impasto: .25, seed: 6 },
    comb: { alignment: .8, spread: 14 } }, undefined, undefined, [1, 0, .24]),
    'crete', { color: [1, .69, .37] }, { mode: 'ridges', width: .3, sensitivity: .85 });
})();
const cliff = weather(weather(finer(mesa, 'dusk-mesa', .48, 1),
  'strates', { color: [.36, .13, .13] }, { mode: 'grooves', width: .2, sensitivity: .8 }),
  'sable', { color: [.96, .58, .34], roughness: 1 }, { mode: 'top', slope: 34 });
const boulder = weather(weather(finer(rocks, 'dusk-rocks', .58, 1),
  'sable', { color: [.94, .59, .33] }, { mode: 'top', slope: 30 }),
  'usure', { color: [1, .73, .47], roughness: .5 }, { mode: 'ridges', width: .06 });

const sister = weather(piece('dusk-sister', 'Pyramide sœur', .46, [
  ...Array.from({ length: 11 }, (_, i) => shape('Degré ' + (i + 1), 'box', [0, .1 + .2 * i, 0], [2.32 - .2 * i, .105, 2.32 - .2 * i],
    i % 3 ? '#c5794d' : '#dc9a62', { profile: 1, recipe: chisel(i + 60) })),
  shape('Pointe', 'pyramid', [0, 2.4, 0], [.3, .24, .3], gold, { ...electrum, glow: .4 }),
]), 'sable', { color: [.95, .6, .36], roughness: 1 }, { mode: 'top', slope: 30 });

function flock() {
  const wings = stroke('Ibis', { effect: 1, effectAmount: .5, roughness: .8, anisotropy: .5 });
  const rng = randomSequence(908);
  for (let i = 0; i < 15; i++) {
    const s = i % 2 ? 1 : -1, k = Math.ceil(i / 2);
    const p: Point3 = [s * k * .62 + rng() * .2, k * .12 + rng() * .14, k * .5 + rng() * .3];
    for (const w of [-1, 1]) {
      line(wings, p, [p[0] + w * .17, p[1] + .1, p[2] + .02], .035, '#fff0dc', front, .026);
      line(wings, [p[0] + w * .17, p[1] + .1, p[2] + .02], [p[0] + w * .34, p[1] + .04 + .05 * rng(), p[2] + .07], .026, '#3a2a40', front, .009);
    }
    line(wings, [p[0], p[1], p[2] - .13], [p[0], p[1] - .01, p[2] + .11], .024, '#ffe3c4', up, .01);
  }
  return piece('dusk-ibis', 'Vol d’ibis', 1, [], [wings]);
}

/** Drifting sparks of dust, denser near the water where the light is low. */
function fireflies() {
  const lights = stroke('Lucioles', { glow: 2.4, effect: 4, effectAmount: .55 });
  const rng = randomSequence(445);
  for (let i = 0; i < 160; i++) dot(lights, [rng() * 2 - 1, rng() * .5, rng() * 2 - 1], .002 + .0024 * rng(), i % 3 ? '#ffd576' : '#c9ff9d', front, right);
  return piece('dusk-fireflies', 'Lucioles', 1, [], [lights]);
}

export function valley(b: PyramidBuilder) {
  const ground = b.place(STUDIO_FLOOR, 'sable', [0, 0, 5], 2.5, {
    scaleX: 1.45, scaleZ: 1.45, tintHex: sand, tintAmount: 1, castShadow: false, tag: 'Sable',
  });
  const rng = randomSequence(815);
  const horizon: string[] = [], ridges: string[] = [], slopes: string[] = [];
  for (let i = 0; i < 22; i++) {
    const a = (i + .5) * turn / 22, r = 50 + 3 * rng(), x = r * Math.sin(a), z = 5 + r * Math.cos(a);
    if (Math.cos(a) < .62) horizon.push(b.place(cliff, 'falaise-' + i, [x, -.4, z], 2.9, {
      scaleX: 1.35 + rng() * .8, scaleY: 1.1 + rng() * 1.5, scaleZ: 1.2, rotationY: -a + (rng() - .5) * .5,
      tintHex: '#8f4a5b', tintAmount: .1 + .3 * rng(), castShadow: false }));
    // Leave room for the start of the avenue and the camera behind the
    // puppet. At the usual radius the two end dunes overlap the spawn.
    const setback = i === 0 || i === 21 ? 8 : 0;
    ridges.push(b.place(crest, 'dune-' + i, [.86 * x, -.3, 5 + .86 * (z - 5) + setback], 2.9, {
      scaleX: 2.0 + rng() * .5, scaleY: 1 + rng() * 1.2, scaleZ: 1.7, rotationY: -a + (rng() - .5) * .6,
      tintHex: '#c46a4b', tintAmount: rng() * .3 }));
  }
  for (const [i, [x, z, yaw, w, h]] of ([
    [-21, 36, .5, 1.7, .8], [22, 37, -.4, 1.8, .9], [-31, 27, 1.1, 1.9, 1.3], [32, 25, -1, 2, 1.4],
    [-29, 9, 1.3, 2, 1.5], [30, 6, -1.3, 2, 1.4], [-32, -10, 1.5, 2.2, 1.6], [32, -12, 1.7, 2.1, 1.8],
    [-14, -37, .2, 2, 1.7], [15, -37, -.2, 2.1, 1.5], [-19, 50, .2, 1.9, .8], [20, 51, -.2, 1.9, .9],
  ] as const).entries()) slopes.push(b.place(crest, 'versant-' + i, [x, -.24, z], 2.6,
    { scaleX: w, scaleY: h, scaleZ: 1.3, rotationY: yaw, tintHex: '#ffc58a', tintAmount: .1 + .2 * rng() }));
  const waves = ripples(), flecks = gravel(), wind: string[] = [], stones: string[] = [], grit: string[] = [];
  for (let i = 0; i < 40; i++) {
    const s = i % 2 ? 1 : -1;
    wind.push(b.place(waves, 'rides-' + i, [s * (14 + 14 * rng()), .005, 18 + 32 * rng()], 1.1 + 1.1 * rng(),
      { rotationY: -.4 + .8 * rng(), castShadow: false }));
    if (i < 26) grit.push(b.place(flecks, 'eclats-' + i, [s * (13.6 + 10 * rng()), 0, 17 + 32 * rng()], 1.2 + .5 * rng(), { rotationY: rng() * turn, castShadow: false }));
    if (i < 30) stones.push(b.place(boulder, 'roche-' + i, [s * (20 + 13 * rng()), -.05, 14 + 36 * rng()], .6 + 1.3 * rng(),
      { rotationY: rng() * turn, tintHex: '#8c4a44', tintAmount: .25 * rng() }));
  }
  const birds = flock(), sparks = fireflies();
  return b.group('vallee', 'Vallée du couchant', ground,
    bundle(b, 'falaises', 'Falaises', horizon), bundle(b, 'grandes-dunes', 'Grandes dunes', ridges), b.group('versants', 'Versants', ...slopes),
    b.group('soeurs', 'Pyramides sœurs',
      b.place(sister, 'soeur-ouest', [-37.5, -.2, -19], 3.3, { rotationY: .3, tintHex: '#a45a57', tintAmount: .2, castShadow: false }),
      b.place(sister, 'soeur-est', [40, -.2, -9], 2.6, { rotationY: -.25, tintHex: '#a45a57', tintAmount: .26, castShadow: false })),
    bundle(b, 'vent', 'Rides de sable', wind), bundle(b, 'eclats', 'Éclats de grès', grit), bundle(b, 'roches', 'Rochers', stones),
    b.group('vie', 'Ibis et lucioles',
      b.place(birds, 'ibis-ouest', [-13, 17.5, 6], 1.5, { rotationY: .5, castShadow: false }),
      b.place(birds, 'ibis-est', [17, 21, -4], 1.15, { rotationY: -.6, castShadow: false }),
      ...[-1, 1].flatMap(s => [20, 27, 34].map((z, i) => b.place(sparks, `lucioles-${s < 0 ? 'ouest' : 'est'}-${i}`, [s * 7.4, .3, z], 3.4, { castShadow: false })))));
}
