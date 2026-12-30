import { Quaternion, Vector3 } from 'three';
import { scenePrimitive } from '../src/catalog/primitives.ts';

// Two linked six-board spans. The right one starts one metre downhill and
// one metre back from its socket. Only the pivots lie on the .5 m lattice.
const angle = -.26;
const tilt = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), angle);
export const onRamp = (x, height, z) => new Vector3(x, height, z).applyQuaternion(tilt);
export const normal = onRamp(0, 1, 0);

export function bridgeScene() {
  const plank = {
    name: 'Traverse', id: 'object-plank', sculptureDetail: 1.1, paintStrokes: [],
    sculptEdits: [
      scenePrimitive('oak', 'box', 'add', [0, .08, 0], [.28, .098, .95], [.47, .17, .061], { blend: 0 }),
      ...[-1, 1].map(i => scenePrimitive('peg' + i, 'cylinder', 'add', [0, .16, .59 * i],
        [.045, .016, .045], [.10, .065, .05], { blend: 0 })),
    ],
  };
  const clones = [];
  const groups = ['Amont', 'Aval'].map((name, group) => {
    const members = [];
    for (let i = 0; i < 6; i++) {
      const id = 'board-' + group + '-' + i;
      members.push(id);
      clones.push({
        id, blueprintId: plank.id, rotationY: 0, rotationZ: angle, scale: 1,
        position: onRamp((group ? 2.5 : -1.5) + (i - 2.5) * .5, .07 * Math.sin(i * Math.PI / 5), -group).toArray(),
        tintHex: group ? '#fca955' : '#a63916', tintAmount: .18 + (i % 3) * .075,
      });
    }
    return { id: 'group-' + group, name, members };
  });
  return {
    id: 'two-bridges', name: 'Les deux passerelles', description: '', sculptureDetail: .55,
    spawnPoint: onRamp(-3.5, .1, 0).toArray(), objects: [plank], clones, groups, paintStrokes: [],
    sculptEdits: [
      scenePrimitive('slope', 'box', 'add', onRamp(0, -.82, 0).toArray(), [6.3, 1, 3.7],
        [.075, .29, .133], { quaternion: tilt.toArray(), blend: 0 }),
    ],
    logic: {
      gadgets: [
        { id: 'clock', kind: 'timer', position: [2, 3, -2], combine: 'overwrite', mode: 'pingpong', seconds: 4 },
        { id: 'motor', kind: 'mover', position: [3, 1, -1], combine: 'overwrite', cloneId: 'board-1-5',
          offset: [0, .6, 0], degrees: 0, continuous: false },
      ],
      wires: [{ from: 'clock', output: 'signal', to: 'motor', input: 'power', weight: 1 }],
    },
  };
}
