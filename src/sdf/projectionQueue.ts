import type { SculptPrimitive } from '../types.ts';
import { compilePrimitive } from './field.ts';
import { projectBricks, type BrickPatch } from './projection.ts';

export type ProjectionRequest = {
  offset: number;
  edits: SculptPrimitive[];
} & ({ step: number; from: number } | { prepare: true });

function createWorker(): Worker {
  return new Worker(new URL('./projectionWorker.ts', import.meta.url), { type: 'module' });
}

/** At most one job in flight. The authored list itself holds the next batch,
 * so a quick drag never creates a backlog of obsolete intermediate surfaces. */
export class ProjectionQueue {
  private readonly create: () => Worker;
  private readonly refresh: () => void;
  private worker?: Worker;
  private failed = false;
  private sent = 0;
  private batch?: { from: number; previewFrom: number };
  private readonly waiters: Array<() => void> = [];

  constructor(refresh: () => void, create = createWorker) {
    this.refresh = refresh;
    this.create = create;
  }

  get pending(): boolean { return !!this.batch; }
  get previewFrom(): number | undefined { return this.batch?.previewFrom; }

  whenReady(): Promise<void> {
    return this.batch ? new Promise(resolve => this.waiters.push(resolve)) : Promise.resolve();
  }

  /** Load the module and compile the initial geometry while the viewport
   * starts. No reply, extra projection or pending UI state. */
  prepare(edits: SculptPrimitive[]): void {
    if (this.worker || this.failed) return;
    const failed = () => {
      this.dispose();
      this.failed = true;
    };
    try {
      const worker = this.worker = this.create();
      worker.onerror = event => {
        event.preventDefault();
        failed();
      };
      const request: ProjectionRequest = { prepare: true, offset: 0, edits };
      worker.postMessage(request);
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
    commit: (patch: BrickPatch, replace: boolean) => void, rebuild = false,
  ): void {
    if (this.batch) return;
    // A full rebuild (detail or scene change) has no brush preview.
    const batch = { from, previewFrom: rebuild ? edits.length : from };
    this.batch = batch;

    const complete = (patch: BrickPatch, end: number) => {
      if (this.batch !== batch) return;
      commit(patch, batch.from === 0);
      batch.from = batch.previewFrom = end;
      if (end < edits.length) send();
      else this.finish();
      this.refresh();
    };

    const fallback = () => {
      if (this.batch !== batch) return;
      this.worker?.terminate();
      this.worker = undefined;
      this.failed = true;
      complete(projectBricks(edits.map(compilePrimitive), step, batch.from), edits.length);
    };

    const send = () => {
      if (this.failed) return fallback();
      try {
        const worker = this.worker ??= this.create();
        const end = edits.length;
        worker.onmessage = ({ data }: MessageEvent<BrickPatch>) => complete(data, end);
        worker.onmessageerror = fallback;
        worker.onerror = event => {
          event?.preventDefault();
          fallback();
        };
        const request: ProjectionRequest = { offset: this.sent, edits: edits.slice(this.sent), step, from: batch.from };
        this.sent = end;
        worker.postMessage(request);
      } catch {
        fallback();
      }
    };
    send();
  }

  /** Reuse the module when idle. Offset zero replaces its cached geometry.
   * In-flight work must be cancelled before it can publish an obsolete patch. */
  reset(): void {
    if (this.batch) this.dispose();
    this.sent = 0;
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = undefined;
    this.sent = 0;
    this.finish();
  }
}
