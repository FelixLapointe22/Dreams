import { sampleBrick, samplingGrid, TILE_SIZE, type Projection } from './brickSampler.ts';
import { evaluateField, primitiveDistance, type CompiledPrimitive } from './field.ts';
import { NORMAL_RADIUS } from './normal.ts';

export type BrickPatch = Map<string, Projection | null>;

/** Each dirty brick is projected once, including for mirrored strokes. A null
 * projection removes geometry when the last solid in a brick was carved away. */
export function projectBricks(primitives: CompiledPrimitive[], step: number, from = 0): BrickPatch {
  const nearby: CompiledPrimitive[] = [];
  const clipped: CompiledPrimitive[] = [];
  const indices = new Map<CompiledPrimitive, number>();
  for (let i = 0; i < primitives.length; i++) indices.set(primitives[i], i);
  const grid = samplingGrid(step);
  const reach = grid.radius + grid.probeRadius;
  const influence = reach + grid.captureBand + NORMAL_RADIUS;
  const patch: BrickPatch = new Map();
  for (let i = from; i < primitives.length; i++) {
    const source = primitives[i];
    if (from === 0 && source.isSub) continue;
    projectBounds(source);
  }
  if (!from) {
    for (const [key, tile] of patch) if (!tile) patch.delete(key);
  }
  return patch;

  function projectBounds(bounds: CompiledPrimitive): void {
    const padding = step * 2;
    const ix0 = Math.floor((bounds.minX - padding) / TILE_SIZE);
    const iy0 = Math.floor((bounds.minY - padding) / TILE_SIZE);
    const iz0 = Math.floor((bounds.minZ - padding) / TILE_SIZE);
    const ix1 = Math.floor((bounds.maxX + padding) / TILE_SIZE);
    const iy1 = Math.floor((bounds.maxY + padding) / TILE_SIZE);
    const iz1 = Math.floor((bounds.maxZ + padding) / TILE_SIZE);

    for (let ix = ix0; ix <= ix1; ix++) {
      for (let iy = iy0; iy <= iy1; iy++) {
        for (let iz = iz0; iz <= iz1; iz++) {
          const key = `${ix},${iy},${iz}`;
          if (patch.has(key)) continue;
          const cx = (ix + 0.5) * TILE_SIZE, cy = (iy + 0.5) * TILE_SIZE, cz = (iz + 0.5) * TILE_SIZE;
          if (from && primitiveDistance(bounds, cx, cy, cz) > influence + bounds.blend) continue;
          const d = evaluateField(primitives, cx, cy, cz, undefined, undefined, nearby, reach);
          let tile: Projection | null = null;
          if (Math.abs(d) <= grid.radius + grid.captureBand) {
            // Long strokes can contain hundreds of tiny overlapping dabs.
            // Limit their projection to the same boxes that dirty the cache.
            clipped.length = 0;
            const span = TILE_SIZE / 2 + padding;
            for (const p of nearby) {
              if (p.fineStep &&
                (p.minX > cx + span || p.maxX < cx - span ||
                 p.minY > cy + span || p.maxY < cy - span ||
                 p.minZ > cz + span || p.maxZ < cz - span)) continue;
              clipped.push(p);
            }
            if (clipped.length) tile = sampleBrick(clipped, indices, grid, ix, iy, iz);
          }
          patch.set(key, tile);
        }
      }
    }
  }
}
