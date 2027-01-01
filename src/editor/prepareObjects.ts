import type { ObjectSource } from '../types.ts';
import type { ObjectGeometry, PreparedObjects } from './objectGeometry.ts';

/** Opening a large catalog can otherwise block input for several seconds.
 * Only independent models run in parallel. Placement, bounds and ordering
 * still follow the original document, regardless of which model finishes first. */
export async function prepareObjects(
  sources?: readonly ObjectSource[], signal?: AbortSignal,
): Promise<PreparedObjects | undefined> {
  signal?.throwIfAborted();
  if (!sources || typeof Worker === 'undefined') return;
  const jobs = sources.filter(o => o.sculptEdits.length);
  const jobsTotal = jobs.length;
  if (jobsTotal < 8 || jobs.reduce((n, o) => n + o.sculptEdits.length, 0) < 128) return;
  const cost = (o: ObjectSource) => o.sculptEdits.length * o.sculptureDetail ** 3;
  jobs.sort((a, b) => cost(a) - cost(b));
  const results = new Map<ObjectSource, ObjectGeometry>();
  const workers: Worker[] = [];
  const count = Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 3) - 1));
  let abort: () => void;
  try {
    return await new Promise<PreparedObjects>((resolve, reject) => {
      let complete = 0;
      abort = () => reject(signal?.reason);
      signal?.addEventListener('abort', abort, { once: true });
      for (let i = 0; i < count; i++) {
        let worker: Worker;
        try {
          worker = new Worker(new URL('./objectWorker.ts', import.meta.url), { type: 'module' });
        } catch {
          // Hosts without module workers can project the remaining objects locally.
          resolve(results);
          return;
        }
        workers.push(worker);
        let source = jobs.pop()!;
        worker.onerror = event => { event.preventDefault(); resolve(results); };
        worker.onmessageerror = () => resolve(results);
        worker.onmessage = ({ data }: MessageEvent<ObjectGeometry | { error: string }>) => {
          if ('error' in data) return reject(new Error(data.error));
          results.set(source, data);
          if (++complete === jobsTotal) return resolve(results);
          const next = jobs.pop();
          if (next) {
            source = next;
            try { worker.postMessage(source); } catch (error) { reject(error); }
          }
        };
        worker.postMessage(source);
      }
    });
  } finally {
    signal?.removeEventListener('abort', abort!);
    for (const worker of workers) worker.terminate();
  }
}
