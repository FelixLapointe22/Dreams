import type { LogicGadget, Pose, TimerMode } from '../../logic/logicTypes.ts';
import type { Point3, ScenePreset } from '../../types.ts';
import { bay, LEAF } from '../abyss/bay.ts';
import { station } from '../abyss/hull.ts';
import { JELLIES, laboratory } from '../abyss/laboratory.ts';
import { ocean, WHALES } from '../abyss/ocean.ts';
import { BELL, workshop } from '../abyss/workshop.ts';
import { PyramidBuilder } from '../pyramid/kit.ts';

const TRAVEL = 15;

/** The saved scene shows the encounter. Two instant poses close the bay and
 * send the whales off stage on the first tick of play. */
function machinery(b: PyramidBuilder) {
  const add = (g: LogicGadget) => (b.logic.gadgets.push(g), g.id);
  const clock = (id: string, mode: TimerMode, seconds: number, position: Point3, from?: string) => {
    add({ id, kind: 'timer', mode, seconds, position, combine: 'overwrite' });
    if (from) b.wire(from, id);
    return id;
  };
  const pose = (id: string, from: string, cloneId: string, value: Pose, keepChanges = false, ease = true) => {
    const { position } = b.clones.find(c => c.id === cloneId)!;
    add({ id, kind: 'keyframe', cloneId, pose: value, sky: {}, ease, keepChanges, position: [...position], combine: 'overwrite' });
    b.wire(from, id);
  };
  const move = (id: string, from: string | undefined, cloneId: string, offset: Point3, degrees = 0) => {
    const { position } = b.clones.find(c => c.id === cloneId)!;
    add({ id, kind: 'mover', cloneId, offset, degrees, continuous: !from, position: [...position], combine: 'overwrite' });
    if (from) b.wire(from, id);
  };
  const at = (id: string) => b.clones.find(c => c.id === id)!.position;

  const ready = clock('lever-de-rideau', 'up', .01, [3.2, 2.4, 3.2]);
  add({ id: 'approche', kind: 'trigger', shape: 'box', position: [.55, .6, 4.65], radii: [1.45, 1.2, .7], falloff: 0, tag: '', combine: 'overwrite' });
  pose('abaisser', 'approche', 'levier', { position: [1.39, 1.15, 3.96] }, true);
  add({ id: 'contact-bas', kind: 'trigger', shape: 'sphere', position: [1.39, 1.15, 3.96], radii: [.08, .08, .08], falloff: 0, tag: 'courant', combine: 'overwrite' });
  const opening = clock('ouverture', 'up', 2.4, [2.7, 2.4, 3.2], 'contact-bas'), crossing = clock('traversee', 'up', 17, [3.2, 2.9, 3.2], 'contact-bas');
  for (const [leaf, open] of [['volet-haut', LEAF.up], ['volet-bas', LEAF.down]] as const) {
    pose('fermer-' + leaf, ready, leaf, { position: [...LEAF.shut] }, false, false);
    pose('ouvrir-' + leaf, opening, leaf, { position: [...open] });
  }
  const swim = clock('nage', 'pingpong', 4.6, [0, 5.5, -3]);
  for (const { id, scale, lag } of WHALES) {
    for (const part of ['corps', 'queue', 'gauche', 'droite']) {
      const clone = `${id}-${part}`, [x, y, z] = at(clone);
      pose('coulisse-' + clone, ready, clone, { position: [x - TRAVEL + lag, y, z] }, false, false);
      move('elan-' + clone, crossing, clone, [2 * TRAVEL - lag, .25, 0]);
      move('houle-' + clone, swim, clone, [0, .16 * scale, 0]);
    }
    // The rest pose bends one way and the stroke returns through the other.
    b.clones.find(c => c.id === id + '-queue')!.rotationZ = -.13;
    pose('coup-de-queue-' + id, swim, id + '-queue', { rotationZ: .17 });
    pose('battement-gauche-' + id, swim, id + '-gauche', { rotationX: .2 });
    pose('battement-droite-' + id, swim, id + '-droite', { rotationX: -.2 });
  }
  for (const [id, degrees] of [['banc-argent', 11], ['banc-lointain', -8], ['banc-dore-o', 16], ['banc-dore-e', -14]] as const) move('ronde-' + id, undefined, id, [0, 0, 0], degrees);
  const drift = clock('derive', 'pingpong', 9, [-9, 3, -9]);
  for (let i = 1; i <= 6; i++) move('derive-meduse-' + i, drift, 'meduse-' + i, [.5 * (i % 2 ? 1 : -1), .8 + .1 * i, 0], 30);
  const breath = clock('souffle', 'pingpong', 6, [-12, 3.4, 5]);
  for (const [i, [id]] of JELLIES.entries()) move('souffle-' + id, breath, 'rose-' + id, [0, i < 1 ? .16 : .2, 0], 40);

  // Power reaches both wings with the same clock.
  pose('hisser-cloche', ready, 'cloche', { position: [BELL[0], BELL[1] + .45, BELL[2]] }, false, false);
  pose('descendre-cloche', opening, 'cloche', { position: [...BELL] });
  pose('aiguille-basse', ready, 'aiguille', { rotationZ: 0 }, false, false);
  pose('aiguille-haute', opening, 'aiguille', { rotationZ: 1.05 });
  pose('voyant-eteint', ready, 'voyant', { tintHex: '#4b5058', tintAmount: .92 }, false, false);
  pose('voyant-allume', opening, 'voyant', { tintHex: '#4b5058', tintAmount: 0 });
  add({ id: 'chant-de-l-eau', kind: 'sound', preset: 'water', scale: 'pentatonic', degree: 2, volume: .35, position: [0, 3.2, 0], combine: 'overwrite' });
  add({ id: 'accord', kind: 'sound', preset: 'pad', scale: 'dorian', degree: 1, volume: .4, position: [0, 3.2, 0], combine: 'overwrite' });
  b.wire('contact-bas', 'chant-de-l-eau');
  b.wire('contact-bas', 'accord');

  const lamp = { kind: 'light', enabled: true, combine: 'overwrite', yaw: 0, pitch: 0, angle: 90, softness: .5, pattern: 'plain', shadows: false, invert: false } as const;
  for (const s of [-1, 1]) add({ ...lamp, id: 'lueur-' + (s < 0 ? 'ouest' : 'est'), type: 'point', position: [s * 4.0, 2.6, 1.35], color: '#ffa04a', intensity: 3.4, range: 6.5 });
  add({ ...lamp, id: 'reflet-marin', type: 'spot', position: [0, 5.3, -.2], color: '#4fdcf0', intensity: 4.6, range: 13, yaw: 180, pitch: -38, angle: 84, softness: .55, pattern: 'leaves', shadows: true, shadowSoftness: .3 });
  add({ ...lamp, id: 'flanc-baleine', type: 'point', position: [1.2, 5.6, -1.9], color: '#8feaf2', intensity: 2.6, range: 8.5 });
  add({ ...lamp, id: 'lueur-rose', type: 'point', position: [-11.9, 2.3, 4.9], color: '#ff6fd0', intensity: 1.9, range: 6.5 });
  add({ ...lamp, id: 'lueur-atelier', type: 'point', position: [10.1, 3.2, 5.6], color: '#ffab55', intensity: 4.2, range: 8 });
  b.wire(opening, 'reflet-marin');
  b.wire(opening, 'lueur-rose');
}

function deepStation(): ScenePreset {
  const b = new PyramidBuilder();
  station(b); bay(b); laboratory(b); workshop(b); ocean(b);
  machinery(b);
  const plan = (id: string, name: string, position: Point3, target: Point3, fov: number, focus?: [number, number]) =>
    ({ id, name, position, target, fov, far: 90, ...(focus && { focus: { enabled: true, distance: focus[0], blur: focus[1] } }) });
  const plans = [
    plan('rencontre', 'La rencontre', [0, 1.75, 9.6], [0, 3.0, 0], 52),
    plan('console', 'Au poste de commande', [3.1, 1.75, 6.3], [-.5, 2.6, -2], 58),
    plan('baleine', 'L’œil de la baleine', [3.7, 2.7, -1.5], [1.1, 3.3, -4.6], 58),
    plan('large', 'La station vue du canyon', [5.6, 1.6, -14.5], [-1.2, 2.7, 0], 62),
    plan('jardin', 'Jardin de corail', [-4.4, -1.5, -3.6], [1.4, 1.1, -11], 60),
    plan('meduses', 'Les cuves du laboratoire', [-9.2, 1.65, 8.9], [-13, 1.75, 4.2], 62),
    plan('cloche', 'La cloche de plongée', [9.4, 1.6, 9.3], [12.1, 1.95, 4.3], 58),
    plan('rayons', 'Rayons dans la salle', [-5.9, 4.6, 6.9], [1.2, 1.3, 1.2], 62),
  ];
  const [{ position, target, fov, far }] = plans;
  return {
    id: 'grand-hublot',
    name: 'Le grand hublot',
    description: 'Une station de cuivre au fond d’un canyon. Le levier rouge ouvre la baie sur le passage d’une baleine.',
    sculptureDetail: 1, sculptEdits: [], paintStrokes: [],
    spawnPoint: [0, .06, 11.6], view: { position, target, fov, far },
    atmosphere: { theme: 'biolum', ambient: .62, sunAzimuth: 212, sunElevation: 42, sunIntensity: 2.5, sunShadows: true, shadowSoftness: .25, fogDensity: .07, windStrength: .55 },
    visuals: {
      plans, opening: 'rencontre',
      grade: { exposure: .2, temperature: 0, contrast: 1.08, saturation: 1.12, highlights: .3 },
      bloom: { threshold: .9, intensity: .5, extent: .035 },
      contact: { strength: .6, radius: .45 },
      fog: [
        { id: 'canyon', name: 'Eau du canyon', shape: 'box', position: [0, 5, -15.6], size: [50, 19, 29], rotation: [0, 0, 0], color: '#06406a', density: .013, fade: .15, scatter: .52, source: 'sun' },
        { id: 'rayons-salle', name: 'Rayons du hublot', shape: 'box', position: [0, 3.2, 4], size: [11, 8, 9], rotation: [0, 0, 0], color: '#0c2434', density: .05, fade: .35, scatter: .7, source: 'sun' },
        { id: 'vapeur-rose', name: 'Halo des cuves', shape: 'ellipsoid', position: [-13, 2, 5], size: [5.5, 5, 8], rotation: [0, 0, 0], color: '#8a3f9c', density: .022, fade: .8, scatter: 0 },
      ],
    },
    clones: b.clones, groups: b.groups, objects: [...b.objects.values()], logic: b.logic,
  };
}

export const GRAND_HUBLOT = deepStation();
