import { compilePrimitive, type CompiledPrimitive } from './field.ts';
import { projectBricks } from './projection.ts';
import type { ProjectionRequest } from './projectionQueue.ts';

// Only the geometry matters here. Materials are read from the editor's current
// primitives after the buffers have been transferred back.
const primitives: CompiledPrimitive[] = [];

self.onmessage = ({ data }: MessageEvent<ProjectionRequest>) => {
  primitives.length = data.offset;
  for (const edit of data.edits) primitives.push(compilePrimitive(edit));
  if ('prepare' in data) return;
  const patch = projectBricks(primitives, data.step, data.from);
  const transfer: Transferable[] = [];
  for (const p of patch.values()) {
    if (!p) continue;
    transfer.push(p.samples.buffer, p.weights.offsets.buffer, p.weights.values.buffer);
    if (p.levels) transfer.push(p.levels.buffer);
  }
  self.postMessage(patch, { transfer });
};
