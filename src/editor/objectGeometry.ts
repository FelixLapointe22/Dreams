import { Box3, Vector3 } from 'three';
import { SdfEngine } from '../sdf/sdfEngine.ts';
import type { SdfSurface } from '../sdf/surface.ts';
import { Field } from '../splats/layout.ts';
import { writePaintSplats } from '../splats/paintSplats.ts';
import { SCENE_SPLAT_LIMIT, SPLAT_STRIDE, type ElementBlueprint, type ObjectSource } from '../types.ts';

export interface CompiledObject {
  source: ObjectSource;
  blueprint: ElementBlueprint;
  sdf: SdfSurface;
  localSplats: Float32Array;
  bounds: Box3;
  baseSplatCount: number;
  sculptCount: number;
}

export function geometryCount(sdf: SdfEngine, strokes: ObjectSource['paintStrokes']): number {
  let count = 0;
  for (const brick of sdf.getBrickChunks()) count += brick.count;
  for (const stroke of strokes) count += stroke.samples.length;
  return count;
}

/** Personal objects keep their own authored precision. Native paint is part of
 * every copy, even when the object is only a ribbon with no collision solid. */
export function compileObject(source: ObjectSource, surface?: SdfEngine): CompiledObject {
  const sdf = surface ?? new SdfEngine();
  if (!surface) sdf.setPrimitives(source.sculptEdits, source.sculptureDetail, source.detailStrokes, source);
  const count = geometryCount(sdf, source.paintStrokes);
  if (!count) throw new Error('Ajoutez une forme ou un trait visible à l’objet.');
  if (count > SCENE_SPLAT_LIMIT) throw new Error('Objet trop détaillé. Réduisez sa précision.');
  const data = new Float32Array(count * SPLAT_STRIDE);
  let offset = 0;
  for (const brick of sdf.getBrickChunks()) {
    data.set(brick.data.subarray(0, brick.count * SPLAT_STRIDE), offset * SPLAT_STRIDE);
    offset += brick.count;
  }
  writePaintSplats(data, offset, count, source.paintStrokes, null);
  const point = new Vector3(), bounds = new Box3();
  let radius = 0;
  for (let i = 0; i < data.length; i += SPLAT_STRIDE) {
    point.fromArray(data, i + Field.x);
    bounds.expandByPoint(point);
    radius = Math.max(radius, point.lengthSq());
  }
  bounds.expandByScalar(.05);
  const blueprint: ElementBlueprint = {
    id: source.id, name: source.name, subtitle: 'Mes objets · ' + count.toLocaleString('fr-FR') + ' splats',
    primitives: source.sculptEdits, boundingRadius: Math.sqrt(radius) + .08,
  };
  return { source, sculptCount: offset, sdf: sdf.snapshot(), localSplats: data, bounds, baseSplatCount: count, blueprint };
}
