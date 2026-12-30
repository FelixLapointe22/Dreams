import { BRICK_SIZE } from './bounds.ts';
import { fieldNormal, NORMAL_RADIUS } from './normal.ts';
import { evaluateField, MaterialWeights, type PackedWeights, type CompiledPrimitive } from './field.ts';

/** Geometry and material contributions are transferable. Coloring stays local
 * so an effect or tint changed during projection always uses the latest edit. */
export interface Projection {
  cellStep: number;
  samples: Float64Array<ArrayBuffer>;
  weights: PackedWeights;
}

// The sampling lattice is fixed by scene detail. Subdividing a brick changes
// the update granularity without changing the jitter, density or clip planes.
const DIVISIONS = 3;
const PROJECTION_STEPS = 2;
export const TILE_SIZE = BRICK_SIZE / DIVISIONS;

export function samplingGrid(step: number) {
  const cells = Math.max(2, Math.round(BRICK_SIZE / step));
  const cellStep = BRICK_SIZE / cells;
  const captureBand = cellStep * 0.86;
  // Each correction is bounded by one capture band, including on scaled solids.
  const probeRadius = PROJECTION_STEPS * captureBand + NORMAL_RADIUS;
  // Rounded endpoints can extend by half a cell in each direction.
  const radius = Math.sqrt(3) * (TILE_SIZE + cellStep) * 0.5;
  return { cells, cellStep, captureBand, radius, probeRadius };
}

function hash31(x: number, y: number, z: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Project jittered samples onto the zero surface. Hashing world cells makes edits repeatable. */
export function sampleBrick(
  nearby: CompiledPrimitive[], indices: ReadonlyMap<CompiledPrimitive, number>,
  grid: ReturnType<typeof samplingGrid>, ix: number, iy: number, iz: number,
): Projection | null {
  const { cells, cellStep, captureBand } = grid;
  const bx = Math.floor(ix / DIVISIONS);
  const by = Math.floor(iy / DIVISIONS);
  const bz = Math.floor(iz / DIVISIONS);
  const bx0 = bx * BRICK_SIZE, by0 = by * BRICK_SIZE, bz0 = bz * BRICK_SIZE;
  const x0 = Math.round(ix * cells / DIVISIONS), x1 = Math.round((ix + 1) * cells / DIVISIONS);
  const y0 = Math.round(iy * cells / DIVISIONS), y1 = Math.round((iy + 1) * cells / DIVISIONS);
  const z0 = Math.round(iz * cells / DIVISIONS), z1 = Math.round((iz + 1) * cells / DIVISIONS);

  const samples: number[] = [];
  // The tile's conservative neighbourhood includes all contributors.
  // Record their original indices so later tint edits can replay the blend.
  const weights = new MaterialWeights(nearby.map(p => indices.get(p)!));
  const nVec = { x: 0, y: 0, z: 0 };
  const local: CompiledPrimitive[] = [];

  for (let worldCellX = x0; worldCellX < x1; worldCellX++) {
    const gx = worldCellX - bx * cells;
    for (let worldCellY = y0; worldCellY < y1; worldCellY++) {
      const gy = worldCellY - by * cells;
      seed: for (let worldCellZ = z0; worldCellZ < z1; worldCellZ++) {
        const gz = worldCellZ - bz * cells;

        const h1 = hash31(worldCellX, worldCellY, worldCellZ);
        const h2 = hash31(worldCellX + 19, worldCellY + 47, worldCellZ + 101);
        const h3 = hash31(worldCellX + 73, worldCellY + 131, worldCellZ + 17);

        let px = bx0 + (gx + 0.18 + 0.64 * h1) * cellStep;
        let py = by0 + (gy + 0.18 + 0.64 * h2) * cellStep;
        let pz = bz0 + (gz + 0.18 + 0.64 * h3) * cellStep;

        let d = evaluateField(nearby, px, py, pz);
        if (Math.abs(d) > captureBand) continue;
        // A dense stroke can overlap a tile without affecting this seed's
        // projection. Narrow the list once for all fourteen distance probes.
        let field = nearby;
        if (nearby.length > 12) {
          evaluateField(nearby, px, py, pz, undefined, undefined, local, grid.probeRadius);
          field = local;
        }

        for (let iter = 0; iter < PROJECTION_STEPS; iter++) {
          // Non-uniform scale compresses field distances along the long
          // axes. Convert to world units before accepting or moving a seed.
          const slope = fieldNormal(field, px, py, pz, nVec);
          if (!slope || Math.abs(d) > captureBand * slope) continue seed;
          const shift = d / slope;
          px -= shift * nVec.x;
          py -= shift * nVec.y;
          pz -= shift * nVec.z;
          d = evaluateField(field, px, py, pz);
        }

        if (
          px < bx0 - cellStep * 0.15 ||
          px >= bx0 + BRICK_SIZE + cellStep * 0.15 ||
          py < by0 - cellStep * 0.15 ||
          py >= by0 + BRICK_SIZE + cellStep * 0.15 ||
          pz < bz0 - cellStep * 0.15 ||
          pz >= bz0 + BRICK_SIZE + cellStep * 0.15
        ) {
          continue;
        }

        const slope = fieldNormal(field, px, py, pz, nVec);
        if (Math.abs(d) > cellStep * 0.35 * slope) continue;
        samples.push(px, py, pz, nVec.x, nVec.y, nVec.z, h1, h2, h3);
        evaluateField(nearby, px, py, pz, undefined, weights);
        weights.finishPoint();
      }
    }
  }
  if (!samples.length) return null;
  return { cellStep, samples: new Float64Array(samples), weights: weights.pack() };
}
