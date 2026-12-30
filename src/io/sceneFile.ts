import { MathUtils } from 'three';
import { Field, vectorLength } from '../splats/layout.ts';
import { SPLAT_STRIDE, type Genealogy, type ScanSource } from '../types.ts';
import { buildScanAsset, type ScanAsset } from './scanCollision.ts';
import {
  SCAN_ENCODING, SCENE_APP, SCENE_VERSION, check, isObject, validateScene,
  type LoadedScene, type SceneDocument, type StoredScan, type StoredScene,
} from './sceneSchema.ts';

export { SCENE_APP, SCENE_VERSION, type LoadedScene, type SceneDocument };

export function newGenealogy(ancestors: string[] = [], author = ''): Genealogy {
  return { id: MathUtils.generateUUID(), author, ancestors: [...new Set(ancestors)], elements: [] };
}

export function remix(parent: Genealogy): Genealogy {
  return { ...newGenealogy([...parent.ancestors, parent.id], parent.author), elements: [...parent.elements] };
}

// Preserve the exact float data and omit derived collision grids. Base64 chunks
// must align with triples of bytes so only the final chunk contains padding.
function pack({ id, name, sourceCount, sourceFaces, data }: ScanSource): StoredScan {
  const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  const chunkSize = 3 * 8192;
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + chunkSize))));
  }
  return { id, name, sourceCount, ...(sourceFaces ? { sourceFaces } : {}), encoding: SCAN_ENCODING, data: chunks.join('') };
}

function unpack(scan: StoredScan): ScanAsset {
  let bytes: string;
  try {
    bytes = atob(scan.data);
  } catch {
    throw new Error('Scène invalide (encodage du scan).');
  }
  const count = bytes.length / (Float32Array.BYTES_PER_ELEMENT * SPLAT_STRIDE);
  check(count > 0 && Number.isInteger(count) && (scan.sourceFaces || scan.sourceCount >= count), 'nombre de splats');
  const data = new Float32Array(count * SPLAT_STRIDE);
  const dst = new Uint8Array(data.buffer);
  for (let i = 0; i < bytes.length; i++) dst[i] = bytes.charCodeAt(i);
  check(data.every(Number.isFinite), 'données du scan');
  for (let i = 0; i < data.length; i += SPLAT_STRIDE) {
    check(Math.max(Math.abs(data[i + Field.x]), Math.abs(data[i + Field.y]), Math.abs(data[i + Field.z])) <= 1e12 &&
      data[i + Field.opacity] >= 0 && data[i + Field.opacity] <= 1 && data[i + Field.thickness] > 0 &&
      vectorLength(data, i + Field.ux) > 0 &&
      vectorLength(data, i + Field.vx) > 0, 'géométrie du scan');
  }
  const { id, name, sourceCount, sourceFaces } = scan;
  return buildScanAsset({ id, name, sourceCount, ...(sourceFaces ? { sourceFaces } : {}), data });
}

/** v3 and early v4 projects lack one or more of the graph, scans and genealogy. */
function migrate(value: unknown): StoredScene {
  check(isObject(value) && (value.version === 3 || value.version === SCENE_VERSION), 'version JSON attendue 3 ou 4');
  const genealogy = value.genealogy ?? newGenealogy();
  check(isObject(genealogy), 'généalogie');
  const scene = {
    ...value, version: SCENE_VERSION, app: SCENE_APP, id: genealogy.id, genealogy,
    name: value.name ?? 'Scène importée', description: value.description ?? '',
    logic: value.logic ?? { gadgets: [], wires: [] }, scans: value.scans ?? [], clones: value.clones ?? [],
  };
  validateScene(scene);
  return scene;
}

export function serializeScene(scene: SceneDocument): string {
  const stored: StoredScene = { ...scene, scans: scene.scans.map(pack) };
  return JSON.stringify(stored);
}

export function parseScene(json: string): LoadedScene {
  const scene = migrate(JSON.parse(json));
  return { ...scene, scans: scene.scans.map(unpack) };
}
