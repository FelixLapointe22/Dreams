import { dot, randomSequence, stroke, turn, up } from '../marks.ts';
import { STUDIO_FLOOR } from '../studioFloor.ts';
import { piece, right, shape, type PyramidBuilder } from './kit.ts';
import { ruins } from './ruins.ts';

const sand = '#f3ac60';
export const dune = piece('dune', 'Crête de sable', .44, [
  shape('Versant', 'sphere', [-.17, 0, 0], [1.704, .439, 1.04], sand,
    { rotate: [0, 0, .113], roughness: 1, blend: .25 }),
  shape('Revers', 'sphere', [.741, -.013, .21], [.785, .353, .88], '#f4a051',
    { rotate: [0, .124, -.22], roughness: 1, blend: .147 }),
]);

export const mesa = piece('mesa', 'Plateau de grès', .46, [
  shape('Éperon', 'box', [0, .15, 0], [.893, .544, .594], '#ae5c4c'),
  shape('Couche', 'box', [.03, .723, -.01], [.902, .127, .607], '#f08948'),
  shape('Plateau', 'box', [-.046, .976, -.02], [.778, .175, .521], '#cf6440'),
  shape('Contrefort', 'box', [-.813, .158, .235], [.524, .402, .501], '#e97f4b'),
]);

// The floor takes 2,048 splats whatever its diameter. Keep the wind marks
// in small, separate patches so they can be picked up and reused elsewhere.
export function ripples() {
  const strokes = stroke('Rides du sable', { anisotropy: 2.36, roughness: 1 });
  const rng = randomSequence(491);
  for (let i = 0; i < 12; i++) {
    const offset = rng() * 2 - 1, half = .4 + rng() * 1.35;
    for (let j = -12; j <= 12; j++) {
      const x = offset + j / 12 * half;
      const z = (i - 6) * .163 + .108 * Math.sin(1.7 * x + i * .19) + x * .157;
      const r = .048 - .026 * Math.abs(j / 12);
      dot(strokes, [x, .009, z], r, '#bc6337', up, right, .43);
      dot(strokes, [x, .011, z + r], r, '#ffdf94', up, right, .74);
    }
  }
  return piece('ripples', 'Rides du sable', 1, [], [strokes]);
}

export function gravel() {
  const grains = stroke('Éclats de grès', { profile: 1, ruffle: .2 });
  const rng = randomSequence(4596);
  for (let i = 0; i < 283; i++) {
    const x = rng() * 3.6 - 1.8, z = (rng() - .5) * 1.68 + Math.sin(2.4 * x) * .17;
    const r = .01 + .04 * rng() ** 4;
    dot(grains, [x, r * .35, z], r, i % 3 === 0 ? '#ffdd8d' : '#bf663f', up, right);
  }
  return piece('grains', 'Éclats de grès', 1, [], [grains]);
}

export const rocks = piece('rocks', 'Rochers érodés', .62, [
  shape('Grès', 'box', [0, .067, 0], [.58, .37, .42], '#c96c40', { rotate: [.213, .157, .167] }),
  shape('Écaille', 'sphere', [.41, .039, .227], [.34, .254, .421], '#ed9c52'),
  shape('Galet', 'sphere', [-.574, 0, -.238], [.32, .225, .38], '#e68948'),
  shape('Fragment', 'box', [-.56, .04, .43], [.18, .148, .13], '#8d493a', { rotate: [0, -1, .17] }),
]);

export function desert(b: PyramidBuilder) {
  const ground = b.place(STUDIO_FLOOR, 'sable', [0, 0, 0], 2.5, {
    scaleX: 2, scaleZ: 2, tintHex: sand, tintAmount: 1, castShadow: false, tag: 'Sable',
  });
  const rng = randomSequence(624);
  const horizon: string[] = [], ridges: string[] = [], valley: string[] = [], outcrops: string[] = [];
  for (let i = 0; i < 16; i++) {
    const a = i * turn / 16, r = 57 + rng() * 8;
    const x = r * Math.sin(a), z = r * Math.cos(a);
    if (i % 3 !== 1) horizon.push(b.place(mesa, 'falaise-' + i, [x, -.3, z], 2.76, {
      scaleX: 1 + rng() * 2.4, scaleY: 1.41 + rng() * 1.8, scaleZ: 2.01, rotationY: -a + rng() * .4,
      tintHex: '#b55247', tintAmount: .16 + .45 * rng(), castShadow: false,
    }));
    const d = 47 + rng() * 7;
    ridges.push(b.place(dune, 'dune-' + i, [d * Math.sin(a), -.26, d * Math.cos(a)], 2.73, {
      scaleX: 2.83 + rng() * .56, scaleY: 1.6 + rng() * 1.78, scaleZ: 2.58, rotationY: -a + rng() * .46,
      tintHex: '#d97b43', tintAmount: rng() * .67,
    }));
  }

  for (const [j, [x, z, yaw, width, height]] of [
    [-16, 15.68, .25, 2.62, 1.32], [-22, 19, -.13, 3.16, 2.01],
    [18, 13.91, -.17, 2.52, 1.33], [26, 18, -.49, 2.79, 1.87],
    [-26, 31, 1.17, 2.62, 2.2], [18, 35, -.08, 3.04, 1.22],
    [-23, -4, 1.35, 2.83, 2], [24, -3, -1, 2.51, 2.46],
    [-12, -24, .27, 2.67, 2.2], [12, -24, .74, 2.77, 2.5],
    [-11, 32, -.14, 1.71, .52], [12, 29, .25, 1.86, .74],
    [-12.8, 11, -.95, 1.44, .57], [11.7, 11, 1.49, 1.54, .62],
  ].entries()) {
    valley.push(b.place(dune, 'versant-' + j, [x, -.21, z], 2.52, {
      scaleX: width, scaleY: height, scaleZ: 1.37, rotationY: yaw, tintHex: '#ffdc8c', tintAmount: .15 + rng() * .23,
    }));
  }
  const waves = ripples(), flecks = gravel(), patterns: string[] = [];
  for (const s of [-1, 1]) {
    const flank = s < 0 ? 'ouest' : 'est';
    const grooves: string[] = [], scattered: string[] = [], boulders: string[] = [];
    for (let i = 0; i < 9; i++) {
      const x = s * (3.4 + 2.1 * rng()), z = 16.5 + 2.59 * i;
      grooves.push(b.place(waves, 'rides-' + s + '-' + i, [x, 0, z], .8 + .83 * rng(), { rotationY: -.5 + .85 * rng(), castShadow: false }));
      scattered.push(b.place(flecks, 'eclats-' + s + '-' + i, [s * (1.99 + rng() * 3.64), 0, z + .44], 1.41,
          { rotationY: rng() * turn, castShadow: false }));
    }
    for (let i = 0; i < 14; i++) {
      const x = s * (i < 8 ? 4.78 + 3.1 * rng() : 11.87 + 11 * rng());
      const z = i < 8 ? 14.45 + 2.64 * i : 30 - 46 * rng();
      boulders.push(b.place(rocks, 'roches-' + s + '-' + i, [x, 0, z], .46 + 1.58 * rng(), { rotationY: rng() * turn }));
    }
    patterns.push(b.group('rides-' + flank, 'Rides de sable · ' + flank, ...grooves),
      b.group('eclats-' + flank, 'Éclats de grès · ' + flank, ...scattered));
    outcrops.push(b.group('roches-' + flank, 'Rochers · ' + flank, ...boulders));
  }
  b.group('desert', 'Désert', ground,
    b.group('dunes', 'Dunes', b.group('erg', 'Grandes dunes', ...ridges), b.group('vallon', 'Abords du temple', ...valley)),
    b.group('falaises', 'Falaises de grès', ...horizon), b.group('roches', 'Rochers', ...outcrops),
    b.group('vent', 'Sable balayé par le vent', ...patterns), ruins(b));
}
