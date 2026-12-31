import { MathUtils } from 'three';
import { validateObject } from '../io/sceneSchema.ts';
import { SdfEngine } from '../sdf/sdfEngine.ts';
import { SCENE_SPLAT_LIMIT, type ObjectId, type ObjectSource, type PlacedCloneInstance, type Point3 } from '../types.ts';
import type { AssemblySystem } from './assemblySystem.ts';
import { compileObject, geometryCount } from './objectGeometry.ts';
import { bottomCenter, relativeTo, type ObjectParts, type PartSelection } from './objectParts.ts';

export type ObjectRequest =
  | { kind: 'new'; position: Point3 }
  | { kind: 'group'; selection: PartSelection }
  | { kind: 'library'; source: ObjectSource }
  | { kind: 'one' | 'all' };

export interface ObjectDraft extends ObjectParts {
  kind: ObjectRequest['kind'];
  name: string;
  detail: number;
  position: Point3;
  targets: string[];
  original?: ObjectSource;
  remainder?: ObjectParts & { surface: SdfEngine };
}

export function objectId(): ObjectId { return `object-${MathUtils.generateUUID()}`; }

export function sameEdition(a: ObjectSource, b: ObjectSource): boolean {
  return a === b || (a.id === b.id && JSON.stringify(a) === JSON.stringify(b));
}

export function createDraft(assembly: AssemblySystem, scene: SdfEngine, detail: number, request: ObjectRequest): ObjectDraft {
  const empty = { name: 'Objet ' + (assembly.objects.length + 1), detail, targets: [] };
  if (request.kind === 'new') {
    return { ...empty, kind: 'new', position: request.position, sculptEdits: [], paintStrokes: [] };
  }
  if (request.kind === 'library') {
    validateObject(request.source);
    const local = assembly.object(request.source.id)?.source;
    // A project imported from JSON can reuse an id for a different model.
    const linked = local && sameEdition(local, request.source);
    const original = linked ? local : request.source;
    const targets = linked ? assembly.getClones().filter(c => c.blueprintId === original.id).map(c => c.id) : [];
    return {
      kind: 'library', position: [0, 0, 0], targets, original,
      name: original.name, detail: original.sculptureDetail,
      sculptEdits: original.sculptEdits, paintStrokes: original.paintStrokes, detailStrokes: original.detailStrokes,
      surfaceStrokes: original.surfaceStrokes, edges: original.edges,
    };
  }
  if (request.kind === 'group') {
    const parts = request.selection.contents(true);
    const position = bottomCenter(parts);
    const remainder = request.selection.contents(false);
    const surface = remainder.sculptEdits.length === scene.getPrimitives().length ? scene : new SdfEngine();
    if (surface !== scene) surface.setPrimitives(remainder.sculptEdits, detail, remainder.detailStrokes, remainder);
    return {
      ...empty, kind: 'group', position, ...relativeTo(parts, position),
      remainder: { ...remainder, surface },
    };
  }
  const clone = assembly.getSelectedClone();
  const blueprint = assembly.catalog.find(bp => bp.id === clone?.blueprintId);
  if (!clone || !blueprint) throw new Error('Sélectionnez un objet à modifier.');
  const original = assembly.object(blueprint.id)?.source;
  if (!original && !blueprint.primitives.length) throw new Error('Les scans ne contiennent pas de formes modifiables.');
  // Built-ins are templates. Changing one creates a personal variant.
  const shared = original && request.kind === 'all';
  const targets = shared ? assembly.getClones().filter(c => c.blueprintId === original.id).map(c => c.id) : [clone.id];
  const suffix = shared ? '' : ' · Variante';
  return {
    kind: shared ? 'all' : 'one', name: blueprint.name.slice(0, 60 - suffix.length) + suffix,
    position: clone.position, targets, original,
    detail: original?.sculptureDetail ?? detail,
    detailStrokes: original?.detailStrokes, surfaceStrokes: original?.surfaceStrokes, edges: original?.edges,
    sculptEdits: original?.sculptEdits ?? blueprint.primitives,
    paintStrokes: original?.paintStrokes ?? (clone.decorated ? blueprint.ornaments ?? [] : []),
  };
}

export function instance(id: ObjectId, position: Point3): PlacedCloneInstance {
  return { id: MathUtils.generateUUID(), blueprintId: id, position: [...position],
    rotationY: 0, scale: 1, tintAmount: 0, tintHex: '#ffffff' };
}

interface World {
  sdf: SdfEngine;
  detail: number;
  paintStrokes: ObjectParts['paintStrokes'];
  clones: PlacedCloneInstance[];
}

/** Validate the whole resulting scene before touching history, the library or
 * the old surface. Removing a subtraction can increase the cost of the rest. */
export function prepareObject(
  assembly: AssemblySystem, world: World, draft: ObjectDraft, sdf: SdfEngine,
  paintStrokes: ObjectParts['paintStrokes'], detail: number, variant = false,
) {
  if (sdf.pending) throw new Error('La sculpture est encore en cours de calcul.');
  const parts = { ...sdf.surfaceEdits, sculptEdits: sdf.getPrimitives(), paintStrokes,
    ...(sdf.detailStrokes.length ? { detailStrokes: sdf.detailStrokes } : {}) };
  const name = draft.name.trim();
  if (!name) throw new Error('Donnez un nom à votre objet.');
  const source: ObjectSource = {
    id: objectId(), name, sculptureDetail: detail,
    ...(draft.kind === 'new' ? relativeTo(parts, bottomCenter(parts)) : parts),
  };
  validateObject(source);
  const compiled = compileObject(source, draft.kind === 'new' ? undefined : sdf);
  const previous = draft.kind === 'all' || draft.kind === 'library' && !variant ? draft.original : undefined;
  // A library edit is independent of scene capacity and history unless it
  // actually updates existing instances. Never stamp a temporary instance.
  if (draft.kind === 'library' && (variant || !draft.targets.length)) {
    return { compiled, previous, change: undefined };
  }
  const targets = new Set(draft.targets);
  const anchors = new Set(source.sculptEdits.map(p => p.id));
  let lost = 0;
  const clones = world.clones.map(c => {
    if (!targets.has(c.id)) return c;
    const updated = { ...c, blueprintId: source.id };
    if (c.surfaceStrokes) {
      updated.surfaceStrokes = c.surfaceStrokes.map(mark => {
        const samples = mark.samples.filter(s => anchors.has(s.anchor));
        if (samples.length !== mark.samples.length) lost++;
        return { ...mark, samples };
      }).filter(mark => mark.samples.length);
      if (!updated.surfaceStrokes.length) delete updated.surfaceStrokes;
    }
    delete updated.decorated;
    return updated;
  });
  let selected: string | undefined;
  if (!targets.size) {
    const added = instance(source.id, draft.position);
    clones.push(added);
    selected = added.id;
  }
  const remaining = draft.remainder;
  const surface = remaining?.surface ?? world.sdf;
  const strokes = remaining?.paintStrokes ?? world.paintStrokes;
  const total = clones.reduce((n, c) => n + (c.blueprintId === source.id ? compiled.baseSplatCount
    : assembly.splatCost(c.blueprintId, c.decorated)), geometryCount(surface, strokes));
  if (total > SCENE_SPLAT_LIMIT) {
    const excess = (total - SCENE_SPLAT_LIMIT).toLocaleString('fr-FR');
    throw new Error('La scène dépasserait sa capacité de ' + excess + ' splats. Réduisez la précision de l’objet.');
  }
  const objects = [...assembly.objects.filter(model => model !== previous), source];
  return { compiled, previous, lost, change: { clones, objects, selected, surface, strokes } };
}
