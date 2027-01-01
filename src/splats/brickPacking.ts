import type { SplatBufferChunk } from '../types.ts';
import { SPLAT_STRIDE } from './layout.ts';
import type { SplatAtlas } from './splatAtlas.ts';
import type { SplatRange } from './splatRanges.ts';

interface Slot extends SplatRange {
  frame: number;
  revision?: number;
}

const GROUP_SIZE = 512;

/** A local SDF edit can add a few samples to an early brick. Leave small
 * gaps between groups on the first pack, then preserve each surviving brick
 * at its previous address whenever the neighbours still fit. */
export class BrickPacking {
  private readonly slots = new WeakMap<SplatBufferChunk, Slot>();
  private frame = 0;
  private readonly ranges: SplatRange[] = [];

  pack(
    atlas: SplatAtlas, chunks: SplatBufferChunk[], total: number, limit: number,
  ): readonly SplatRange[] {
    const { ranges } = this;
    const frame = ++this.frame;
    const spare = limit - total;
    const padding = Math.min(32, Math.floor(GROUP_SIZE * spare / Math.max(1, total)));
    let written = 0;
    let cursor = 0;
    let runs = 0;
    let last: SplatRange | undefined;
    for (const chunk of chunks) {
      if (written === total) break;
      const count = Math.min(chunk.count, total - written);
      if (!count) continue;
      const slot = this.slots.get(chunk);
      // Undo can bring back an older brick whose slot has since been reused.
      const current = slot?.frame === frame - 1;
      const preferred = current ? slot.start : written + Math.floor(written / GROUP_SIZE) * padding;
      // Reserve enough room for every following sample, even at capacity.
      const start = Math.min(written + spare, Math.max(cursor, preferred));
      const changed = !current || slot.start !== start || slot.count !== count ||
        chunk.revision === undefined || slot.revision !== chunk.revision;
      if (changed) {
        const size = count * SPLAT_STRIDE;
        atlas.data.set(size === chunk.data.length ? chunk.data : chunk.data.subarray(0, size), start * SPLAT_STRIDE);
        atlas.changed(start, count);
        this.slots.set(chunk, { start, count, frame, revision: chunk.revision });
      } else {
        slot.frame = frame;
      }
      if (last && cursor === start) last.count += count;
      else {
        last = ranges[runs] ??= { start, count };
        if (last.start !== start) last.bounds = undefined;
        last.start = start;
        last.count = count;
        runs++;
      }
      // The renderer can reuse the projected blocks of unmodified bricks.
      if (changed) last.bounds = undefined;
      cursor = start + count;
      written += count;
    }
    ranges.length = runs;
    return ranges;
  }
}
