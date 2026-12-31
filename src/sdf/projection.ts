import type { DetailLevel, DetailStroke } from '../types.ts';
import { DetailIndex, sampleDetail } from './localDetail.ts';
import { sampleBrick, samplingGrid, TILE_SIZE, type Projection } from './brickSampler.ts';
import { evaluateField, primitiveDistance, type CompiledPrimitive } from './field.ts';
import { NORMAL_RADIUS } from './normal.ts';

export type BrickPatch = Map<string, Projection | null>;

/** Each dirty brick is projected once, including for mirrored strokes. A null
 * projection removes geometry when the last solid in a brick was carved away. */
export function projectBricks(
  primitives: CompiledPrimitive[], step: number, from = 0, replaced: CompiledPrimitive[] = [],
  lane = 0, lanes = 1, strokes: readonly DetailStroke[] = [], touched: readonly DetailStroke[] = [],
): BrickPatch {
  const nearby: CompiledPrimitive[] = [];
  const clipped: CompiledPrimitive[] = [];
  const indices = new Map<CompiledPrimitive, number>();
  for (let i = 0; i < primitives.length; i++) indices.set(primitives[i], i);
  const grid = samplingGrid(step);
  const density = strokes.length ? new DetailIndex(strokes, grid.cellStep) : undefined;
  const fine = density ? samplingGrid(grid.cellStep / 2) : grid;
  const coarse = density ? samplingGrid(grid.cellStep * 2) : grid;
  const influence = coarse.radius + coarse.probeRadius + coarse.captureBand + NORMAL_RADIUS;
  const patch: BrickPatch = new Map();
  // An undone density stroke may leave no marks at all. Its old footprint
  // still has to return to the base lattice.
  if (touched.length) {
    const index = density ?? new DetailIndex([], grid.cellStep);
    for (const stroke of touched) index.touched(stroke, projectTile);
  }
  for (let i = from; i < primitives.length; i++) {
    const source = primitives[i];
    if (from === 0 && source.isSub) continue;
    projectBounds(source);
  }
  // A tip that changes thickness can leave its old sampling band. Refresh
  // both footprints, so thin, high-detail tiles never outlive the contact.
  if (from) for (const source of replaced) projectBounds(source);
  // Lane zero reserves the original key order, including empty tiles
  // that remove a previous surface. Other lanes send only their samples.
  if (lane || (!from && lanes === 1)) {
    for (const [key, tile] of patch) if (!tile) patch.delete(key);
  }
  return patch;

  function projectBounds(bounds: CompiledPrimitive): void {
    const padding = density ? step * 4 : step * 2;
    const ix0 = Math.floor((bounds.minX - padding) / TILE_SIZE);
    const iy0 = Math.floor((bounds.minY - padding) / TILE_SIZE);
    const iz0 = Math.floor((bounds.minZ - padding) / TILE_SIZE);
    const ix1 = Math.floor((bounds.maxX + padding) / TILE_SIZE);
    const iy1 = Math.floor((bounds.maxY + padding) / TILE_SIZE);
    const iz1 = Math.floor((bounds.maxZ + padding) / TILE_SIZE);

    for (let ix = ix0; ix <= ix1; ix++) {
      for (let iy = iy0; iy <= iy1; iy++) {
        for (let iz = iz0; iz <= iz1; iz++) {
          projectTile(ix, iy, iz, bounds);
        }
      }
    }
  }

  function projectTile(ix: number, iy: number, iz: number, bounds?: CompiledPrimitive): void {
    const key = `${ix},${iy},${iz}`;
    if (patch.has(key)) return;
    const cx = (ix + .5) * TILE_SIZE, cy = (iy + .5) * TILE_SIZE, cz = (iz + .5) * TILE_SIZE;
    if (from && bounds && primitiveDistance(bounds, cx, cy, cz) > influence + bounds.blend) return;
    if (lanes > 1 && patch.size % lanes !== lane) {
      patch.set(key, null);
      return;
    }
    const marks = density?.at(cx, cy, cz);
    patch.set(key, marks?.length ? sampleDetail(marks, grid.cellStep, project) : project(0));

    function project(level: DetailLevel) {
      const lattice = level === 1 ? fine : level === -1 ? coarse : grid;
      const reach = lattice.radius + lattice.probeRadius;
      const d = evaluateField(primitives, cx, cy, cz, undefined, undefined, nearby, reach);
      if (Math.abs(d) > lattice.radius + lattice.captureBand) return null;
      // Cull unrelated tiny tips without changing the base sampling grid.
      clipped.length = 0;
      const span = TILE_SIZE / 2 + (level ? lattice.cellStep : step) * 2;
      for (const p of nearby) {
        if (p.fineStep &&
          (p.minX > cx + span || p.maxX < cx - span ||
           p.minY > cy + span || p.maxY < cy - span ||
           p.minZ > cz + span || p.maxZ < cz - span)) continue;
        clipped.push(p);
      }
      return clipped.length ? sampleBrick(clipped, indices, lattice, ix, iy, iz) : null;
    }
  }
}
