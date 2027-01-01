import { Vector3 } from 'three';
import { grain, paintPath, profileAt, resolveMaterial, ribbonHeight, varyPigment } from './surfaceMaterial.ts';
import { Field } from './layout.ts';
import { paintBounds } from './paintBounds.ts';
import { SPLAT_STRIDE, type PaintStroke } from '../types.ts';

export interface PackedStroke {
  stroke: PaintStroke;
  offset: number;
  count: number;
}

interface PaintReuse {
  entries: PackedStroke[];
  retained: number;
  /** Previous strokes are untouched during a brush gesture. */
  from?: number;
  changed?(first: number, count: number): void;
}

/** Reuse each stroke independently. A tint at the beginning of the list
 * must not rewrite unrelated strokes or change their deterministic seeds. */
export function writePaintSplats(
  target: Float32Array,
  start: number,
  end: number,
  strokes: readonly PaintStroke[],
  activeStroke: PaintStroke | null,
  reuse?: PaintReuse,
  indexBase = 0,
): number {
  const limit = Math.min(end, Math.floor(target.length / SPLAT_STRIDE));
  const from = reuse?.from ?? 0;
  let cursor = start + (from ? reuse!.entries[from].offset : 0);
  const length = strokes.length + (activeStroke ? 1 : 0);
  if (reuse) reuse.entries.length = length;
  const uVec = new Vector3();
  const vVec = new Vector3();
  const nVec = new Vector3();
  const tVec = new Vector3();

  for (let sIdx = from; sIdx < length; sIdx++) {
    const stroke = sIdx < strokes.length ? strokes[sIdx] : activeStroke!;
    const samples = stroke.samples;
    const count = Math.min(samples.length, limit - cursor);
    let begin = 0;
    if (reuse) {
      const previous = reuse.entries[sIdx];
      const offset = cursor - start;
      if (previous?.stroke === stroke && previous.offset === offset) {
        begin = Math.min(count, previous.count, Math.max(0, reuse.retained - offset));
        previous.count = count;
      } else {
        reuse.entries[sIdx] = { stroke, offset, count };
      }
    }
    cursor += begin;
    if (count === begin) continue;
    // Build the pick bounds during packing, before the first material dab.
    paintBounds(stroke);
    const recipe = stroke.recipe;
    const path = stroke.surfaceStrokes?.length ? paintPath(samples) : undefined;
    const waxMetal = stroke.waxMetal ?? 0;
    const hueCycle = stroke.hueCycle ?? 0;
    const effect = stroke.effect ?? 0;
    const effectAmount = stroke.effectAmount ?? 0;

    for (let i = begin; i < count; i++) {
      const pt = samples[i];
      nVec.set(pt.normal[0], pt.normal[1], pt.normal[2]).normalize();
      tVec.set(pt.tangent[0], pt.tangent[1], pt.tangent[2]);
      if (tVec.lengthSq() < 1e-6) tVec.set(1, 0, 0);
      tVec.normalize();

      uVec.copy(tVec);
      vVec.crossVectors(nVec, uVec);
      if (vVec.lengthSq() < 1e-5) {
        uVec.set(0, 1, 0).cross(nVec);
        if (uVec.lengthSq() < 1e-5) uVec.set(1, 0, 0);
        uVec.normalize();
        vVec.crossVectors(nVec, uVec);
      }
      vVec.normalize();
      uVec.crossVectors(vVec, nVec).normalize();

      const seed = ((((sIdx + indexBase) * 7919 + i * 104729) >>> 0) % 10000) / 10000;
      const ruffleAngle = (seed - 0.5) * stroke.ruffle * 2.4;
      const cosR = Math.cos(ruffleAngle);
      const sinR = Math.sin(ruffleAngle);

      const rux = uVec.x * cosR + vVec.x * sinR;
      const ruy = uVec.y * cosR + vVec.y * sinR;
      const ruz = uVec.z * cosR + vVec.z * sinR;

      let rvx = -uVec.x * sinR + vVec.x * cosR;
      let rvy = -uVec.y * sinR + vVec.y * cosR;
      let rvz = -uVec.z * sinR + vVec.z * cosR;

      if (stroke.ruffle > 0.02) {
        const lift = (seed - 0.35) * stroke.ruffle * 0.75;
        rvx += nVec.x * lift;
        rvy += nVec.y * lift;
        rvz += nVec.z * lift;
        const invL = 1 / Math.max(1e-5, Math.hypot(rvx, rvy, rvz));
        rvx *= invL;
        rvy *= invL;
        rvz *= invL;
      }

      const profile = profileAt(stroke.profile, recipe, i);
      const baseR = pt.radius * stroke.looseness * (recipe?.size ? 1 + recipe.size * (2 * grain(i, recipe.seed, 1) - 1) : 1);
      const rx = baseR * stroke.anisotropy;
      const ry = baseR * ribbonHeight(profile);
      const thickness = profile === 0 ? 0.55 : 0.32;

      const baseOffset = cursor * SPLAT_STRIDE;
      target[baseOffset + Field.x] = pt.position[0];
      target[baseOffset + Field.y] = pt.position[1];
      target[baseOffset + Field.z] = pt.position[2];
      target[baseOffset + Field.opacity] = pt.opacity;
      target[baseOffset + Field.ux] = rux * rx;
      target[baseOffset + Field.uy] = ruy * rx;
      target[baseOffset + Field.uz] = ruz * rx;
      target[baseOffset + Field.profile] = profile + (recipe?.impasto ?? 0) * .25;
      target[baseOffset + Field.vx] = rvx * ry;
      target[baseOffset + Field.vy] = rvy * ry;
      target[baseOffset + Field.vz] = rvz * ry;
      target[baseOffset + Field.seed] = seed;
      target[baseOffset + Field.red] = pt.color[0];
      target[baseOffset + Field.green] = pt.color[1];
      target[baseOffset + Field.blue] = pt.color[2];
      target[baseOffset + Field.roughness] = stroke.roughness;
      target[baseOffset + Field.glow] = stroke.glow;
      target[baseOffset + Field.thickness] = thickness;
      target[baseOffset + Field.waxMetal] = waxMetal;
      target[baseOffset + Field.hueCycle] = hueCycle;
      target[baseOffset + Field.effect] = effect;
      target[baseOffset + Field.effectAmount] = effectAmount;

      if (recipe?.value) varyPigment(target, baseOffset, recipe, i);
      if (path) resolveMaterial(target, baseOffset, stroke.id, nVec, stroke.surfaceStrokes!, i, undefined, path, i);
      cursor++;
    }
    reuse?.changed?.(cursor - (count - begin), count - begin);
  }

  return cursor - start;
}
