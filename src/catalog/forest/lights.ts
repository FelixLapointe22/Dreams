import type { Keyframe, LightGadget } from '../../logic/logicTypes.ts';
import type { Point3 } from '../../types.ts';
import { linkHere, restingLights } from '../../editor/lightLink.ts';
import type { SceneBuilder } from '../sceneBuilder.ts';
import { pendants } from './woods.ts';
import { stations } from './lanterns.ts';
import { chrysalis, flight, wings } from './moth.ts';

function lamp(id: string, position: Point3, color: string, intensity: number, range: number): LightGadget {
  return {
    id,
    kind: 'light',
    position,
    combine: 'overwrite',
    enabled: true,
    type: 'point',
    color,
    intensity,
    range,
    yaw: 0,
    pitch: -90,
    angle: 74,
    softness: 0.42,
    pattern: 'plain',
    shadows: false,
    invert: false,
  };
}

function tint(id: string, position: Point3, cloneId: string, tintHex: string, tintAmount: number): Keyframe {
  return {
    id,
    kind: 'keyframe',
    position,
    combine: 'overwrite',
    cloneId,
    pose: { tintHex, tintAmount },
    sky: {},
    ease: true,
    keepChanges: false,
  };
}

export function lights(b: SceneBuilder) {
  const { gadgets } = b.logic;
  const tie = (light: LightGadget, id: string) => {
    light.link = linkHere(b.clones.find(c => c.id === id)!, light.position);
    gadgets.push(light);
  };
  for (const [i, [x, , z]] of stations.entries()) {
    const letter = 'abc'[i],
      plate = 'lamelles-' + letter;
    const light = lamp('lampe-' + letter, [x + (i === 1 ? -0.95 : 0.95), 2.75, z], '#ffae49', 3.6, 4.8);
    if (i === 0) {
      light.shadows = true;
      light.shadowSoftness = 0.57;
    }
    tie(light, plate);
    if (!i) continue;
    const trigger = i === 1 ? 'passage-a' : 'passage-b';
    const honey = tint('miel-' + letter, [x, 3.29, z], plate, '#ffb32f', 0.24);
    const chime = 'carillon-' + letter;
    gadgets.push(
      {
        id: trigger,
        kind: 'trigger',
        shape: 'box',
        position: i === 1 ? [0.6, 0.6, 3] : [0.3, 0.6, -3.8],
        radii: i === 1 ? [2, 1.3, 3.5] : [2.2, 1.3, 4.6],
        falloff: 0.8,
        tag: '',
        combine: 'overwrite',
      },
      honey,
      {
        id: chime,
        kind: 'sound',
        position: [x, 2.37, z + 0.53],
        preset: 'chime',
        volume: 0.3,
        degree: i === 1 ? 4 : 7,
        scale: 'pentatonic',
        combine: 'overwrite',
      }
    );
    for (const target of [light.id, honey.id, chime]) b.wire(trigger, target);
  }

  // Leaving the clearing resets the timer and the authored night sky. The
  // local, projected shaft is independent of the camera and of this fade.
  gadgets.push(
    {
      ...lamp('clair-de-lune', [1.18, 5.44, -8.7], '#a3dfff', 4.72, 9.5),
      type: 'spot',
      pattern: 'leaves',
      pitch: -75,
      yaw: -118,
      shadows: true,
      shadowSoftness: 0.42,
    },
    {
      id: 'clairiere',
      kind: 'trigger',
      shape: 'box',
      position: [0, 0.6, -7],
      radii: [2, 1.3, 1.7],
      falloff: 0,
      tag: '',
      combine: 'overwrite',
    },
    { id: 'aube', kind: 'timer', mode: 'up', position: [0.83, 1.4, -8.7], seconds: 1.2, combine: 'overwrite' },
    {
      id: 'lever-de-brume',
      kind: 'keyframe',
      position: [0, 2.25, -10.34],
      combine: 'overwrite',
      cloneId: '',
      pose: {},
      sky: { fogDensity: 0.1, ambient: 0.32 },
      ease: true,
      keepChanges: false,
    },
    {
      id: 'cascade',
      kind: 'sound',
      position: [-3, 1.05, -12.9],
      preset: 'water',
      volume: 0.33,
      degree: 0,
      scale: 'pentatonic',
      combine: 'overwrite',
    }
  );
  b.wire('clairiere', 'aube');
  b.wire('aube', 'lever-de-brume');
  b.wire('clairiere', 'cascade');
  gadgets.push(
    {
      id: 'pepiniere',
      kind: 'trigger',
      shape: 'box',
      position: [7, 0.6, 3.5],
      radii: [1.1, 1, 1.35],
      falloff: 0.45,
      tag: '',
      combine: 'overwrite',
    },
    tint('eclosion', [7.97, 1.73, 3.42], 'veilleuse-rose', '#ffd558', 0.53)
  );
  tie(lamp('lueur-rose', [7, 2.2, 3.5], '#ff9557', 1.8, 2.3), 'souche');
  b.wire('pepiniere', 'lueur-rose');
  b.wire('pepiniere', 'eclosion');
  flightSequence(b);
  tie(lamp('ambre-volante', [...chrysalis], '#79eff5', 1.54, 3.4), 'fileuse');
  b.wire('envol', 'ambre-volante');
  return restingLights(b.logic, b.clones);
}

// An optional second reading of the walk. The three orbs may be picked up
// in any order. "All" arms the reveal, while the clearing's ramp controls
// its progress, so even a final pickup far away can't play the scene unseen.
function flightSequence(b: SceneBuilder) {
  const { gadgets } = b.logic;
  gadgets.push(
    { id: 'orbe-ambre', kind: 'prize', position: [0.62, 0.78, 6.42], radius: 0.97, combine: 'overwrite' },
    { id: 'orbe-rose', kind: 'prize', position: [7, 0.71, 3.5], radius: 0.86, combine: 'overwrite' },
    { id: 'orbe-azur', kind: 'prize', position: [-8.25, 0.71, -3.5], radius: 0.86, combine: 'overwrite' },
    { id: 'relais-du-pont', kind: 'checkpoint', position: [-4.18, 0.51, -7.86], radius: 0.91, combine: 'overwrite' },
    { id: 'battement', kind: 'timer', mode: 'pingpong', position: [2.71, 0.74, -11.86], seconds: 1.37, combine: 'overwrite' },
    { id: 'plane', kind: 'timer', mode: 'pingpong', position: [2.74, 1.47, -11.86], seconds: 3.91, combine: 'overwrite' }
  );
  for (const { name, x, y, color } of pendants) {
    const gem = tint('memoire-' + name, [x, y, 11.54], 'perle-' + name, color, 0.86);
    gem.pose.scale = 1.19;
    gadgets.push(gem);
    b.wire('orbe-' + name, gem.id);
  }
  // Position and size first, then add the same small breathing motion to
  // each part. No accumulated offsets or independently drifting hinges.
  for (const [i, cloneId] of ['fileuse', ...wings].entries()) {
    const scale = 'revelation-' + cloneId,
      hover = 'vol-' + cloneId;
    const x = 0.6 + i * 0.62;
    gadgets.push(
      {
        id: scale,
        kind: 'keyframe',
        position: [x, 2.51, -11.75],
        cloneId,
        pose: { position: [...flight], scale: 1.09 },
        sky: {},
        ease: true,
        keepChanges: false,
        combine: 'modulate',
      },
      {
        id: hover,
        kind: 'mover',
        position: [x, 1.86, -11.75],
        cloneId,
        offset: [-0.072, 0.117, 0.068],
        degrees: 6,
        continuous: false,
        combine: 'overwrite',
      }
    );
    b.wire('orbe-azur', scale, 'all');
    b.wire('aube', scale);
    b.wire('plane', hover);
    if (i) {
      const flap = 'pli-' + cloneId;
      gadgets.push({
        id: flap,
        kind: 'mover',
        position: [x, 0.95, -11.75],
        cloneId,
        offset: [0, 0, 0],
        degrees: i === 1 ? -56 : 56,
        continuous: false,
        combine: 'overwrite',
      });
      b.wire('battement', flap);
    }
  }
  // A tagged sensor responds to the moth itself. The light follows its
  // body, the lotus opens below it, and a single sound marks the event.
  gadgets.push(
    {
      id: 'envol',
      kind: 'trigger',
      shape: 'sphere',
      position: [...flight],
      radii: [0.21, 0.21, 0.21],
      falloff: 0.32,
      tag: 'Fileuse',
      combine: 'overwrite',
    },
    {
      id: 'corolle',
      kind: 'keyframe',
      position: [2.51, 0.47, -10.52],
      cloneId: 'lotus-de-soie',
      pose: { scale: 1.28, scaleY: 0.73 },
      sky: {},
      ease: true,
      keepChanges: false,
      combine: 'overwrite',
    },
    {
      id: 'chant-de-soie',
      kind: 'sound',
      position: [1.17, 1.84, -9.79],
      preset: 'pad',
      scale: 'dorian',
      degree: 6,
      volume: 0.37,
      combine: 'overwrite',
    }
  );
  b.wire('envol', 'corolle');
  b.wire('envol', 'chant-de-soie');
}
