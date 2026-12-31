import { scenePrimitive } from '../../src/catalog/primitives.ts';
import { line, stroke, up } from '../../src/catalog/marks.ts';

// Fixed hit targets shared by pointer, collision, logic and import regression tests.
// Keep coordinates independent of bundled scenes and their thumbnails.
const guide = stroke('repere');
line(guide, [.3, .52, 1], [.91, .52, 1], .028, '#ffd200', up);

const marks = ['boughs', 'foliage', 'blossoms', 'petals'].map((id, i) => {
  const mark = stroke(id);
  line(mark, [-1.62, .9 + i * .19, 1], [-1.36, 1.54 + i * .19, 1.1], .022, '#ffd08f');
  return mark;
});

const terrain = [
  scenePrimitive('test-rock', 'sphere', 'add', [0, -0.62, 0], [2.63, 1.13, 2.63], [0.046, 0.056, 0.16]),
  scenePrimitive('test-soil', 'cylinder', 'add', [0, -0.15, 0], [2.97, 0.48, 2.97], [0.115, 0.09, 0.22]),
  scenePrimitive('test-lawn', 'cylinder', 'add', [0, 0.21, 0], [3.06, 0.32, 3.06], [0.048, 0.38, 0.205],
    { blend: 0.10, roughness: 0.96 }),
];

export const workbench = {
  id: 'plateau-test', version: 4,
  name: 'Plateau de test',
  description: '',
  sculptureDetail: 1,
  spawnPoint: [1.36, 0.55, 1.6],
  atmosphere: {
    theme: 'daylight', sunAzimuth: 115, sunElevation: 46,
    sunIntensity: 1.05, fogDensity: 0.2, windStrength: 0.75,
  },
  sculptEdits: [
    ...terrain,
    scenePrimitive('test-trunk', 'capsule', 'add', [-1.62, 0.85, 0.75], [0.31, 0.93, 0.31], [0.14, 0.033, 0.067]),
    scenePrimitive('test-canopy', 'sphere', 'add', [-1.6, 2.05, 0.79], [0.8, 0.6, 0.73], [0.68, 0.042, 0.158],
      { profile: 4, effect: 1, effectAmount: 0.38, ruffle: 0.28 }),
    scenePrimitive('test-leaves', 'sphere', 'add', [-1.94, 1.78, 1.15], [0.67, 0.38, 0.62], [0.96, 0.128, 0.19],
      { profile: 4, effect: 1, effectAmount: 0.45 }),
  ],
  paintStrokes: [guide, ...marks],
  clones: [
    { id: 'gate', blueprintId: 'stone-pillar', decorated: true, position: [-1.25, 0.47, -1.48], rotationY: -0.7,
      scale: 1.05, tintHex: '#24305b', tintAmount: 0.74 },
    { id: 'arch', blueprintId: 'ancient-arch', decorated: true, position: [-1.25, -0.52, -1.48], rotationY: -0.7,
      scale: 1.52, tintHex: '#4c4168', tintAmount: 0.34 },
    { id: 'exit', blueprintId: 'floating-pad', decorated: true, position: [-2.14, 0.24, -2.52], rotationY: 0,
      scale: 1.6, tintHex: '#f7cf69', tintAmount: 0.22 },
    { id: 'lift', blueprintId: 'floating-pad', decorated: true, position: [2.7, 0.42, -1.6], rotationY: 0,
      scale: 1.3, tintHex: '#52bba8', tintAmount: 0.25, tag: 'ascenseur' },
    { id: 'lookout', blueprintId: 'floating-pad', decorated: true, position: [2.2, 1.65, -3.15], rotationY: 0,
      scale: 1.25, tintHex: '#efc278', tintAmount: 0.18 },
    { id: 'light', blueprintId: 'crystal-lantern', decorated: true, position: [2.2, 1.86, -3.15], rotationY: 0,
      scale: 0.92, tintHex: '#44dee8', tintAmount: 0.2 },
    { id: 'fern', blueprintId: 'wind-bush', position: [1.35, 0.44, -0.88], rotationY: 0,
      scale: 0.75, tintHex: '#009784', tintAmount: 0.64 },
    { id: 'stone', blueprintId: 'moss-boulder', position: [-0.85, 0.43, 1.52], rotationY: 0,
      scale: 0.76, tintHex: '#345886', tintAmount: 0.72 },
  ],
  logic: {
    gadgets: [
      { id: 'clock', kind: 'timer', position: [2.25, 3.14, -1.9], combine: 'overwrite', mode: 'pingpong', seconds: 4 },
      { id: 'motor', kind: 'mover', position: [3.15, 1.7, -1], combine: 'overwrite', cloneId: 'lift',
        offset: [0, 1.12, 0], degrees: 90, continuous: false },
      { id: 'sensor', kind: 'trigger', position: [0.35, 0.93, 0.35], combine: 'overwrite',
        shape: 'sphere', radii: [0.5, 0.5, 0.5], falloff: 0.44, tag: '' },
      { id: 'chimes', kind: 'sound', position: [-1.1, 2.9, 0.76], combine: 'overwrite',
        preset: 'chime', degree: 1, scale: 'pentatonic', volume: 0.48 },
      { id: 'checkpoint', kind: 'checkpoint', position: [-0.24, 0.92, 0.2], combine: 'overwrite', radius: 0.58 },
      { id: 'prize-a', kind: 'prize', position: [1.04, 0.94, 0.77], combine: 'overwrite', radius: 0.55 },
      { id: 'prize-b', kind: 'prize', position: [-0.47, 0.94, -1.12], combine: 'overwrite', radius: 0.6 },
      { id: 'open', kind: 'keyframe', position: [-1.25, 2.95, -1.48], combine: 'overwrite', cloneId: 'gate',
        pose: { position: [-1.25, -1.35, -1.48] }, sky: { theme: 'dawn', sunIntensity: 1.45 },
        ease: true, keepChanges: true },
    ],
    wires: [
      { from: 'clock', output: 'signal', to: 'motor', input: 'power', weight: 1 },
      { from: 'sensor', output: 'signal', to: 'chimes', input: 'power', weight: 1 },
      { from: 'prize-b', output: 'all', to: 'open', input: 'power', weight: 1 },
    ],
  },
};

// A single modelled gesture and its two painted edges.
const strokeId = 'ruban-du-vent';
export const ribbon = {
  ...workbench, name: 'Ruban', clones: [], logic: { gadgets: [], wires: [] },
  sculptEdits: Array.from({ length: 101 }, (_, i) => ({
    ...scenePrimitive('dab-' + i, 'sphere', 'add', [(i - 50) / 30, .18 * Math.sin((i - 50) / 11), 0],
      [.13, .3, .17], [.81, .32, .08], { blend: .02 }), strokeId,
  })),
  paintStrokes: [-1, 1].map(side => {
    const edge = stroke('edge-' + side, { strokeId });
    const point = t => [t / 30, .18 * Math.sin(t / 11) + side * .24, .115];
    for (let t = -50; t < 50; t++) line(edge, point(t), point(t + 1), .023, '#ffe1a0', [0, 0, 1]);
    return edge;
  }),
};
