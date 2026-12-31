import type { ObjectSource, PaintStroke, SculptPrimitive } from '../../types.ts';
export { SceneBuilder as PyramidBuilder, shape, front, right } from '../sceneBuilder.ts';

export const gold = '#ffba39', lapis = '#142c54', turquoise = '#22c5ba', coral = '#e5552b';
export const gilt = { roughness: .31, waxMetal: .46, glow: .13 };
export const enamel = { roughness: .32, waxMetal: -.18 };

export function piece(id: string, name: string, sculptureDetail: number, sculptEdits: SculptPrimitive[],
  paintStrokes: PaintStroke[] = []): ObjectSource {
  return { id: `object-sun-${id}`, name, sculptureDetail, sculptEdits, paintStrokes };
}
