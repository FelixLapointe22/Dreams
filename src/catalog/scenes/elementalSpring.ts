import { Euler, Quaternion } from 'three';
import type { Point3, ScenePreset, SculptPrimitive } from '../../types.ts';
import { offset, upright } from '../marks.ts';
import { scenePrimitive } from '../primitives.ts';
import { astrolabe, moonDial, orbit, spires } from '../observatory.ts';
import { makeCampfireFlames, makeChromaticSpirits } from '../strokes.ts';

const yaw = 0.76;
const { point } = upright([0, 0, 0.2], yaw);
const pivot = point(0, 1.52, -0.79);
const bowl = point(0, 0.61, 0.03);
const east = point(1.08, 1.1, 0.63);
const west = point(-1.08, 1.1, 0.63);
const q = new Quaternion().setFromEuler(new Euler(Math.PI / 2, yaw, 0, 'YXZ'));
const orientation: SculptPrimitive['quaternion'] = [q.x, q.y, q.z, q.w];
const midnight: Point3 = [0.018, 0.032, 0.091];
const gilt: Point3 = [0.87, 0.41, 0.09];
const metal = { blend: 0.055, roughness: 0.26, waxMetal: 0.77 };

function tower(side: number): SculptPrimitive[] {
  const id = side < 0 ? 'west' : 'east';
  const at = (y: number) => point(1.99 * side, y, -0.35);
  return [
    scenePrimitive(id + '-tower', 'cylinder', 'add', at(0.54), [0.29, 0.98, 0.29], midnight, metal),
    scenePrimitive(id + '-capital', 'cylinder', 'add', at(1.38), [0.35, 0.103, 0.35], gilt, metal),
    scenePrimitive(id + '-spire', 'capsule', 'add', at(1.68), [0.177, 0.25, 0.177], [0.18, 0.85, 0.98],
      { ...metal, glow: 0.73, effect: 5, effectAmount: 0.26 }),
  ];
}

export const ELEMENTAL_SPRING: ScenePreset = {
  id: 'sanctuaire-elementaire',
  name: 'Temple lunaire',
  description: 'Deux lunes à anneaux entourent la flamme bleue. Explorez le cadran et ses constellations.',
  sculptureDetail: 1,
  spawnPoint: point(0, 0.48, 1.43),
  atmosphere: {
    theme: 'biolum', sunAzimuth: 128, sunElevation: 24, sunIntensity: 1.25, fogDensity: 0.31, windStrength: 0.75,
  },
  sculptEdits: [
    // Cut the aperture before adding the floor, so it never removes the walkable part of the dial.
    scenePrimitive('bronze-arch', 'torus', 'add', pivot, [1.53, 1.04, 1.53], [0.084, 0.113, 0.26],
      { ...metal, quaternion: orientation }),
    scenePrimitive('oculus', 'cylinder', 'sub', pivot, [1.41, 0.73, 1.41], gilt,
      { ...metal, quaternion: orientation }),
    scenePrimitive('crescent', 'sphere', 'add', point(0, 1.982, -0.68), [0.526, 0.526, 0.526], [1, 0.52, 0.096],
      { ...metal, glow: 0.57 }),
    scenePrimitive('crescent-cut', 'cylinder', 'sub', point(0.174, 2.11, -0.68), [0.564, 0.81, 0.564],
      [1, 0.94, 0.44], { blend: 0.042, glow: 0.89, quaternion: orientation }),
    scenePrimitive('pendulum', 'capsule', 'add', point(0, -1.23), [0.28, 0.53, 0.28],
      [0.047, 0.36, 0.45], { ...metal, glow: 0.45 }),
    scenePrimitive('keel', 'sphere', 'add', point(0, -0.28), [1.28, 0.84, 1.28], [0.032, 0.056, 0.164], metal),
    scenePrimitive('lower-disc', 'cylinder', 'add', point(0, -0.38), [2.02, 0.22, 2.02], midnight, metal),
    scenePrimitive('gold-disc', 'cylinder', 'add', point(0, -0.16), [2.42, 0.095, 2.42], gilt, { ...metal, glow: 0.18 }),
    scenePrimitive('plinth', 'cylinder', 'add', point(0, 0.097), [2.58, 0.286, 2.58],
      [0.027, 0.05, 0.145], { ...metal, roughness: 0.45, waxMetal: 0.37 }),
    ...tower(-1), ...tower(1),
    scenePrimitive('jade-orb', 'sphere', 'add', west, [0.44, 0.44, 0.44], [0.012, 0.464, 0.57],
      { ...metal, waxMetal: -0.79, glow: 0.27, effect: 5, effectAmount: 0.26 }),
    scenePrimitive('metal-orb', 'sphere', 'add', east, [0.44, 0.44, 0.44], [0.79, 0.128, 0.192],
      { ...metal, waxMetal: 0.37, glow: 0.27 }),
    scenePrimitive('brazier', 'cylinder', 'add', offset(bowl, 0, -0.16, 0), [0.49, 0.21, 0.49], gilt, metal),
    scenePrimitive('brazier-hollow', 'sphere', 'sub', bowl, [0.35, 0.192, 0.35], [0.025, 0.84, 1],
      { blend: 0.047, glow: 0.72 }),
  ],
  paintStrokes: [
    ...moonDial(point(0, 0.37)),
    ...astrolabe(pivot, yaw),
    ...spires([point(-1.99, 0, -0.35), point(1.99, 0, -0.35)]),
    ...orbit(west, yaw, 'jade'),
    ...orbit(east, yaw, 'coral'),
    makeCampfireFlames(bowl), makeChromaticSpirits(point(0, 1.02, -0.2)),
  ],
  clones: [],
};
