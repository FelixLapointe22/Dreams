import { MathUtils, Quaternion, Vector2, Vector3 } from 'three';
import type { PlacedCloneInstance, ScaleField } from '../../types.ts';
import { readRotation, rotationQuaternion } from '../instanceRotation.ts';

export type TransformKind = 'rotate' | 'scale';
export const MIN_SCALE = .2;
export const MAX_SCALE = 3.5;

export function angleDegrees(radians: number, signed = false): number {
  const tenths = MathUtils.euclideanModulo(Math.round(MathUtils.radToDeg(radians) * 10), 3600);
  return signed && (tenths > 1800 || tenths === 1800 && radians < 0) ? (tenths - 3600) / 10 : tenths / 10;
}

export function parseTransform(text: string, kind: TransformKind, signed = false): number | undefined {
  const value = text.trim().replace(',', '.').replace(kind === 'scale' ? /\s*[x×]$/i : /\s*°$/, '');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) return;
  const raw = Number(value);
  if (!Number.isFinite(raw)) return;
  if (kind === 'scale') {
    if (raw < MIN_SCALE || raw > MAX_SCALE) return;
    return Math.round(raw * 100) / 100;
  }
  return angleDegrees(MathUtils.degToRad(raw % 360), signed);
}

/** The scale handle measures total displacement. Free rotation rolls a
 * virtual ball along the screen path in the camera frame at pointerdown.
 * Keep an unrounded quaternion throughout, including when Shift is held. */
export class CloneTransform<T extends Pick<PlacedCloneInstance, ScaleField | 'rotationX' | 'rotationY' | 'rotationZ'> = PlacedCloneInstance> {
  readonly kind: TransformKind;
  readonly scaleField: ScaleField;
  readonly original: T;
  private readonly range: readonly [number, number];
  readonly pivot: Vector2;
  readonly start: Vector2;
  readonly grip: Vector2;
  readonly cursor = new Vector2();
  readonly preview: T;
  private readonly direction: Vector2;
  moved = false;
  private readonly camera: Quaternion;
  private readonly initial: Quaternion;
  private readonly orientation: Quaternion;
  private readonly axis = new Vector3();
  private readonly delta = new Quaternion();
  private readonly last: Vector2;

  constructor(kind: TransformKind, original: T, pivot: Vector2, grip: Vector2, x: number, y: number,
    camera = new Quaternion(), scaleField: ScaleField = 'scale', range: readonly [number, number] = [MIN_SCALE, MAX_SCALE]) {
    this.range = range;
    this.kind = kind;
    this.scaleField = scaleField;
    this.original = original;
    this.preview = { ...original };
    this.pivot = pivot.clone();
    this.start = new Vector2(x, y);
    this.grip = grip.clone();
    this.cursor.copy(grip);
    this.direction = grip.clone().sub(pivot);
    this.last = this.start.clone();
    this.camera = camera.clone();
    this.initial = rotationQuaternion(original);
    this.orientation = this.initial.clone();
  }

  update(x: number, y: number, snap: boolean): void {
    const dx = x - this.start.x, dy = y - this.start.y;
    const distance = Math.hypot(dx, dy);
    if (!this.moved && distance < 5) return;
    this.moved = true;
    const { kind, cursor, original, preview, direction } = this;
    cursor.set(this.grip.x + dx, this.grip.y + dy);
    if (kind === 'scale') {
      const length = Math.max(1, direction.length());
      const delta = (dx * direction.x + dy * direction.y) / length;
      const factor = snap ? 10 : 100;
      const initial = original[this.scaleField] ?? 1;
      const size = initial * (1 + delta / Math.max(64, length));
      preview[this.scaleField] = Math.abs(delta) < 1 ? initial :
        MathUtils.clamp(Math.round(size * factor) / factor, ...this.range);
    } else {
      const sx = x - this.last.x, sy = y - this.last.y;
      this.last.set(x, y);
      const length = Math.hypot(sx, sy);
      if (length) {
        const radius = MathUtils.clamp(direction.length(), 76, 156);
        this.axis.set(sy / length, sx / length, 0).applyQuaternion(this.camera);
        this.delta.setFromAxisAngle(this.axis, length / radius);
        this.orientation.premultiply(this.delta).normalize();
      }
      readRotation(this.orientation, preview, snap);
    }
  }

  get changed(): boolean {
    if (!this.moved) return false;
    if (this.kind === 'scale') return (this.original[this.scaleField] ?? 1) !== (this.preview[this.scaleField] ?? 1);
    return Math.abs(this.initial.dot(rotationQuaternion(this.preview))) < 1 - 1e-12;
  }
}
