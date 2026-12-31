import type { LogicGadget, LogicGraph, LightGadget } from '../../logic/logicTypes.ts';
import type { CloneGroup, PlacedCloneInstance, Point3, ScenePreset } from '../../types.ts';
import { dot, line, polar, randomSequence, ring, stroke, turn, up } from '../marks.ts';
import { solid, tidalPieces } from '../tidalPieces.ts';

const dial: Point3 = [0, 2.37, -1.71];
const yard: Point3 = [0, .19, 0];
const tilt: [number, number, number, number] = [Math.SQRT1_2, 0, 0, Math.SQRT1_2];
const terrain = [
  solid('quille', 'sphere', [0, -.86, 0], [3.72, .96, 3.72], '#1d2d4e', { blend: .1 }),
  solid('soubassement', 'cylinder', [0, -.62, 0], [3.68, .45, 3.68], '#244260'),
  solid('corniche', 'cylinder', [0, -.095, 0], [3.77, .085, 3.77], '#ad6634', { waxMetal: .5 }),
  solid('terrasse', 'cylinder', [0, .073, 0], [3.71, .107, 3.71], '#3b838f', { roughness: .23 }),
  solid('miroir', 'cylinder', [0, .198, 0], [2.76, .032, 2.76], '#1d566d', { roughness: .15, waxMetal: .36 }),
  solid('marche', 'cylinder', [0, .246, -1.47], [2.1, .115, 1.37], '#285370'),
  solid('marche-haute', 'cylinder', [0, .37, -1.47], [1.87, .12, 1.22], '#396887'),
  solid('heures', 'cylinder', [0, dial[1], -1.94], [2.058, .18, 2.058], '#1e3355', { quaternion: tilt }),
  solid('moyeu', 'sphere', [0, dial[1], -1.6], [.354, .354, .291], '#cf8633', { waxMetal: .69 }),
  solid('opale', 'sphere', [0, dial[1], -1.345], [.174, .174, .096], '#5cf8ee', { glow: 1.15 }),
];

const clones: PlacedCloneInstance[] = [];
const groups: CloneGroup[] = [];
const logic: LogicGraph = { gadgets: [], wires: [] };
function place(part: string, id: string, position: Point3, scale = 1, rotationY = 0, rotationZ = 0) {
  clones.push({ id, blueprintId: `object-tide-${part}`, position, scale, rotationY,
    ...(rotationZ ? { rotationZ } : {}), tintHex: '#ffffff', tintAmount: 0,
    ...(['cascade', 'lamp', 'hand'].includes(part) ? { castShadow: false } : {}) });
  return id;
}
function group(id: string, name: string, members: string[]) { groups.push({ id, name, members }); }

const wire = (from: string, to: string, output: 'signal' | 'all' = 'signal') =>
  logic.wires.push({ from, to, input: 'power', weight: 1, output });
function gadget(g: LogicGadget) { logic.gadgets.push(g); }
const base = (id: string, position: Point3) => ({ id, position, combine: 'overwrite' as const });
function lamp(id: string, position: Point3, color: string, intensity: number, range: number, extra: Partial<LightGadget>) {
  gadget({ ...base(id, position), kind: 'light', enabled: true, color, intensity, range,
    type: 'point', yaw: 0, pitch: -90, angle: 76, softness: .45, shadows: false, pattern: 'plain', invert: false, ...extra });
}

// Repeated architecture shares an editable source. No baked scan, off-camera
// ballast or duplicate points are needed to reach the benchmark.
group('quai', 'Quai de cuivre', Array.from({ length: 32 }, (_, i) => {
  const a = turn * i / 32;
  return place('pier', 'quai-' + i, polar([0, .155, 0], 3.69, a), 1, a - turn / 4);
}));
group('roue', 'Les douze heures', Array.from({ length: 12 }, (_, i) =>
  place('hour', 'heure-' + i, dial, 1, 0, i * turn / 12)));
for (const s of [-1, 1]) {
  const side = s === 1 ? 'est' : 'ouest';
  const towers: string[] = [], spans: string[] = [];
  for (const [i, [x, z, size, height]] of [
    [2.49, -2.15, 1.16, .13], [3.23, -.86, .98, .13], [3.29, .72, .66, .13],
    [2.76, 1.87, .51, .14], [1.83, 2.91, .45, .146], [1.24, -3.08, .94, .1],
  ].entries()) {
    towers.push(place('tower', side + '-tour-' + i, [s * x, height, z], size, i * .26));
  }
  for (let i = 0; i < 8; i++) {
    const a = -1.21 + i * .256;
    spans.push(place('arcade', side + '-arcade-' + i, [s * 3.58 * Math.cos(a), .17, 3.58 * Math.sin(a)],
      .73, s * (a - turn / 4)));
  }
  group(side, 'Belvédères ' + side, towers);
  group('galerie-' + side, 'Galerie ' + side, spans);
}

const drapes: string[] = [];
for (const i of [1, 4, 7, 9, 12, 15, 20, 24, 28]) {
  const a = i * turn / 32;
  drapes.push(place('cascade', 'eau-' + i, polar([0, .17, 0], 4.01, a), i % 4 ? .89 : 1.07, a - turn / 4));
}
group('chutes', 'Chutes des marées', drapes);
group('mosaique', 'Pavement de malachite', Array.from({ length: 24 }, (_, i) =>
  place('tile', 'pavage-' + i, [0, .24, 0], 1, i * turn / 24)));
const beds: string[] = [];
for (let i = 0; i < 48; i++) {
  const a = turn * (i + .49) / 48, r = i % 2 ? 2.92 : 3.57;
  beds.push(place('garden', 'corail-' + i, polar(yard, r, a), .65 + .27 * Math.sin(17 * a) ** 2, 5 * a));
}
group('coraux', 'Couronne de corail', beds);

gadget({ ...base('flux', [-.83, 2.43, -.9]), kind: 'timer', mode: 'pingpong', seconds: 7 });
gadget({ ...base('reflux', [.83, 2.43, -.9]), kind: 'timer', mode: 'pingpong', seconds: 11 });
for (const [id, size, start, end, dz, timer] of [
  ['minutes', 1, -.57, 1.93, .22, 'flux'], ['heures', .71, 1.02, -1.14, .28, 'reflux'],
] as const) {
  place('hand', id, [0, dial[1], dial[2] + dz], size, 0, start);
  const key = 'pose-' + id;
  gadget({ ...base(key, [start, 3.28, -1]), kind: 'keyframe', cloneId: id,
    pose: { rotationZ: end }, ease: false, sky: {}, keepChanges: false });
  wire(timer, key);
}
for (let i = 0; i < 16; i++) {
  const a = turn * i / 16;
  const height = 1.23 + .19 * Math.cos(3 * a);
  const p = polar([0, height, 0], 4.44 + .22 * Math.cos(4 * a), a);
  const id = place('lamp', 'lampion-' + i, p, .77 + .19 * Math.sin(5 * a), a);
  gadget({ ...base('vol-' + i, [p[0], p[1] + .37, p[2]]), kind: 'mover', cloneId: id,
    offset: [0, .41 + .25 * Math.sin(5 * a), 0], degrees: i % 2 ? 83 : -74, continuous: false });
  wire(i % 2 ? 'flux' : 'reflux', 'vol-' + i);
}

lamp('ambre', [-2.51, 4.03, 2.19], '#ffad54', 3.83, 8.2,
  { type: 'spot', yaw: 15, pitch: -55, angle: 84, shadows: true });
lamp('lune', [2.63, 3.93, 1.39], '#70ddff', 4.08, 7.7,
  { type: 'spot', yaw: -17, pitch: -52, shadows: true, pattern: 'window' });
lamp('aube', [-1.64, 1.15, -.86], '#ff6950', 2.96, 4.12, { invert: true });
lamp('crepuscule', [1.64, 1.15, -.86], '#7753ff', 3.38, 4.1, {});
wire('flux', 'aube');
wire('flux', 'crepuscule');
lamp('coeur', [0, 2.36, -.91], '#5bfff6', 3.95, 4.5, {});
for (const [index, position] of ([[1.52, .67, 1.07], [-1.52, .67, 1.07], [0, .95, -.85]] as Point3[]).entries()) {
  gadget({ ...base('orbe-' + index, position), kind: 'prize', radius: .58 });
}
wire('orbe-0', 'coeur', 'all');

function inlays() {
  const metal = stroke('Rosace', { roughness: .27, waxMetal: .58, glow: .15 });
  const light = stroke('Marqueterie de nacre', { glow: .46, roughness: .26 });
  const salt = stroke('Reflets du bassin', { roughness: .22, glow: .28, effect: 5, effectAmount: .15 });
  const rand = randomSequence(41), center: Point3 = [0, .269, 0];
  for (const r of [.53, .61, 1.89, 2.15, 2.39, 2.55, 2.73]) {
    ring(r === 2.55 ? light : metal, center, r, .022, r === 2.55 ? '#9dfbea' : '#ffc36f', Math.ceil(r * turn / .02));
  }
  for (let i = 0; i < 24; i++) {
    const a = turn * i / 24, p = (r: number, u = 0) => polar(center, r, a + u);
    line(metal, p(1.91), p(2.13, .12), .019, '#eeaf55', up);
    line(metal, p(2.13, .12), p(1.91, .26), .019, '#eeaf55', up);
    dot(light, p(2.25), .044, '#a0fcf4', up);
    if (i % 2) continue;
    for (const side of [-1, 1]) {
      for (let j = 0; j < 84; j++) {
        const t = j / 84;
        dot(light, p(.6 + t * 1.28, .157 * side * Math.sin(t * Math.PI)), .017, '#5fd2cb', up);
      }
      line(metal, p(.6), p(1.16, side * .079), .026, '#db9c47', up, .016);
      line(metal, p(1.16, side * .079), p(1.71), .016, '#db9c47', up, .024);
    }
  }
  for (let j = 0; j < 1600; j++) {
    const a = turn * rand(), r = .66 + 2.07 * rand();
    dot(salt, polar([0, .259, 0], r, a), .006 + .012 * rand(), j % 4 ? '#409da9' : '#69d2bf', up);
  }
  // A sunburst on the upper step and two brass nosings. Sample the
  // elliptical disc at equal area so the centre is as dense as the rim.
  const dais = stroke('Soleil de la tribune', { roughness: .33, waxMetal: .29 });
  for (let i = 0; i < 10_000; i++) {
    const t = Math.sqrt((i + .5) / 10_000), a = i * 2.399963229728653;
    const r = Math.sin(a * 16), w = Math.cos(a * 8);
    const ink = t < .19 ? '#d7a558' : Math.abs(t - .78 - w * .072) < .022 ? '#efbc70' :
      t > .92 ? '#157885' : t < .38 + .34 * r * r ? '#148890' : '#193d60';
    dot(dais, [1.826 * t * Math.cos(a), .51, -1.47 + 1.193 * t * Math.sin(a)], .032, ink, up);
  }
  for (let i = 0; i < 600; i++) {
    const a = i * turn / 600, x = Math.cos(a), z = Math.sin(a);
    const n: Point3 = [x, .24, 1.53 * z];
    dot(metal, [2.109 * x, .329, -1.47 + 1.39 * z], .029, '#c87631', n);
    dot(metal, [1.895 * x, .451, -1.47 + 1.239 * z], .025, '#fdb861', n);
    dot(metal, [1.81 * x, .525, -1.47 + 1.182 * z], .024, '#ffc271', up);
    dot(light, [1.711 * x, .528, -1.47 + 1.118 * z], .013, '#6fecd6', up);
    const crest = .29 + .028 * Math.cos(36 * a);
    dot(light, [2.12 * x, crest, -1.47 + 1.394 * z], .015, '#46b6a8', n);
    dot(metal, [1.904 * x, crest + .117, -1.47 + 1.249 * z], .016, '#ab6d41', n);
    dot(metal, [3.993 * x, .147, 3.993 * z], .038, '#c77c3d', n);
  }
  const halo = stroke('Trajectoires', { glow: .66, roughness: .29 });
  for (let i = 0; i < 1200; i++) {
    const a = -.17 + i * (Math.PI + .34) / 1199, x = Math.cos(a), y = Math.sin(a);
    const r = 2.57 + .21 * Math.sin(8 * a);
    dot(halo, [2.45 * x, dial[1] + 2.45 * y, -2.04], .012, '#ffc986', [0, 0, 1]);
    dot(halo, [r * x * 1.235, dial[1] + r * y, -2.22], i % 75 ? .011 : .064, '#69ccce', [0, 0, 1]);
  }
  const dust = stroke('Embruns', { glow: 1.2, effect: 4, effectAmount: .69 });
  for (let i = 0; i < 708; i++) {
    const p = polar([0, -.65 + 3.49 * rand(), 0], 3.9 + rand() * 1.22, turn * rand());
    dot(dust, p, .006 + rand() ** 4 * .021, i % 3 ? '#59dfdd' : '#ffdb8d');
  }
  return [metal, light, salt, dais, halo, dust];
}

export const TIDAL_CLOCK: ScenePreset = {
  id: 'horloge-des-marees',
  name: 'L’Horloge des marées · 1 M',
  description: 'Test de charge · 1 million de points. Lancez Jouer pour animer le cadran et les lampions. Les trois orbes allument le cœur.',
  sculptureDetail: 1,
  view: { position: [2.23, 5.24, 13.87], target: [0, .215, 0], far: 160 },
  spawnPoint: [0, .4, 2.21],
  atmosphere: {
    theme: 'biolum', sunAzimuth: 28, sunElevation: 44, sunIntensity: .81,
    ambient: .78, fogDensity: .053, windStrength: .82,
  },
  get objects() { return tidalPieces(); },
  get paintStrokes() { return inlays(); },
  sculptEdits: terrain, clones, groups, logic,
};
