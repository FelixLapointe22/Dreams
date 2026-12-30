import { MathUtils, Quaternion, Vector3 } from 'three';
import { paintBounds } from '../../splats/paintBounds.ts';
import type { BrushSettings, PaintStroke, SculptPrimitive, SplatMaterial } from '../../types.ts';
import type { SceneProject } from '../sceneProject.ts';
import { brushOrientation, effectiveRadius, symmetryTransforms, type BrushPoint } from './brushGeometry.ts';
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

function materialFrom(brush: BrushSettings): Required<SplatMaterial> {
  const { profile, looseness, ruffle, roughness, waxMetal, glow } = brush;
  return { profile, looseness, ruffle, roughness, waxMetal, glow, ...effectsFrom(brush) };
}

export function sculptDab(
  { brush, guides, sdf }: BrushWorld, point: BrushPoint, pressure: number, color: RGB, strokeId?: string,
): void {
  const r = effectiveRadius('sculpt', brush.radius, pressure);
  const rotation = brushOrientation('sculpt', guides.surfaceSnap, point.normal);
  const transforms = symmetryTransforms(guides, point.position, rotation);
  const material = materialFrom(brush);
  const added = transforms.map(({ position, quaternion }): SculptPrimitive => ({
    id: 'sculpt-' + MathUtils.generateUUID(),
    ...(strokeId ? { strokeId } : {}),
    type: brush.primitive,
    op: brush.op,
    position: position.toArray(),
    quaternion: quaternion.toArray(),
    scale: [r, r, r],
    // A fixed blend band can swallow an entire fine cut or swell a thin
    // line. Keep the existing blend at normal radii and taper it below .08.
    blend: brush.blend * Math.min(1, (r / .08) ** 2),
    color,
    ...material,
  }));
  sdf.appendPrimitives(added);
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
  for (const { position, quaternion } of copies) {
    const normal = new Vector3(0, 1, 0).applyQuaternion(quaternion).normalize();
    stroke.samples.push({
      position: position.addScaledVector(normal, lift).toArray(),
      normal: normal.toArray(), tangent: dir.toArray(), radius,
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
    if (sdf.applyCoatToPrimitives(position, radius, brush.coatChannels, material, 0.52)) changed = true;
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
