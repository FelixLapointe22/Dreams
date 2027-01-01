import type { PlacedCloneInstance } from '../types.ts';

const BLOCK = 16;

/** The nearest distance changes at every step of a brush ray. Group adjacent
 * spheres without reordering them, so even equal-distance hits and the step
 * sequence match the full walk. The gesture owns these immutable bounds. */
export class BrushTrace {
  private readonly spheres: Float64Array;
  private readonly boxes: Float64Array;

  constructor(clones: readonly PlacedCloneInstance[], reach: (c: PlacedCloneInstance) => number) {
    this.spheres = new Float64Array(clones.length * 4);
    this.boxes = new Float64Array(Math.ceil(clones.length / BLOCK) * 6);
    for (let first = 0, b = 0; first < clones.length; first += BLOCK) {
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
      for (let i = first; i < Math.min(first + BLOCK, clones.length); i++) {
        const c = clones[i], [x, y, z] = c.position, r = reach(c);
        this.spheres[i * 4] = x;
        this.spheres[i * 4 + 1] = y;
        this.spheres[i * 4 + 2] = z;
        this.spheres[i * 4 + 3] = r;
        x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r);
        y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r);
        z0 = Math.min(z0, z - r); z1 = Math.max(z1, z + r);
      }
      this.boxes[b++] = x0; this.boxes[b++] = y0; this.boxes[b++] = z0;
      this.boxes[b++] = x1; this.boxes[b++] = y1; this.boxes[b++] = z1;
    }
  }

  next(i: number, x: number, y: number, z: number, best: number): number {
    const { boxes, spheres } = this;
    const d = Math.max(0, best) + .00001;
    while (i * 4 < spheres.length) {
      if (i % BLOCK === 0) {
        const b = i / BLOCK * 6;
        if (x < boxes[b] - d || y < boxes[b + 1] - d || z < boxes[b + 2] - d ||
            x > boxes[b + 3] + d || y > boxes[b + 4] + d || z > boxes[b + 5] + d) {
          i += BLOCK;
          continue;
        }
      }
      const j = i * 4;
      const dx = x - spheres[j], dy = y - spheres[j + 1], dz = z - spheres[j + 2], r = spheres[j + 3] + d;
      if (!(dx * dx + dy * dy + dz * dz > r * r)) break;
      i++;
    }
    return i;
  }
}
