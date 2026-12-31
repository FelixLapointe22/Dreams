import { Color } from 'three';
import { ROTATION_FIELDS, SCALE_AXES, type AtmosphereSettings, type PlacedCloneInstance } from '../types.ts';
import {
  PORTS, type CombineMode, type Keyframe, type LogicGadget, type LogicGraph,
  type LogicWire, type Point3, type SoundGadget,
} from './logicTypes.ts';

export const TICK = 1 / 60;

export class LogicClock {
  private remainder = 0;

  advance(dt: number, tick: () => void): void {
    // Discard long gaps (e.g. a background tab) instead of teleporting the player.
    this.remainder += Math.min(dt, 0.25);
    while (this.remainder + 1e-10 >= TICK) {
      this.remainder -= TICK;
      tick();
    }
  }
}

export type LogicEvent =
  | { kind: 'sound'; gadget: SoundGadget; power: number }
  | { kind: 'prize' | 'checkpoint'; position: Point3 };

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const skyKeys = ['sunAzimuth', 'sunElevation', 'sunIntensity', 'fogDensity', 'windStrength'] as const;
type Trigger = Extract<LogicGadget, { kind: 'trigger' }>;

export function zoneSignal(g: Trigger, point: Point3): number {
  const dx = Math.abs(point[0] - g.position[0]);
  const dy = Math.abs(point[1] - g.position[1]);
  const dz = Math.abs(point[2] - g.position[2]);
  const [x, y, z] = g.radii;
  const distance = g.shape === 'sphere' ? Math.hypot(dx, dy, dz) - x
    : Math.max(dx - x, dy - y, dz - z);
  return distance <= 0 ? 1 : g.falloff > 0 ? clamp(1 - distance / g.falloff) : 0;
}

export function combineSignals(
  mode: CombineMode, wires: LogicWire[], read: (wire: LogicWire) => number
): number {
  let result = mode === 'modulate' ? 1 : 0;
  let weights = 0;
  for (const wire of wires) {
    const value = clamp(read(wire));
    if (mode === 'overwrite') result = Math.max(result, value);
    if (mode === 'modulate') result *= value;
    if (mode === 'blend') {
      result += value * wire.weight;
      weights += wire.weight;
    }
  }
  return mode === 'blend' ? (weights > 0 ? clamp(result / weights) : 0) : result;
}

function applyKeyframe(g: Keyframe, clone: PlacedCloneInstance | undefined, sky: AtmosphereSettings, p: number) {
  if (!p) return;
  const t = g.ease ? p * p * (3 - 2 * p) : p;
  for (const key of skyKeys) {
    const value = g.sky[key];
    if (value !== undefined) sky[key] = lerp(sky[key], value, t);
  }
  if (g.sky.theme && t >= 0.5) sky.theme = g.sky.theme;
  if (g.sky.sunShadows !== undefined && t >= .5) sky.sunShadows = g.sky.sunShadows;
  if (g.sky.ambient !== undefined) sky.ambient = lerp(sky.ambient ?? 1, g.sky.ambient, t);
  if (!clone) return;
  const pose = g.pose;
  if (pose.position) {
    for (let i = 0; i < 3; i++) clone.position[i] = lerp(clone.position[i], pose.position[i], t);
  }
  for (const axis of ROTATION_FIELDS) {
    if (pose[axis] === undefined) continue;
    const start = clone[axis] ?? 0;
    const delta = pose[axis] - start;
    clone[axis] = start + t * Math.atan2(Math.sin(delta), Math.cos(delta));
  }
  if (pose.scale !== undefined) clone.scale = lerp(clone.scale, pose.scale, t);
  for (const axis of SCALE_AXES) {
    if (pose[axis] !== undefined) clone[axis] = lerp(clone[axis] ?? 1, pose[axis], t);
  }
  // Interpolate tint with its opacity so an untinted clone starts in its original colours.
  const amount = lerp(clone.tintAmount, pose.tintAmount ?? clone.tintAmount, t);
  if (pose.tintHex && amount > 0) {
    const mix = t * (pose.tintAmount ?? clone.tintAmount) / amount;
    clone.tintHex = '#' + new Color(clone.tintHex).lerp(new Color(pose.tintHex), mix).getHexString();
  }
  clone.tintAmount = amount;
}

/** One instance per test/play session. The graph and authored poses are read-only. */
export class LogicEngine {
  readonly clock = new LogicClock();
  readonly targets = new Map<string, PlacedCloneInstance>();
  readonly collected = new Set<string>();
  readonly total: number;
  readonly sky: AtmosphereSettings;
  checkpoint: string | null = null;

  private readonly restSky: AtmosphereSettings;
  private readonly clones: PlacedCloneInstance[];
  private readonly rest = new Map<string, PlacedCloneInstance>();
  private readonly inputs = new Map<string, LogicWire[]>();
  private readonly values = new Map<string, number>();
  private readonly elapsed = new Map<string, number>();
  private readonly schedule: LogicGadget[];
  private readonly events: LogicEvent[] = [];

  constructor(graph: LogicGraph, clones: PlacedCloneInstance[], sky: AtmosphereSettings) {
    this.restSky = sky;
    this.sky = { ...sky };
    this.clones = clones;
    this.schedule = [...graph.gadgets].sort((a, b) => PORTS[a.kind].level - PORTS[b.kind].level);
    this.total = graph.gadgets.filter(g => g.kind === 'prize').length;
    for (const g of graph.gadgets) {
      this.inputs.set(g.id, graph.wires.filter(w => w.to === g.id));
      if (g.kind !== 'keyframe' && g.kind !== 'mover') continue;
      const clone = clones.find(c => c.id === g.cloneId);
      if (!clone) continue;
      this.rest.set(clone.id, clone);
      this.targets.set(clone.id, structuredClone(clone));
    }
  }

  value(id: string): number {
    return this.values.get(id) ?? 0;
  }

  signal = (wire: LogicWire): number => wire.output === 'all'
    ? Number(this.total > 0 && this.collected.size === this.total)
    : this.value(wire.from);

  private timer(g: Extract<LogicGadget, { kind: 'timer' }>, power: number): number {
    const ticks = power > 0 ? (this.elapsed.get(g.id) ?? 0) + power : 0;
    this.elapsed.set(g.id, ticks);
    if (!power) return 0;
    const phase = ticks / Math.max(1, Math.round(g.seconds / TICK));
    switch (g.mode) {
      case 'up': return clamp(phase);
      case 'down': return clamp(1 - phase);
      case 'loop': return phase % 1;
      case 'pingpong': return (1 - Math.cos(phase * Math.PI * 2)) / 2;
    }
  }

  /** The player point is the centre of the body. Tagged sensors sample the previous tick. */
  stepLogic(player: Point3): readonly LogicEvent[] {
    this.events.length = 0;
    for (const g of this.schedule) {
      if (g.kind !== 'trigger') continue;
      let power = 0;
      if (!g.tag) power = zoneSignal(g, player);
      else for (const c of this.clones) {
        if (c.tag === g.tag) power = Math.max(power, zoneSignal(g, (this.targets.get(c.id) ?? c).position));
      }
      this.values.set(g.id, power);
    }

    Object.assign(this.sky, this.restSky);
    if (this.restSky.sunShadows === undefined) delete this.sky.sunShadows;
    if (this.restSky.ambient === undefined) delete this.sky.ambient;
    for (const [id, c] of this.targets) {
      const base = this.rest.get(id)!;
      // A released keyframe must also clear tilt on older yaw-only instances.
      if (base.rotationX === undefined && c.rotationX !== undefined) delete c.rotationX;
      if (base.rotationZ === undefined && c.rotationZ !== undefined) delete c.rotationZ;
      for (const axis of SCALE_AXES) if (base[axis] === undefined && c[axis] !== undefined) delete c[axis];
      Object.assign(c, base, { position: [...base.position] });
    }

    for (const g of this.schedule) {
      if (g.kind === 'trigger') continue;
      const wires = this.inputs.get(g.id)!;
      const powered = wires.length > 0;
      let p = powered ? combineSignals(g.combine, wires, this.signal) : 0;
      const previous = this.value(g.id);
      switch (g.kind) {
        case 'timer':
          p = this.timer(g, powered ? p : 1);
          break;
        case 'prize':
        case 'checkpoint': {
          const [x, y, z] = g.position;
          const near = Math.hypot(player[0] - x, player[1] - y, player[2] - z) <= g.radius;
          if (g.kind === 'prize') {
            if (near && (!powered || p > 0) && !this.collected.has(g.id)) {
              this.collected.add(g.id);
              this.events.push({ kind: 'prize', position: g.position });
            }
            p = Number(this.collected.has(g.id));
          } else {
            p = powered ? Number(p > 0) : Number(near);
            if (p && !previous && this.checkpoint !== g.id) {
              this.checkpoint = g.id;
              this.events.push({ kind: 'checkpoint', position: g.position });
            }
          }
          break;
        }
        case 'mover': {
          const c = this.targets.get(g.cloneId);
          if (!powered) p = 1;
          if (!c) break;
          let amount = p;
          if (g.continuous || !powered) {
            amount = (this.elapsed.get(g.id) ?? 0) + p * TICK;
            this.elapsed.set(g.id, amount);
          }
          for (let i = 0; i < 3; i++) c.position[i] += g.offset[i] * amount;
          c.rotationY += g.degrees * Math.PI / 180 * amount;
          break;
        }
        case 'keyframe':
          if (g.keepChanges) p = Math.max(previous, p);
          applyKeyframe(g, this.targets.get(g.cloneId), this.sky, p);
          break;
        case 'light':
          p = !g.enabled ? 0 : !powered ? 1 : g.invert ? 1 - p : p;
          break;
        case 'sound':
          if (p > 0 && previous === 0) this.events.push({ kind: 'sound', gadget: g, power: p });
          break;
      }
      this.values.set(g.id, p);
    }
    return this.events;
  }
}
