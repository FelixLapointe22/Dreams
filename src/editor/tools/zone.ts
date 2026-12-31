import { MathUtils, Ray, Vector3 } from 'three';
import type { Point3, PaintStroke, PlacedCloneInstance, BrushSettings } from '../../types.ts';
import type { SurfaceStroke } from '../../quality.ts';
import type { SceneProject } from '../sceneProject.ts';
import { paintPath } from '../../splats/surfaceMaterial.ts';
import { paintBounds } from '../../splats/paintBounds.ts';
import { poseAt, ribbonData } from '../../splats/paintPose.ts';
import { SPLAT_STRIDE } from '../../splats/layout.ts';
import { rotationQuaternion } from '../instanceRotation.ts';
import { localScale } from '../instanceScale.ts';
import { effectiveRadius, symmetryTransforms, type BrushPoint } from './brushGeometry.ts';

export interface ZoneHit {
  clone?: PlacedCloneInstance;
  paint?: number;
  segment?: number;
  label: string;
  blocked?: boolean;
}

export function pickRibbon(ray: Ray, strokes: readonly PaintStroke[], limit: number, time = 0, wind = 0) {
  const a = new Vector3(), b = new Vector3(), q = new Vector3(), point = new Vector3();
  let result: { paint: number; segment: number; position: Vector3; normal: Vector3 } | undefined;
  let score = Infinity;
  for (const [paint, stroke] of strokes.entries()) {
    if (!stroke.samples.length || !stroke.effect && !stroke.recipe && !stroke.surfaceStrokes?.length &&
      stroke.anisotropy <= 1.5 && stroke.looseness <= 1 && !ray.intersectsBox(paintBounds(stroke))) continue;
    const data=ribbonData(stroke,paint);
    let widthB=poseAt(data,0,time,wind,b);
    for (let i = 0; i < stroke.samples.length; i++) {
      const sample=stroke.samples[i], next=stroke.samples[i+1] ?? sample;
      a.copy(b);
      const widthA=widthB;
      if (i+1<stroke.samples.length) widthB=poseAt(data,i+1,time,wind,b);
      if (!widthA && !widthB) continue;
      const d2 = ray.distanceSqToSegment(a,b,q,point);
      const fraction = a.distanceTo(point)/Math.max(1e-9,a.distanceTo(b));
      const width = MathUtils.lerp(widthA,widthB,fraction);
      if (d2 > width * width) continue;
      const depth = q.distanceTo(ray.origin);
      if (depth > limit || depth < .01 || depth + .025 * Math.sqrt(d2) >= score) continue;
      score = depth + .025 * Math.sqrt(d2);
      const t = fraction;
      result = { paint, segment: Math.min(stroke.samples.length - 1, i + t), position: point.clone(),
        normal: new Vector3(...(t<.5 ? sample : next).normal).normalize() };
    }
  }
  return result;
}

export function zoneValues(brush: BrushSettings, color: Point3): SurfaceStroke['values'] {
  const { applyTint, applyFinish, applyStyle } = brush.coatChannels;
  const z = brush.zone;
  if (z.comb) return { comb: { alignment: z.alignment, spread: z.spread } };
  return {
    ...(applyTint ? { color } : {}),
    ...(applyFinish && z.roughness ? { roughness: brush.roughness } : {}),
    ...(applyFinish && z.glow ? { glow: brush.glow } : {}),
    ...(applyFinish && z.waxMetal ? { waxMetal: brush.waxMetal } : {}),
    ...(applyStyle ? { profile: brush.profile, recipe: { ...brush.recipe } } : {}),
  };
}

export class ZoneGesture {
  private readonly project: SceneProject;
  private readonly brush: BrushSettings;
  private readonly mark: SurfaceStroke;
  private hit?: ZoneHit;
  private last?: Vector3;
  private start?: readonly SurfaceStroke[];
  private original?: PaintStroke;
  private lastArc?: number;
  private readonly unique = new Map<string, boolean>();

  constructor(project: SceneProject, color: Point3) {
    this.project = project;
    this.brush = structuredClone(project.brush);
    const { erase, hardness } = this.brush.zone;
    this.mark = { id: MathUtils.generateUUID(), action: erase ? 'erase' : 'apply', hardness,
      values: zoneValues(this.brush, color), samples: [] };
  }

  break() { this.last = undefined; }

  move(point: BrushPoint, pressure: number) {
    const { sdf, assembly, guides, paintStrokes } = this.project;
    const { zone: z } = this.brush;
    const hit = point.zoneHit ?? (point.onSurface && !point.onClone ? { label: 'Sculpture' } : undefined);
    if (!hit || hit.blocked || this.hit && (hit.clone !== this.hit.clone || hit.paint !== this.hit.paint)) {
      this.break();
      return false;
    }
    const { clone, paint } = hit;
    const model = clone && assembly.object(clone.blueprintId);
    if (clone && !model || paint !== undefined && z.mask !== 'all' || !Object.keys(this.mark.values).length) return false;
    const size = clone ? localScale(clone) : new Vector3(1,1,1);
    const inv = clone ? rotationQuaternion(clone).invert() : undefined;
    if (!this.hit) {
      this.hit = hit;
      this.original = paint === undefined ? undefined : paintStrokes[paint];
      this.start = clone ? clone.surfaceStrokes ?? [] : this.original ? this.original.surfaceStrokes ?? [] : sdf.surfaceStrokes;
      if (clone) this.mark.metric = size.toArray();
      if (z.mask !== 'all') {
        const up = new Vector3(0,1,0);
        if (inv) up.applyQuaternion(inv);
        this.mark.mask = { mode: z.mask, width: z.width, sensitivity: z.sensitivity, slope: z.slope,
          invert: z.invert, up: up.toArray() };
      }
    }
    const radius = effectiveRadius('coat', this.project.brush.radius, pressure);
    if (this.last && this.last.distanceTo(point.position) < radius * .14) return false;
    // A stroke can run back beside itself. A screen-space crossing must
    // not send a continuous gesture metres down the other arm of the ribbon.
    if (this.original && hit.segment !== undefined) {
      const path = paintPath(this.original.samples);
      const a = Math.floor(hit.segment), b = Math.ceil(hit.segment);
      const arc = MathUtils.lerp(path[a], path[b], hit.segment - a);
      const step = this.last?.distanceTo(point.position) ?? 0;
      if (this.lastArc !== undefined && Math.abs(arc - this.lastArc) > Math.max(radius, 3 * step)) return false;
      this.lastArc = arc;
    }
    let direction: Vector3 | undefined;
    if (z.comb && !z.erase) {
      if (!z.alignment) return false;
      if (!this.last) { this.last = point.position.clone(); return false; }
      direction = point.position.clone().sub(this.last).projectOnPlane(point.normal);
      if (direction.lengthSq() < 1e-9) return false;
      direction.normalize();
    }
    const previous = this.mark.samples.length;
    const positions = symmetryTransforms(guides, point.position);
    const normals = symmetryTransforms(guides, point.normal);
    const directions = direction && symmetryTransforms(guides, direction);
    for (const [i, copy] of positions.entries()) {
      if (paint !== undefined && i) break;
      const pos = copy.position, n = normals[i].position, dir = directions?.[i].position;
      if (inv && clone) {
        pos.sub(new Vector3(...clone.position)).applyQuaternion(inv).divide(size);
        n.applyQuaternion(inv).multiply(size).normalize();
        dir?.applyQuaternion(inv).divide(size).normalize();
      }
      const surface = model?.sdf ?? sdf;
      if (i && Math.abs(surface.evaluateDistance(pos.x,pos.y,pos.z)) > .006) continue;
      if (this.original && hit.segment!==undefined) {
        const samples=this.original.samples;
        const a=Math.floor(hit.segment), b=Math.ceil(hit.segment);
        pos.fromArray(samples[a].position).lerp(new Vector3(...samples[b].position),hit.segment-a);
      }
      const anchor = this.original?.id ?? surface.anchorAt(pos);
      if (!anchor) continue;
      if (!this.original) {
        // Old files can contain coincident primitive IDs. Never author an
        // ambiguous reference that would prevent reopening such a scene.
        if (!this.unique.has(anchor)) this.unique.set(anchor, surface.hasUniqueAnchor(anchor));
        if (!this.unique.get(anchor)) continue;
      }
      this.mark.samples.push({ anchor, position: pos.toArray(), normal: n.toArray(), radius, strength: z.strength,
        ...(dir ? { direction: dir.toArray() } : {}), ...(hit.segment !== undefined ? { segment: hit.segment } : {}) });
    }
    this.last = point.position.clone();
    if (this.mark.samples.length === previous) return false;
    const next = [...this.start!, { ...this.mark, samples: this.mark.samples.slice() }];
    if (clone && model) {
      if (!assembly.markChangesClone(clone, next)) return false;
      clone.surfaceStrokes = next;
      return true;
    }
    if (paint !== undefined && this.original) {
      const stroke = this.original;
      if (z.erase && !this.start?.length) return false;
      const candidate={ ...stroke,surfaceStrokes:next };
      const old=ribbonData(paintStrokes[paint],paint), proposed=ribbonData(candidate,paint);
      if (old.every((v,i)=>v===proposed[i] || !old[i-i%SPLAT_STRIDE+3])) return false;
      paintStrokes[paint] = candidate;
      return true;
    }
    return sdf.setSurfaceStrokes(next);
  }
}
