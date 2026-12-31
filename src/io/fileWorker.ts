import type { FileReply, FileTask } from './fileTasks.ts';
import type { ScanAsset } from './scanCollision.ts';
import { parseScene, serializeScene } from './sceneFile.ts';
import { inspectScan } from './splatReader.ts';
import { importSplats } from './splatImporter.ts';
import { encodeSplats } from './splatExporter.ts';

function buffers(asset: ScanAsset): Transferable[] {
  const transfer: Transferable[] = [asset.data.buffer];
  if (asset.grid) transfer.push(asset.grid.distances.buffer);
  return transfer;
}

function reply(message: FileReply, transfer: Transferable[] = []): void {
  self.postMessage(message, { transfer });
}

self.onmessage = async ({ data }: MessageEvent<FileTask>) => {
  try {
    const { action } = data;
    switch (action) {
      case 'inspect':
        reply({ action, result: await inspectScan(data.file, data.format) });
        break;
      case 'scan': {
        const result = importSplats(await data.file.arrayBuffer(), data.format, data.file.name, data.options);
        reply({ action, result }, buffers(result.asset));
        break;
      }
      case 'open': {
        const result = parseScene(await data.file.text());
        reply({ action, result }, result.scans.flatMap(buffers));
        break;
      }
      case 'save': {
        const result = new Blob([serializeScene(data.scene)], { type: 'application/json' });
        reply({ action, result });
        break;
      }
      case 'bake': {
        const result = encodeSplats(data.chunk, data.format, data.light);
        reply({ action, result }, [result]);
        break;
      }
      default: {
        const unsupported: never = action;
        throw new Error('Traitement de fichier inconnu (' + unsupported + ').');
      }
    }
  } catch (error) {
    reply({ error: error instanceof SyntaxError ? 'Le JSON est illisible.' :
      error instanceof Error ? error.message : 'Fichier illisible.' });
  }
};
