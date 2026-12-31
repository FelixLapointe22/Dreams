import type { DetailStroke, SculptPrimitive } from '../types.ts';
import type { EdgeSettings } from '../quality.ts';
import { compilePrimitive } from './field.ts';
import { projectBricks, type BrickPatch } from './projection.ts';

/** Earlier geometry that a history step takes off the visible surface. Its
 * footprint is projected again together with the shapes that follow it. */
export interface Undone {
  shapes: SculptPrimitive[];
  strokes: DetailStroke[];
}

export type ProjectionRequest = {
  offset: number;
  edits: SculptPrimitive[];
} & ({
  step: number; from: number; lane: number; lanes: number;
  detail?: readonly DetailStroke[]; edges?: EdgeSettings; retile?: boolean; undone?: Undone;
} | { prepare: true });

function createWorker(): Worker {
  return new Worker(new URL('./projectionWorker.ts', import.meta.url), { type: 'module' });
}

// Each worker holds only a compiled copy of the edits, never a second
// surface. Leave headroom for input, WebGL and the system compositor.
function workerCount(): number {
  const cores = globalThis.navigator?.hardwareConcurrency ?? 2;
  return cores >= 6 ? 3 : cores >= 4 ? 2 : 1;
}

/** Submit a single batch at a time, split across disjoint tiles. The
 * authored list holds the next batch so fast strokes cannot build a queue. */
export class ProjectionQueue {
  private readonly create: () => Worker;
  private readonly refresh: () => void;
  private readonly workers: Worker[] = [];
  private lanes: number;
  private sent = 0;
  private batch?: { from: number; previewFrom: number };
  private readonly waiters: Array<() => void> = [];

  constructor(refresh: () => void, create = createWorker, lanes = create === createWorker ? workerCount() : 1) {
    this.refresh = refresh;
    this.create = create;
    this.lanes = lanes;
  }

  get pending(): boolean { return !!this.batch; }
  get previewFrom(): number | undefined { return this.batch?.previewFrom; }
  get available(): boolean { return this.lanes > 0; }

  whenReady(): Promise<void> {
    return this.batch ? new Promise(resolve => this.waiters.push(resolve)) : Promise.resolve();
  }

  /** Compile the starter scene while WebGL loads. No projection or reply. */
  prepare(edits: SculptPrimitive[]): void {
    if (this.workers.length || !this.available) return;
    const failed = () => {
      this.dispose();
      this.lanes = 0;
    };
    try {
      const request: ProjectionRequest = { prepare: true, offset: 0, edits };
      for (let i = 0; i < this.lanes; i++) {
        const worker = this.workers[i] = this.create();
        worker.onerror = event => {
          event.preventDefault();
          failed();
        };
        worker.postMessage(request);
      }
      this.sent = edits.length;
    } catch {
      failed();
    }
  }

  private finish(): void {
    this.batch = undefined;
    for (const done of this.waiters.splice(0)) done();
  }

  append(
    edits: SculptPrimitive[], from: number, step: number,
    commit: (patch: BrickPatch, replace: boolean, shapes: SculptPrimitive[]) => void, rebuild = false,
    detail?: readonly DetailStroke[], retile = false, edges?: EdgeSettings, undone?: Undone,
  ): void {
    // A stationary press deepens the latest dab without growing the list.
    // Resend that suffix even when its previous pose is still in flight.
    this.sent = Math.min(this.sent, from);
    if (this.batch) return;
    const batch = { from, previewFrom: rebuild ? edits.length : from };
    this.batch = batch;

    const complete = (patch: BrickPatch, shapes: SculptPrimitive[]) => {
      if (this.batch !== batch) return;
      commit(patch, batch.from === 0, shapes);
      undone = undefined;
      batch.from = batch.previewFrom = Math.min(shapes.length, this.sent);
      if (batch.from < edits.length) send();
      else this.finish();
      this.refresh();
    };

    const fallback = () => {
      if (this.batch !== batch) return;
      this.stopWorkers();
      this.lanes = 0;
      // A failed worker may have held an older version of the contact.
      // Rebuild once, then use incremental synchronous edits.
      batch.from = retile ? edits.length : 0;
      this.sent = edits.length;
      complete(projectBricks(edits.map(compilePrimitive), step, batch.from, [], 0, 1,
        detail, retile ? detail?.slice(-1) : undefined, edges), edits.slice());
    };

    const send = () => {
      const lanes = this.lanes;
      if (!lanes) return fallback();
      // A dab can still be deepened in place while this batch is in flight.
      const shapes = edits.slice(), offset = this.sent;
      const changes = offset ? shapes.slice(offset) : shapes;
      this.sent = shapes.length;
      const results: BrickPatch[] = [];
      let remaining = lanes;
      const receive = (lane: number, patch: BrickPatch) => {
        if (this.batch !== batch) return;
        results[lane] = patch;
        if (--remaining) return;
        // One atomic update. Ordering by the first lane keeps the same
        // splats at the scene limit regardless of worker completion order.
        const ordered = results[0];
        for (let i = 1; i < lanes; i++) {
          for (const [key, tile] of results[i]) ordered.set(key, tile);
        }
        if (lanes > 1 && !batch.from) {
          for (const [key, tile] of ordered) if (!tile) ordered.delete(key);
        }
        complete(ordered, shapes);
      };
      try {
        for (let lane = 0; lane < lanes; lane++) {
          const worker = this.workers[lane] ??= this.create();
          worker.onmessage = ({ data }: MessageEvent<BrickPatch>) => receive(lane, data);
          worker.onmessageerror = fallback;
          worker.onerror = event => {
            event?.preventDefault();
            fallback();
          };
          const request: ProjectionRequest = {
            offset, edits: changes, step, from: batch.from, lane, lanes, ...(edges ? { edges } : {}),
            ...(detail?.length ? { detail, retile } : {}),
            ...(undone ? { undone } : {}),
          };
          worker.postMessage(request);
        }
      } catch {
        fallback();
      }
    };
    send();
  }

  private stopWorkers(): void {
    for (const worker of this.workers) worker.terminate();
    this.workers.length = 0;
    this.sent = 0;
  }

  /** Reuse idle workers. An old scene must never publish a stale patch. */
  reset(): void {
    if (this.batch) this.dispose();
    this.sent = 0;
  }

  dispose(): void {
    this.stopWorkers();
    this.finish();
  }
}
