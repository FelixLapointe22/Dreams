import { FOREST } from '../../src/catalog/scenes/forest.ts';

/** More scenery around the original playable area, sharing the same models.
 * Only the central forest owns the gameplay, lights and checkpoints. */
export function forestFixture(nineZones) {
  if (!nineZones) return FOREST;
  // The moon sits 22 m beyond the centre. Keep the neighbouring halo
  // outside the follow camera's path behind the starting arch.
  const offsets = [[0, 0], [0, -44], [-28, -44], [28, -44], [-28, 0], [28, 0], [-28, 44], [0, 44], [28, 44]];
  const clones = offsets.flatMap(([dx, dz], zone) => FOREST.clones.map(c => zone === 0 ? c : {
    ...c, id: 'extra' + zone + '-' + c.id, position: [c.position[0] + dx, c.position[1], c.position[2] + dz],
  }));
  return { ...FOREST, id: 'forest-grid', clones };
}
