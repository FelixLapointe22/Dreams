import { BLANK_STUDIO } from '../../src/catalog/scenes/blankStudio.ts';
import { floorSplats } from '../../src/catalog/studioFloor.ts';
import { dot, stroke } from '../../src/catalog/marks.ts';
import { createGadget } from '../../src/logic/logicTypes.ts';
import { SPLAT_STRIDE } from '../../src/splats/layout.ts';

// A generated grid for testing high motion slots independently of shipped scenes.
export function animatedFixture() {
  const { clones: [ground] } = BLANK_STUDIO;
  const count = 1_000_000 - floorSplats().length / SPLAT_STRIDE;
  const size = Math.floor(count / 170);
  function grid(id, n) {
    const paint = stroke(id);
    for (let i = 0; i < n; i++) {
      const x = (i % 80 - 40) * .01, y = Math.floor(i / 80) * .01;
      dot(paint, [x, y, 0], .009, '#ababab', [0, 0, 1], [1, 0, 0]);
    }
    return paint;
  }
  const objects = Array.from({ length: 9 }, (_, i) => ({
    id: 'object-grid-' + i, name: 'Grille ' + i, sculptureDetail: 1, sculptEdits: [], paintStrokes: [grid('draw-' + i, size)],
  }));
  const tiles = Array.from({ length: 170 }, (_, i) => ({
    ...ground, id: 'tile-' + i, blueprintId: objects[i % 9].id,
    position: [(i % 17 - 8) * .94, .3 + (4 - Math.floor(i / 34)) * .82, i % 34 < 17 ? -2.3 : -3.3],
  }));
  const groups = objects.map((o, i) => ({ id: 'row-' + i, name: 'Série ' + i,
    members: tiles.filter(t => t.blueprintId === o.id).map(t => t.id) }));
  const timer = { ...createGadget('timer', [0, 2, 0]), id: 'relay' };
  const movers = tiles.slice(0, 18).map((t, i) => ({
    ...createGadget('mover', t.position, t.id), id: 'move-' + i, degrees: 35, offset: [.2, .5, .1],
  }));
  const lights = Array.from({ length: 5 }, (_, i) => ({
    ...createGadget('light', [i - 2, 3, 0]), id: 'lamp-' + i, shadows: i < 2,
  }));
  const prizes = Array.from({ length: 3 }, (_, i) => ({
    ...createGadget('prize', [i - 1, .5, -1]), id: 'prize-' + i,
  }));
  const logic = { gadgets: [timer, ...movers, ...lights, ...prizes],
    wires: movers.map(m => ({ from: timer.id, output: 'signal', to: m.id, input: 'power', weight: 1 })) };
  return { ...BLANK_STUDIO, id: 'density', name: 'Charge animée', objects, groups, clones: [ground, ...tiles],
    view: { position: [0, 1.75, 7], target: [0, 1.55, 0], far: 160 },
    paintStrokes: [grid('remainder', count % 170)], logic };
}
