import { MathUtils, Quaternion, Vector3 } from 'three';
import { hasRecipe } from '../../quality.ts';
import { FINE_AXIS_THRESHOLD, MIN_SCULPT_RADIUS } from '../../sdf/bounds.ts';
import { paintBounds } from '../../splats/paintBounds.ts';
import type { BrushSettings, PaintStroke, SculptPrimitive, SplatMaterial } from '../../types.ts';
import type { SceneProject } from '../sceneProject.ts';
import { effectiveRadius, sculptPose, sculptSize, symmetryTransforms, type BrushPoint } from './brushGeometry.ts';
import type { ColorMixer } from './colorMixer.ts';

type RGB = [number, number, number];
type BrushWorld = Pick<SceneProject, 'brush' | 'guides' | 'sdf' | 'paintStrokes' | 'assembly'>;

function effectsFrom(brush: BrushSettings) {
  return {
    effect: brush.effect,
    effectAmount: brush.effect === 0 ? 0 : brush.effectAmount,
    hueCycle: brush.hueCycle,
  };
}

function materialFrom(brush: BrushSettings): SplatMaterial & { waxMetal: number } {
  const { profile, looseness, ruffle, roughness, waxMetal, glow } = brush;
  return { profile, looseness, ruffle, roughness, waxMetal, glow, ...(hasRecipe(brush.recipe) ? { recipe: { ...brush.recipe } } : {}), ...effectsFrom(brush) };
}

function tipGeometry(brush: BrushSettings, scale: Vector3, radius: number) {
  const thin = Math.min(scale.x, scale.y, scale.z);
  const wide = Math.max(scale.x, scale.y, scale.z);
  const tipHeight = radius * brush.form.scaleY;
  const fine = thin < MIN_SCULPT_RADIUS || thin < FINE_AXIS_THRESHOLD && wide !== thin;
  return {
    scale: scale.toArray(),
    ...(fine ? { fineAxes: true as const } : {}),
    ...(fine && scale.y === thin && tipHeight > thin && brush.primitive !== 'torus' ? { tipHeight } : {}),
    // The field is measured along the shortest axis. Limit swelling on
    // stretched and fine shapes without changing the historical round tip.
    blend: brush.blend * Math.min(1, (thin / .08) ** 2, thin / Math.max(radius, wide)),
  };
}

export function sculptDab(
  { brush, guides, sdf }: BrushWorld, point: BrushPoint, pressure: number, color: RGB, strokeId?: string,
  frame?: Quaternion,
) {
  const { scale, radius, copies } = sculptPose(brush, guides, point, pressure, frame);
  const geometry = tipGeometry(brush, scale, radius);
  const material = materialFrom(brush);
  const added = copies.map(({ position, quaternion }): SculptPrimitive => ({
    id: 'sculpt-' + MathUtils.generateUUID(),
    ...(strokeId ? { strokeId } : {}),
    type: brush.primitive,
    op: brush.op,
    position: position.toArray(),
    quaternion: quaternion.toArray(),
    ...geometry,
    color,
    ...material,
  }));
  sdf.appendPrimitives(added);
  return { edits: added, onSurface: point.onSurface };
}

/** Keep the peak of a stationary contact. Repeated pressure samples must
 * not pile up smooth unions, resample the colour or multiply history. */
export function deepenDab(
  { brush, sdf }: BrushWorld, tip: ReturnType<typeof sculptDab>, pressure: number,
) {
  const { scale, radius } = sculptSize(brush, pressure, tip.onSurface);
  const [x, y, z] = tip.edits[0].scale;
  if (scale.y <= y || (tip.onSurface && (scale.x !== x || scale.z !== z))) return tip;
  const geometry = tipGeometry(brush, scale, radius);
  const edits = tip.edits.map(({ fineAxes: _, tipHeight: _height, ...edit }) => ({ ...edit, ...geometry }));
  sdf.replaceLastDab(edits);
  return { edits, onSurface: tip.onSurface };
}

export function newPaintStroke(brush: BrushSettings): PaintStroke {
  return {
    id: 'paint-' + MathUtils.generateUUID(), samples: [], anisotropy: brush.anisotropy,
    ...materialFrom(brush),
  };
}

export function paintDab(
  { brush, guides }: BrushWorld, point: BrushPoint, pressure: number, stroke: PaintStroke,
  tangent: Vector3, mixer: ColorMixer, limit: number,
): boolean {
  const radius = effectiveRadius('paint', brush.radius, pressure);
  const normalRotation = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), point.normal);
  const lift = guides.surfaceSnap ? radius * 0.25 : 0;
  const dir = tangent.lengthSq() < 1e-5 ? new Vector3(1, 0, 0) : tangent.clone().normalize();
  const copies = symmetryTransforms(guides, point.position, normalRotation);
  if (stroke.samples.length + copies.length > limit) return false;
  // The mirrored frame flips its local X as well. Carry the tangent
  // through that same reflection before rotating each radial copy.
  const local = copies.length > 1 ? dir.clone().applyQuaternion(normalRotation.invert()) : dir;
  for (const [i, { position, quaternion }] of copies.entries()) {
    const normal = new Vector3(0, 1, 0).applyQuaternion(quaternion).normalize();
    const tangent = i === 0 ? dir :
      local.clone().setX(guides.mirrorX && i % 2 ? -local.x : local.x).applyQuaternion(quaternion);
    stroke.samples.push({
      position: position.addScaledVector(normal, lift).toArray(),
      normal: normal.toArray(), tangent: tangent.toArray(), radius,
      color: mixer.sample(), opacity: brush.opacity,
    });
  }
  return true;
}

function distanceSq([x, y, z]: [number, number, number], point: Vector3): number {
  return (x - point.x) ** 2 + (y - point.y) ** 2 + (z - point.z) ** 2;
}

/** Finished strokes can be shared with undo. Copy only the touched samples. */
function coatStroke(
  stroke: PaintStroke, center: Vector3, radius: number, brush: BrushSettings, color: RGB,
): PaintStroke {
  const { applyTint, applyFinish, applyStyle } = brush.coatChannels;
  if (!applyTint && !applyFinish && !applyStyle) return stroke;
  let next = stroke;
  for (let i = 0; i < stroke.samples.length; i++) {
    const sample = stroke.samples[i];
    const d2 = distanceSq(sample.position, center);
    if (d2 > radius * radius) continue;
    if (next === stroke) next = { ...stroke };
    if (!applyTint) break;
    if (next.samples === stroke.samples) next.samples = stroke.samples.slice();
    const weight = 0.5 * (1 - Math.sqrt(d2) / radius);
    const tint: RGB = [...sample.color];
    for (let c = 0; c < 3; c++) tint[c] = MathUtils.lerp(tint[c], color[c], weight);
    next.samples[i] = { ...sample, color: tint };
  }
  if (next === stroke) return stroke;
  if (applyFinish) {
    next.roughness = brush.roughness;
    next.waxMetal = brush.waxMetal;
    next.glow = brush.glow;
  }
  if (applyStyle) {
    next.profile = brush.profile;
    if (hasRecipe(brush.recipe)) next.recipe = { ...brush.recipe };
    else delete next.recipe;
    next.looseness = brush.looseness;
    next.ruffle = brush.ruffle;
  }
  return next;
}

export function coatDab(
  { brush, guides, sdf, paintStrokes, assembly }: BrushWorld, point: BrushPoint, pressure: number, color: RGB,
): boolean {
  const radius = effectiveRadius(brush.mode, brush.radius, pressure);
  const material = { ...materialFrom(brush), color };
  let changed = false;
  for (const { position } of symmetryTransforms(guides, point.position)) {
    if (sdf.applyCoatToPrimitives(position, radius, brush.coatChannels, material, .52, 1)) changed = true;
    for (let i = 0; i < paintStrokes.length; i++) {
      const stroke = paintStrokes[i];
      if (paintBounds(stroke).distanceToPoint(position) > radius) continue;
      const next = coatStroke(stroke, position, radius, brush, color);
      if (next !== stroke) {
        paintStrokes[i] = next;
        changed = true;
      }
    }
    if (!brush.coatChannels.applyTint) continue;
    for (const clone of assembly.getClones()) {
      if (distanceSq(clone.position, position) > (radius + 0.65) ** 2) continue;
      if (clone.tintHex === brush.colorHex && clone.tintAmount === .85) continue;
      clone.tintHex = brush.colorHex;
      clone.tintAmount = Math.min(0.85, clone.tintAmount + 0.35);
      changed = true;
    }
  }
  return changed;
}

export function effectsDab(
  { brush, guides, sdf, paintStrokes }: BrushWorld, point: BrushPoint, pressure: number,
): boolean {
  const radius = effectiveRadius(brush.mode, brush.radius, pressure);
  const effects = effectsFrom(brush);
  let changed = false;
  for (const { position } of symmetryTransforms(guides, point.position)) {
    if (sdf.applyEffectsToPrimitives(position, radius, brush.effect, brush.effectAmount, brush.hueCycle)) {
      changed = true;
    }
    for (let i = 0; i < paintStrokes.length; i++) {
      const stroke = paintStrokes[i];
      if (paintBounds(stroke).distanceToPoint(position) > radius) continue;
      if (stroke.effect === effects.effect && stroke.effectAmount === effects.effectAmount &&
          stroke.hueCycle === effects.hueCycle) continue;
      if (stroke.samples.some(s => distanceSq(s.position, position) <= radius * radius)) {
        paintStrokes[i] = { ...stroke, ...effects };
        changed = true;
      }
    }
  }
  return changed;
}
