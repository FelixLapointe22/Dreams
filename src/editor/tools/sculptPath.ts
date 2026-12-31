import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import type { BrushSettings } from '../../types.ts';
import { sculptRadius, type BrushPoint } from './brushGeometry.ts';

const up = new Vector3(0, 1, 0);
const forward = new Vector3(0, 0, 1);
type Deposit = (point: BrushPoint, pressure: number, frame?: Quaternion) => void;

/** Resample shaped tips by world arc length. The leftover distance carries
 * across browser events. A transport frame avoids a flip when a ribbon
 * climbs a wall or turns back on itself. Local +Z runs along the path. */
export class SculptPath {
  private readonly brush: BrushSettings;
  private readonly snap: boolean;
  private readonly last = { position: new Vector3(), normal: new Vector3(), onSurface: false };
  private readonly sample = { position: new Vector3(), normal: new Vector3(), onSurface: false };
  private readonly tangent = new Vector3();
  private readonly frame = new Quaternion();
  private readonly roll = new Quaternion();
  private oriented = false;
  private gap = false;
  private pressure: number;
  private length = 0;
  private next = 0;
  private deposited = -1;
  private manual = 0;

  constructor(brush: BrushSettings, snap: boolean, point: BrushPoint, pressure: number, put: Deposit) {
    this.brush = brush;
    this.snap = snap;
    this.pressure = pressure;
    this.remember(point, pressure);
    // A ribbon needs the first tangent. Until movement, show the regular
    // stamp and use that same orientation if this ends up being a tap.
    if (!brush.form.followStroke) this.place(point, pressure, put);
  }

  get orientation(): Quaternion | undefined {
    if (!this.oriented) return;
    const radians = MathUtils.degToRad(this.manual + this.length * this.brush.form.twist);
    return this.roll.setFromAxisAngle(forward, radians).premultiply(this.frame);
  }

  turn(degrees: number): number {
    this.manual += degrees;
    return this.manual;
  }

  break(put: Deposit): void {
    // Preserve a fragment shorter than the spacing, even a tap at an edge.
    // Further samples in the empty space must not produce additional dabs.
    this.finish(put);
    this.gap = true;
    this.oriented = false;
    this.next = this.length;
  }

  private remember(point: BrushPoint, pressure: number): void {
    this.last.position.copy(point.position);
    this.last.normal.copy(point.normal);
    this.last.onSurface = point.onSurface;
    this.pressure = pressure;
  }

  private orient(direction: Vector3): void {
    if (this.oriented) {
      this.frame.premultiply(new Quaternion().setFromUnitVectors(this.tangent, direction)).normalize();
    } else {
      const normal = this.snap ? this.last.normal : up;
      const x = new Vector3().crossVectors(normal, direction);
      if (x.lengthSq() < 1e-8) this.frame.setFromUnitVectors(forward, direction);
      else {
        x.normalize();
        const y = new Vector3().crossVectors(direction, x);
        this.frame.setFromRotationMatrix(new Matrix4().makeBasis(x, y, direction));
      }
      this.oriented = true;
    }
    this.tangent.copy(direction);
  }

  private place(point: BrushPoint, pressure: number, put: Deposit): void {
    put(point, pressure, this.orientation);
    const { radius, form } = this.brush;
    const width = sculptRadius(this.brush, pressure, point.onSurface) * Math.min(form.scaleX, form.scaleY, form.scaleZ);
    const angular = form.followStroke && form.twist ? 9 / Math.abs(form.twist) : Infinity;
    this.deposited = this.length;
    this.next = this.length + Math.min(width * .7, Math.max(.06, radius * .34), angular);
  }

  /** A still ribbon may be waiting for its first tangent or its endpoint.
   * In that case the next deposit, not an earlier one, owns this pressure. */
  press(pressure: number): boolean {
    if (this.gap) return false;
    this.pressure = Math.max(this.pressure, pressure);
    return this.length - this.deposited <= 1e-7;
  }

  move(point: BrushPoint, pressure: number, put: Deposit): void {
    if (this.gap) {
      this.gap = false;
      this.remember(point, pressure);
      this.deposited = -1;
      if (!this.brush.form.followStroke) this.place(point, pressure, put);
      return;
    }
    const { last, sample } = this;
    const distance = last.position.distanceTo(point.position);
    if (distance < 1e-8) return;
    if (this.brush.form.followStroke) this.orient(point.position.clone().sub(last.position).normalize());
    const start = this.length, end = start + distance;
    while (this.next <= end + 1e-9) {
      this.length = Math.min(end, this.next);
      const t = (this.length - start) / distance;
      sample.position.lerpVectors(last.position, point.position, t);
      sample.onSurface = t < .5 ? last.onSurface : point.onSurface;
      sample.normal.lerpVectors(last.normal, point.normal, t).normalize();
      if (!sample.normal.lengthSq()) sample.normal.copy(point.normal);
      this.place(sample, MathUtils.lerp(this.pressure, pressure, t), put);
    }
    this.length = end;
    this.remember(point, pressure);
  }

  finish(put: Deposit): void {
    if (!this.gap && this.length - this.deposited > 1e-7) this.place(this.last, this.pressure, put);
  }
}
