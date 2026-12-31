import { defaultRecipe } from '../quality.ts';
import type { AtmosphereSettings, BrushSettings, GuideSettings, SculptForm } from '../types.ts';
import { DEFAULT_RADIUS } from './tools/brushGeometry.ts';

export function createSculptForm(): SculptForm {
  return {
    scaleX: 1, scaleY: 1, scaleZ: 1,
    rotationX: 0, rotationY: 0, rotationZ: 0,
    followStroke: false, twist: 0,
  };
}

// Fresh nested settings for every studio, including the palette and assembly tool.
export function createBrushSettings(): BrushSettings {
  return {
    mode: 'sculpt',
    primitive: 'sphere',
    op: 'add',
    application: 'smear',
    form: createSculptForm(),
    radius: DEFAULT_RADIUS,
    sculptPressure: 1,
    blend: 0.24,
    profile: 0,
    colorHex: '#d47c4b',
    colorJitter: 0.08,
    mixerSpin: false,
    mixerColors: ['#d47c4b', '#e2a857', '#4f9d59'],
    looseness: 1.0,
    ruffle: 0.12,
    anisotropy: 1.25,
    roughness: 0.58,
    waxMetal: 0.0,
    glow: 0.0,
    opacity: 0.96,
    sculptureDetail: 1,
    effect: 0,
    effectAmount: 0.7,
    hueCycle: 0.0,
    recipe: { ...defaultRecipe },
    zone: {
      active: false, target: 'auto', hardness: .6, strength: 1, erase: false,
      roughness: true, waxMetal: true, glow: true, comb: false, alignment: .75, spread: 8,
      mask: 'all', width: .04, sensitivity: .5, slope: 35, invert: false,
    },
    coatChannels: {
      applyTint: true,
      applyFinish: true,
      applyStyle: false,
    },
    assembly: {
      subTool: 'stamp',
      blueprintId: 'floating-pad',
      multiCloneCount: 4,
      cloneArcHeight: 0.45,
      cloneScaleStep: 1.0,
      cloneSpinStep: 20,
      instanceScale: 0.9,
      instanceStretch: {},
      instanceRotationX: 0, instanceRotationY: 0, instanceRotationZ: 0,
      tintAmount: 0.0,
    },
  };
}

export function createGuideSettings(): GuideSettings {
  return {
    mirrorX: false,
    kaleidoscope: false,
    kaleidoscopeCount: 5,
    surfaceSnap: true,
    showGrid: false,
    snapToGrid: false,
    gridStep: .5,
    backdrop: 'dim',
    studioLighting: false,
    pauseEffects: false,
  };
}

export function createAtmosphereSettings(): AtmosphereSettings {
  return {
    theme: 'dusk',
    sunAzimuth: 42,
    sunElevation: 34,
    sunIntensity: 1.12,
    fogDensity: 0.25,
    windStrength: 0.9,
  };
}
