import type { GalleryView, Point3, SplatProfileId } from './types.ts';

export interface TextureRecipe {
  secondary?: SplatProfileId;
  mix: number;
  size: number;
  value: number;
  impasto: number;
  seed: number;
}

export interface Patina {
  mode: 'ridges' | 'grooves' | 'top';
  width: number;
  sensitivity: number;
  slope: number;
  invert: boolean;
  up: Point3;
}
export interface SurfaceSample {
  anchor: string;
  position: Point3;
  normal: Point3;
  radius: number;
  strength: number;
  direction?: Point3;
  /** Fractional index within a single painted fragment. */
  segment?: number;
}
export interface SurfaceStroke {
  id: string;
  action: 'apply' | 'erase';
  hardness: number;
  metric?: Point3;
  mask?: Patina;
  values: {
    color?: Point3;
    roughness?: number;
    glow?: number;
    waxMetal?: number;
    profile?: SplatProfileId;
    recipe?: TextureRecipe;
    comb?: { alignment: number; spread: number };
  };
  samples: SurfaceSample[];
}
export interface EdgeSettings { strength: number; angle: number }
export interface SurfaceEdits {
  surfaceStrokes?: readonly SurfaceStroke[];
  edges?: EdgeSettings;
}
export interface ZoneSettings {
  active: boolean;
  target: 'auto' | 'solid' | 'paint';
  hardness: number;
  strength: number;
  erase: boolean;
  roughness: boolean;
  waxMetal: boolean;
  glow: boolean;
  comb: boolean;
  alignment: number;
  spread: number;
  mask: Patina['mode'] | 'all';
  width: number;
  sensitivity: number;
  slope: number;
  invert: boolean;
}
export interface Focus { enabled: boolean; distance: number; blur: number }
export interface CameraPlan extends GalleryView { id: string; name: string; fov: number }
export interface Grade {
  exposure: number;
  temperature: number;
  contrast: number;
  saturation: number;
  highlights: number;
}
export interface Bloom { threshold: number; intensity: number; extent: number }
export interface DiffuseEffect { strength: number; radius: number }
export interface FogVolume {
  id: string;
  name: string;
  shape: 'box' | 'ellipsoid';
  position: Point3;
  size: Point3;
  rotation: Point3;
  color: string;
  density: number;
  fade: number;
  hidden?: boolean;
  source?: string;
  scatter: number;
}
export interface SceneVisuals {
  plans?: CameraPlan[];
  opening?: string;
  grade?: Grade;
  bloom?: Bloom;
  contact?: DiffuseEffect;
  bounce?: DiffuseEffect;
  fog?: FogVolume[];
}
export const neutralGrade: Grade = { exposure: 0, temperature: 0, contrast: 1, saturation: 1, highlights: 0 };
export const defaultRecipe: TextureRecipe = { mix: .3, size: 0, value: 0, impasto: 0, seed: 1 };
export function hasRecipe(recipe?: TextureRecipe) {
  return !!recipe && (recipe.secondary !== undefined && recipe.mix > 0 || !!recipe.size || !!recipe.value || !!recipe.impasto);
}
