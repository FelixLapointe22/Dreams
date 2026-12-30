import { Vector2 } from 'three';

type Motion = 'tool' | 'pinch' | 'hold' | { dx: number; dy: number };
const DRAG_THRESHOLD = 5; // CSS pixels, independent of the render scale

/** Only contacts that started on the viewport enter this sequence. Once
 * navigation takes over, no remaining finger can become an editing tap. */
export class TouchSequence {
  private readonly points = new Map<number, Vector2>();
  private origin?: Vector2;
  private suspended = false;
  navigating = false;

  get pair(): [Vector2, Vector2] {
    const [a, b] = this.points.values();
    return [a, b];
  }

  down(id: number, x: number, y: number, camera: boolean): 'tool' | 'orbit' | 'pinch' | 'hold' {
    const p = new Vector2(x, y);
    this.points.set(id, p);
    if (this.suspended || this.points.size > 2) {
      this.suspended = true;
      return 'hold';
    }
    if (this.points.size === 2) {
      this.navigating = true;
      return 'pinch';
    }
    if (!camera) return 'tool';
    this.navigating = true;
    this.origin = p.clone();
    return 'orbit';
  }

  move(id: number, x: number, y: number): Motion {
    const finger = this.points.get(id);
    if (!finger || this.suspended) return 'hold';
    const prev = this.origin ?? finger;
    const dx = x - prev.x, dy = y - prev.y;
    finger.set(x, y);
    if (!this.navigating) return 'tool';
    if (this.points.size === 2) return 'pinch';
    if (this.origin && dx * dx + dy * dy < DRAG_THRESHOLD ** 2) return 'hold';
    this.origin = undefined;
    return { dx, dy };
  }

  up(id: number, cancel: boolean): void {
    if (!this.points.delete(id)) return;
    if (!this.points.size) this.clear();
    else if (cancel) this.suspended = true;
    else if (this.points.size === 1) {
      const [remaining] = this.points.values();
      this.origin = remaining.clone();
    }
  }

  clear(): void {
    this.points.clear();
    this.navigating = this.suspended = false;
    this.origin = undefined;
  }
}
