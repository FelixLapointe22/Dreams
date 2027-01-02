import type { LogicGadget, Pose, TimerMode } from '../../logic/logicTypes.ts';
import type { AtmosphereSettings, Point3, ScenePreset } from '../../types.ts';
import { stroke } from '../marks.ts';
import { clouds } from '../mill/clouds.ts';
import { crossing, FERRY, FERRY_TRIP } from '../mill/crossing.ts';
import { ARC, BALLOONS, festival } from '../mill/festival.ts';
import { harvest } from '../mill/harvest.ts';
import { isles, RELAY, STREAM, TOWER } from '../mill/isles.ts';
import { dab, tone } from '../mill/kit.ts';
import { mill } from '../mill/tower.ts';
import { piece } from '../pyramid/kit.ts';
import { SceneBuilder } from '../sceneBuilder.ts';

const DAY: Partial<AtmosphereSettings> = { sunElevation: 24, sunIntensity: 1.5, ambient: .8 };
/** Two small tokens hide in the scenery. Once moved, they hold a door open. */
const AWAKE: Point3 = [TOWER[0], 2.4, TOWER[2]], ABOARD: Point3 = [FERRY[0], .1, FERRY[2] - 4.4];

/** The saved scene shows the festival. The first tick of play puts it to
 * sleep, until someone reaches the mill and the wind comes back. */
function machinery(b: SceneBuilder) {
  const add = (g: LogicGadget) => (b.logic.gadgets.push(g), g.id);
  const at = (id: string) => b.clones.find(c => c.id === id)!.position;
  const clock = (id: string, mode: TimerMode, seconds: number, position: Point3, from?: string) => {
    add({ id, kind: 'timer', mode, seconds, position, combine: 'overwrite' });
    if (from) b.wire(from, id);
    return id;
  };
  const pose = (id: string, from: string, cloneId: string, value: Pose, ease = true, keepChanges = false) => {
    add({ id, kind: 'keyframe', cloneId, pose: value, sky: {}, ease, keepChanges, position: [...at(cloneId)], combine: 'overwrite' });
    b.wire(from, id);
  };
  const sky = (id: string, from: string, value: Partial<AtmosphereSettings>, position: Point3, ease = true) => {
    add({ id, kind: 'keyframe', cloneId: '', pose: {}, sky: value, ease, keepChanges: false, position, combine: 'overwrite' });
    b.wire(from, id);
  };
  const move = (id: string, from: string | undefined, cloneId: string, offset: Point3, degrees = 0) => {
    add({ id, kind: 'mover', cloneId, offset, degrees, continuous: !from, position: [...at(cloneId)], combine: 'overwrite' });
    if (from) b.wire(from, id);
  };
  const zone = (id: string, position: Point3, radii: Point3) => add({ id, kind: 'trigger', shape: 'box', position, radii, falloff: 0, tag: '', combine: 'overwrite' });
  const sensor = (id: string, tag: string, position: Point3) => add({ id, kind: 'trigger', shape: 'sphere', position, radii: [.08, .08, .08], falloff: 0, tag, combine: 'overwrite' });
  const sound = (id: string, preset: 'chime' | 'pad' | 'wind' | 'water', degree: number, volume: number, from: string, position: Point3) => {
    add({ id, kind: 'sound', preset, scale: 'pentatonic', degree, volume, position, combine: 'overwrite' });
    b.wire(from, id);
  };

  move('montee-b', clock('cycle-b', 'pingpong', 4, [2.4, 1.6, .6]), 'ascenseur', [0, .6, 0]);
  move('trajet-c', clock('cycle-c', 'pingpong', 7, [2.8, 2.2, -6]), 'navette', [0, 0, -4]);
  add({ id: 'relais', kind: 'checkpoint', radius: .9, position: [RELAY.at[0], RELAY.at[1] + .45, RELAY.at[2]], combine: 'overwrite' });
  pose('quart-tour', clock('cycle-ailes', 'loop', 2.5, [3.4, 9.6, -16.5]), 'ailes', { rotationZ: Math.PI / 2 }, false);

  // The ferry only leaves once somebody stands in the turquoise circle.
  pose('larguer', zone('embarquement', [FERRY[0] - .25, FERRY[1] + .45, FERRY[2]], [.7, .55, .7]), 'signal-bac', { position: [...ABOARD] }, false, true);
  move('trajet-bac', clock('cycle-bac', 'pingpong', 20, [FERRY[0], 7, FERRY[2]], sensor('bac-pret', 'bac-pret', ABOARD)), 'bac', FERRY_TRIP);

  const ready = clock('avant-le-vent', 'up', .01, [1.2, 5, -18]);
  pose('porte-du-moulin', zone('arrivee', [TOWER[0], 1.5, -16.5], [1.3, 1, .9]), 'signal-vent', { position: [...AWAKE] }, false, true);
  const wind = sensor('le-vent-se-leve', 'vent', AWAKE), dawn = clock('grand-jour', 'up', 6, [1.2, 5.6, -18], wind);
  sky('petit-matin', ready, { sunElevation: 13, sunIntensity: 1.02, ambient: .68 }, [1.2, 6.2, -18], false);
  sky('plein-soleil', dawn, DAY, [1.2, 6.8, -18]);
  pose('porche-eteint', ready, 'lueur-du-porche', { scale: .01, position: [TOWER[0], TOWER[1] + 1.2, TOWER[2]] }, false);
  pose('porche-allume', clock('meche', 'up', .6, [1.2, 4.4, -18], wind), 'lueur-du-porche', { scale: 1, position: [...TOWER] });
  pose('arc-couche', ready, 'arc-en-ciel', { scale: .05 }, false);
  pose('arc-deploye', clock('averse-de-couleurs', 'up', 7.5, [ARC[0], 12, ARC[2] + 8], wind), 'arc-en-ciel', { scale: 1 });
  const breath = clock('souffle', 'pingpong', 7, [-4, 9, -14]);
  BALLOONS.forEach(({ id, at: p, size }, i) => {
    pose('repos-' + id, ready, id, { position: [p[0], -15, p[2]], scale: .05 }, false);
    pose('envol-' + id, clock('gonflage-' + (i + 1), 'up', 5.5 + 1.1 * i, [p[0], p[1] + 7, p[2]], wind), id, { position: [...p], scale: size });
    move('houle-' + id, breath, id, [.35 * (i % 2 ? 1 : -1), .55, .2], i % 2 ? 9 : -9);
  });
  sound('carillon', 'chime', 4, .6, wind, [TOWER[0], 3.4, -17]);
  sound('accord-du-matin', 'pad', 1, .42, wind, [TOWER[0], 6, -17]);
  sound('bourrasque', 'wind', 2, .4, wind, [TOWER[0], 7, -15]);
  const [sx, sz] = STREAM[3];
  sound('chant-du-ruisseau', 'water', 2, .3, zone('pres-du-ruisseau', [sx, 1.4, sz], [1.4, 1, 2]), [sx, 1.4, sz]);

  for (const [id, degrees] of [['grues-proches', -11], ['grues-lointaines', -6], ['brume-basse', .9], ['brume-haute', -.6]] as const) move('ronde-' + id, undefined, id, [0, 0, 0], degrees);
  move('brise-des-graines', clock('brise', 'pingpong', 11, [-6, 5, 2]), 'graines', [1.5, .5, .9], 4);
  const gust = clock('rafales', 'pingpong', 5.2, [-7, 5, 6]);
  for (const [id, roll, pitch] of [['cerf-volant-1', .16, .07], ['cerf-volant-2', -.14, .09], ['cerf-volant-3', .13, -.06]] as const) pose('danse-' + id, gust, id, { rotationZ: roll, rotationX: pitch });

  const lamp = { kind: 'light', type: 'point', enabled: true, combine: 'overwrite', yaw: 0, pitch: 0, angle: 90, softness: .5, pattern: 'plain', shadows: false, invert: false } as const;
  add({ ...lamp, id: 'lampe-du-porche', position: [TOWER[0], 2.7, -16.9], color: '#ffb35a', intensity: 2.2, range: 6 });
  b.wire(wind, 'lampe-du-porche');
  add({ ...lamp, id: 'lampes-du-bac', position: [FERRY[0], FERRY[1] + 1.4, FERRY[2]], color: '#ffbf72', intensity: 1.5, range: 4.5, link: { cloneId: 'bac', offset: [0, 1.4, 0] } });
  add({ ...lamp, id: 'cristal-du-bac', position: [FERRY[0], FERRY[1] - 1.9, FERRY[2]], color: '#4ff0e0', intensity: 2, range: 5, link: { cloneId: 'bac', offset: [0, -1.9, 0] } });
}

function archipelago() {
  const b = new SceneBuilder();
  isles(b); mill(b); crossing(b); harvest(b); festival(b); clouds(b);
  const spark = stroke('Étincelle', { glow: 1.2 });
  for (let i = 0; i < 6; i++) dab(spark, [.03 * Math.cos(i), .03 * Math.sin(i), 0], .03, tone('#ffe08a'), [0, 0, 1]);
  const token = piece('mill-token', 'Étincelle de vent', 1, [], [spark]);
  b.group('signaux', 'Étincelles cachées', b.place(token, 'signal-vent', [AWAKE[0], AWAKE[1] + .6, AWAKE[2]], 1, { tag: 'vent', castShadow: false }), b.place(token, 'signal-bac', [ABOARD[0], ABOARD[1] - .4, ABOARD[2]], 1, { tag: 'bac-pret', castShadow: false }));
  machinery(b);
  return { clones: b.clones, groups: b.groups, objects: [...b.objects.values()], logic: b.logic };
}

// The gallery only needs the cover. Bake on first open, then keep the sources.
let baked: ReturnType<typeof archipelago> | undefined;
const parts = () => baked ??= archipelago();

const plan = (id: string, name: string, position: Point3, target: Point3, fov: number, focus?: [number, number]) =>
  ({ id, name, position, target, fov, far: 150, ...(focus && { focus: { enabled: true, distance: focus[0], blur: focus[1] } }) });
const plans = [
  plan('envol', 'Le moulin au-dessus des nuages', [-1.7, 4.1, 16.2], [2.9, 2.6, -12], 46),
  plan('archipel', 'Tout l’archipel', [-15, 15, 27], [5, -1.5, -7], 52),
  plan('porte', 'À la porte du moulin', [.9, 2.3, -10.4], [3, 4.1, -19], 62),
  plan('bac', 'Le bac à farine', [8.6, 3, -5.2], [14.2, 2, -11.6], 58),
  plan('cascade', 'Sous la cascade', [-7.6, -4.2, -4.6], [-1.6, .6, -16], 62),
  plan('belvedere', 'Le belvédère aux lavandes', [-1.9, 2.5, -21], [-6, 1.5, -16.4], 62),
  plan('moisson', 'Les blés mûrs', [8, 2.3, -15.3], [5.3, 2.9, -22], 60, [4.4, .2]),
  plan('montgolfieres', 'Parmi les montgolfières', [-13.5, 10.5, -6], [3, 4.6, -24], 58),
];

export const MOULIN_NUAGES: ScenePreset = {
  id: 'moulin-des-nuages',
  name: 'Le moulin des nuages',
  description: 'Un archipel suspendu au lever du jour. Franchissez les dalles volantes et réveillez le vent à la porte du moulin.',
  sculptureDetail: 1, sculptEdits: [], paintStrokes: [],
  spawnPoint: [0, .06, 9.6],
  view: { position: plans[0].position, target: plans[0].target, fov: plans[0].fov, far: plans[0].far },
  atmosphere: { theme: 'daylight', ...DAY, sunAzimuth: 128, sunShadows: true, shadowSoftness: .3, fogDensity: .2, windStrength: .7 },
  visuals: {
    plans, opening: 'envol',
    grade: { exposure: -.1, temperature: 3, contrast: 1.06, saturation: 1.12, highlights: .35 },
    bloom: { threshold: .95, intensity: .35, extent: .035 },
    contact: { strength: .55, radius: .4 },
    fog: [
      { id: 'rayons', name: 'Rayons du matin', shape: 'box', position: [3, 2, -12], size: [32, 17, 30], rotation: [0, 0, 0], color: '#3b3350', density: .005, fade: .4, scatter: .55, source: 'sun' },
      { id: 'embruns', name: 'Embruns de la cascade', shape: 'ellipsoid', position: [-4.9, -8.6, -12], size: [7, 6, 7], rotation: [0, 0, 0], color: '#e9dcee', density: .07, fade: .9, scatter: 0 },
      { id: 'bas-nuages', name: 'Vapeur sous les îles', shape: 'box', position: [4, -8.4, -6], size: [50, 5.5, 50], rotation: [0, 0, 0], color: '#d9c4de', density: .018, fade: .6, scatter: 0 },
    ],
  },
  get clones() { return parts().clones; },
  get groups() { return parts().groups; },
  get objects() { return parts().objects; },
  get logic() { return parts().logic; },
};
