import { MathUtils } from 'three';
import type { AtmosphereSettings, PlacedCloneInstance, Point3 } from '../types.ts';

export type { Point3 };
// Each lamp has a fixed uniform slot. A spot needs one shadow tile, a
// point light two hemispheres. Six plus the sun fit a 2048² depth atlas.
export const MAX_LIGHTS = 6;
export type LightKind = 'spot' | 'point';
export type LightPattern = 'plain' | 'window' | 'blinds' | 'leaves';
export type CombineMode = 'overwrite' | 'modulate' | 'blend';
export type TimerMode = 'up' | 'down' | 'loop' | 'pingpong';
export type SoundPreset = 'chime' | 'pad' | 'bass' | 'jump' | 'collect' | 'water' | 'wind';
export type Scale = 'pentatonic' | 'major' | 'dorian';
export type Pose = Partial<Pick<PlacedCloneInstance,
  'position' | 'rotationX' | 'rotationY' | 'rotationZ' | 'scale' | 'scaleX' | 'scaleY' | 'scaleZ' | 'tintHex' | 'tintAmount'>>;

interface GadgetBase {
  id: string;
  position: Point3;
  combine: CombineMode;
}

export type LogicGadget = GadgetBase & (
  | { kind: 'trigger'; shape: 'sphere' | 'box'; radii: Point3; falloff: number; tag: string }
  | { kind: 'timer'; mode: TimerMode; seconds: number }
  | { kind: 'mover'; cloneId: string; offset: Point3; degrees: number; continuous: boolean }
  | { kind: 'keyframe'; cloneId: string; pose: Pose; sky: Partial<AtmosphereSettings>;
      ease: boolean; keepChanges: boolean }
  | { kind: 'checkpoint' | 'prize'; radius: number }
  | { kind: 'light'; type: LightKind; enabled: boolean; color: string; intensity: number; range: number;
      yaw: number; pitch: number; angle: number; softness: number; pattern: LightPattern;
      shadows: boolean; invert: boolean; shadowSoftness?: number; link?: { cloneId: string; offset: Point3 } }
  | { kind: 'sound'; preset: SoundPreset; scale: Scale; degree: number; volume: number }
);

export type GadgetKind = LogicGadget['kind'];
export type Keyframe = Extract<LogicGadget, { kind: 'keyframe' }>;
export type LightGadget = Extract<LogicGadget, { kind: 'light' }>;
export type SoundGadget = Extract<LogicGadget, { kind: 'sound' }>;

export interface LogicWire {
  from: string;
  output: 'signal' | 'all';
  to: string;
  input: 'power';
  weight: number;
}

export interface LogicGraph {
  gadgets: LogicGadget[];
  wires: LogicWire[];
}

// Signals travel in one direction during a tick. This also prevents feedback loops
// through the shared "all prizes" output, regardless of gadget placement order.
export const PORTS = {
  trigger:    { level: 0, label: 'Zone',      color: '#6cd9c1' },
  timer:      { level: 1, label: 'Horloge',   color: '#78c5f4' },
  checkpoint: { level: 2, label: 'Relais',    color: '#b5dd83' },
  prize:      { level: 2, label: 'Orbe',      color: '#ffd17a' },
  mover:      { level: 3, label: 'Moteur',    color: '#ffad7d' },
  keyframe:   { level: 3, label: 'Pose clé',  color: '#f6a7b5' },
  light:      { level: 3, label: 'Lumière',   color: '#ffe48c' },
  sound:      { level: 3, label: 'Son',       color: '#dbb5f8' },
} as const;

export function canConnect(graph: LogicGraph, from: LogicGadget, to: LogicGadget): boolean {
  return PORTS[from.kind].level < PORTS[to.kind].level &&
    !graph.wires.some(w => w.from === from.id && w.to === to.id);
}

export function createGadget(kind: GadgetKind, position: Point3, cloneId: string): LogicGadget {
  const base: GadgetBase = { id: MathUtils.generateUUID(), position, combine: 'overwrite' };
  switch (kind) {
    case 'trigger':
      return { ...base, kind, shape: 'sphere', radii: [0.8, 0.8, 0.8], falloff: 0.6, tag: '' };
    case 'timer':
      return { ...base, kind, mode: 'pingpong', seconds: 4 };
    case 'mover':
      return { ...base, kind, cloneId, offset: [0, 1, 0], degrees: 0, continuous: false };
    case 'keyframe':
      return { ...base, kind, cloneId, pose: {}, sky: {}, ease: true, keepChanges: false };
    case 'light':
      return { ...base, kind, type: 'spot', enabled: true, color: '#ffdda2', intensity: 2.4, range: 6,
        yaw: 0, pitch: -90, angle: 64, softness: .38, pattern: 'plain', shadows: true, invert: false };
    case 'sound':
      return { ...base, kind, preset: 'chime', scale: 'pentatonic', degree: 2, volume: 0.55 };
    case 'checkpoint':
    case 'prize':
      return { ...base, kind, radius: 0.65 };
  }
}
