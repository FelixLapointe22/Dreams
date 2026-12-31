import { Color, Euler, Quaternion, Vector3 } from 'three';
import { createBrushSettings } from '../../editor/editorSettings.ts';
import { SculptPath } from '../../editor/tools/sculptPath.ts';
import { compilePrimitive } from '../../sdf/field.ts';
import { SdfSurface } from '../../sdf/surface.ts';
import type { PaintStroke, Point3, PrimitiveType, ScenePreset, SculptPrimitive } from '../../types.ts';
import { dot, line, randomSequence, stroke, turn, up } from '../marks.ts';
import { scenePrimitive } from '../primitives.ts';

// Compose in a local frame facing the opening camera. Only authored points
// and rotations in world space are saved, just as for a hand-made scene.
const facing = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(7.2, 7.5));
const world = (p: Point3) => new Vector3(...p).applyQuaternion(facing);
const position = (p: Point3) => world(p).add(new Vector3(0, 0, .46)).toArray();
const tilt = (x = 0, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z, 'YXZ'));
function pigment(hex: string): Point3 {
  const { r, g, b } = new Color(hex);
  return [r, g, b];
}
const sides = [-1, 1];
const ribbonId = 'ruban-du-vent';
type Finish = Parameters<typeof scenePrimitive>[6];

function solid(
  id: string, type: PrimitiveType, p: Point3, size: Point3, color: string,
  rotation = tilt(), options: Finish = {},
): SculptPrimitive {
  return scenePrimitive(id, type, 'add', position(p), size, pigment(color), {
    ruffle: .055, blend: .035, quaternion: facing.clone().multiply(rotation).toArray(), ...options,
  });
}

function rockShelf() {
  const random = randomSequence(113);
  const ground = [
    solid('socle', 'sphere', [0, -.86, 0], [3.12, 1.04, 2.18], '#62394f', tilt(), { blend: .18 }),
    solid('assise', 'cylinder', [0, -.37, 0], [3.89, .54, 2.77], '#b04a47', tilt(), { blend: .13 }),
    solid('filon', 'cylinder', [0, -.27, 0], [4.015, .084, 2.867], '#ffb542', tilt(), { waxMetal: .47, blend: .018 }),
    solid('plateau', 'sphere', [0, -.16, -.04], [3.33, .62, 2.38], '#efa35e', tilt(), { blend: .055 }),
  ];
  const dune = (id: string, p: Point3, size: Point3, yaw: number, color: string) =>
    solid(id, 'sphere', p, size, color, tilt(0, yaw, -.06), { blend: .075 });
  ground.push(
    dune('dune-ouest', [-2, .08, -.45], [1.73, .61, 1.26], .32, '#ffbd66'),
    dune('dune-ambre', [-2.51, .04, .74], [1.23, .53, .91], -.05, '#fda944'),
    dune('dune-du-sud', [-.04, -.02, 1.43], [2.18, .4, .94], .05, '#ffd084'),
    dune('banc-de-sable', [2.39, .13, -.42], [1.47, .7, 1.1], -.21, '#ffa155'),
    dune('dune-de-l-est', [2.15, .01, 1.01], [1.52, .56, .8], .18, '#ffc469'),
  );
  for (let i = 0; i < 28; i++) {
    const a = i * turn / 28 + .08 * random(), w = .22 + .36 * random();
    ground.push(solid('roche-' + i, 'sphere',
      [Math.sin(a) * (2.87 + .14 * random()), -.88 - .18 * random(), Math.cos(a) * (1.91 + .14 * random())],
      [w, w * (.84 + .47 * random()), w * .65], ['#9e4947', '#73394e', '#ac5044', '#d46a42'][i % 4],
      tilt(.18, a, .4 - random() * .8), { blend: .1 }));
  }
  const spires = Array.from({ length: 12 }, (_, i) => {
    const a = i * turn / 12 + .05, h = .15 + random() * .35;
    return solid('pendentif-' + i, 'cone', [Math.sin(a) * 2.34, -1.06 - h * .41, Math.cos(a) * 1.49],
      [.12 + .085 * random(), h, .15], i % 3 ? '#764059' : '#ec8b36', tilt(Math.PI, a, .09), { blend: .04 });
  });
  return { ground, spires };
}

function temple(id: string, at: Point3, size: number, yaw: number, stone: string, entrance: boolean) {
  const q = tilt(0, yaw), origin = new Vector3(...at);
  const point = (x: number, y: number, z: number) =>
    new Vector3(x, y, z).multiplyScalar(size).applyQuaternion(q).add(origin).toArray();
  const normal = (p: Point3) => new Vector3(...p).applyQuaternion(q).toArray();
  const parts: SculptPrimitive[] = [];
  function place(name: string, type: PrimitiveType, p: Point3, axes: Point3, color: string, options: Finish = {}) {
    parts.push(solid(id + '-' + name, type, point(...p), new Vector3(...axes).multiplyScalar(size).toArray(),
      color, q, { blend: .013, ruffle: .024, ...options }));
  }
  place('terrasse', 'box', [0, .045, 0], [1.53, .19, 1.53], '#a55445');
  place('corps', 'pyramid', [0, 1.205, 0], [1.43, 1.212, 1.43], stone);
  place('sommet', 'pyramid', [0, 2.053, 0], [.352, .31, .352], '#ffca44', { waxMetal: .55, glow: .29 });
  if (entrance) {
    place('portique', 'box', [0, .655, 1.058], [.462, .551, .31], '#163450');
    place('passage', 'box', [0, .66, 1.286], [.295, .605, .102], '#16233c');
    for (const k of sides) place('pilier' + k, 'box', [k * .335, .6, 1.288], [.086, .575, .106], '#33918c');
    place('linteau', 'box', [0, 1.099, 1.207], [.66, .095, .248], '#ffb73d', { glow: .21 });
    for (let i = 0; i < 6; i++) {
      place('marche' + i, 'box', [0, .152 - i * .042, 1.371 + i * .163],
        [.59 + .044 * i, .087, .145], i % 2 ? '#da8049' : '#ffb95e');
    }
  }
  return { point, normal, parts, size, entrance };
}

const trace = (t: number) => ({
  onSurface: false,
  position: new Vector3(...position([1.6 + 2.06 * Math.sin(t * 3.69), .32 + t * 1.14 + .84 * Math.sin(t * 2.92), .35 - t * 2.28])),
  normal: world([0, 0, 1]),
});

// Use the editor's actual path sampler. A single stroke ID lets the visitor
// pick the complete twisted band when making a reusable object.
function ribbon(): SculptPrimitive[] {
  const band: SculptPrimitive[] = [];
  const brush = createBrushSettings();
  brush.radius = .31;
  Object.assign(brush.form, { scaleX: 1.06, scaleY: .25, scaleZ: .45, followStroke: true, twist: -78 });
  const scale: Point3 = [.31 * 1.06, .31 * .25, .31 * .45];
  const add = (p: { position: Vector3 }, _pressure: number, frame?: Quaternion) => {
    const shape = scenePrimitive('vent-' + band.length, 'box', 'add', p.position.toArray(), scale, pigment('#059ca9'),
      { blend: .12 * (scale[1] / scale[0]), glow: .14, ruffle: .01, roughness: .28, quaternion: frame?.toArray() });
    shape.strokeId = ribbonId;
    band.push(shape);
  };
  const path = new SculptPath(brush, true, trace(0), 1, add);
  for (let i = 1; i <= 110; i++) path.move(trace(i / 110), 1, add);
  path.finish(add);
  return band;
}

const { ground, spires } = rockShelf();
const temples = [
  temple('pyramide', [.44, .275, -.55], 1.04, -.24, '#ffc167', true),
  temple('temple', [-1.49, .43, -.76], .59, .2, '#df7c4b', false),
];
const obelisks = [-1.19, 1.94];
const band = ribbon();
const front: Point3 = [0, .18, 1];
const direction = (n: Point3) => world(n).normalize().toArray();
const tangent = direction([1, 0, 0]);
const mark = (s: PaintStroke, p: Point3, size: number, ink: string, n = front) =>
  dot(s, position(p), size, ink, direction(n), tangent);
const edge = (s: PaintStroke, p: Point3, to: Point3, r: number, ink: string, n = front, end = r) =>
  line(s, position(p), position(to), r, ink, direction(n), end);

function templeDetails(gold: PaintStroke, copper: PaintStroke, jewel: PaintStroke, random: () => number) {
  for (const { point: at, normal, size, entrance } of temples) {
    const half = 1.43 * .82;
    for (const h of [.195, .35, 1.82]) {
      const w = half * (2.235 - h) / 2.06 + .013;
      const vertex = (a: number) => at(Math.SQRT2 * w * Math.sin(a), h, Math.SQRT2 * w * Math.cos(a));
      for (let j = 0; j < 4; j++) {
        const a = j * turn / 4 + Math.PI / 4, b = a + Math.PI / 2;
        edge(gold, vertex(a), vertex(b), .022 * size, '#ffe483', normal([Math.sin((a + b) / 2), .58, Math.cos((a + b) / 2)]));
      }
    }
    for (const x of sides) {
      edge(gold, at(x * 1.185, .18, 1.185), at(0, 2.245, 0), size * .018, '#ffd980', normal([x, .75, 1]));
    }
    if (!entrance) continue;
    for (let row = 0; row < 3; row++) {
      const n = 5 - row * 2;
      for (let j = 0; j < n; j++) mark(gold, at(.083 * (j - (n - 1) * .5), 1.38 + .08 * row, .51 - .043 * row), .022, '#ffe186');
    }
    for (const x of sides) edge(gold, at(x * .253, .203, 1.39), at(x * .253, 1.077, 1.39), .018, '#ffe199');
    for (const a of sides) for (const b of sides) {
      edge(jewel, at(0, .76 + a * .168, 1.404), at(b * .168 * .72, .76, 1.404), .025, '#48f4ec');
    }
    mark(gold, at(0, .76, 1.414), .05, '#ffee6e');
    for (let j = 0; j < 12; j++) {
      const h = .39 + j * .117, w = (2.235 - h) / 2.06 * half;
      const start = Math.max(.02, (1.075 - h) * .71);
      if (w <= start + .14) continue;
      for (const side of sides) {
        const u = start + .06 + random() * (w - start - .14);
        edge(copper, at(side * u, h, w + .014), at(side * Math.min(w - .04, u + .08 + .2 * random()), h, w + .014),
          .011, '#d58245', normal([0, .55, 1]));
      }
    }
  }
  // The sun and its ticks share one plane behind both temples.
  for (let i = 0; i < 250; i++) {
    const a = turn * i / 250;
    const dial = (r: number): Point3 => [.36 + Math.cos(a) * r, 1.39 + Math.sin(a) * r, -1.44];
    mark(gold, dial(1.49), .027, '#ffeb95');
    if (i % 5 === 0) edge(gold, dial(1.54), dial(i % 25 === 0 ? 1.74 : 1.617), .015, i % 25 ? '#ffd36b' : '#fff9b8');
    if (i % 25 === 0) mark(jewel, dial(1.78), .037, '#ffec88');
  }
  for (const x of obelisks) mark(jewel, [x, 1.45, -.08], .058, '#feedac');
}

function palms(flecks: PaintStroke, green: PaintStroke, wood: PaintStroke, random: () => number) {
  const colors = ['#006b60', '#0d9478', '#2f9b6b', '#2bb194', '#026c68', '#3bcb85'];
  for (const [x, y, z, s] of [[-2.41, .48, .64, 1.03], [-1.89, .45, .98, .66], [2.56, .48, .86, .72]]) {
    const at = (u: number, v: number, w: number): Point3 => [x + u * s, y + v * s, z + w * s];
    const trunk = (t: number) => at(-.146 * t * t, 1.43 * t, 0);
    for (let i = 0; i < 14; i++) {
      const t = i / 14;
      edge(wood, trunk(t), trunk(t + 1 / 14), s * (.115 - .035 * t), i % 2 ? '#913b32' : '#693144');
      mark(flecks, trunk(t), s * (.12 - .035 * t), '#df9039', up);
    }
    for (let j = 0; j < 12; j++) {
      const a = j * 2.4, r = .73 + random() * .24, k = j % 3 ? .38 + random() * .23 : .8;
      const color = colors[j % colors.length];
      const leaf = (t: number, side = 0) => at(
        -.146 + Math.cos(a) * r * t + Math.sin(a) * side,
        1.43 + 1.9 * k * t - (k * 1.42 + .19 + (j % 2) * .25) * t * t - Math.abs(side) * .86,
        Math.sin(a) * r * t - Math.cos(a) * side,
      );
      for (let i = 0; i < 16; i++) {
        const t = i / 16;
        edge(green, leaf(t), leaf(t + .063), s * (1 - .6 * t) * .05, color, up);
        const width = .112 * Math.sin(t * Math.PI) ** .67;
        if (i) for (const side of sides) edge(green, leaf(t), leaf(t + .13, side * width), s * .042, color, [.1, .82, .36], s * .015);
      }
    }
    for (let i = 0; i < 5; i++) {
      mark(wood, at(-.146 + .12 * Math.cos(i * 2.5), 1.35, .07 + .11 * Math.sin(i * 2.5)), s * .077, i % 2 ? '#fc9140' : '#bb4b33');
    }
  }
}

// Wrap the inlay around the actual shelf, including its rocky outcrops.
function fringe(
  terrain: SdfSurface, dust: () => number, copper: PaintStroke, gold: PaintStroke, jewel: PaintStroke,
) {
  const inlay = stroke('Frise du vent', { waxMetal: .56, glow: .34, roughness: .32, ruffle: .012 });
  function outward(a: number, y: number, delta = .032): Point3 | undefined {
    const s = Math.sin(a), c = Math.cos(a);
    const hit = terrain.raycast(new Vector3(...position([s * 4.7, y, c * 4.7])), world([-s, 0, -c]), 3.6, .001);
    if (!hit.hit) return;
    const r = 4.7 - hit.distance + delta;
    return [r * s, y, r * c];
  }
  for (let j = 0; j < 24; j++) {
    const alpha = turn * j / 24, ornament = j % 2 === 0;
    const n: Point3 = [Math.sin(alpha), .18, Math.cos(alpha)];
    for (const sign of sides) {
      for (let k = 0; k < 14; k++) {
        const t = k / 14;
        const p = outward(alpha + sign * (.05 + .08 * t), -.56 + .052 * Math.sin(t * 1.55));
        if (p) mark(inlay, p, .012, k % 2 ? '#ec9637' : '#f0b052', n);
      }
      if (ornament) for (const corner of sides) {
        const a = outward(alpha + sign * .039, -.593), b = outward(alpha, -.593 + .122 * corner);
        if (a && b) edge(inlay, a, b, .018, '#ffb947', n);
      }
    }
    const bead = outward(alpha, -.593);
    if (bead) mark(ornament ? jewel : inlay, bead, ornament ? .043 : .025, ornament ? '#81ffe9' : '#e59549', n);
    if (j % 4) continue;
    const anchor = outward(alpha, -.73, .056);
    if (!anchor) continue;
    const [x, , z] = anchor, bottom = -1.17 - .17 * dust();
    const end: Point3 = [x, bottom, z];
    edge(inlay, [x, -.734, z], end, .012, '#d78732', n);
    mark(gold, [x, bottom - .012, z], .031, '#ffc14c', n);
    for (const sign of sides) {
      const side: Point3 = [x + sign * .086 * n[2], bottom - .134, z - sign * .086 * n[0]];
      edge(gold, end, side, .018, '#ffce5e', n);
      edge(gold, side, [x, bottom - .267, z], .019, '#f3ad36', n);
    }
    mark(jewel, [x, bottom - .132, z], .054, '#4afbec', n);
  }
  for (let i = 0; i < 130; i++) {
    const a = turn * dust(), p = outward(a, -.75 - .53 * dust(), .024);
    if (p) mark(copper, p, .01 + .038 * dust(), i % 4 ? '#c56b4c' : '#7c3940', [Math.sin(a), .1, Math.cos(a)]);
  }
  return inlay;
}

function goldThread() {
  const seam = stroke('Fil de soleil', { strokeId: ribbonId, glow: .55, waxMetal: .51, roughness: .22 });
  let previous: Vector3[] | undefined;
  for (const piece of band) {
    const q = new Quaternion(...piece.quaternion), p = new Vector3(...piece.position);
    const anchors = sides.map(sign => p.clone().add(new Vector3(sign * .77 * piece.scale[0], 0, 0).applyQuaternion(q)));
    if (previous) for (let i = 0; i < 2; i++) {
      const n = new Vector3(sides[i], 0, 0).applyQuaternion(q);
      const a = previous[i].clone().addScaledVector(n, .048);
      const b = anchors[i].clone().addScaledVector(n, .048);
      line(seam, a.toArray(), b.toArray(), .015, i ? '#9efce3' : '#ffdd6a', n.toArray());
    }
    previous = anchors;
  }
  return seam;
}

function paint(): PaintStroke[] {
  const random = randomSequence(3069790925), dust = randomSequence(681);
  const terrain = new SdfSurface(ground.map(compilePrimitive));
  const height = (x: number, z: number) =>
    terrain.raycast(new Vector3(...position([x, 3, z])), new Vector3(0, -1, 0), 5, .001).point.y;
  const flecks = stroke('Sable clair', { looseness: 1.04, glow: .11 });
  const gold = stroke('Or du sanctuaire', { waxMetal: .73, glow: .68, roughness: .3 });
  const copper = stroke('Cuivre', { waxMetal: .45, roughness: .5 });
  const green = stroke('Palmes', { effect: 1, effectAmount: .17, ruffle: .12, profile: 1 });
  const jewel = stroke('Eau céleste', { glow: .92, roughness: .15 });
  const motes = stroke('Poussière des vents', { strokeId: ribbonId, effect: 1, effectAmount: .26, glow: 1.1 });
  const lake = stroke('Oasis', { ruffle: .036, glow: .32, roughness: .23, anisotropy: .72 });
  const pond = (a: number, r: number) => [
    -1.12 + Math.cos(a) * .88 * r - .15 * Math.sin(a * 2) * r * r, 1.47 + .476 * Math.sin(a) * r,
  ];
  for (let i = 0; i < 2100; i++) {
    const r = Math.sqrt(dust()), [x, z] = pond(i * 2.39996, r);
    const y = height(x, z) + .053 + .011 * dust();
    const ink = r > .95 ? '#9af5d6' : r > .82 ? '#2adaae' : dust() > .7 ? '#138e9f' : '#16b6ab';
    mark(lake, [x, y, z], .054, ink, [0, 1, .1]);
    if (i % 39 === 0) edge(jewel, [x - .034, y + .02, z], [x + .067, y + .015, z], .012, '#9afbd9', up);
  }
  for (let i = 0; i < 130; i++) {
    const [x, z] = pond(turn * i / 130, 1.035 + .055 * dust());
    mark(flecks, [x, height(x, z) + .055, z], .013 + .026 * dust(), i % 3 ? '#ffdc93' : '#b15a35', up);
  }
  for (let i = 0; i < 240; i++) {
    const a = turn * i / 240 + .005 * dust(), r = .86 + dust() * .1;
    const x = 3 * Math.cos(a) * r, z = 2.38 * Math.sin(a) * r, y = height(x, z);
    if (y > .025) mark(flecks, [x, y + .024, z], .009 + .019 * dust(), i % 2 ? '#ffe093' : '#cb673b', up);
  }
  templeDetails(gold, copper, jewel, random);
  palms(flecks, green, copper, random);
  for (let i = 0; i < 64; i++) {
    const p = trace(random()).position.add(new Vector3(random() - .5, random() - .5, random() - .5).multiplyScalar(.85));
    dot(motes, p.toArray(), .009 + .022 * random(), i % 2 ? '#fdf0ad' : '#75fbff');
  }
  for (const x of [-2.85, -1.71, -.89, -.34, 1.23, 2.26, 2.83]) {
    const z = 1.23 + .5 * (1 - Math.abs(x) / 3), y = height(x, z) + .024;
    for (let i = 0; i < 12; i++) {
      const a = random() * turn, h = .1 + random() * .17, d = .08 + .13 * random();
      edge(green, [x, y - .08, z], [x + d * Math.cos(a), y + h, z + d * Math.sin(a)],
        .048, i % 2 ? '#2f9975' : '#177d76', [.1, .7, .4], .012);
    }
    for (let j = 0; j < 4; j++) {
      mark(jewel, [x + random() * .34 - .17, y + .17 + random() * .07, z + .1 * random()],
        .024 + random() * .022, j % 2 ? '#ffb52f' : '#ff5e42');
    }
  }
  const inlay = fringe(terrain, dust, copper, gold, jewel);
  for (const [cx, cz] of [[.96, 1.86], [1.65, 1.35], [-2, 1.35], [-2.7, .69], [-.41, 2.08], [2.56, 1.21], [.48, 1.88]]) {
    for (let k = 0; k < 18; k++) {
      const a = dust() * turn, r = dust() * .28;
      const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r, y = height(x, z);
      if (y > .1) mark(flecks, [x, y + .029, z], .01 + .04 * dust() ** 2, k % 4 ? '#ffd590' : '#b97149', up);
    }
  }
  for (let k = 0; k < 9; k++) {
    const a = turn * (k / 9 + .013), [x, z] = pond(a, 1.14 + .1 * dust());
    const y = height(x, z);
    for (let j = 0; j < 4; j++) {
      const u = turn * j / 4 + a;
      edge(green, [x, y + .018, z], [x + .087 * Math.sin(u), y + .097 + .1 * dust(), z + .098 * Math.cos(u)],
        .035, j % 2 ? '#317859' : '#77cd69', front, .01);
    }
    mark(jewel, [x, y + .167, z], .029, k % 2 ? '#ffac3b' : '#ff643f');
  }
  for (let i = 0; i < 26; i++) {
    const a = (i + 2) / 30 * Math.PI + .1 * dust();
    const x = 3 * Math.cos(a), z = 2.17 * Math.sin(a);
    if (x >= -1.92 && x <= 1.73) continue;
    const y = height(x, z);
    if (y < 0) continue;
    for (let j = 0; j < 10; j++) {
      const u = turn * j / 10;
      const n: Point3 = [Math.sin(u), .44, Math.cos(u)];
      edge(green, [x, y, z], [x + n[0] * .153, y + .1 + .063 * dust(), z + n[2] * .153],
        .04, j % 2 ? '#237968' : '#3aab79', n, .015);
    }
    mark(flecks, [x, y + .184, z], .027, '#ffec7e');
  }
  return [flecks, gold, copper, green, jewel, motes, lake, inlay, goldThread()];
}

export const WIND_SANCTUARY: ScenePreset = {
  id: 'sanctuaire-des-vents',
  name: 'Sanctuaire des vents',
  description: 'Essayez une dune ou une pyramide dans Modeler. Dans Objets, sélectionnez le ruban turquoise pour en faire un modèle.',
  sculptureDetail: 1,
  spawnPoint: position([-.64, .54, 1.4]),
  atmosphere: {
    theme: 'daylight', sunAzimuth: 2, sunElevation: 42,
    sunIntensity: 1.04, fogDensity: .09, windStrength: .44,
  },
  sculptEdits: [
    ...ground, ...spires, ...temples.flatMap(t => t.parts),
    ...obelisks.map((x, i) => solid('aiguille-' + i, 'cone', [x, .85, -.08], [.224, .62, .224], '#1ba997', tilt(), { blend: .017 })),
    ...band,
  ],
  // Don't keep 32,000 extra paint samples alive while editing other scenes.
  get paintStrokes() { return paint(); },
  clones: [],
};
