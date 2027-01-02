import type { LogicGadget, Pose, TimerMode } from '../../logic/logicTypes.ts';
import type { AtmosphereSettings, Point3, ScenePreset } from '../../types.ts';
import { cake, WICK } from '../picnic/cake.ts';
import { blueberry, macaron, mintLeaf, raspberry } from '../picnic/fruit.ts';
import { BURSTS, garden, LANTERNS, WIRES } from '../picnic/garden.ts';
import { dab, tone } from '../picnic/skin.ts';
import { table } from '../picnic/table.ts';
import { teaTime } from '../picnic/tea.ts';
import { stroke } from '../marks.ts';
import { piece } from '../pyramid/kit.ts';
import { SceneBuilder } from '../sceneBuilder.ts';

const ORBS: [string, Point3][] = [['orbe-creme', [.2, 2.25, 2.8]], ['orbe-genoise', [1.35, 3, .9]], ['orbe-glacage', [.55, 3.7, -1.4]]];

/** Three orbs light the candle. The wish then brings the evening: the sun
 * drops, the sky turns while the table is dark, and the lights wake up. */
function machinery(b: SceneBuilder) {
  const add = (g: LogicGadget) => (b.logic.gadgets.push(g), g.id);
  const at = (id: string) => b.clones.find(c => c.id === id)!.position;
  const clock = (id: string, mode: TimerMode, seconds: number, position: Point3, from?: string) => {
    add({ id, kind: 'timer', mode, seconds, position, combine: 'overwrite' });
    if (from) b.wire(from, id);
    return id;
  };
  const pose = (id: string, from: string, cloneId: string, value: Pose, ease = true, output: 'signal' | 'all' = 'signal') => {
    add({ id, kind: 'keyframe', cloneId, pose: value, sky: {}, ease, keepChanges: false, position: [...at(cloneId)], combine: 'overwrite' });
    b.wire(from, id, output);
  };
  const sky = (id: string, from: string, value: Partial<AtmosphereSettings>, position: Point3, ease = true) => {
    add({ id, kind: 'keyframe', cloneId: '', pose: {}, sky: value, ease, keepChanges: false, position, combine: 'overwrite' });
    b.wire(from, id);
  };
  const move = (id: string, from: string | undefined, cloneId: string, offset: Point3, degrees = 0) => {
    add({ id, kind: 'mover', cloneId, offset, degrees, continuous: !from, position: [...at(cloneId)], combine: 'overwrite' });
    if (from) b.wire(from, id);
  };
  const sensor = (id: string, tag: string, position: Point3) => add({ id, kind: 'trigger', shape: 'sphere', position, radii: [.08, .08, .08], falloff: 0, tag, combine: 'overwrite' });

  const ride = clock('cycle-cuillere', 'pingpong', 5.6, [-2.4, 1.8, 6.4]);
  move('montee-cuillere', ride, 'cuillere', [0, 1.55, 0]);
  move('feuille-du-the', ride, 'menthe-du-the', [0, .1, 0], 25);
  for (const [id, position] of ORBS) add({ id, kind: 'prize', radius: .6, position: [...position], combine: 'overwrite' });
  const [first] = ORBS[0];

  const ready = clock('avant-le-voeu', 'up', .01, [3.2, 1, -2]);
  pose('souffler', ready, 'flamme', { position: [WICK[0], .7, WICK[2]], scale: .6 }, false);
  pose('allumer', first, 'flamme', { position: [...WICK], scale: 1 }, false, 'all');
  pose('faire-un-voeu', first, 'voeu', { position: [1.45, .6, -1.2] }, false, 'all');
  const wish = sensor('voeu-exauce', 'voeu', [1.45, .6, -1.2]), dusk = clock('soleil-couchant', 'up', 4.2, [2, .9, -1.2], wish);
  sky('le-soleil-descend', dusk, { sunElevation: 3, sunIntensity: .04, ambient: .1, sunAzimuth: 196 }, [2, 1.2, -1.2]);
  pose('tourner-la-page', dusk, 'nuit', { position: [2.2, .6, -2] });
  pose('verger-endormi', dusk, 'lointain', { tintHex: '#2c2148', tintAmount: .78 });
  const night = sensor('nuit-tombee', 'nuit', [2.2, .6, -2]), rise = clock('premieres-etoiles', 'up', 3, [2.6, .9, -2], night);
  sky('ciel-du-soir', night, { theme: 'dusk', sunAzimuth: 248, sunElevation: 14 }, [2.6, 1.2, -2], false);
  sky('clair-de-soiree', rise, { ambient: .6, sunIntensity: .42, fogDensity: .05 }, [2.6, 1.5, -2]);
  LANTERNS.forEach(({ size }, i) => pose('eveil-lanterne-' + (i + 1), clock('meche-' + (i + 1), 'up', .7 + .35 * i, [LANTERNS[i].at[0], LANTERNS[i].at[1] + 1.6, LANTERNS[i].at[2]], night), 'lueur-' + (i + 1), { scale: size }));
  for (const { id, at: p } of WIRES) pose('courant-' + id, night, 'eclat-' + id, { position: [...p] }, false);
  pose('envol-des-lucioles', rise, 'lucioles', { position: [0, -3.5, 0] });
  for (const { id, at: p, seconds } of BURSTS) {
    const loop = clock('salve-' + id, 'loop', seconds, [p[0], p[1] + 1, p[2]], night);
    pose('lever-' + id, night, 'feu-' + id, { position: [...p] }, false);
    pose('eclore-' + id, loop, 'feu-' + id, { scale: 1.25 }, false);
    pose('eteindre-' + id, loop, 'feu-' + id, { tintHex: '#6a4a8c', tintAmount: .96 });
  }
  for (const [id, degrees] of [['papillon-1', 34], ['papillon-2', -27], ['papillon-3', 41], ['papillon-4', -30], ['petales', 5]] as const) move('vol-' + id, undefined, id, [0, 0, 0], degrees);
  const air = clock('brise', 'pingpong', 6.4, [-9, 6, -6]);
  for (const [id, lift] of [['papillon-1', [.9, .7, .5]], ['papillon-2', [-1, .6, .7]], ['papillon-3', [.6, .9, -.8]], ['papillon-4', [-.7, .5, .9]]] as [string, Point3][]) move('elan-' + id, air, id, lift);
  const sound = (id: string, preset: 'chime' | 'pad', degree: number, volume: number, from: string, position: Point3) => { add({ id, kind: 'sound', preset, scale: 'pentatonic', degree, volume, position, combine: 'overwrite' }); b.wire(from, id); };
  sound('carillon-du-voeu', 'chime', 4, .6, wish, [1.45, 4.6, -2.2]);
  sound('accord-du-soir', 'pad', 1, .45, night, [0, 5, -4]);

  const lamp = { kind: 'light', enabled: true, combine: 'overwrite', yaw: 0, pitch: 0, angle: 90, softness: .5, pattern: 'plain', shadows: false, invert: false } as const;
  add({ ...lamp, id: 'halo', type: 'point', position: [WICK[0], WICK[1] + .45, WICK[2]], color: '#ffaa45', intensity: 1.2, range: 6 });
  b.wire(first, 'halo', 'all');
  for (const [id, position, color, intensity] of [['clarte-miel', [5, 5.2, -5.6], '#ffb765', 3.4], ['clarte-rose', [-4.8, 5.6, -5.2], '#ff86ad', 3.2], ['clarte-avant', [-4.5, 5, 8.5], '#ffc078', 5]] as [string, Point3, string, number][]) {
    add({ ...lamp, id, type: 'point', position, color, intensity, range: 17 });
    b.wire(rise, id);
  }
  add({ ...lamp, id: 'eclair-des-feux', type: 'point', position: [1, 11, -9], color: '#ff9bd0', intensity: 4.5, range: 26 });
  b.wire(clock('battement-des-feux', 'pingpong', 1.45, [1, 12.4, -9], night), 'eclair-des-feux');
}

function picnic() {
  const b = new SceneBuilder(), red = raspberry(), blue = blueberry(), leaf = mintLeaf();
  let n = 0;
  const sprig = (id: string, [x, y, z]: Point3, s: number) => b.group(id + '-brin', 'Brin de menthe', ...[[0, 1], [2.2, .85], [4.1, .72]].map(([yaw, k], i) => b.place(leaf, i ? `${id}-${i + 1}` : id, [x, y, z], s * k, { rotationY: yaw + x })));
  // Floating mint stays a single leaf, because one motor turns it.
  teaTime(b, (id, p, s) => b.place(leaf, id, p, s * 1.5, { rotationY: .7, rotationX: .12 }));
  cake(b, place => {
    for (const [x, y, z, s, tilt] of [
      [-.85, 3.24, -.75, .98, .2], [-1.0, 3.24, -2.75, 1.05, -.2], [-.4, 3.24, -3.75, .95, .3], [2.35, 3.24, -.7, .9, -.25], [2.72, 3.24, -1.75, 1.02, .2], [2.6, 3.24, -3.0, .9, .1],
      [-1.5, 1.79, 2.75, .8, .25], [2.42, 1.79, 2.3, .85, -.2], [4.35, .17, 2.25, 1.35, .2], [5.25, .17, .9, 1.1, -.4], [-3.15, .17, 1.75, 1.3, -.2], [-3.3, .17, -.1, 1.0, .5],
    ]) place(() => b.place(red, 'framboise-' + ++n, [x, y, z], s, { rotationY: n * 2.1, rotationZ: tilt, rotationX: tilt * .7 }));
    for (const [x, y, z, s] of [[-.75, 2.54, .95, .8], [2.62, 2.54, 1.02, .85], [3.55, .17, 3.15, 1.2], [4.9, .17, 3.05, .95], [-2.85, .17, 3.0, 1.15], [1.9, 3.24, -1.15, .6]]) place(() => b.place(blue, 'myrtille-' + ++n, [x, y, z], s, { rotationY: n, rotationX: .5 }));
    place(() => sprig('menthe-du-sommet', [-.95, 3.9, -1.65], .95));
    place(() => sprig('menthe-du-bord', [5.1, .2, 2.1], 1.05));
  });
  table(b);
  const pink = macaron('macaron-rose', 'Macaron framboise', '#f9a9be', '#dd5d83', '#c81f4e'), green = macaron('macaron-pistachio', 'Macaron pistache', '#d3e6a0', '#94b866', '#fff3dc'), sweets: string[] = [];
  for (const [model, x, y, z, s, tilt] of [[pink, -4.9, 0, -8.7, 1.45, 0], [green, -3.2, 0, -9.3, 1.4, 0], [green, -4.5, 0, -10.4, 1.4, 0], [pink, -4.15, 1.08, -9.4, 1.4, .06], [green, 9.3, 0, 4.2, 1.35, 0], [pink, 9.35, 1.02, 4.1, 1.3, -.08], [pink, 8.1, .78, 9.2, 1.3, 1.35], [green, -9.6, 0, 9.3, 1.3, 0]] as const)
    sweets.push(b.place(model, 'macaron-' + (sweets.length + 1), [x, y, z], s, { rotationY: sweets.length, rotationZ: tilt }));
  for (const [x, z, s, tilt] of [[6.9, 8.9, 1.2, 1.1], [-5.9, -7.2, 1.25, .3], [9.6, -2.2, 1.3, -.5], [5.9, 9.9, 1.05, .2]]) sweets.push(b.place(red, 'framboise-' + ++n, [x, 0, z], s, { rotationY: n, rotationZ: tilt * .3 }));
  for (const [x, z, s] of [[5.3, 9.0, 1.2], [-8.4, 9.9, 1.1], [-9.4, 10.5, .95], [9.9, 5.9, 1.1]]) sweets.push(b.place(blue, 'myrtille-' + ++n, [x, 0, z], s, { rotationY: n, rotationX: .6 }));
  const star = stroke('Étoile', { glow: 1.5 });
  for (let i = 0; i < 6; i++) dab(star, [.03 * Math.cos(i), .03 * Math.sin(i), 0], .03, tone('#ffd36b'), [0, 0, 1]);
  const token = piece('picnic-token', 'Étoile du vœu', 1, [], [star]);
  b.group('douceurs', 'Macarons et fruits de la table', ...sweets);
  b.group('signaux', 'Étoiles cachées dans le gâteau', b.place(token, 'voeu', [1.45, 1.2, -1.2], 1, { tag: 'voeu', castShadow: false }), b.place(token, 'nuit', [2.2, 1.2, -2], 1, { tag: 'nuit', castShadow: false }));
  garden(b);
  machinery(b);
  return { clones: b.clones, groups: b.groups, objects: [...b.objects.values()], logic: b.logic };
}

// The gallery only needs the cover. Bake on first open, then keep the sources.
let baked: ReturnType<typeof picnic> | undefined;
const parts = () => baked ??= picnic();

const plan = (id: string, name: string, position: Point3, target: Point3, fov: number, focus?: [number, number]) =>
  ({ id, name, position, target, fov, far: 140, ...(focus && { focus: { enabled: true, distance: focus[0], blur: focus[1] } }) });
const plans = [
  plan('gourmandise', 'Au pied du gâteau', [-.9, 2.35, 11.4], [.55, 2.15, 0], 46, [9.2, .16]),
  plan('table', 'La table entière', [-5.5, 11, 17.5], [.2, .9, -1], 52),
  plan('cuillere', 'Dans la cuillère', [-3.1, 1.15, 8.1], [1.1, 1.35, 3.2], 50, [3.6, .3]),
  plan('sommet', 'La bougie du sommet', [-.9, 4.25, 1.5], [1.35, 4.0, -2.4], 50, [4.4, .35]),
  plan('tranche', 'Entre deux couches', [4.3, 2.0, 5.6], [1.2, 1.55, 2.2], 44, [3.9, .35]),
  plan('the', 'L’heure du thé', [-10.3, 2.5, 7.6], [-6.5, 2.7, -.5], 54, [7.2, .25]),
  plan('confiture', 'Le pot et la serviette', [9.9, 3.9, -3.2], [3.9, 1.7, -7.6], 56, [6.5, .25]),
  plan('sucre', 'Les marches de sucre', [-10.2, .95, 8.6], [-7.3, 1.25, 2], 52, [3.4, .35]),
];

export const SOMMET_FRAMBOISE: ScenePreset = {
  id: 'sommet-framboise',
  name: 'Le sommet framboise',
  description: 'Un gâteau à escalader à l’échelle d’un pantin. Les trois orbes allument la bougie et font tomber un soir de fête.',
  sculptureDetail: 1, sculptEdits: [], paintStrokes: [],
  spawnPoint: [0, .06, 8.6],
  view: { position: plans[0].position, target: plans[0].target, fov: plans[0].fov, far: plans[0].far },
  atmosphere: { theme: 'daylight', ambient: .88, sunAzimuth: 158, sunElevation: 32, sunIntensity: 1.12, sunShadows: true, shadowSoftness: .35, fogDensity: .03, windStrength: .45 },
  visuals: {
    plans, opening: 'gourmandise',
    grade: { exposure: -.06, temperature: 4, contrast: 1.06, saturation: 1.08, highlights: .35 },
    bloom: { threshold: .95, intensity: .35, extent: .03 },
    contact: { strength: .6, radius: .4 },
    fog: [
      { id: 'rayons', name: 'Rayons dans le verger', shape: 'box', position: [0, 5.5, -6], size: [30, 13, 22], rotation: [0, 0, 0], color: '#5a3038', density: .006, fade: .35, scatter: .6, source: 'sun' },
      { id: 'vapeur', name: 'Chaleur du thé', shape: 'ellipsoid', position: [-6.9, 5.4, -.6], size: [3.6, 5, 3.6], rotation: [0, 0, 0], color: '#ffe9e4', density: .05, fade: .9, scatter: 0 },
    ],
  },
  get clones() { return parts().clones; },
  get groups() { return parts().groups; },
  get objects() { return parts().objects; },
  get logic() { return parts().logic; },
};
