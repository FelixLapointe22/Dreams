import type { EdgeSettings } from '../quality.ts';
import type { DetailLevel, DetailStroke } from '../types.ts';
import { DetailIndex, sampleDetail } from './localDetail.ts';
import { sampleBrick, samplingGrid, TILE_SIZE, type Projection } from './brickSampler.ts';
import { evaluateField, primitiveDistance, type CompiledPrimitive } from './field.ts';
import { fieldNormal, NORMAL_RADIUS } from './normal.ts';

export type BrickPatch = Map<string, Projection | null>;

function tilePadding(step: number, detailed: boolean): number {
  return step * (detailed ? 4 : 2);
}

function visitBounds(bounds: CompiledPrimitive, padding: number,
  visit: (x: number, y: number, z: number, bounds: CompiledPrimitive) => void): void {
  const ix0 = Math.floor((bounds.minX - padding) / TILE_SIZE);
  const iy0 = Math.floor((bounds.minY - padding) / TILE_SIZE);
  const iz0 = Math.floor((bounds.minZ - padding) / TILE_SIZE);
  const ix1 = Math.floor((bounds.maxX + padding) / TILE_SIZE);
  const iy1 = Math.floor((bounds.maxY + padding) / TILE_SIZE);
  const iz1 = Math.floor((bounds.maxZ + padding) / TILE_SIZE);
  for (let ix = ix0; ix <= ix1; ix++) {
    for (let iy = iy0; iy <= iy1; iy++) {
      for (let iz = iz0; iz <= iz1; iz++) visit(ix, iy, iz, bounds);
    }
  }
}

/** A restored tile would otherwise move to the end of the export. Replay
 * only the key traversal of a full projection, without sampling any points. */
export function inProjectionOrder<T extends object>(
  tiles: Map<string, T>, primitives: readonly CompiledPrimitive[], step: number, detailed: boolean,
): Map<string, T> {
  const ordered = new Map<string, T>();
  const padding = tilePadding(step, detailed);
  function visit(x: number, y: number, z: number) {
    const key = `${x},${y},${z}`;
    const tile = tiles.get(key);
    if (tile) ordered.set(key, tile);
  }
  for (const p of primitives) {
    if (ordered.size === tiles.size) break;
    if (!p.isSub) visitBounds(p, padding, visit);
  }
  // A later dab can already be in flight. Ordering must not discard any
  // visible tile before its replacement arrives.
  if (ordered.size !== tiles.size) for (const [key, tile] of tiles) ordered.set(key, tile);
  return ordered;
}

/** Each dirty brick is projected once, including for mirrored strokes. A null
 * projection removes geometry when the last solid in a brick was carved away. */
export function projectBricks(
  primitives: CompiledPrimitive[], step: number, from = 0, replaced: CompiledPrimitive[] = [],
  lane = 0, lanes = 1, strokes: readonly DetailStroke[] = [], touched: readonly DetailStroke[] = [],
  edges?: EdgeSettings,
): BrickPatch {
  const nearby: CompiledPrimitive[] = [];
  const clipped: CompiledPrimitive[] = [];
  const indices = new Map<CompiledPrimitive, number>();
  for (let i = 0; i < primitives.length; i++) indices.set(primitives[i], i);
  const grid = samplingGrid(step);
  const density = strokes.length ? new DetailIndex(strokes, grid.cellStep) : undefined;
  const fine = density || edges ? samplingGrid(grid.cellStep / 2) : grid;
  const coarse = density ? samplingGrid(grid.cellStep * 2) : grid;
  const extra = edges ? step * 2 : 0;
  const influence = extra + coarse.radius + coarse.probeRadius + coarse.captureBand + NORMAL_RADIUS;
  const padding = tilePadding(step, !!(density || edges));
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
    visitBounds(source, padding, projectTile);
  }
  // A tip that changes thickness can leave its old sampling band. Refresh
  // both footprints, so thin, high-detail tiles never outlive the contact.
  if (from) for (const source of replaced) visitBounds(source, padding, projectTile);
  // Lane zero reserves the original key order, including empty tiles
  // that remove a previous surface. Other lanes send only their samples.
  if (lane || (!from && lanes === 1)) {
    for (const [key, tile] of patch) if (!tile) patch.delete(key);
  }
  return patch;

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
    const automatic = edges?.strength ? edgeDetector(clipped, grid.cellStep, edges) : undefined;
    const limit = edges?.strength ? edgeLimits(clipped, grid.cellStep, edges) : undefined;
    patch.set(key, marks?.length || automatic
      ? sampleDetail(marks ?? [], grid.cellStep, project, automatic, limit)
      : project(0));

    function project(level: DetailLevel) {
      const lattice = level === 1 ? fine : level === -1 ? coarse : grid;
      const reach = lattice.radius + lattice.probeRadius + extra;
      const d = evaluateField(primitives, cx, cy, cz, undefined, undefined, nearby, reach);
      if (Math.abs(d) > lattice.radius + lattice.captureBand) return null;
      // Cull unrelated tiny tips without changing the base sampling grid.
      clipped.length = 0;
      const span = TILE_SIZE / 2 + extra + (level ? lattice.cellStep : step) * 2;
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

// Compare neighbouring normals in the tangent plane. Reject parallel faces
// and smooth curvature by checking the change of slope across each side.
export function edgeDetector(field: CompiledPrimitive[], step: number, edges: EdgeSettings) {
  const threshold = Math.cos(edges.angle * Math.PI / 180);
  const a = { x: 0, y: 0, z: 0 }, b = { ...a };
  const r = step * (.115 + .37 * edges.strength);
  const eps = Math.min(.006, step * .12);
  return (points: Float64Array, i: number) => {
    const x = points[i], y = points[i+1], z = points[i+2];
    const nx = points[i+3], ny = points[i+4], nz = points[i+5];
    for (let axis = 0; axis < 3; axis++) {
      const along = points[i + 3 + axis];
      if (Math.abs(along) > .94) continue;
      const dx = r * (Number(axis === 0) - along * nx);
      const dy = r * (Number(axis === 1) - along * ny);
      const dz = r * (Number(axis === 2) - along * nz);
      fieldNormal(field, x + dx, y + dy, z + dz, a, eps);
      fieldNormal(field, x - dx, y - dy, z - dz, b, eps);
      const cosine = a.x*b.x + a.y*b.y + a.z*b.z;
      if (cosine <= threshold + .0001 && cosine > -.88 &&
        Math.max(nx*a.x + ny*a.y + nz*a.z, nx*b.x + ny*b.y + nz*b.z) > .985) return true;
    }
    return false;
  };
}

/** Project a neighbouring face back onto the local tangent plane. A wide
 * brush can cross a crease even when its centre is outside the fine strip. */
function edgeLimits(field: CompiledPrimitive[], step: number, edges: EdgeSettings) {
  const reach = step * 2;
  const threshold = Math.cos(edges.angle * Math.PI / 180);
  const neighbour = { x: 0, y: 0, z: 0 };
  const eps = Math.min(.006, step * .12);
  return (points: Float64Array, i: number, limits: number[]) => {
    const x = points[i], y = points[i+1], z = points[i+2];
    const nx = points[i+3], ny = points[i+4], nz = points[i+5];
    let nearest = reach, tx = 0, ty = 0, tz = 0;
    for (let axis = 0; axis < 3; axis++) {
      const along = points[i+3+axis];
      if (Math.abs(along) > .94) continue;
      for (let sign = -1; sign <= 1; sign += 2) {
        const dx = reach * sign * (Number(axis === 0) - along * nx);
        const dy = reach * sign * (Number(axis === 1) - along * ny);
        const dz = reach * sign * (Number(axis === 2) - along * nz);
        const d = evaluateField(field, x+dx, y+dy, z+dz);
        if (Math.abs(d) < .15 * step) continue;
        fieldNormal(field, x+dx, y+dy, z+dz, neighbour, eps);
        const cos = nx*neighbour.x + ny*neighbour.y + nz*neighbour.z;
        if (cos > threshold + .0001 || cos < -.88) continue;
        const sin = Math.sqrt(1-cos*cos);
        const distance = Math.abs(neighbour.x*dx + neighbour.y*dy + neighbour.z*dz - d) / sin;
        if (distance >= nearest) continue;
        nearest = distance;
        tx = (neighbour.x - nx*cos) / sin;
        ty = (neighbour.y - ny*cos) / sin;
        tz = (neighbour.z - nz*cos) / sin;
      }
    }
    if (nearest === reach) return false;
    limits.push(tx, ty, tz, nearest + step * (1.02 - .76 * edges.strength));
    return true;
  };
}
