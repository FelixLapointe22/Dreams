// Painted landscape and the six sculpted solids of the test workbench.
// No instances. Smooth rows follow the horizon; each stroke owns its samples.
import { workbench } from './workbench.mjs';
import { BLANK_STUDIO } from '../../src/catalog/scenes/blankStudio.ts';
import { stroke, dot } from '../../src/catalog/marks.ts';

export function directLayers() {
  const paintStrokes = [], normal = [0, 0, 1], tangent = [1, 0, 0];
  for (let row = 0; row < 672; row++) {
    const line = stroke('vallon-' + row);
    const v = row / 672;
    for (let i = 0; i < 1024; i++) {
      const x = (i - 511.5) * .016, wave = Math.sin(.73 * x + v * 6);
      const y = -3.4 + 11 * v + .48 * wave;
      const z = -11.5 + .75 * Math.sin(.4 * x - v * 10);
      const tint = v < .31 ? '#0b665c' : v < .55 ? '#318065' : v < .7 ? '#d99759' : v < .89 ? '#73a4b1' : '#345d86';
      dot(line, [x, y, z], .016, tint, normal, tangent);
    }
    paintStrokes.push(line);
  }
  return {
    ...BLANK_STUDIO, id: 'calques', sculptureDetail: 1.55, clones: [], sculptEdits: workbench.sculptEdits, paintStrokes,
    view: { fov: 46, position: [0, 3.3, 6.2], target: [0, .65, 0] },
  };
}
