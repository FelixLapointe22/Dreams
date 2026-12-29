import { Color } from 'three';
import type { BrushSettings } from '../../types.ts';

export class ColorMixer {
  private readonly brush: BrushSettings;
  angle = 0;

  constructor(brush: BrushSettings) {
    this.brush = brush;
  }

  advance(dt: number): void {
    this.angle = (this.angle + dt * 1.85) % (Math.PI * 2);
  }

  public colorAt(angleRad: number): Color {
    const list = this.brush.mixerColors;
    if (!this.brush.mixerSpin || list.length < 2) {
      return new Color(this.brush.colorHex);
    }
    const norm = (((angleRad / (Math.PI * 2)) % 1) + 1) % 1;
    const scaled = norm * list.length;
    const i0 = Math.floor(scaled) % list.length;
    const i1 = (i0 + 1) % list.length;
    const frac = scaled - Math.floor(scaled);
    return new Color(list[i0]).lerp(new Color(list[i1]), frac);
  }

  sample(): [number, number, number] {
    if (this.brush.mixerSpin && this.brush.mixerColors.length >= 2) {
      this.angle = (this.angle + 0.14) % (Math.PI * 2);
    }
    const base = this.colorAt(this.angle);
    if (this.brush.colorJitter <= 0.001) {
      return [base.r, base.g, base.b];
    }
    const hsl = { h: 0, s: 0, l: 0 };
    base.getHSL(hsl);
    const j = this.brush.colorJitter;
    hsl.h = (hsl.h + (Math.random() - 0.5) * j * 0.25 + 1) % 1;
    hsl.s = Math.max(0, Math.min(1, hsl.s + (Math.random() - 0.5) * j * 0.3));
    hsl.l = Math.max(0.05, Math.min(0.95, hsl.l + (Math.random() - 0.5) * j * 0.28));
    base.setHSL(hsl.h, hsl.s, hsl.l);
    return [base.r, base.g, base.b];
  }
}
