import type { SplatBufferChunk } from '../types.ts';
import type { BakeLighting, SplatFormat } from './splatExporter.ts';
import type { ScanFormat, ScanInfo } from './splatReader.ts';
import type { ImportedScan, ScanOptions } from './splatImporter.ts';
import type { LoadedScene, SceneDocument } from './sceneFile.ts';

/** One contract for the caller, worker dispatch and replies in both directions. */
interface Tasks {
  inspect: { request: { file: File; format: ScanFormat }; result: ScanInfo };
  scan: { request: { file: File; format: ScanFormat; options: ScanOptions }; result: ImportedScan };
  open: { request: { file: Blob }; result: LoadedScene };
  save: { request: { scene: SceneDocument }; result: Blob };
  bake: { request: { chunk: SplatBufferChunk; format: SplatFormat; light?: BakeLighting }; result: ArrayBuffer };
}

type Action = keyof Tasks;
export type FileTask = { [K in Action]: { action: K } & Tasks[K]['request'] }[Action];
export type FileReply<A extends Action = Action> =
  | { [K in A]: { action: K; result: Tasks[K]['result'] } }[A]
  | { error: string };

/** A dedicated worker per file releases the input buffer and scratch space on completion. */
export async function runFileTask<K extends Action>(
  action: K, request: Tasks[K]['request'], signal?: AbortSignal
): Promise<Tasks[K]['result']> {
  signal?.throwIfAborted();
  let cancel: () => void;
  const worker = new Worker(new URL('./fileWorker.ts', import.meta.url), { type: 'module' });
  try {
    return await new Promise<Tasks[K]['result']>((resolve, reject) => {
      cancel = () => reject(signal?.reason);
      signal?.addEventListener('abort', cancel, { once: true });
      worker.onmessage = ({ data }: MessageEvent<FileReply<K>>) => {
        if ('error' in data) reject(new Error(data.error));
        else if (data.action !== action) reject(new Error('Réponse inattendue du traitement de fichier.'));
        else resolve(data.result);
      };
      worker.onmessageerror = () => reject(new Error('Réponse illisible du traitement de fichier.'));
      worker.onerror = e => reject(new Error(e.message || 'Le traitement du fichier a échoué.'));
      // Only bake requests own a disposable snapshot. The original scan data in
      // a save request is still shared by the editor and its undo history.
      const transfer = 'chunk' in request ? [request.chunk.data.buffer] : [];
      worker.postMessage({ ...request, action }, transfer);
    });
  } finally {
    signal?.removeEventListener('abort', cancel!);
    worker.terminate();
  }
}
