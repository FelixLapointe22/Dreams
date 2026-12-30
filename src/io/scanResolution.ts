import { SCENE_SPLATS } from '../types.ts';

export interface ScanOptions {
  budget: number;
  decimate: boolean;
  fit: boolean;
  samples?: number;
}

/** Keep estimates and conversion in sync. Only a mesh can generate more
 * surface samples than there are source vertices. */
export function scanResolution(source: number, mesh: boolean, options: ScanOptions) {
  const budget = Math.min(SCENE_SPLATS, Math.floor(options.budget));
  if (!(budget > 0)) throw new Error('Budget de splats épuisé. Libérez de la place avant l’import.');
  if (!mesh && source > budget && !options.decimate) {
    throw new Error(source + ' splats pour ' + budget + ' places. Activez la réduction ou libérez de la place.');
  }
  const max = mesh ? budget : Math.min(source, budget);
  const light = Math.min(50_000, Math.ceil(max / 5));
  const balanced = Math.min(150_000, Math.ceil(max / 2));
  const count = options.samples ?? (mesh ? balanced : max);
  if (!Number.isInteger(count) || count < 1 || count > max) throw new Error('Résolution hors limites.');
  return { light, balanced, max, count };
}
