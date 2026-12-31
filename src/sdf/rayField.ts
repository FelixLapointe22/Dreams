import { evaluateField, type CompiledPrimitive } from './field.ts';

// Cells smaller than this no longer shorten the lists of overlapping dabs.
// It also leaves room for the normal probes around a point near a cell face.
const FINEST = .125;
// Width around a cell that its list also covers, in cells.
const REACH = 2;
const LEVELS = 7;
// Fits three cell coordinates in one exact integer key.
const SIDE = 2 ** 17;
// Shapes listed over all cells, a few megabytes. Start again beyond that.
const ENTRY_LIMIT = 2 ** 19;
const MARGIN = .05;
const AXES = ['x', 'y', 'z'] as const;
type Point = Readonly<Record<typeof AXES[number], number>>;

/** Local shape lists for picking rays, filled in where rays actually go.
 * Each list gives the exact field of the complete one within its cell and
 * up to REACH cell widths beyond. The shapes must never change afterwards. */
export class RayField {
  private readonly shapes: readonly CompiledPrimitive[];
  private readonly levels = Array.from({ length: LEVELS }, () => new Map<number, CompiledPrimitive[]>());
  private entries = 0;
  private readonly low = [Infinity, Infinity, Infinity];
  private readonly high = [-Infinity, -Infinity, -Infinity];

  constructor(shapes: readonly CompiledPrimitive[]) {
    this.shapes = shapes;
    const { low, high } = this;
    let blend = 0;
    for (const p of shapes) {
      blend = Math.max(blend, p.blend);
      if (p.isSub) continue;
      low[0] = Math.min(low[0], p.minX); high[0] = Math.max(high[0], p.maxX);
      low[1] = Math.min(low[1], p.minY); high[1] = Math.max(high[1], p.maxY);
      low[2] = Math.min(low[2], p.minZ); high[2] = Math.max(high[2], p.maxZ);
    }
    // Smooth unions swell past their solids, and a hit has a tolerance.
    for (let i = 0; i < 3; i++) {
      low[i] -= blend + MARGIN;
      high[i] += blend + MARGIN;
    }
  }

  /** Distance at which a ray has left every solid behind, or -1 when it
   * never meets them. The rest of the march could only confirm a miss. */
  exit(origin: Point, direction: Point): number {
    let enter = 0, leave = Infinity;
    for (let i = 0; i < 3; i++) {
      const axis = AXES[i], o = origin[axis], d = direction[axis];
      if (!d) {
        if (o < this.low[i] || o > this.high[i]) return -1;
        continue;
      }
      const a = (this.low[i] - o) / d, b = (this.high[i] - o) / d;
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    }
    return leave >= enter ? leave : -1;
  }

  /** Shapes that decide the field within `reach` of this point. */
  around(x: number, y: number, z: number, reach: number): readonly CompiledPrimitive[] {
    let level = 0;
    while (level < LEVELS && FINEST * REACH * 2 ** level < reach) level++;
    if (this.entries > ENTRY_LIMIT) {
      for (const cells of this.levels) cells.clear();
      this.entries = 0;
    }
    return this.cell(x, y, z, level);
  }

  private cell(x: number, y: number, z: number, level: number): readonly CompiledPrimitive[] {
    if (level >= LEVELS) return this.shapes;
    const size = FINEST * 2 ** level;
    const i = Math.floor(x / size), j = Math.floor(y / size), k = Math.floor(z / size);
    const limit = SIDE / 2;
    if (!(Math.abs(i) < limit && Math.abs(j) < limit && Math.abs(k) < limit)) return this.shapes;
    const key = ((i + limit) * SIDE + j + limit) * SIDE + k + limit;
    const cells = this.levels[level];
    let list = cells.get(key);
    if (!list) {
      const cx = (i + .5) * size, cy = (j + .5) * size, cz = (k + .5) * size;
      // The parent cell already covers this one with its margin.
      const source = this.cell(cx, cy, cz, level + 1);
      list = [];
      evaluateField(source, cx, cy, cz, undefined, undefined, list, size * (Math.sqrt(3) / 2 + REACH));
      cells.set(key, list);
      this.entries += list.length + 1;
    }
    return list;
  }
}
