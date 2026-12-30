import { Color } from 'three';
import type { PaintStroke, Point3 } from '../types.ts';

export const turn = Math.PI * 2;
export const up: Point3 = [0, 1, 0];
const front: Point3 = [0.62, 0.46, 0.7];
const right: Point3 = [0.76, 0, -0.65];

// Independent seeds keep strokes and their undo history stable across reloads.
export function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function stroke(id: string, options: Partial<Omit<PaintStroke, 'samples' | 'id'>> = {}): PaintStroke {
  return { id, samples: [], profile: 0, roughness: 0.88, ruffle: 0, anisotropy: 1, looseness: 1, glow: 0, ...options };
}

const pigments = new Map<string, Color>();

export function dot(
  target: PaintStroke, position: Point3, radius: number, tint: string,
  normal: Point3 = front, tangent: Point3 = right, opacity = 1,
): void {
  let color = pigments.get(tint);
  if (!color) pigments.set(tint, color = new Color(tint));
  target.samples.push({ position, normal, tangent, radius, color: [color.r, color.g, color.b], opacity });
}

export function offset([x, y, z]: Point3, dx: number, dy: number, dz: number): Point3 {
  return [x + dx, y + dy, z + dz];
}

export function polar(center: Point3, radius: number, angle: number, lift = 0): Point3 {
  return offset(center, Math.cos(angle) * radius, lift, Math.sin(angle) * radius);
}

/** Map a local drawing plane to a vertical feature with its own heading. */
export function upright(origin: Point3, yaw: number) {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const normal: Point3 = [s, 0, c];
  const tangent: Point3 = [c, 0, -s];
  const point = (u: number, v: number, depth = 0) =>
    offset(origin, u * c + depth * s, v, -u * s + depth * c);
  return { point, normal, tangent };
}

/** A tapered line of overlapping dabs that can still be tinted and animated. */
export function line(
  target: PaintStroke, from: Point3, to: Point3, size: number, tint: string,
  normal?: Point3, end = size,
): void {
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) / Math.min(size, end)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    dot(target, offset(from, t * dx, t * dy, t * dz), size + t * (end - size), tint, normal);
  }
}

export function ring(
  target: PaintStroke, center: Point3, radius: number, width: number, tint: string, count: number,
): void {
  for (let i = 0; i < count; i++) dot(target, polar(center, radius, turn * i / count), width, tint, up);
}
