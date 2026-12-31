import { compilePrimitive, type CompiledPrimitive } from './field.ts';
import { projectBricks } from './projection.ts';
import type { ProjectionRequest } from './projectionQueue.ts';

// Only the geometry matters here. Materials are read from the editor's current
// primitives after the buffers have been transferred back.
const primitives: CompiledPrimitive[] = [];

self.onmessage = ({ data }: MessageEvent<ProjectionRequest>) => {
  // A reset may have discarded the worker's copy of the visible surface.
  const replaced = 'undone' in data && data.undone ? data.undone.shapes.map(compilePrimitive)
    : data.offset && data.offset < primitives.length ? primitives.slice(data.offset) : [];
  primitives.length = data.offset;
  for (const edit of data.edits) primitives.push(compilePrimitive(edit));
  if ('prepare' in data) return;
  const patch = projectBricks(primitives, data.step, data.from, replaced, data.lane, data.lanes,
    data.detail, data.undone?.strokes ?? (data.retile ? data.detail?.slice(-1) : undefined), data.edges);
  const transfer: Transferable[] = [];
  for (const p of patch.values()) {
    if (!p) continue;
    transfer.push(p.samples.buffer, p.weights.offsets.buffer, p.weights.values.buffer);
    if (p.limits) transfer.push(p.limits.buffer);
    if (p.zones) transfer.push(p.zones.buffer);
    if (p.levels) transfer.push(p.levels.buffer);
  }
  self.postMessage(patch, { transfer });
};
