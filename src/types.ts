export type SplatProfileId = 0 | 1 | 2 | 3 | 4;
export type SplatEffectId = 0 | 1 | 2 | 3 | 4 | 5;

export interface SplatProfileMeta {
  id: SplatProfileId;
  key: string;
  label: string;
  subtitle: string;
}

export const SPLAT_PROFILES: SplatProfileMeta[] = [
  {
    id: 0,
    key: 'gaussian',
    label: 'Gaussienne 3D',
    subtitle: 'Ellipsoïde EWA pur et fusion douce',
  },
  {
    id: 1,
    key: 'impasto',
    label: 'Pinceau Impasto',
    subtitle: 'Touche picturale texturée à relief',
  },
  {
    id: 2,
    key: 'streaky',
    label: 'Brin Effilé',
    subtitle: 'Herbe, feuillage et poils étirés',
  },
  {
    id: 3,
    key: 'square',
    label: 'Aplat Carré',
    subtitle: 'Fleck architectural franc et graphique',
  },
  {
    id: 4,
    key: 'stipple',
    label: 'Éclaboussure',
    subtitle: 'Amas impressionniste multi-lobes',
  },
];

export interface SplatEffectMeta {
  id: SplatEffectId;
  key: string;
  label: string;
  subtitle: string;
}

export const SPLAT_EFFECTS: SplatEffectMeta[] = [
  {
    id: 0,
    key: 'none',
    label: 'Statique',
    subtitle: 'Aucune animation procédurale',
  },
  {
    id: 1,
    key: 'wave',
    label: 'Wave (Ondulation)',
    subtitle: 'Brise organique dans l’herbe et le feuillage',
  },
  {
    id: 2,
    key: 'boil',
    label: 'Boil (Croquis vivant)',
    subtitle: 'Vibration picturale inspirée de Dreams',
  },
  {
    id: 3,
    key: 'flow',
    label: 'Flow (Écoulement)',
    subtitle: 'Courant continu pour rivières, cascades et lave',
  },
  {
    id: 4,
    key: 'evaporate',
    label: 'Evaporate (Vapeur)',
    subtitle: 'Ascension et dissipation pour flammes et fumée',
  },
  {
    id: 5,
    key: 'throb',
    label: 'Throb (Pulsation)',
    subtitle: 'Respiration volumétrique et halo vivant',
  },
];

export type PrimitiveType = 'sphere' | 'box' | 'cylinder' | 'capsule' | 'torus';
export type CsgOp = 'add' | 'sub';
export type BrushApplication = 'stamp' | 'smear';
export type EditorMode = 'sculpt' | 'paint' | 'coat' | 'effects' | 'assembly';

export interface CoatChannels {
  applyTint: boolean;
  applyFinish: boolean;
  applyStyle: boolean;
}

export interface SculptPrimitive {
  id: string;
  type: PrimitiveType;
  op: CsgOp;
  position: [number, number, number];
  quaternion: [number, number, number, number];
  scale: [number, number, number];
  blend: number;
  color: [number, number, number];
  profile: SplatProfileId;
  looseness: number;
  ruffle: number;
  roughness: number;
  waxMetal?: number;
  glow: number;
  effect?: SplatEffectId;
  effectAmount?: number;
  hueCycle?: number;
}

export interface PaintSample {
  position: [number, number, number];
  normal: [number, number, number];
  tangent: [number, number, number];
  radius: number;
  color: [number, number, number];
  opacity: number;
}

export interface PaintStroke {
  id: string;
  samples: PaintSample[];
  profile: SplatProfileId;
  looseness: number;
  ruffle: number;
  anisotropy: number;
  roughness: number;
  waxMetal?: number;
  glow: number;
  effect?: SplatEffectId;
  effectAmount?: number;
  hueCycle?: number;
}

export type ElementCatalogId =
  | 'floating-pad'
  | 'moss-boulder'
  | 'stone-pillar'
  | 'crystal-lantern'
  | 'wind-bush'
  | 'ancient-arch';

export interface ElementBlueprint {
  id: ElementCatalogId;
  name: string;
  subtitle: string;
  boundingRadius: number;
  primitives: SculptPrimitive[];
}

export interface PlacedCloneInstance {
  id: string;
  blueprintId: ElementCatalogId;
  position: [number, number, number];
  rotationY: number;
  scale: number;
  tintHex: string;
  tintAmount: number; // 0 = original blueprint colors, 0..1 = Coat Tint override (zero unique thermo cost!)
}

export type SkyThemeId = 'dusk' | 'dawn' | 'daylight' | 'biolum';

export interface AtmosphereSettings {
  theme: SkyThemeId;
  sunAzimuth: number;
  sunElevation: number;
  sunIntensity: number;
  fogDensity: number;
  windStrength: number;
}

export interface ScenePreset {
  id: string;
  name: string;
  description: string;
  sculptureDetail: number;
  atmosphere?: Partial<AtmosphereSettings>;
  spawnPoint?: [number, number, number];
  sculptEdits: SculptPrimitive[];
  paintStrokes: PaintStroke[];
  clones?: PlacedCloneInstance[];
}

export interface GuideSettings {
  mirrorX: boolean;
  kaleidoscope: boolean;
  kaleidoscopeCount: number;
  surfaceSnap: boolean;
  showGrid: boolean;
  studioLighting: boolean;
  pauseEffects: boolean;
}

export interface AssemblyToolSettings {
  subTool: 'stamp' | 'select';
  blueprintId: ElementCatalogId;
  multiCloneCount: number; // 1 = single stamp, 2..10 = interpolated Multi-Clone bridge/array!
  cloneArcHeight: number; // vertical arc lift along Multi-Clone drag (-1..2)
  cloneScaleStep: number; // progressive scale factor per clone (0.85..1.18)
  cloneSpinStep: number; // progressive Y rotation degrees per clone
  instanceScale: number;
  instanceRotationY: number;
  tintAmount: number;
}

export interface BrushSettings {
  mode: EditorMode;
  primitive: PrimitiveType;
  op: CsgOp;
  application: BrushApplication;
  radius: number;
  blend: number;
  profile: SplatProfileId;
  colorHex: string;
  colorJitter: number;
  mixerSpin: boolean;
  mixerColors: string[];
  looseness: number;
  ruffle: number;
  anisotropy: number;
  roughness: number;
  waxMetal: number;
  glow: number;
  opacity: number;
  sculptureDetail: number;
  effect: SplatEffectId;
  effectAmount: number;
  hueCycle: number;
  coatChannels: CoatChannels;
  assembly: AssemblyToolSettings;
}

export interface SplatBufferChunk {
  count: number;
  data: Float32Array;
}

export const SPLAT_STRIDE = 22;
export const MAX_SPLATS = 120_000;

export interface ThermometerStats {
  totalSplats: number;
  sculptSplats: number;
  paintSplats: number;
  cloneSplats: number;
  maxSplats: number;
  sculptCount: number;
  strokeCount: number;
  cloneCount: number;
  uniqueBlueprintsUsed: number;
  activeBricks: number;
  fps: number;
  sortMs: number;
  isPlaying: boolean;
}
