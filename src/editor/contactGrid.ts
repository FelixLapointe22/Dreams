import type { PlacedCloneInstance } from '../types.ts';

const CELL = 3;

/** During playback a capsule samples the same patch of ground many times.
 * Index static contact spheres on the ground plane. Moving and very large
 * colliders stay in every query, without copying them into all the cells. */
export class ContactGrid {
  private readonly columns = new Map<number, Map<number, number[]>>();
  private readonly always: number[] = [];
  private readonly merged: number[] = [];
  private previous?: number[];

  constructor(clones: readonly PlacedCloneInstance[], reach: (clone: PlacedCloneInstance) => number | undefined) {
    for (let i = 0; i < clones.length; i++) {
      const clone = clones[i];
      const radius = reach(clone);
      if (radius === undefined) continue;
      const [x, , z] = clone.position;
      // Bound the cost of inserting stretched models and large floors.
      if (!(radius >= 0 && radius <= 4 * CELL) || !Number.isSafeInteger(Math.floor(x)) || !Number.isSafeInteger(Math.floor(z))) {
        this.always.push(i);
        continue;
      }
      const x1 = Math.floor((x + radius) / CELL), z1 = Math.floor((z + radius) / CELL);
      for (let a = Math.floor((x - radius) / CELL); a <= x1; a++) {
        let column = this.columns.get(a);
        if (!column) this.columns.set(a, column = new Map());
        for (let b = Math.floor((z - radius) / CELL); b <= z1; b++) {
          let cell = column.get(b);
          if (!cell) column.set(b, cell = []);
          cell.push(i);
        }
      }
    }
  }

  /** Return indices in authored order so tied distances keep the same
   * supporting platform. The scratch list is valid until the next probe. */
  candidates(x: number, z: number): readonly number[] {
    const local = this.columns.get(Math.floor(x / CELL))?.get(Math.floor(z / CELL));
    const { always, merged } = this;
    if (!local) return always;
    if (!always.length) return local;
    if (this.previous === local) return merged;
    this.previous = local;
    merged.length = 0;
    let j = 0;
    for (const i of local) {
      while (j < always.length && always[j] < i) merged.push(always[j++]);
      merged.push(i);
    }
    while (j < always.length) merged.push(always[j++]);
    return merged;
  }
}
