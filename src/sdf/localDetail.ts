import type { DetailLevel, DetailSample, DetailStroke } from '../types.ts';
import { BRICK_SIZE } from './bounds.ts';
import { TILE_SIZE, type Projection } from './brickSampler.ts';

// A projected point can lie outside the tile containing its seed. Include
// this halo both on the initial build and on the incremental path.
interface BrushMark extends DetailSample {
  level: DetailLevel;
}

export class DetailIndex {
  private readonly bins = new Map<string, BrushMark[]>();
  private readonly padding: number;
  private readonly nearby: BrushMark[] = [];
  constructor(strokes: readonly DetailStroke[], step: number) {
    this.padding = step * 5;
    for (const { level, samples } of strokes) {
      for (const sample of samples) {
        const mark = { ...sample, level };
        this.overlap(sample, BRICK_SIZE, key => {
          const bin = this.bins.get(key);
          if (bin) bin.push(mark);
          else this.bins.set(key, [mark]);
        });
      }
    }
  }

  private overlap(sample: DetailSample, size: number, visit: (key: string, i: number, j: number, k: number) => void) {
    const [x, y, z] = sample.position, r = sample.radius + this.padding;
    for (let i = Math.floor((x - r) / size); i <= Math.floor((x + r) / size); i++) {
      for (let j = Math.floor((y - r) / size); j <= Math.floor((y + r) / size); j++) {
        for (let k = Math.floor((z - r) / size); k <= Math.floor((z + r) / size); k++) {
          visit(i + ',' + j + ',' + k, i, j, k);
        }
      }
    }
  }

  touched(stroke: DetailStroke, visit: (i: number, j: number, k: number) => void): void {
    const seen = new Set<string>();
    for (const sample of stroke.samples) {
      this.overlap(sample, TILE_SIZE, (key, i, j, k) => {
        if (seen.has(key)) return;
        seen.add(key);
        visit(i, j, k);
      });
    }
  }

  at(x: number, y: number, z: number): BrushMark[] {
    const key = Math.floor(x / BRICK_SIZE) + ',' + Math.floor(y / BRICK_SIZE) + ',' + Math.floor(z / BRICK_SIZE);
    this.nearby.length = 0;
    const bin = this.bins.get(key);
    if (bin) {
      for (const mark of bin) {
        const p = mark.position;
        const r = mark.radius + this.padding + TILE_SIZE * .5;
        if (Math.abs(x - p[0]) <= r && Math.abs(y - p[1]) <= r && Math.abs(z - p[2]) <= r) this.nearby.push(mark);
      }
    }
    return this.nearby;
  }
}

/** Pick from the base, fine and coarse lattices *after* projection. Never
 * displace the zero surface. Ignore the opposite face of a thin wall.
 * A pass sets an absolute level, so holding still cannot run away. */
type Automatic = (points: Float64Array, i: number) => boolean;
type Limit = (points: Float64Array, i: number, limits: number[]) => boolean;
function manual(marks: readonly BrushMark[], points: Float64Array, i: number): DetailLevel {

  for (let j = marks.length - 1; j >= 0; j--) {
    const { position: p, normal: n, radius, level } = marks[j];
    const x = points[i] - p[0], y = points[i + 1] - p[1], z = points[i + 2] - p[2];
    if (x * x + y * y + z * z > radius * radius) continue;
    if (Math.abs(x * n[0] + y * n[1] + z * n[2]) > .055 + .38 * radius) continue;
    if (points[i + 3] * n[0] + points[i + 4] * n[1] + points[i + 5] * n[2] < .12) continue;
    return level;
  }
  return 0;
}

export function sampleDetail(marks: readonly BrushMark[], step: number,
  project: (level: DetailLevel) => Projection | null, automatic?: Automatic, limit?: Limit): Projection | null {
  const base = project(0);
  if (!marks.length && !automatic) return base;
  const samples: number[] = [], levels: number[] = [], zones: number[] = [], limits: number[] = [];
  let bounded = false;
  const offsets = [0], values: number[] = [], sources = new Set<number>();
  let changed = false;
  append(base, 0);
  if (automatic || marks.some(m => m.level === 1)) append(project(1), 1);
  if (marks.some(m => m.level === -1)) append(project(-1), -1);
  if (!changed && !bounded) return base;
  if (!samples.length) return null;
  return {
    ...(bounded ? { limits: new Float32Array(limits) } : {}),
    ...(automatic ? { zones: new Uint8Array(zones) } : {}),
    cellStep: step * 2, samples: new Float64Array(samples), levels: new Uint8Array(levels),
    weights: { offsets: new Uint32Array(offsets), values: new Float64Array(values), sources },
  };

  function append(tile: Projection | null, level: DetailLevel) {
    if (!tile) return;
    const { samples: points, weights } = tile;
    for (let i = 0, index = 0; i < points.length; i += 9, index++) {
      const forced = manual(marks, points, i);
      const selected = forced || (automatic?.(points, i) ? 1 : 0);
      // The automatic strip supplements the coarse centres. Retain them at
      // seams so the smaller tangential footprints cannot open a pinhole.
      if (selected !== level && (level || forced)) {
        if (!level) changed = true;
        continue;
      }
      if (level) changed = true;
      if (limit) {
        if (!forced && limit(points, i, limits)) bounded = true;
        else limits.push(0, 0, 0, 0);
      }
      if (automatic) zones.push(forced ? 2 : level ? 1 : 0);
      for (let j = 0; j < 9; j++) samples.push(points[i + j]);
      // Keep the adaptive subdivision used by tiny cuts and fine tips.
      levels.push(1 + level + (tile.levels?.[index] ?? 0));
      const start = weights.offsets[index], end = weights.offsets[index + 1];
      for (let j = start; j < end; j++) values.push(weights.values[j]);
      sources.add(weights.values[start]);
      for (let j = start + 1; j < end; j += 2) sources.add(weights.values[j]);
      offsets.push(values.length);
    }
  }
}
