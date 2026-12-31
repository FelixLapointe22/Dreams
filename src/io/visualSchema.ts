import type { ScenePreset } from '../types.ts';
import { SPLAT_PROFILES } from '../types.ts';
import type { SceneVisuals, SurfaceStroke } from '../quality.ts';

type Fields = Record<string, unknown>;
function valid(ok: unknown, label: string): asserts ok {
  if (!ok) throw new Error('Scène invalide (' + label + ').');
}
const record = (v: unknown): v is Fields => !!v && typeof v === 'object' && !Array.isArray(v);
const id = (v: unknown): v is string => typeof v === 'string' && !!v.trim() && v.length <= 1024;
const name = (v: unknown): v is string => id(v) && v.trim() === v && v.length <= 60;
const range = (v: unknown, min = 0, max = 1): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const vector = (v: unknown): v is number[] => Array.isArray(v) && v.length === 3 && v.every(n => range(n,-1e6,1e6));
const unit = (v: unknown) => vector(v) && Math.abs(Math.hypot(...v) - 1) < .002;
const unique = (key: unknown, seen: Set<string>) => {
  if (!id(key) || seen.has(key)) return false;
  seen.add(key);
  return true;
};

export function validateProfile(value: unknown, recipe: unknown) {
  const profile = (v: unknown) => SPLAT_PROFILES.some(p => p.id === v);
  valid(profile(value), 'profil de matière');
  if (recipe !== undefined) valid(record(recipe) && (recipe.secondary === undefined || profile(recipe.secondary)) &&
    range(recipe.mix) && range(recipe.size,0,.25) && range(recipe.value,0,.12) && range(recipe.impasto) &&
    Number.isSafeInteger(recipe.seed), 'mélange de touches');
}

export function validateMarks(owner: Fields, shapes: Fields[], paintLength?: number, privateLayer = false) {
  const { edges, surfaceStrokes } = owner;
  if (edges !== undefined) valid(record(edges) && range(edges.angle,15,90) && range(edges.strength), 'arêtes');
  if (surfaceStrokes === undefined) return;
  valid(Array.isArray(surfaceStrokes) && surfaceStrokes.length <= 20000, 'retouches');
  const anchors = new Set(), duplicates = new Set(), ids = new Set<string>();
  for (const shape of shapes) {
    if (anchors.has(shape.id)) duplicates.add(shape.id);
    anchors.add(shape.id);
  }
  let cost = 0;
  for (const stroke of surfaceStrokes) {
    valid(record(stroke) && unique(stroke.id, ids) && (stroke.action === 'erase' || stroke.action === 'apply') &&
      range(stroke.hardness) && Array.isArray(stroke.samples) && stroke.samples.length && record(stroke.values), 'retouche');
    const { metric, values: v, mask } = stroke;
    if (metric !== undefined) valid(privateLayer && vector(metric) && metric.every(n => n > 0), 'échelle de retouche');
    if (mask !== undefined) valid(paintLength === undefined && record(mask) && ['ridges','grooves','top'].includes(String(mask.mode)) &&
      range(mask.width,.01,.3) && range(mask.slope,0,90) && range(mask.sensitivity) && unit(mask.up) &&
      typeof mask.invert === 'boolean', 'masque de patine');
    valid(Object.keys(v).length && Object.keys(v).every(k => ['color','roughness','waxMetal','glow','profile','recipe','comb'].includes(k)) &&
      (v.color === undefined || vector(v.color) && v.color.every(n => range(n))) &&
      (v.roughness === undefined || range(v.roughness)) && (v.waxMetal === undefined || range(v.waxMetal,-1,1)) &&
      (v.glow === undefined || range(v.glow,0,6)) && (v.comb === undefined || record(v.comb) &&
      range(v.comb.alignment) && range(v.comb.spread,0,45)), 'canaux de retouche');
    if (v.profile !== undefined || v.recipe !== undefined) validateProfile(v.profile, v.recipe);
    for (const s of stroke.samples) {
      valid(record(s) && id(s.anchor) && anchors.has(s.anchor) && !duplicates.has(s.anchor), 'ancre de retouche absente ou ambiguë');
      valid(vector(s.position) && unit(s.normal) && range(s.radius,.01,2.2) && range(s.strength) &&
        (s.direction === undefined ? !v.comb || stroke.action === 'erase' : unit(s.direction)), 'empreinte de retouche');
      valid(paintLength === undefined ? s.segment === undefined : range(s.segment,0,paintLength-1), 'portion de trait');
      cost += privateLayer || paintLength !== undefined ? 1 : (1 + 2 * s.radius) ** 3;
      valid(cost <= 250000, 'trop d’échantillons de retouche');
    }
  }
}

export function validateVisuals(value: unknown, spots: Set<string>): asserts value is SceneVisuals {
  valid(record(value) && Object.keys(value).every(k => ['opening','plans','grade','bloom','contact','bounce','fog'].includes(k)), 'effets');
  const { plans, opening, grade, bloom, contact, bounce, fog } = value;
  const ids = new Set<string>(), names = new Set<string>();
  if (plans !== undefined) {
    valid(Array.isArray(plans) && plans.length <= 12, 'nombre de plans');
    for (const p of plans) {
      valid(record(p) && unique(p.id, ids) && name(p.name) && unique(p.name.toLowerCase(), names) &&
        vector(p.position) && vector(p.target) && range(p.far,.81,1e6) && range(p.fov,20,90) && Number.isInteger(p.fov), 'plan de caméra');
      const target = p.target;
      const d = Math.hypot(...p.position.map((v,i) => v-target[i]));
      valid(d >= .8 - 1e-6 && d < p.far, 'cible du plan ' + p.name);
      if (p.focus !== undefined) valid(record(p.focus) && typeof p.focus.enabled === 'boolean' &&
        range(p.focus.distance,.1,p.far-.01) && range(p.focus.blur), 'mise au point du plan ' + p.name);
    }
  }
  valid(opening === undefined || id(opening) && ids.has(opening), 'plan d’ouverture');
  if (grade !== undefined) valid(record(grade) && range(grade.exposure,-3,3) && range(grade.temperature,-100,100) &&
    range(grade.contrast,.5,1.5) && range(grade.saturation,0,1.6) && range(grade.highlights), 'étalonnage');
  if (bloom !== undefined) valid(record(bloom) && range(bloom.threshold,.25,4) && range(bloom.intensity) &&
    range(bloom.extent,.005,.08), 'halo');
  if (contact !== undefined) valid(record(contact) && range(contact.strength) && range(contact.radius,.03,1), 'contact');
  if (bounce !== undefined) valid(record(bounce) && range(bounce.strength) && range(bounce.radius,.5,6), 'rebond');
  if (fog !== undefined) {
    valid(Array.isArray(fog) && fog.length <= 4, 'nombre de brumes');
    for (const v of fog) valid(record(v) && unique(v.id, ids) && name(v.name) && vector(v.position) && vector(v.rotation) &&
      vector(v.size) && v.size.every(n => range(n,.1,50)) && (v.shape === 'box' || v.shape === 'ellipsoid') &&
      (v.hidden === undefined || typeof v.hidden === 'boolean') && id(v.color) && /^#[a-f0-9]{6}$/i.test(v.color) &&
      range(v.fade) && range(v.density) && range(v.scatter) && (v.source === undefined || v.source === 'sun' ||
        id(v.source) && spots.has(v.source)), 'brume ou source des rayons');
  }
}

const known = ['surface', 'textures', 'edges', 'image', 'plans', 'fog', 'lighting'];
export function requiredCapabilities(scene: ScenePreset) {
  const needs = new Set<string>();
  const marks = (strokes?: readonly SurfaceStroke[]) => {
    if (!strokes?.length) return;
    needs.add('surface');
    if (strokes.some(s => s.values.recipe || (s.values.profile ?? 0) > 4)) needs.add('textures');
  };
  for (const source of [scene, ...scene.objects ?? []]) {
    if (source.edges) needs.add('edges');
    marks(source.surfaceStrokes);
    for (const p of source.paintStrokes) marks(p.surfaceStrokes);
    if (source.paintStrokes.some(p => p.recipe || p.profile > 4) || source.sculptEdits.some(p => p.recipe || p.profile > 4))
      needs.add('textures');
  }
  for (const c of scene.clones ?? []) marks(c.surfaceStrokes);
  if (scene.atmosphere?.shadowSoftness || scene.logic?.gadgets.some(g => g.kind === 'light' && (g.link || g.shadowSoftness)))
    needs.add('lighting');
  const v = scene.visuals;
  if (v?.plans?.length) needs.add('plans');
  if (v?.fog?.length) needs.add('fog');
  if (v?.grade || v?.bloom || v?.contact || v?.bounce) needs.add('image');
  return [...needs];
}

export function checkCapabilities(value: unknown) {
  valid(Array.isArray(value) && value.length > 0 && value.every(c => known.includes(c)) &&
    new Set(value).size === value.length, 'capacité obligatoire inconnue ou absente');
}
