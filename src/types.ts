import type { Focus, SceneVisuals, SurfaceEdits, SurfaceStroke, TextureRecipe, ZoneSettings } from './quality.ts';
import type { LogicGraph } from './logic/logicTypes';

export type SplatProfileId = 0 | 1 | 2 | 3 | 4 | 6 | 7 | 8 | 9;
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
    label: 'Velours',
    subtitle: 'Une surface lisse aux bords doux',
  },
  {
    id: 1,
    key: 'impasto',
    label: 'Gouache',
    subtitle: 'Touche picturale texturée à relief',
  },
  {
    id: 2,
    key: 'streaky',
    label: 'Brins',
    subtitle: 'Herbe, feuillage et poils étirés',
  },
  {
    id: 3,
    key: 'square',
    label: 'Mosaïque',
    subtitle: 'Petites touches carrées',
  },
  {
    id: 4,
    key: 'stipple',
    label: 'Nuage',
    subtitle: 'Petites taches de couleur',
  },
  { id: 6, key: 'hatch', label: 'Hachures', subtitle: 'Traces parallèles gravées' },
  { id: 7, key: 'fibers', label: 'Fibres', subtitle: 'Faisceaux effilés' },
  { id: 8, key: 'scales', label: 'Écailles', subtitle: 'Crêtes courbes et pointes courtes' },
  { id: 9, key: 'dry', label: 'Brosse sèche', subtitle: 'Pigment strié aux bords irréguliers' },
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
    label: 'Immobile',
    subtitle: 'Retirer le mouvement',
  },
  {
    id: 1,
    key: 'wave',
    label: 'Brise',
    subtitle: 'Brise organique dans l’herbe et le feuillage',
  },
  {
    id: 2,
    key: 'boil',
    label: 'Frisson',
    subtitle: 'Faire trembler le trait',
  },
  {
    id: 3,
    key: 'flow',
    label: 'Courant',
    subtitle: 'Courant continu pour rivières, cascades et lave',
  },
  {
    id: 4,
    key: 'evaporate',
    label: 'Vapeur',
    subtitle: 'Ascension et dissipation pour flammes et fumée',
  },
  {
    id: 5,
    key: 'throb',
    label: 'Pulsation',
    subtitle: 'Faire battre la lumière',
  },
];

export type Point3 = [number, number, number];

/** Camera framing shared by a project's home view and local gallery bookmarks. */
export interface GalleryView {
  position: Point3;
  target: Point3;
  far: number;
  fov?: number;
  focus?: Focus;
}

export const PRIMITIVE_TYPES = ['sphere', 'box', 'cylinder', 'capsule', 'torus', 'cone', 'pyramid'] as const;
export type PrimitiveType = typeof PRIMITIVE_TYPES[number];
export type CsgOp = 'add' | 'sub';
export type BrushApplication = 'stamp' | 'smear';
export type EditorMode = 'sculpt' | 'paint' | 'coat' | 'effects' | 'assembly' | 'logic';

export interface CoatChannels {
  applyTint: boolean;
  applyFinish: boolean;
  applyStyle: boolean;
}

/** Common material persisted by both sculpt primitives and paint strokes. */
export interface SplatMaterial {
  recipe?: TextureRecipe;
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

export interface SculptPrimitive extends SplatMaterial {
  id: string;
  /** All dabs from one continuous gesture are one selectable shape. */
  strokeId?: string;
  /** Resolve short axes below the historical scenery tolerance. */
  fineAxes?: true;
  /** Uncompressed local Y for sampling a broad, pressure-flattened tip. */
  tipHeight?: number;
  type: PrimitiveType;
  op: CsgOp;
  position: [number, number, number];
  quaternion: [number, number, number, number];
  scale: [number, number, number];
  blend: number;
  color: [number, number, number];
}

export type DetailLevel = -1 | 0 | 1;
export interface DetailSample {
  position: Point3;
  normal: Point3;
  radius: number;
  /** Preserve the local brush when grouping the touched sculpture. */
  anchor: string;
}
export interface DetailStroke {
  level: DetailLevel;
  samples: DetailSample[];
}

export interface PaintSample {
  position: [number, number, number];
  normal: [number, number, number];
  tangent: [number, number, number];
  radius: number;
  color: [number, number, number];
  opacity: number;
}

export interface PaintStroke extends SplatMaterial {
  surfaceStrokes?: readonly SurfaceStroke[];
  id: string;
  /** Fragments on separate surfaces can belong to one selectable gesture. */
  strokeId?: string;
  samples: PaintSample[];
  anisotropy: number;
}

export type ElementCatalogId =
  | ScanId
  | ObjectId
  | 'floating-pad'
  | 'moss-boulder'
  | 'stone-pillar'
  | 'crystal-lantern'
  | 'wind-bush'
  | 'ancient-arch'
  | 'studio-floor';

export type ScanId = `scan-${string}`;
export type ObjectId = `object-${string}`;

/** An immutable, editable edition. Copies share an id, never a mutable transform. */
export interface ObjectSource extends SurfaceEdits {
  id: ObjectId;
  name: string;
  sculptureDetail: number;
  detailStrokes?: readonly DetailStroke[];
  sculptEdits: SculptPrimitive[];
  paintStrokes: PaintStroke[];
}

export interface Genealogy {
  id: string;
  author: string;
  ancestors: string[];
  elements: ElementCatalogId[];
}

/** A scan is stored once, independently of the number of placed clones. */
export interface ScanSource {
  id: ScanId;
  name: string;
  sourceCount: number;
  /** Meshes can generate more surface samples than the source vertex count. */
  sourceFaces?: number;
  data: Float32Array;
}

export interface ElementBlueprint {
  id: ElementCatalogId;
  name: string;
  subtitle: string;
  boundingRadius: number;
  primitives: SculptPrimitive[];
  ornaments?: PaintStroke[];
}

export const ROTATION_FIELDS = ['rotationX', 'rotationY', 'rotationZ'] as const;
export const SCALE_AXES = ['scaleX', 'scaleY', 'scaleZ'] as const;
export type ScaleField = 'scale' | typeof SCALE_AXES[number];

/** Local multipliers before rotation. Omitted axes default to 1. */
export interface LocalScale {
  scaleX?: number;
  scaleY?: number;
  scaleZ?: number;
}

export interface PlacedCloneInstance extends LocalScale {
  surfaceStrokes?: readonly SurfaceStroke[];
  id: string;
  /** Opt-in local ornaments. Existing instances keep their original appearance and cost. */
  decorated?: boolean;
  /** Shadows are opt-out per placed instance, independent of linked copies. */
  castShadow?: boolean;
  /** Receive screen-space reflections on this instance only. */
  reflections?: boolean;
  /** Multiplier in [0, 1]. Existing receivers default to full strength. */
  reflectionIntensity?: number;
  tag?: string;
  blueprintId: ElementCatalogId;
  position: [number, number, number];
  /** Radians. Missing pitch and roll are zero for existing projects. */
  rotationX?: number;
  rotationY: number;
  rotationZ?: number;
  scale: number;
  tintHex: string;
  tintAmount: number; // 0 = original blueprint colors, 0..1 = Coat Tint override (zero unique thermo cost!)
}

export function reflectionStrength(clone: PlacedCloneInstance): number {
  return clone.reflections ? clone.reflectionIntensity ?? 1 : 0;
}

export type SkyThemeId = 'dusk' | 'dawn' | 'daylight' | 'biolum' | 'desert';

export interface AtmosphereSettings {
  theme: SkyThemeId;
  ambient?: number;
  sunShadows?: boolean;
  shadowSoftness?: number;
  sunAzimuth: number;
  sunElevation: number;
  sunIntensity: number;
  fogDensity: number;
  windStrength: number;
}

/** Members reference placed objects or other groups. Poses stay in world space. */
export interface CloneGroup {
  readonly id: string;
  readonly name: string;
  readonly members: readonly string[];
}

export interface ScenePreset extends SurfaceEdits {
  visuals?: SceneVisuals;
  /** Optional authored home view. Independent of the last gallery thumbnail. */
  view?: GalleryView;
  id: string;
  name: string;
  description: string;
  sculptureDetail: number;
  detailStrokes?: readonly DetailStroke[];
  atmosphere?: Partial<AtmosphereSettings>;
  spawnPoint?: [number, number, number];
  sculptEdits: SculptPrimitive[];
  paintStrokes: PaintStroke[];
  clones?: PlacedCloneInstance[];
  groups?: readonly CloneGroup[];
  objects?: readonly ObjectSource[];
  logic?: LogicGraph;
}

export const GRID_STEPS = [.1, .25, .5, 1] as const;
export type GridStep = typeof GRID_STEPS[number];

export interface GuideSettings {
  mirrorX: boolean;
  kaleidoscope: boolean;
  kaleidoscopeCount: number;
  surfaceSnap: boolean;
  showGrid: boolean;
  snapToGrid: boolean;
  gridStep: GridStep;
  backdrop: 'visible' | 'dim' | 'hidden';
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
  instanceStretch: LocalScale;
  instanceRotationX: number;
  instanceRotationY: number;
  instanceRotationZ: number;
  tintAmount: number;
}

/** Editor-only shape. Angles follow the local YXZ convention used by objects.
 * Each deposited primitive keeps just its final scale and quaternion. */
export interface SculptForm {
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotationX: number;
  rotationY: number;
  rotationZ: number;
  followStroke: boolean;
  twist: number; // degrees per metre
}

export interface BrushSettings extends Required<SplatMaterial> {
  mode: EditorMode;
  primitive: PrimitiveType;
  op: CsgOp;
  application: BrushApplication;
  /** Undefined keeps the volume tool. Zero restores the scene density. */
  detailLevel?: DetailLevel;
  form: SculptForm;
  radius: number;
  /** Maximum fraction of the tip's local height, independent of its footprint. */
  sculptPressure: number;
  blend: number;
  colorHex: string;
  colorJitter: number;
  mixerSpin: boolean;
  mixerColors: string[];
  anisotropy: number;
  opacity: number;
  sculptureDetail: number;
  coatChannels: CoatChannels;
  zone: ZoneSettings;
  assembly: AssemblyToolSettings;
}

/** The writer may reuse this many clone records. Report the untouched
 * runs in order so the renderer can upload just the gaps between them. */
export interface CloneReuse {
  readonly count: number;
  keep(start: number, count: number): void;
}

export interface SplatBufferChunk {
  /** Buffers without a revision are always treated as modified. */
  readonly revision?: number;
  count: number;
  data: Float32Array;
}

export { SPLAT_STRIDE } from './splats/layout.ts';
/** Optional authoring budget. Infinity keeps every layer intact, including
 * linked copies. Allocation and drawing resolution are independent of it. */
export const SCENE_SPLAT_LIMIT = Infinity;
export const AVATAR_SPLATS = 120;

export interface ThermometerStats {
  totalSplats: number;
  sculptSplats: number;
  paintSplats: number;
  cloneSplats: number;
  sculptCount: number;
  strokeCount: number;
  cloneCount: number;
  uniqueBlueprintsUsed: number;
  activeBricks: number;
  fps: number;
  sortMs: number;
  isPlaying: boolean;
}
