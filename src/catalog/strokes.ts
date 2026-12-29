import type { PaintSample, PaintStroke } from '../types.ts';

export function makeWaterfallStream(): PaintStroke {
  const samples: PaintSample[] = [];
  // The stream runs along the bank before its local V axis tips over the lip.
  const steps = 70;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const drop = Math.max(0, (t - 0.48) / 0.52);
    const x = 0.15 + t * 0.56;
    const z = 0.28 + Math.min(1, t / 0.48) * 1.49 + 0.55 * Math.sin(drop * 1.7);
    const y = 0.78 - 0.22 * t - Math.pow(drop, 1.48) * 2.38;
    for (let lane = -3; lane <= 3; lane++) {
      const foam = Math.abs(lane) === 3 || (i + lane * 9) % 13 === 0;
      samples.push({
        position: [x + lane * 0.084 + Math.sin(i * 0.3 + lane) * 0.014, y, z],
        normal: [0, Math.max(0, 1 - drop * 4), Math.min(1, drop * 4)],
        tangent: drop > 0 ? [1, 0, 0] : [0.2, 0, 1],
        radius: 0.116 - drop * 0.036,
        color: foam ? [0.46, 0.95, 1] : [0.012, 0.55 + lane * 0.056, 0.94],
        opacity: 0.94 * (1 - drop ** 6),
      });
    }
  }

  return {
    id: 'preset-waterfall',
    samples,
    profile: 0,
    looseness: 1.15,
    ruffle: 0.15,
    anisotropy: 0.94,
    roughness: 0.12,
    waxMetal: 0.28,
    glow: 0.52,
    effect: 3,
    effectAmount: 0.95,
  };
}

export function makeCampfireFlames(): PaintStroke {
  const samples: PaintSample[] = [];
  for (let i = 0; i < 44; i++) {
    const a = i * 2.39996;
    const r = (i % 7) * 0.055;
    const h = (i / 44) * 0.55;
    samples.push({
      position: [Math.cos(a) * r, 0.62 + h, Math.sin(a) * r],
      normal: [Math.cos(a) * 0.4, 0.9, Math.sin(a) * 0.4],
      tangent: [0, 1, 0],
      radius: 0.13 - h * 0.1,
      color: [0.14, 0.84 - h * 0.68, 1],
      opacity: 0.9,
    });
  }
  return {
    id: 'preset-flames',
    samples,
    profile: 0,
    looseness: 1.2,
    ruffle: 0.35,
    anisotropy: 1.4,
    roughness: 0.4,
    glow: 0.95,
    effect: 4,
    effectAmount: 0.95,
  };
}

export function makeChromaticSpirits(): PaintStroke {
  const samples: PaintSample[] = [];
  for (let i = 0; i < 28; i++) {
    const t = i / 27;
    const a = t * Math.PI * 2;
    samples.push({
      position: [Math.cos(a) * 2.05, 1.55 + Math.sin(a * 3) * 0.28, Math.sin(a) * 2.05],
      normal: [Math.cos(a), 0.3, Math.sin(a)],
      tangent: [-Math.sin(a), 0.2, Math.cos(a)],
      radius: 0.09,
      color: [0.45, 0.92, 0.85],
      opacity: 0.88,
    });
  }
  return {
    id: 'preset-spirits',
    samples,
    profile: 4,
    looseness: 1.15,
    ruffle: 0.25,
    anisotropy: 1.2,
    roughness: 0.2,
    glow: 0.85,
    effect: 2,
    effectAmount: 0.7,
    hueCycle: 0.35,
  };
}
