import { checkCapabilities, requiredCapabilities } from './visualSchema.ts';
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

// Use typed-array codecs where available. The fallback stays compatible
// with older web views and the Node version used by the test suite.
function encodeBytes(bytes: Uint8Array): string {
  const view = bytes as Uint8Array & { toBase64?: () => string };
  if (view.toBase64) return view.toBase64();
  // Align chunks with triples so only the final one contains padding.
  const chunkSize = 3 * 8192;
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + chunkSize))));
  }
  return chunks.join('');
}

function decodeBytes(text: string): Uint8Array<ArrayBuffer> {
  const codec = Uint8Array as Uint8ArrayConstructor & { fromBase64?: (s: string) => Uint8Array<ArrayBuffer> };
  if (codec.fromBase64) return codec.fromBase64(text);
  const raw = atob(text);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

// Preserve the exact float slice and omit derived collision grids.
function pack({ id, name, sourceCount, sourceFaces, data }: ScanSource): StoredScan {
  const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  return { id, name, sourceCount, ...(sourceFaces ? { sourceFaces } : {}), encoding: SCAN_ENCODING, data: encodeBytes(bytes) };
}

function unpack(scan: StoredScan): ScanAsset {
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = decodeBytes(scan.data);
  } catch {
    throw new Error('Scène invalide (encodage du scan).');
  }
  const count = bytes.length / (Float32Array.BYTES_PER_ELEMENT * SPLAT_STRIDE);
  check(count > 0 && Number.isInteger(count) && (scan.sourceFaces || scan.sourceCount >= count), 'nombre de splats');
  const data = new Float32Array(bytes.buffer, bytes.byteOffset, count * SPLAT_STRIDE);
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
  check(isObject(value) && (value.version === 3 || value.version === SCENE_VERSION || value.version === 5), 'version JSON attendue 3, 4 ou 5');
  if (value.version === 5 || value.requiredCapabilities !== undefined) checkCapabilities(value.requiredCapabilities);
  const genealogy = value.genealogy ?? newGenealogy();
  check(isObject(genealogy), 'généalogie');
  const scene = {
    ...value, version: value.version === 5 ? 5 : SCENE_VERSION, app: SCENE_APP, id: genealogy.id, genealogy,
    name: value.name ?? 'Scène importée', description: value.description ?? '',
    logic: value.logic ?? { gadgets: [], wires: [] }, scans: value.scans ?? [], clones: value.clones ?? [],
  };
  validateScene(scene);
  return scene;
}

export function versioned(scene: SceneDocument): SceneDocument {
  const caps = requiredCapabilities(scene);
  const { requiredCapabilities: _, ...rest } = scene;
  return caps.length ? { ...rest, version: 5, requiredCapabilities: caps } : { ...rest, version: SCENE_VERSION };
}

export function serializeScene(scene: SceneDocument): string {
  const stored: StoredScene = { ...versioned(scene), scans: scene.scans.map(pack) };
  // Apply the same structural checks as on open before a gallery entry
  // can be replaced. Scan buffers are immutable and already validated, so
  // avoid decoding a second full-size copy or rebuilding collision grids.
  return JSON.stringify(migrate(stored));
}

export function parseScene(json: string): LoadedScene {
  const scene = migrate(JSON.parse(json));
  return { ...scene, scans: scene.scans.map(unpack) };
}
