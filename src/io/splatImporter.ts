import { MathUtils, Quaternion, Vector3 } from 'three';
import { Field } from '../splats/layout.ts';
import { SCENE_SPLATS, SPLAT_STRIDE, type Point3 } from '../types.ts';
import type { SplatFormat } from './splatExporter.ts';
import { readSplatColumns } from './splatReader.ts';
import { buildScanAsset, type ScanAsset } from './scanCollision.ts';

export interface ScanOptions {
  budget: number;
  decimate: boolean;
  fit: boolean;
}

export interface ImportedScan {
  asset: ScanAsset;
  position: Point3;
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** Read only the selected records, even for multi-million-vertex binary files. */
export function importSplats(
  buffer: ArrayBuffer, format: SplatFormat, name: string, options: ScanOptions
): ImportedScan {
  const records = readSplatColumns(buffer, format);
  const budget = Math.min(SCENE_SPLATS, Math.floor(options.budget));
  if (!(budget > 0)) throw new Error('Budget de splats épuisé. Libérez de la place avant l’import.');
  if (records.count > budget && !options.decimate) {
    throw new Error(records.count + ' splats pour ' + budget + ' places. Activez la réduction ou libérez de la place.');
  }
  const count = Math.min(records.count, budget);
  const data = new Float32Array(count * SPLAT_STRIDE);
  const { position, color, radii, rotation } = records;
  const q = new Quaternion(), u = new Vector3(), v = new Vector3();
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let widest = 0;

  for (let i = 0; i < count; i++) {
    const row = Math.floor((i + 0.5) * records.count / count);
    records.select(row);
    const p = i * SPLAT_STRIDE;
    for (let k = 0; k < 3; k++) {
      const x = position[k](row), c = color[k](row);
      if (!Number.isFinite(x) || Math.abs(x) > 1e12 || !Number.isFinite(c)) throw new Error('Position ou couleur invalide dans le scan.');
      min[k] = Math.min(min[k], x);
      max[k] = Math.max(max[k], x);
      data[p + Field.x + k] = x;
      data[p + Field.red + k] = clamp(c);
    }
    data[p + Field.opacity] = clamp(records.opacity(row));
    if (radii && rotation) {
      const rx = radii[0](row), ry = radii[1](row), rz = radii[2](row);
      q.set(rotation[1](row), rotation[2](row), rotation[3](row), rotation[0](row));
      if (!(Math.min(rx, ry, rz) > 0 && Math.max(rx, ry, rz) <= 1e12) ||
          !Number.isFinite(q.lengthSq()) || q.lengthSq() < 1e-20) {
        throw new Error('Échelle ou quaternion invalide dans le scan.');
      }
      q.normalize();
      u.set(Math.max(rx, 1e-10), 0, 0).applyQuaternion(q).toArray(data, p + Field.ux);
      v.set(0, Math.max(ry, 1e-10), 0).applyQuaternion(q).toArray(data, p + Field.vx);
      data[p + Field.thickness] = Math.max(1e-10, rz) / Math.max(1e-10, Math.min(rx, ry));
      widest = Math.max(widest, rx, ry, rz);
    }
    data[p + Field.seed] = (i * 0.61803398875) % 1;
    data[p + Field.roughness] = 0.65;
  }

  records.checkLength();
  const pivot = min.map((n, k) => (max[k] + n) / 2) as Point3;
  const span = Math.max(1e-6, ...max.map((n, k) => n - min[k]));
  const factor = options.fit ? 2.4 / Math.max(span, 2 * widest, 0.01) : 1;
  const pointRadius = Math.max(0.001, span / Math.sqrt(count) * 0.8);
  for (let p = 0; p < data.length; p += SPLAT_STRIDE) {
    if (!radii) {
      data[p + Field.ux] = data[p + Field.vy] = pointRadius;
      data[p + Field.thickness] = 1;
    }
    for (let k = 0; k < 3; k++) {
      data[p + Field.x + k] = (data[p + Field.x + k] - pivot[k]) * factor;
      data[p + Field.ux + k] *= factor;
      data[p + Field.vx + k] *= factor;
    }
  }
  const asset = buildScanAsset({ id: `scan-${MathUtils.generateUUID()}`, name, sourceCount: records.count, data });
  return { asset, position: options.fit ? [0, (pivot[1] - min[1]) * factor, 0] : pivot };
}
