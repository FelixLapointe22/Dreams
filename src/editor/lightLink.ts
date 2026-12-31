import { Vector3 } from 'three';
import type { PlacedCloneInstance, Point3 } from '../types.ts';
import type { LightGadget, LogicGraph } from '../logic/logicTypes.ts';
import { localScale } from './instanceScale.ts';
import { rotationMatrix } from './instanceRotation.ts';
import type { ClonePreview } from '../splats/splatRanges.ts';

function transform(pose: PlacedCloneInstance) {
  return rotationMatrix(pose).scale(localScale(pose)).setPosition(...pose.position);
}

export function linkHere(clone: PlacedCloneInstance, position: Point3): NonNullable<LightGadget['link']> {
  return { cloneId: clone.id, offset: new Vector3(...position).applyMatrix4(transform(clone).invert()).toArray() };
}

export function linkedPosition(clone: PlacedCloneInstance, offset: Point3, preview?: ClonePreview): Point3 {
  const p = new Vector3(...offset).applyMatrix4(transform(clone));
  if (preview?.linear) p.applyMatrix3(preview.linear);
  if (preview) p.add(preview.delta);
  return p.toArray();
}

export function restingLights(graph: LogicGraph, clones: PlacedCloneInstance[]): LogicGraph {
  if (!graph.gadgets.some(g => g.kind === 'light' && g.link)) return graph;
  return { ...graph, gadgets: graph.gadgets.map(g => {
    if (g.kind !== 'light' || !g.link) return g;
    const pose = clones.find(c => c.id === g.link!.cloneId);
    return pose ? { ...g, position: linkedPosition(pose, g.link.offset) } : g;
  }) };
}
