import type { ElementBlueprint } from '../types.ts';
import { beacon, padGarden, pillarTrim, portal } from './ornaments.ts';
import { STUDIO_FLOOR } from './studioFloor.ts';
import { elementPrimitive } from './primitives.ts';

export const ELEMENT_CATALOG: ElementBlueprint[] = [
  {
    id: 'floating-pad',
    ornaments: padGarden(),
    name: 'Dalle',
    subtitle: 'Plateforme de saut en pierre & mousse',
    boundingRadius: 0.95,
    primitives: [
      elementPrimitive('pad-stone', 'cylinder', 'add', [0, -0.06, 0], [0.76, 0.18, 0.76], [0.09, 0.084, 0.19], {
        blend: 0.12,
        profile: 1,
        roughness: 0.68,
      }),
      elementPrimitive('pad-keel', 'sphere', 'add', [0, -0.24, 0], [0.48, 0.28, 0.48], [0.058, 0.041, 0.11], {
        blend: 0.22,
        profile: 0,
      }),
      elementPrimitive('pad-moss', 'cylinder', 'add', [0, 0.08, 0], [0.72, 0.09, 0.72], [0.04, 0.49, 0.27], {
        blend: 0.1,
        profile: 0,
        waxMetal: -0.25,
      }),
    ],
  },
  {
    id: 'stone-pillar',
    ornaments: pillarTrim(),
    name: 'Pilier',
    subtitle: 'Pilier architectural sculpté',
    boundingRadius: 1.05,
    primitives: [
      elementPrimitive('col-base', 'box', 'add', [0, 0.14, 0], [0.42, 0.16, 0.42], [0.58, 0.55, 0.5], {
        blend: 0.06,
        profile: 3,
      }),
      elementPrimitive('col-shaft', 'cylinder', 'add', [0, 0.78, 0], [0.28, 0.62, 0.28], [0.64, 0.61, 0.56], {
        blend: 0.08,
        profile: 1,
        ruffle: 0.12,
      }),
      elementPrimitive('col-cap', 'box', 'add', [0, 1.42, 0], [0.44, 0.15, 0.44], [0.6, 0.57, 0.52], {
        blend: 0.06,
        profile: 3,
      }),
    ],
  },
  {
    id: 'moss-boulder',
    name: 'Rocher',
    subtitle: 'Bloc naturel organique',
    boundingRadius: 0.85,
    primitives: [
      elementPrimitive('boulder-1', 'sphere', 'add', [0, 0.32, 0], [0.58, 0.44, 0.52], [0.44, 0.43, 0.41], {
        blend: 0.18,
        profile: 1,
        ruffle: 0.18,
      }),
      elementPrimitive('boulder-2', 'sphere', 'add', [0.2, 0.48, -0.05], [0.38, 0.28, 0.36], [0.26, 0.52, 0.29], {
        blend: 0.24,
        profile: 4,
        ruffle: 0.25,
      }),
    ],
  },
  {
    id: 'crystal-lantern',
    ornaments: beacon(),
    name: 'Cristal',
    subtitle: 'Cristal lumineux pulsant (Throb)',
    boundingRadius: 0.8,
    primitives: [
      elementPrimitive('lan-ped', 'cylinder', 'add', [0, 0.12, 0], [0.28, 0.14, 0.28], [0.34, 0.36, 0.4], {
        blend: 0.05,
        profile: 3,
        waxMetal: 0.8,
        roughness: 0.2,
      }),
      elementPrimitive('lan-gem', 'capsule', 'add', [0, 0.56, 0], [0.18, 0.34, 0.18], [0.065, 0.72, 0.6], {
        blend: 0.06,
        profile: 3,
        waxMetal: -0.85,
        roughness: 0.15,
        glow: 0.82,
        effect: 5,
        effectAmount: 0.45,
      }),
    ],
  },
  {
    id: 'wind-bush',
    name: 'Buisson',
    subtitle: 'Feuillage animé par le vent (Wave)',
    boundingRadius: 0.85,
    primitives: [
      elementPrimitive('bush-1', 'sphere', 'add', [0, 0.34, 0], [0.54, 0.42, 0.52], [0.02, 0.23, 0.12], {
        blend: 0.26,
        profile: 4,
        looseness: 1.18,
        ruffle: 0.34,
        waxMetal: -0.45,
        effect: 1,
        effectAmount: 0.75,
      }),
      elementPrimitive('bush-2', 'sphere', 'add', [0.24, 0.45, 0.14], [0.36, 0.32, 0.36], [0.13, 0.62, 0.18], {
        blend: 0.28,
        profile: 2,
        looseness: 1.12,
        ruffle: 0.36,
        waxMetal: -0.45,
        effect: 1,
        effectAmount: 0.85,
      }),
    ],
  },
  {
    id: 'ancient-arch',
    ornaments: portal(),
    name: 'Arche',
    subtitle: 'Portail métallique traversable',
    boundingRadius: 1.45,
    primitives: [
      elementPrimitive('arch-ring', 'torus', 'add', [0, 0.95, 0], [0.95, 0.95, 0.95], [0.81, 0.41, 0.048], {
        quaternion: [0.7071, 0, 0, 0.7071],
        blend: 0.08,
        profile: 0,
        waxMetal: 0.88,
        roughness: 0.38,
      }),
      elementPrimitive('arch-cut-floor', 'box', 'sub', [0, -0.35, 0], [1.3, 0.42, 0.8], [0.3, 0.25, 0.2], {
        blend: 0.04,
      }),
    ],
  },
  STUDIO_FLOOR,
];
