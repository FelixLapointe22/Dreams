import type { Point3, SculptPrimitive, SplatMaterial } from '../types.ts';

type Options = Partial<SplatMaterial & Pick<SculptPrimitive, 'blend' | 'quaternion'>>;
type Defaults = Pick<SculptPrimitive, 'blend' | 'ruffle' | 'roughness'>;

function withDefaults(defaults: Defaults) {
  return function primitive(
    id: string, type: SculptPrimitive['type'], op: SculptPrimitive['op'],
    position: Point3, scale: Point3, color: Point3, options: Options = {},
  ): SculptPrimitive {
    return {
      id, type, op, position,
      quaternion: options.quaternion ?? [0, 0, 0, 1],
      scale, blend: options.blend ?? defaults.blend, color,
      profile: options.profile ?? 0,
      ...(options.recipe ? { recipe: options.recipe } : {}),
      looseness: options.looseness ?? 1,
      ruffle: options.ruffle ?? defaults.ruffle,
      roughness: options.roughness ?? defaults.roughness,
      waxMetal: options.waxMetal ?? 0,
      glow: options.glow ?? 0,
      effect: options.effect ?? 0,
      effectAmount: options.effectAmount ?? 0,
      hueCycle: options.hueCycle ?? 0,
    };
  };
}

// Catalog elements and scene sculptures have distinct authored surface defaults.
export const scenePrimitive = withDefaults({ blend: 0.25, ruffle: 0.08, roughness: 0.68 });
export const elementPrimitive = withDefaults({ blend: 0.14, ruffle: 0.10, roughness: 0.62 });
