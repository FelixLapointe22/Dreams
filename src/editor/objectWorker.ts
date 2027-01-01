import { projectObject } from './objectGeometry.ts';
import type { ObjectSource } from '../types.ts';

self.onmessage = ({ data }: MessageEvent<ObjectSource>) => {
  try {
    const result = projectObject(data);
    self.postMessage(result, { transfer: [result.localSplats.buffer] });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Objet illisible.' });
  }
};
