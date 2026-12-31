import { BRICK_SIZE } from './bounds.ts';
import { fieldNormal, NORMAL_RADIUS, NORMAL_STEP } from './normal.ts';
import { evaluateField, MaterialWeights, type PackedWeights, type CompiledPrimitive } from './field.ts';

/** Geometry and material contributions are transferable. Coloring stays local
 * so an effect or tint changed during projection always uses the latest edit. */
export interface Projection {
  cellStep: number;
  samples: Float64Array<ArrayBuffer>;
  /** Only present where a fine detail needed smaller samples. */
  levels?: Uint8Array<ArrayBuffer>;
  zones?: Uint8Array<ArrayBuffer>;
  /** Tangent normal to the nearest crease and allowed radius in that direction. */
  limits?: Float32Array<ArrayBuffer>;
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
  const { cells, cellStep } = grid;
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
  const weights = new MaterialWeights(indices);
  const nVec = { x: 0, y: 0, z: 0 };
  const local: CompiledPrimitive[] = [];

  // Refine only cells near tiny additions and cuts. Subdivide the same
  // world lattice on every rebuild, including at brick and tile seams.
  // Use the same subdivision count as 1× for higher scene detail. At
  // low detail keep a minimum of about two samples across the brush.
  const spacing = Math.min(1.4, cellStep * 20);
  let smallest = Infinity;
  for (const p of nearby) if (p.fineStep) smallest = Math.min(smallest, p.fineStep * spacing);
  const levels: number[] | undefined = cellStep > smallest ? [] : undefined;
  const subsets: CompiledPrimitive[][] = [];

  // A tile can overlap a lot of unrelated shapes. Bound groups of 4³ cells
  // plus both projection steps and normal probes. Keep the original sample
  // order and material indices. Fine subdivision still needs every fine tip.
  const block = 4;
  const groupRadius = Math.sqrt(3) * block * cellStep / 2;
  const columns = Math.ceil((z1 - z0) / block);
  const groups: CompiledPrimitive[][] = [];
  for (let x = x0; x < x1; x++) {
    for (let y = y0; y < y1; y++) {
      if (levels || nearby.length < 3) {
        for (let z = z0; z < z1; z++) {
          if (levels) visit(x, y, z, 0, nearby);
          else sample(x, y, z, 0, nearby);
        }
        continue;
      }
      // Reuse one YZ layer. The signed field varies by at most the distance
      // to the centre, so groups outside the capture band need no samples.
      const first = (x - x0) % block === 0 && (y - y0) % block === 0;
      let index = Math.floor((y - y0) / block) * columns;
      for (let z = z0; z < z1; z += block) {
        const group = groups[index++] ??= [];
        if (first) {
          const d = evaluateField(nearby,
            (x + block / 2) * cellStep, (y + block / 2) * cellStep, (z + block / 2) * cellStep,
            undefined, undefined, group, groupRadius + grid.probeRadius);
          if (Math.abs(d) > groupRadius + grid.captureBand) group.length = 0;
        }
        if (!group.length) continue;
        for (let j = z; j < Math.min(z + block, z1); j++) sample(x, y, j, 0, group);
      }
    }
  }
  if (!samples.length) return null;
  return { cellStep, samples: new Float64Array(samples), weights: weights.pack(),
    levels: levels && new Uint8Array(levels) };

  function visit(x: number, y: number, z: number, level: number, sources: CompiledPrimitive[]): void {
    const step = cellStep / (1 << level);
    const cx = (x + .5) * step, cy = (y + .5) * step, cz = (z + .5) * step;
    for (const p of sources) {
      if (!p.fineStep || step <= p.fineStep * spacing) continue;
      const reach = Math.max(p.sx, p.sy, p.sz) * 1.45 + Math.min(p.blend, p.minScale) + 1.65 * step;
      if ((cx - p.px) ** 2 + (cy - p.py) ** 2 + (cz - p.pz) ** 2 > reach * reach) continue;
      // Skip empty interiors. The local list covers all eight children,
      // including their projection steps and normal probes.
      // Until the last subdivision, even hidden tips can set the sampling density.
      const leaf = step / 2 <= smallest;
      const children = subsets[level] ??= [];
      const d = evaluateField(sources, cx, cy, cz, undefined, undefined, children, step * 2, leaf);
      if (Math.abs(d) > step * 1.4) return;
      const next = leaf ? sample : visit;
      for (let i = 0; i < 8; i++) {
        next(x * 2 + (i & 1), y * 2 + ((i >> 1) & 1), z * 2 + (i >> 2), level + 1, children);
      }
      return;
    }
    sample(x, y, z, level, sources);
  }

  function sample(x: number, y: number, z: number, level: number, sources: CompiledPrimitive[]): void {
    const cellsHere = cells << level;
    const step = cellStep / (1 << level);
    const band = step * .86;
    const epsilon = level ? Math.min(NORMAL_STEP, step * .24) : NORMAL_STEP;
    const h1 = hash31(x, y, z);
    const h2 = hash31(x + 19, y + 47, z + 101);
    const h3 = hash31(x + 73, y + 131, z + 17);
    let px = bx0 + (x - bx * cellsHere + .18 + .64 * h1) * step;
    let py = by0 + (y - by * cellsHere + .18 + .64 * h2) * step;
    let pz = bz0 + (z - bz * cellsHere + .18 + .64 * h3) * step;

    let d = evaluateField(sources, px, py, pz);
    if (Math.abs(d) > band) return;
    // A dense stroke can overlap a tile without affecting this seed's
    // projection. Narrow the list once for all fourteen distance probes.
    let field = sources;
    if (sources.length > 2) {
      const reach = PROJECTION_STEPS * band + Math.sqrt(3) * epsilon;
      evaluateField(sources, px, py, pz, undefined, undefined, local, reach, true);
      field = local;
    }
    for (let iter = 0; iter < PROJECTION_STEPS; iter++) {
      // On stretched solids convert field distance to world units.
      const slope = fieldNormal(field, px, py, pz, nVec, epsilon);
      if (!slope || Math.abs(d) > band * slope) return;
      const shift = d / slope;
      px -= shift * nVec.x;
      py -= shift * nVec.y;
      pz -= shift * nVec.z;
      d = evaluateField(field, px, py, pz);
    }
    if (px < bx0 - step * .15 || px >= bx0 + BRICK_SIZE + step * .15 ||
        py < by0 - step * .15 || py >= by0 + BRICK_SIZE + step * .15 ||
        pz < bz0 - step * .15 || pz >= bz0 + BRICK_SIZE + step * .15) return;
    const slope = fieldNormal(field, px, py, pz, nVec, epsilon);
    if (Math.abs(d) > step * .35 * slope) return;
    samples.push(px, py, pz, nVec.x, nVec.y, nVec.z, h1, h2, h3);
    levels?.push(level);
    evaluateField(field, px, py, pz, undefined, weights);
    weights.finishPoint();
  }
}
