import { evaluateField, fieldStretch, type CompiledPrimitive } from './field.ts';

// Cells smaller than this no longer shorten the lists of overlapping dabs.
// It also leaves room for the normal probes around a point near a cell face.
const FINEST = .125;
// Width around a cell that its list also covers, in cells.
const REACH = 1;
const LEVELS = 6;
// Fits three cell coordinates in one exact integer key.
const SIDE = 2 ** 17;
// Count references plus the map entry and array overhead of sparse cells.
const ENTRY_LIMIT = 2 ** 19;
const CELL_COST = 16;
const SAMPLE_WINDOW = 64;
const AXES = ['x', 'y', 'z'] as const;
type Point = Readonly<Record<typeof AXES[number], number>>;

/** Local shape lists for picking rays, filled in where rays actually go.
 * Each list gives the exact field of the complete one within its cell and
 * up to REACH cell widths beyond. The shapes must never change afterwards. */
export class RayField {
  private readonly shapes: readonly CompiledPrimitive[];
  private readonly levels = Array.from({ length: LEVELS }, () => new Map<number, readonly CompiledPrimitive[]>());
  private entries = 0;
  private probes = 0;
  private skipped = 0;
  private readonly low = [Infinity, Infinity, Infinity];
  private readonly high = [-Infinity, -Infinity, -Infinity];
  private readonly stretch: number = 1;
  private readonly blend: number = 0;

  constructor(shapes: readonly CompiledPrimitive[]) {
    this.shapes = shapes;
    const { low, high } = this;
    for (const p of shapes) {
      if (p.isSub) continue;
      this.blend = Math.max(this.blend, p.blend);
      this.stretch = Math.max(this.stretch, fieldStretch(p));
      low[0] = Math.min(low[0], p.minX); high[0] = Math.max(high[0], p.maxX);
      low[1] = Math.min(low[1], p.minY); high[1] = Math.max(high[1], p.maxY);
      low[2] = Math.min(low[2], p.minZ); high[2] = Math.max(high[2], p.maxZ);
    }
  }

  /** Distance at which a ray has left every solid behind, or -1 when it
   * never meets them. The rest of the march could only confirm a miss. */
  exit(origin: Point, direction: Point, tolerance: number): number {
    if (this.low[0] === Infinity) return -1;
    // Smooth unions can lower the minimum by up to the widest blend.
    // Both that band and the hit tolerance are in shortest-axis units.
    const padding = (this.blend + tolerance) * this.stretch;
    let enter = 0, leave = Infinity;
    for (let i = 0; i < 3; i++) {
      const axis = AXES[i], o = origin[axis], d = direction[axis];
      const low = this.low[i] - padding, high = this.high[i] + padding;
      if (!d) {
        if (o < low || o > high) return -1;
        continue;
      }
      const a = (low - o) / d, b = (high - o) / d;
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    }
    return leave >= enter ? leave : -1;
  }

  /** Shapes that decide the field within `reach` of this point. */
  around(x: number, y: number, z: number, reach: number): readonly CompiledPrimitive[] {
    if (this.probes < 0) {
      this.probes++;
      return this.shapes;
    }
    let level = 0;
    while (level < LEVELS && FINEST * REACH * 2 ** level < reach) level++;
    if (this.entries > ENTRY_LIMIT) {
      for (const cells of this.levels) cells.clear();
      this.entries = 0;
    }
    const list = this.cell(x, y, z, level);
    this.skipped += this.shapes.length - list.length;
    if (++this.probes === SAMPLE_WINDOW) {
      // Flat, overlapping dabs can leave almost every shape in every cell.
      // Retry less often if the index barely shortens the lists at all.
      // A geometry edit resets these counters along with the index.
      const fraction = this.skipped / (this.shapes.length * SAMPLE_WINDOW);
      this.probes = fraction < 1 / 32 ? -64 * SAMPLE_WINDOW : fraction < 1 / 8 ? -8 * SAMPLE_WINDOW : 0;
      this.skipped = 0;
    }
    return list;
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
      const local: CompiledPrimitive[] = [];
      evaluateField(source, cx, cy, cz, undefined, undefined, local, size * (Math.sqrt(3) / 2 + REACH));
      // Broad cells often keep every shape. Share their parent's storage.
      list = local.length === source.length ? source : local;
      cells.set(key, list);
      this.entries += (list === source ? 0 : list.length) + CELL_COST;
    }
    return list;
  }
}
