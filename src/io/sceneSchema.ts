import { checkCapabilities, requiredCapabilities, validateMarks, validateProfile, validateVisuals } from './visualSchema.ts';
import { ELEMENT_CATALOG } from '../catalog/elements.ts';
import { MAX_LIGHTS, PORTS, type GadgetKind, type LogicGraph } from '../logic/logicTypes.ts';
import { BRICK_SIZE, MAX_FINE_ASPECT, MIN_SCULPT_AXIS, primitiveExtent } from '../sdf/bounds.ts';
import { SCAN_ENCODING } from '../splats/layout.ts';
import {
  PRIMITIVE_TYPES, SCALE_AXES, SCENE_SPLAT_LIMIT, SPLAT_STRIDE, type AtmosphereSettings, type Genealogy, type PlacedCloneInstance,
  type ObjectSource, type ScanSource, type ScenePreset,
} from '../types.ts';
import type { ScanAsset } from './scanCollision.ts';

export const SCENE_VERSION = 4;
export const SCENE_APP = 'SplatShaper — Phase 5';
export { SCAN_ENCODING };

/** The editable document contains scan sources without their derived collision data. */
export interface SceneDocument extends ScenePreset {
  version: typeof SCENE_VERSION | 5;
  requiredCapabilities?: string[];
  app: string;
  genealogy: Genealogy;
  logic: LogicGraph;
  atmosphere: AtmosphereSettings;
  clones: PlacedCloneInstance[];
  spawnPoint: [number, number, number];
  scans: ScanSource[];
}

export interface LoadedScene extends SceneDocument {
  scans: ScanAsset[];
}

export interface StoredScan extends Omit<ScanSource, 'data'> {
  encoding: typeof SCAN_ENCODING;
  data: string;
}

export interface StoredScene extends Omit<SceneDocument, 'scans'> {
  scans: StoredScan[];
}

type Fields = Record<string, unknown>;

export function check(ok: unknown, field: string): asserts ok {
  if (!ok) throw new Error('Scène invalide (' + field + ').');
}

export const isObject = (v: unknown): v is Fields => v !== null && typeof v === 'object' && !Array.isArray(v);
const objects = (v: unknown): v is Fields[] => Array.isArray(v) && v.every(isObject);
const text = (s: unknown): s is string => typeof s === 'string' && s.length <= 1024;
const id = (s: unknown): s is string => text(s) && s.length > 0;
const number = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 1e12;
const positive = (n: unknown) => number(n) && n > 0;
const validStretch = (value: Fields) => SCALE_AXES.every(axis => value[axis] === undefined || positive(value[axis]));
const vector = (v: unknown, n = 3): v is number[] => Array.isArray(v) && v.length === n && v.every(number);
const hex = (v: unknown) => text(v) && /^#[0-9a-f]{6}$/i.test(v);
const oneOf = (v: unknown, choices: readonly string[]) => text(v) && choices.includes(v);
const gadgetKind = (v: unknown): v is GadgetKind => text(v) && Object.hasOwn(PORTS, v);

export function validateSky(sky: unknown, partial = false): void {
  check(isObject(sky), 'ciel');
  check(sky.shadowSoftness === undefined || number(sky.shadowSoftness) && sky.shadowSoftness >= 0 && sky.shadowSoftness <= 1, 'douceur du soleil');
  check(sky.sunShadows === undefined || typeof sky.sunShadows === 'boolean', 'ombres du soleil');
  check(sky.ambient === undefined || number(sky.ambient) && sky.ambient >= 0 && sky.ambient <= 1, 'lumière ambiante');
  if (!partial || sky.theme !== undefined) check(oneOf(sky.theme, ['dusk', 'dawn', 'daylight', 'biolum', 'desert']), 'ambiance');
  for (const key of ['sunAzimuth', 'sunElevation', 'sunIntensity', 'windStrength', 'fogDensity']) {
    if (!partial || sky[key] !== undefined) check(number(sky[key]), key);
  }
}

function validateGraph(graph: unknown, clones: Set<string>): void {
  check(isObject(graph) && objects(graph.gadgets) && objects(graph.wires), 'graphe');
  const gadgets = new Map<string, GadgetKind>();
  let lights = 0;
  for (const g of graph.gadgets) {
    check(id(g.id) && gadgetKind(g.kind) && vector(g.position) &&
      oneOf(g.combine, ['overwrite', 'blend', 'modulate']), 'gadget');
    check(!gadgets.has(g.id), 'gadgets en double');
    gadgets.set(g.id, g.kind);
    if (g.kind === 'mover' || g.kind === 'keyframe') check(g.cloneId === '' || id(g.cloneId) && clones.has(g.cloneId), 'cible');
    switch (g.kind) {
      case 'trigger':
        check(oneOf(g.shape, ['sphere', 'box']) && vector(g.radii) && g.radii.every(positive)
          && number(g.falloff) && g.falloff >= 0 && text(g.tag), 'zone');
        break;
      case 'timer':
        check(oneOf(g.mode, ['up', 'down', 'loop', 'pingpong']) && positive(g.seconds), 'horloge');
        break;
      case 'mover':
        check(vector(g.offset) && number(g.degrees) && typeof g.continuous === 'boolean', 'moteur');
        break;
      case 'keyframe': {
        validateSky(g.sky, true);
        const p = g.pose;
        check(isObject(p) && Object.keys(p).every(k =>
          ['position', 'scale', ...SCALE_AXES, 'rotationX', 'rotationY', 'rotationZ', 'tintAmount', 'tintHex'].includes(k)) &&
          (p.position === undefined || vector(p.position)) && (p.scale === undefined || positive(p.scale)) && validStretch(p) &&
          [p.rotationX, p.rotationY, p.rotationZ, p.tintAmount].every(n => n === undefined || number(n)) &&
          (p.tintHex === undefined || hex(p.tintHex)) && typeof g.ease === 'boolean' && typeof g.keepChanges === 'boolean', 'pose');
        break;
      }
      case 'prize': case 'checkpoint':
        check(positive(g.radius), 'rayon');
        break;
      case 'light':
        check(g.link === undefined || g.type === 'point' && isObject(g.link) && id(g.link.cloneId) &&
          clones.has(g.link.cloneId) && vector(g.link.offset), 'liaison de lampe');
        check(g.shadowSoftness === undefined || number(g.shadowSoftness) && g.shadowSoftness >= 0 && g.shadowSoftness <= 1,
          'douceur des ombres');
        check(++lights <= MAX_LIGHTS, 'nombre de lumières');
        check(oneOf(g.type, ['spot', 'point']) && oneOf(g.pattern, ['plain', 'window', 'blinds', 'leaves']) &&
          hex(g.color) && number(g.intensity) && g.intensity >= 0 && g.intensity <= 6 &&
          number(g.range) && g.range >= .5 && g.range <= 32 && number(g.yaw) && Math.abs(g.yaw) <= 180 &&
          number(g.pitch) && Math.abs(g.pitch) <= 90 && number(g.angle) && g.angle >= 10 && g.angle <= 150 &&
          number(g.softness) && g.softness >= 0 && g.softness <= 1 &&
          [g.enabled, g.shadows, g.invert].every(v => typeof v === 'boolean'), 'lumière');
        break;
      case 'sound':
        check(oneOf(g.preset, ['chime', 'pad', 'bass', 'jump', 'collect', 'wind', 'water'])
          && oneOf(g.scale, ['major', 'dorian', 'pentatonic']) && number(g.degree) && Number.isInteger(g.degree)
          && g.degree >= 0 && g.degree <= 13 && number(g.volume) && g.volume >= 0 && g.volume <= 1, 'son');
        break;
      default: {
        // New gadget kinds must have their durable fields validated before opening.
        const unsupported: never = g.kind;
        throw new Error('Gadget inconnu (' + unsupported + ').');
      }
    }
  }
  const seen = new Set<string>();
  for (const w of graph.wires) {
    check(id(w.from) && id(w.to), 'fil');
    const from = gadgets.get(w.from), to = gadgets.get(w.to);
    const pair = JSON.stringify([w.from, w.to]);
    check(from && to && !seen.has(pair) && PORTS[from].level < PORTS[to].level &&
      w.input === 'power' && (w.output === 'signal' || w.output === 'all' && from === 'prize') &&
      number(w.weight) && w.weight >= 0, 'fil');
    seen.add(pair);
  }
}

function validateMaterial(p: Fields): void {
  validateProfile(p.profile, p.recipe);
  check(id(p.id) &&
    [p.looseness, p.ruffle, p.roughness, p.glow, p.waxMetal ?? 0, p.effect ?? 0, p.effectAmount ?? 0, p.hueCycle ?? 0].every(number), 'matériau');
}

function validateSculpture(edits: Fields[]): void {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of edits) {
    validateMaterial(p);
    check(oneOf(p.type, PRIMITIVE_TYPES) && oneOf(p.op, ['add', 'sub']) &&
      vector(p.position) && vector(p.quaternion, 4) && vector(p.scale) && p.scale.every(positive) &&
      vector(p.color) && number(p.blend) && p.blend >= 0 && (p.strokeId === undefined || id(p.strokeId)), 'sculpture');
    if (p.fineAxes !== undefined) {
      // Keep local subdivision bounded even for a malformed import.
      check(p.fineAxes === true && Math.max(...p.scale) <= MAX_FINE_ASPECT * Math.max(MIN_SCULPT_AXIS, Math.min(...p.scale)), 'axes fins');
    }
    if (p.tipHeight !== undefined) {
      check(p.fineAxes === true && number(p.tipHeight) && p.tipHeight >= p.scale[1] &&
        p.tipHeight <= MAX_FINE_ASPECT * Math.max(...p.scale), 'hauteur du pinceau');
    }
    if (p.op === 'sub') continue;
    const range = primitiveExtent({ scale: p.scale, blend: p.blend });
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], p.position[k] - range);
      max[k] = Math.max(max[k], p.position[k] + range);
    }
  }
  // Bound the worst-case sampling volume and operation count before loading.
  if (Number.isFinite(min[0])) {
    const bricks = max.reduce((n, v, k) => n * (1 + Math.ceil((v - min[k]) / BRICK_SIZE)), 1);
    check(bricks <= 100000 && bricks * edits.length <= 5000000, 'volume SDF trop grand, réduisez le nombre de formes ou leur étendue');
  }
}

function validateDetail(value: unknown, edits: Fields[]): void {
  if (value === undefined) return;
  check(objects(value), 'détail local');
  const anchors = new Set(edits.map(edit => edit.id));
  for (const stroke of value) {
    check((stroke.level === 1 || stroke.level === 0 || stroke.level === -1) &&
      objects(stroke.samples) && stroke.samples.length, 'niveau de détail');
    for (const mark of stroke.samples) {
      check(vector(mark.position) && vector(mark.normal) && Math.abs(Math.hypot(...mark.normal) - 1) < .001 &&
        number(mark.radius) && mark.radius >= .01 && mark.radius <= 2.2 &&
        id(mark.anchor) && anchors.has(mark.anchor), 'zone de détail');
    }
  }
}

function validatePaint(strokes: Fields[]): void {
  for (const s of strokes) {
    validateMaterial(s);
    check(number(s.anisotropy) && objects(s.samples) && (s.strokeId === undefined || id(s.strokeId)), 'ruban');
    validateMarks(s, [s], s.samples.length);
    for (const pt of s.samples) {
      check(vector(pt.position) && vector(pt.normal) && vector(pt.tangent) && vector(pt.color)
        && positive(pt.radius) && number(pt.opacity), 'échantillon de peinture');
    }
  }
}

export function validateObject(source: unknown): asserts source is ObjectSource {
  check(isObject(source) && id(source.id) && /^object-[\w-]+$/.test(source.id) &&
    id(source.name) && source.name.trim() && positive(source.sculptureDetail) &&
    objects(source.sculptEdits) && objects(source.paintStrokes), 'modèle personnel');
  validateSculpture(source.sculptEdits);
  validateMarks(source, source.sculptEdits);
  validateDetail(source.detailStrokes, source.sculptEdits);
  validatePaint(source.paintStrokes);
  const points = source.paintStrokes.reduce((total, s) => total + (s.samples as unknown[]).length, 0);
  check(points <= SCENE_SPLAT_LIMIT && (points || source.sculptEdits.some(p => p.op === 'add')), 'contenu du modèle');
}

function validateClones(scans: Fields[], clones: Fields[], models: unknown): Set<string> {
  const sources = new Map<string, Fields[]>();
  const catalog = new Set<string>(ELEMENT_CATALOG.map(bp => bp.id));
  if (models !== undefined) {
    check(objects(models), 'modèles');
    for (const source of models) {
      validateObject(source);
      check(!catalog.has(source.id), 'modèle en double');
      sources.set(source.id, source.sculptEdits as unknown as Fields[]);
      catalog.add(source.id);
    }
  }
  const maxEncodedLength = Math.ceil(SCENE_SPLAT_LIMIT * SPLAT_STRIDE * Float32Array.BYTES_PER_ELEMENT / 3) * 4;
  for (const scan of scans) {
    check(id(scan.id) && /^scan-[\w-]+$/.test(scan.id) && text(scan.name) && scan.encoding === SCAN_ENCODING, 'scan');
    check(typeof scan.data === 'string' && scan.data.length <= maxEncodedLength, 'taille du scan');
    check(Number.isSafeInteger(scan.sourceCount) && positive(scan.sourceCount), 'nombre de splats');
    check(scan.sourceFaces === undefined || Number.isSafeInteger(scan.sourceFaces) && positive(scan.sourceFaces) &&
      Number(scan.sourceCount) >= 3, 'nombre de faces');
    check(!catalog.has(scan.id), 'scan en double');
    catalog.add(scan.id);
  }
  const placed = new Set<string>();
  for (const c of clones) {
    check(id(c.id) && !placed.has(c.id) && id(c.blueprintId) && catalog.has(c.blueprintId) && vector(c.position) &&
      positive(c.scale) && validStretch(c) && number(c.rotationY) && number(c.tintAmount) &&
      (c.rotationX === undefined || number(c.rotationX)) && (c.rotationZ === undefined || number(c.rotationZ)) &&
      (c.decorated === undefined || typeof c.decorated === 'boolean') &&
      (c.castShadow === undefined || typeof c.castShadow === 'boolean') &&
      (c.reflections === undefined || typeof c.reflections === 'boolean') &&
      (c.reflectionIntensity === undefined || number(c.reflectionIntensity) && c.reflectionIntensity >= 0 && c.reflectionIntensity <= 1) &&
      hex(c.tintHex) && (c.tag === undefined || text(c.tag)), 'clone');
    validateMarks(c, sources.get(c.blueprintId) ?? [], undefined, true);
    placed.add(c.id);
  }
  return placed;
}

/** A group is an editor-only folder of placed instances, with one parent at
 * most per member. Validate iteratively, including disconnected cycles. */
function validateGroups(groups: unknown, placed: Set<string>): void {
  if (groups === undefined) return;
  check(objects(groups), 'groupes');
  const known = new Set(placed);
  for (const group of groups) {
    check(id(group.id) && !known.has(group.id) && text(group.name) && group.name.trim() &&
      group.name.length <= 60 && Array.isArray(group.members) && group.members.length >= 2, 'groupe');
    known.add(group.id);
  }
  const parent = new Map<string, string>();
  for (const group of groups) {
    for (const member of group.members as unknown[]) {
      check(id(member) && known.has(member) && !parent.has(member), 'membre de groupe');
      parent.set(member, group.id as string);
    }
  }
  const visited = new Set<string>();
  for (const group of groups) {
    const path = new Set<string>();
    let cursor: string | undefined = group.id as string;
    while (cursor && !visited.has(cursor)) {
      check(!path.has(cursor), 'cycle de groupes');
      path.add(cursor);
      cursor = parent.get(cursor);
    }
    for (const entry of path) visited.add(entry);
  }
}

/** Reject malformed objects and broken references before decoding scan buffers or building grids. */
export function validateScene(value: unknown): asserts value is StoredScene {
  check(isObject(value) && (value.version === SCENE_VERSION || value.version === 5) && text(value.app), 'version');
  const { genealogy, sculptEdits, paintStrokes, scans, clones } = value;
  check(text(value.name) && typeof value.description === 'string' && isObject(genealogy) && id(genealogy.id)
    && value.id === genealogy.id && text(genealogy.author) && Array.isArray(genealogy.ancestors)
    && genealogy.ancestors.every(id) && Array.isArray(genealogy.elements) && genealogy.elements.every(id), 'généalogie');
  check(positive(value.sculptureDetail) && vector(value.spawnPoint), 'départ');
  validateSky(value.atmosphere);
  check(objects(sculptEdits) && objects(paintStrokes) && objects(clones) && objects(scans), 'objets');
  validateSculpture(sculptEdits);
  validateMarks(value, sculptEdits);
  validateDetail(value.detailStrokes, sculptEdits);
  validatePaint(paintStrokes);
  const placed = validateClones(scans, clones, value.objects);
  validateGroups(value.groups, placed);
  validateGraph(value.logic, placed);
  const scene = value as unknown as StoredScene;
  if (value.visuals !== undefined) {
    const spots = new Set(scene.logic.gadgets.filter(g => g.kind === 'light' && g.type === 'spot').map(g => g.id));
    validateVisuals(value.visuals, spots);
  }
  if (value.version === 5) checkCapabilities(value.requiredCapabilities);
  const required = requiredCapabilities(scene);
  check(!required.length || value.version === 5 && required.every(c => scene.requiredCapabilities?.includes(c)), 'capacités du projet');
}
