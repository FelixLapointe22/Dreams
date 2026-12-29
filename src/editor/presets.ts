import type {
  PaintSample,
  PaintStroke,
  PlacedCloneInstance,
  ScenePreset,
  SculptPrimitive,
  SplatEffectId,
  SplatProfileId,
} from '../types';

function prim(
  id: string,
  type: SculptPrimitive['type'],
  op: SculptPrimitive['op'],
  position: [number, number, number],
  scale: [number, number, number],
  color: [number, number, number],
  opts: Partial<{
    quaternion: [number, number, number, number];
    blend: number;
    profile: SplatProfileId;
    looseness: number;
    ruffle: number;
    roughness: number;
    waxMetal: number;
    glow: number;
    effect: SplatEffectId;
    effectAmount: number;
    hueCycle: number;
  }> = {}
): SculptPrimitive {
  return {
    id,
    type,
    op,
    position,
    quaternion: opts.quaternion ?? [0, 0, 0, 1],
    scale,
    blend: opts.blend ?? 0.25,
    color,
    profile: opts.profile ?? 0,
    looseness: opts.looseness ?? 1.0,
    ruffle: opts.ruffle ?? 0.08,
    roughness: opts.roughness ?? 0.68,
    waxMetal: opts.waxMetal ?? 0.0,
    glow: opts.glow ?? 0.0,
    effect: opts.effect ?? 0,
    effectAmount: opts.effectAmount ?? 0.0,
    hueCycle: opts.hueCycle ?? 0.0,
  };
}

function makeGrassClusters(): PaintStroke {
  const samples: PaintSample[] = [];
  const patches: Array<[number, number, number]> = [
    [-1.15, 0.56, 0.9],
    [-0.85, 0.58, 1.15],
    [0.95, 0.55, 0.85],
    [1.25, 0.52, 0.45],
    [-1.35, 0.52, -0.45],
    [0.65, 0.57, -1.05],
    [-0.35, 0.62, 1.32],
    [0.25, 0.6, 1.25],
  ];

  let idx = 0;
  for (const [bx, by, bz] of patches) {
    for (let k = 0; k < 14; k++) {
      const angle = idx * 2.39996;
      const dist = 0.08 + (k / 14) * 0.34;
      const px = bx + Math.cos(angle) * dist;
      const pz = bz + Math.sin(angle) * dist;
      const leanX = Math.cos(angle) * 0.22;
      const leanZ = Math.sin(angle) * 0.22;
      const greenShift = (k % 5) * 0.03;
      samples.push({
        position: [px, by + 0.09, pz],
        normal: [leanX, 0.95, leanZ],
        tangent: [-Math.sin(angle), 0.1, Math.cos(angle)],
        radius: 0.11 + (k % 3) * 0.02,
        color: [0.22 + greenShift * 0.7, 0.58 + greenShift, 0.26],
        opacity: 0.96,
      });
      idx++;
    }
  }

  return {
    id: 'preset-grass',
    samples,
    profile: 2,
    looseness: 1.05,
    ruffle: 0.28,
    anisotropy: 0.75,
    roughness: 0.58,
    waxMetal: -0.3,
    glow: 0.02,
    effect: 1,
    effectAmount: 0.85,
  };
}

function makeWindRibbon(): PaintStroke {
  const samples: PaintSample[] = [];
  const total = 62;
  for (let i = 0; i < total; i++) {
    const t = i / (total - 1);
    const angle = t * Math.PI * 2.7;
    const rad = 1.95 - t * 0.55;
    const x = Math.cos(angle) * rad;
    const z = Math.sin(angle) * rad;
    const y = 0.9 + t * 2.25 + Math.sin(t * 9.0) * 0.12;

    const tx = -Math.sin(angle) * rad;
    const tz = Math.cos(angle) * rad;
    const ty = 0.45;
    const fade = Math.sin(t * Math.PI);

    samples.push({
      position: [x, y, z],
      normal: [Math.cos(angle), 0.35, Math.sin(angle)],
      tangent: [tx, ty, tz],
      radius: 0.065 + fade * 0.045,
      color: [0.96, 0.78 - t * 0.18, 0.38 + t * 0.25],
      opacity: 0.35 + fade * 0.55,
    });
  }

  return {
    id: 'preset-ribbon',
    samples,
    profile: 0,
    looseness: 1.15,
    ruffle: 0.18,
    anisotropy: 1.65,
    roughness: 0.3,
    glow: 0.72,
    effect: 2,
    effectAmount: 0.6,
  };
}

function makeWaterfallStream(): PaintStroke {
  const samples: PaintSample[] = [];
  const steps = 46;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const x = 0.35 + t * 0.28;
    const z = 0.15 + t * 1.42;
    const y = 0.62 - Math.pow(Math.max(0, (t - 0.52) / 0.48), 1.75) * 1.28;

    const nextT = Math.min(1, t + 0.03);
    const nx = 0.35 + nextT * 0.28;
    const nz = 0.15 + nextT * 1.42;
    const ny = 0.62 - Math.pow(Math.max(0, (nextT - 0.52) / 0.48), 1.75) * 1.28;

    for (let lane = -1; lane <= 1; lane++) {
      const lx = x + lane * 0.09;
      const foam = lane === 0 ? 0.14 : 0.0;
      samples.push({
        position: [lx, y + 0.03, z],
        normal: [0, 0.85, 0.52],
        tangent: [nx - x, ny - y, nz - z],
        radius: 0.085 + (t > 0.55 ? 0.025 : 0),
        color: [0.32 + foam, 0.72 + foam * 0.8, 0.92 + foam * 0.5],
        opacity: 0.86,
      });
    }
  }

  return {
    id: 'preset-waterfall',
    samples,
    profile: 0,
    looseness: 1.15,
    ruffle: 0.15,
    anisotropy: 1.75,
    roughness: 0.12,
    waxMetal: 0.28,
    glow: 0.18,
    effect: 3,
    effectAmount: 0.95,
  };
}

function makeCampfireFlames(): PaintStroke {
  const samples: PaintSample[] = [];
  for (let i = 0; i < 44; i++) {
    const a = i * 2.39996;
    const r = (i % 7) * 0.055;
    const h = (i / 44) * 0.55;
    samples.push({
      position: [Math.cos(a) * r, 0.62 + h, Math.sin(a) * r],
      normal: [Math.cos(a) * 0.4, 0.9, Math.sin(a) * 0.4],
      tangent: [0, 1, 0],
      radius: 0.13 - h * 0.1,
      color: [1.0, 0.42 + (1 - h) * 0.38, 0.12],
      opacity: 0.9,
    });
  }
  return {
    id: 'preset-flames',
    samples,
    profile: 0,
    looseness: 1.2,
    ruffle: 0.35,
    anisotropy: 1.4,
    roughness: 0.4,
    glow: 0.95,
    effect: 4,
    effectAmount: 0.95,
  };
}

function makeChromaticSpirits(): PaintStroke {
  const samples: PaintSample[] = [];
  for (let i = 0; i < 28; i++) {
    const t = i / 27;
    const a = t * Math.PI * 2;
    samples.push({
      position: [Math.cos(a) * 2.05, 1.55 + Math.sin(a * 3) * 0.28, Math.sin(a) * 2.05],
      normal: [Math.cos(a), 0.3, Math.sin(a)],
      tangent: [-Math.sin(a), 0.2, Math.cos(a)],
      radius: 0.09,
      color: [0.45, 0.92, 0.85],
      opacity: 0.88,
    });
  }
  return {
    id: 'preset-spirits',
    samples,
    profile: 4,
    looseness: 1.15,
    ruffle: 0.25,
    anisotropy: 1.2,
    roughness: 0.2,
    glow: 0.85,
    effect: 2,
    effectAmount: 0.7,
    hueCycle: 0.35,
  };
}

const CLAIRIERE_STEPPING_CLONES: PlacedCloneInstance[] = [
  {
    id: 'step-pad-1',
    blueprintId: 'floating-pad',
    position: [2.45, 0.82, 0.65],
    rotationY: 0.2,
    scale: 0.86,
    tintHex: '#d47c4b',
    tintAmount: 0.0,
  },
  {
    id: 'step-pad-2',
    blueprintId: 'floating-pad',
    position: [3.25, 1.42, -0.55],
    rotationY: 0.8,
    scale: 0.84,
    tintHex: '#e2a857',
    tintAmount: 0.14,
  },
  {
    id: 'step-pad-3',
    blueprintId: 'floating-pad',
    position: [2.45, 2.05, -1.85],
    rotationY: 1.5,
    scale: 0.92,
    tintHex: '#388e84',
    tintAmount: 0.2,
  },
  {
    id: 'step-goal-lantern',
    blueprintId: 'crystal-lantern',
    position: [2.45, 2.18, -1.85],
    rotationY: 0,
    scale: 0.85,
    tintHex: '#e2a857',
    tintAmount: 0.35,
  },
];

const ARCHIPEL_CLONES: PlacedCloneInstance[] = [
  {
    id: 'arch-start-gate',
    blueprintId: 'ancient-arch',
    position: [0, 0.55, -0.9],
    rotationY: 0,
    scale: 1.0,
    tintHex: '#e2a857',
    tintAmount: 0.0,
  },
  {
    id: 'sky-step-1',
    blueprintId: 'floating-pad',
    position: [0, 0.95, -2.55],
    rotationY: 0.3,
    scale: 0.95,
    tintHex: '#4f9d59',
    tintAmount: 0.0,
  },
  {
    id: 'sky-step-2',
    blueprintId: 'floating-pad',
    position: [1.35, 1.52, -3.85],
    rotationY: 0.9,
    scale: 0.9,
    tintHex: '#388e84',
    tintAmount: 0.22,
  },
  {
    id: 'sky-step-3',
    blueprintId: 'floating-pad',
    position: [0.25, 2.15, -5.15],
    rotationY: 1.4,
    scale: 0.95,
    tintHex: '#4a86b8',
    tintAmount: 0.25,
  },
  {
    id: 'sky-step-4',
    blueprintId: 'floating-pad',
    position: [-1.35, 2.75, -5.85],
    rotationY: 2.1,
    scale: 1.18,
    tintHex: '#e2a857',
    tintAmount: 0.25,
  },
  {
    id: 'sky-summit-beacon',
    blueprintId: 'crystal-lantern',
    position: [-1.35, 2.9, -5.85],
    rotationY: 0,
    scale: 1.1,
    tintHex: '#e2a857',
    tintAmount: 0.45,
  },
  {
    id: 'sky-bush-1',
    blueprintId: 'wind-bush',
    position: [-1.35, 0.56, 0.3],
    rotationY: 0.4,
    scale: 0.9,
    tintHex: '#4f9d59',
    tintAmount: 0.0,
  },
  {
    id: 'sky-pillar-1',
    blueprintId: 'stone-pillar',
    position: [1.45, 0.52, 0.4],
    rotationY: 0.2,
    scale: 0.88,
    tintHex: '#dfd3c3',
    tintAmount: 0.0,
  },
];

export const SCENE_PRESETS: ScenePreset[] = [
  {
    id: 'clairiere-hybride',
    name: 'Île Clairière (Jouable & Hybride)',
    description: 'Diorama complet avec dalles Multi-Clones, cascade en Flow, feuillage en Wave et Puppet jouable (Tab).',
    sculptureDetail: 1.05,
    spawnPoint: [-0.25, 0.65, 1.0],
    atmosphere: {
      theme: 'dusk',
      sunAzimuth: 42,
      sunElevation: 34,
      sunIntensity: 1.12,
      fogDensity: 0.25,
      windStrength: 0.9,
    },
    sculptEdits: [
      prim('island-core', 'sphere', 'add', [0, -0.35, 0], [2.35, 1.05, 2.2], [0.58, 0.35, 0.24], {
        blend: 0.35,
        profile: 0,
        roughness: 0.78,
      }),
      prim('island-keel', 'capsule', 'add', [0, -1.05, 0], [1.05, 1.15, 1.05], [0.39, 0.25, 0.2], {
        blend: 0.55,
        profile: 0,
        roughness: 0.85,
      }),
      prim('moss-top', 'cylinder', 'add', [0, 0.28, 0], [2.12, 0.34, 1.98], [0.24, 0.49, 0.27], {
        blend: 0.26,
        profile: 0,
        roughness: 0.7,
        waxMetal: -0.2,
      }),
      prim('grotto-cut', 'sphere', 'sub', [0.55, -0.22, 1.35], [0.78, 0.68, 0.95], [0.24, 0.26, 0.32], {
        blend: 0.18,
        profile: 0,
      }),
      prim('rock-1', 'box', 'add', [-1.28, 0.58, 0.35], [0.44, 0.28, 0.36], [0.48, 0.47, 0.45], {
        quaternion: [0.05, 0.28, -0.04, 0.958],
        blend: 0.1,
        profile: 1,
        ruffle: 0.16,
        roughness: 0.55,
        waxMetal: 0.25,
      }),
      prim('rock-2', 'sphere', 'add', [-0.95, 0.52, 0.68], [0.28, 0.2, 0.26], [0.54, 0.52, 0.48], {
        blend: 0.12,
        profile: 1,
        ruffle: 0.14,
      }),
      prim('trunk-base', 'capsule', 'add', [-0.35, 1.05, -0.35], [0.32, 0.82, 0.32], [0.42, 0.26, 0.18], {
        quaternion: [0.04, 0, -0.08, 0.996],
        blend: 0.22,
        profile: 1,
        ruffle: 0.15,
        roughness: 0.76,
      }),
      prim('trunk-upper', 'capsule', 'add', [-0.18, 1.85, -0.32], [0.24, 0.68, 0.24], [0.46, 0.29, 0.2], {
        quaternion: [-0.03, 0, -0.15, 0.988],
        blend: 0.24,
        profile: 1,
        ruffle: 0.15,
      }),
      prim('canopy-main', 'sphere', 'add', [-0.05, 2.58, -0.3], [1.08, 0.78, 0.98], [0.2, 0.55, 0.31], {
        blend: 0.32,
        profile: 4,
        looseness: 1.22,
        ruffle: 0.34,
        roughness: 0.62,
        waxMetal: -0.45,
        effect: 1,
        effectAmount: 0.55,
      }),
      prim('canopy-warm', 'sphere', 'add', [0.58, 2.42, -0.08], [0.74, 0.58, 0.72], [0.44, 0.66, 0.26], {
        blend: 0.34,
        profile: 4,
        looseness: 1.25,
        ruffle: 0.36,
        waxMetal: -0.5,
        effect: 1,
        effectAmount: 0.65,
      }),
      prim('canopy-crest', 'sphere', 'add', [-0.55, 2.75, -0.45], [0.68, 0.56, 0.66], [0.16, 0.46, 0.29], {
        blend: 0.3,
        profile: 1,
        looseness: 1.18,
        ruffle: 0.3,
        waxMetal: -0.35,
        effect: 1,
        effectAmount: 0.5,
      }),
      prim('shrine-base', 'box', 'add', [1.05, 0.76, -0.25], [0.34, 0.34, 0.34], [0.52, 0.55, 0.6], {
        quaternion: [0, 0.32, 0, 0.947],
        blend: 0.06,
        profile: 3,
        roughness: 0.18,
        waxMetal: 0.85,
      }),
      prim('shrine-crystal', 'capsule', 'add', [1.05, 1.32, -0.25], [0.21, 0.42, 0.21], [0.98, 0.68, 0.26], {
        blend: 0.08,
        profile: 3,
        roughness: 0.16,
        waxMetal: -0.8,
        glow: 0.72,
        effect: 5,
        effectAmount: 0.45,
      }),
    ],
    paintStrokes: [makeGrassClusters(), makeWindRibbon(), makeWaterfallStream()],
    clones: CLAIRIERE_STEPPING_CLONES,
  },
  {
    id: 'archipel-celeste',
    name: 'Archipel Céleste (Parcours Phase 3)',
    description: 'Niveau de plateforme 3D construit par Multi-Clone : franchissez l’arche dorée et grimpez jusqu’au cristal !',
    sculptureDetail: 1.05,
    spawnPoint: [0, 0.64, 0.85],
    atmosphere: {
      theme: 'dawn',
      sunAzimuth: 52,
      sunElevation: 38,
      sunIntensity: 1.18,
      fogDensity: 0.22,
      windStrength: 0.95,
    },
    sculptEdits: [
      prim('hub-island', 'cylinder', 'add', [0, 0.2, 0], [2.1, 0.36, 2.1], [0.28, 0.52, 0.31], {
        blend: 0.22,
        profile: 0,
        waxMetal: -0.2,
      }),
      prim('hub-root', 'capsule', 'add', [0, -0.65, 0], [1.1, 0.95, 1.1], [0.46, 0.31, 0.23], {
        blend: 0.48,
        profile: 0,
      }),
    ],
    paintStrokes: [],
    clones: ARCHIPEL_CLONES,
  },
  {
    id: 'sanctuaire-elementaire',
    name: 'Source Élémentaire (Phase 2)',
    description: 'Vitrine matériaux & shaders : arche de bronze métallique, orbe de jade en cire SSS et brasero Evaporate.',
    sculptureDetail: 1.12,
    spawnPoint: [0, 0.48, 1.35],
    atmosphere: {
      theme: 'biolum',
      sunAzimuth: 128,
      sunElevation: 24,
      sunIntensity: 1.25,
      fogDensity: 0.34,
      windStrength: 0.75,
    },
    sculptEdits: [
      prim('plinth', 'cylinder', 'add', [0, 0.1, 0], [2.25, 0.28, 2.25], [0.22, 0.26, 0.29], {
        blend: 0.12,
        profile: 3,
        roughness: 0.35,
        waxMetal: 0.45,
      }),
      prim('bronze-arch', 'torus', 'add', [0, 1.35, -0.65], [1.45, 1.45, 1.45], [0.88, 0.66, 0.38], {
        quaternion: [0.7071, 0, 0, 0.7071],
        blend: 0.08,
        profile: 0,
        roughness: 0.12,
        waxMetal: 0.95,
      }),
      prim('jade-orb', 'sphere', 'add', [-1.05, 0.92, 0.45], [0.52, 0.52, 0.52], [0.25, 0.85, 0.68], {
        blend: 0.08,
        profile: 0,
        roughness: 0.22,
        waxMetal: -0.95,
        glow: 0.18,
        effect: 5,
        effectAmount: 0.35,
      }),
      prim('metal-orb', 'sphere', 'add', [1.05, 0.92, 0.45], [0.52, 0.52, 0.52], [0.88, 0.91, 0.96], {
        blend: 0.08,
        profile: 0,
        roughness: 0.08,
        waxMetal: 1.0,
      }),
      prim('brazier', 'cylinder', 'add', [0, 0.42, 0.2], [0.48, 0.24, 0.48], [0.35, 0.28, 0.24], {
        blend: 0.08,
        profile: 1,
        roughness: 0.55,
        waxMetal: 0.6,
      }),
      prim('brazier-hollow', 'sphere', 'sub', [0, 0.62, 0.2], [0.38, 0.22, 0.38], [0.95, 0.4, 0.12], {
        blend: 0.06,
        glow: 0.5,
      }),
    ],
    paintStrokes: [makeCampfireFlames(), makeChromaticSpirits()],
    clones: [],
  },
  {
    id: 'scene-vierge',
    name: 'Atelier Vierge',
    description: 'Socle minimaliste prêt pour sculpter, cloner des plateformes et tester en mode Play (Tab).',
    sculptureDetail: 1.08,
    spawnPoint: [0, 0.45, 0.9],
    atmosphere: {
      theme: 'daylight',
      sunAzimuth: 45,
      sunElevation: 48,
      sunIntensity: 1.05,
      fogDensity: 0.16,
      windStrength: 0.6,
    },
    sculptEdits: [
      prim('starter-pad', 'cylinder', 'add', [0, 0.15, 0], [1.8, 0.25, 1.8], [0.74, 0.52, 0.38], {
        blend: 0.15,
        profile: 0,
        roughness: 0.58,
      }),
    ],
    paintStrokes: [],
    clones: [],
  },
];
