import { dot, line, polar, randomSequence, ring, stroke, turn, up } from '../marks.ts';
import { brazier } from './fire.ts';
import { ankh, oval, path, wings } from './inlay.ts';
import { coral, enamel, front, gilt, gold, lapis, piece, right, shape, turquoise, type PyramidBuilder } from './kit.ts';
import { sarcophagus } from './sarcophagus.ts';

const glaze = { ...enamel, glow: .21 };
const slab = piece('chamber-stone', 'Dalle de basalte', .81, [
  shape('Basalte', 'box', [0, 0, 0], [1, .121, 1], '#382639'),
]);

function vault() {
  const stars = stroke('Étoiles du plafond', { glow: .72 });
  for (let i = -6; i <= 6; i++) for (let j = -5; j <= 5; j++) {
    const x = i * .21, z = j * .246;
    for (let k = 0; k < 5; k++) {
      const a = k * turn / 5;
      line(stars, [x, -.167, z], polar([x, -.167, z], .053, a), .012, gold, [0, -1, 0], .007);
    }
  }
  return piece('vault', 'Plafond étoilé', .64, [
    shape('Ciel', 'box', [0, 0, 0], [1.54, .13, 1.51], lapis),
  ], [stars]);
}

const panel = piece('wall', 'Mur à frise', .61, [
  shape('Paroi', 'box', [0, 0, 0], [1, 1, .146], '#6e4143'),
  shape('Frise', 'box', [0, .74, .136], [1, .18, .055], lapis),
  ...[-.684, .56, .914].map((y, i) => shape('Filet ' + i, 'box', [0, y, .163], [1, .036, .048], gold, gilt)),
  shape('Plinthe', 'box', [0, -.847, .12], [1, .132, .086], lapis),
], [wings(.735, .24, .819)]);

function scarab() {
  const wings = stroke('Plumes', { ...gilt, glow: .36 });
  const shell = stroke('Scarabée', { ...enamel, glow: .44 });
  for (const side of [-1, 1]) {
    const curve = (t: number) => .068 - .162 * Math.sin(Math.PI * t) + .258 * t;
    const pos = (t: number): [number, number, number] => [side * (.24 + .825 * t), curve(t), 0];
    for (let j = 0; j < 16; j++) {
      const t = j / 15;
      const [x, y] = pos(t);
      line(wings, [x, y, 0], [x + side * (.017 + .121 * t), y - .256 - .21 * Math.sin(Math.PI * t), 0],
        .029, [turquoise, '#2e79ac', gold, lapis][j % 4], front, .018);
      line(wings, [x, y + .076, 0], [x, y + .082, 0], .038, coral, front);
      if (j > 0) line(wings, pos((j - 1) / 15), pos(t), .027, gold, front);
    }
    path(shell, .022, gold, .021, .09 * side, .031, .206 * side, .246, .133 * side, .361);
    path(shell, .022, gold, .021, .113 * side, -.162, .229 * side, -.292, .196 * side, -.399);
    dot(shell, [side * .073, -.102, .032], .111, turquoise, front, right);
  }
  oval(shell, [0, -.105, .04], .179, .207, .026, gold);
  path(shell, .057, lapis, .016, 0, -.297, 0, .087);
  dot(shell, [0, .099, .057], .073, gold, front, right);
  dot(shell, [0, .341, .069], .121, coral, front, right);
  oval(shell, [0, .341, .074], .129, .129, .021, gold);
  return piece('scarab', 'Scarabée ailé', 1, [], [wings, shell]);
}

function enclosure(b: PyramidBuilder) {
  const floor: string[] = [], walls: string[] = [], murals: string[] = [];
  const motif = scarab();
  for (const s of [-1, 1]) {
    for (const n of [-1, 1]) {
      const z = -2.31 + n * 2.47;
      floor.push(b.place(slab, 'sol-' + s + '-' + n, [s * 2.61, -.25, z], 2.64));
      walls.push(b.place(panel, 'mur-' + s + '-' + n, [s * 5.5, 2.65, z], 2.78, { rotationY: s * Math.PI / 2 }));
    }
    murals.push(b.place(motif, 'scarabee-' + s, [s * 4.975, 2.736, -2.31], 1.97,
      { rotationY: s * Math.PI / 2, castShadow: false, tag: s < 0 ? 'Ouest' : 'Est' }));
    walls.push(b.place(panel, 'mur-fond-' + s, [s * 2.61, 2.65, -7.25], 2.78));
    walls.push(b.place(panel, 'mur-porte-' + s, [s * 3.59, 2.65, 2.53], 2.78, { rotationY: Math.PI, scaleX: .62 }));
  }
  walls.push(b.place(slab, 'mur-haut', [0, 4.85, 2.46], 2.57, { rotationX: Math.PI / 2, scaleZ: .4 }));
  return b.group('chambre', 'Architecture de la salle',
    b.group('murs', 'Parois et frises', ...walls), b.group('dalles', 'Sol en basalte', ...floor),
    b.group('fresques', 'Fresques des deux rives', ...murals),
    b.place(vault(), 'ciel', [0, 5.467, -2.32], 2.48, { scaleX: 1.4, scaleZ: 1.36 }));
}

const shaft = piece('shaft', 'Fût à anneaux', 1.12, [
  shape('Fût', 'cylinder', [0, 0, 0], [.226, 1.01, .226], '#c57538'),
  ...[-.9, .9].map((y, i) => shape('Manchon ' + i, 'cylinder', [0, y, 0], [.248, .082, .248], lapis, glaze)),
  ...[-.799, 0, .799].map((y, i) => shape('Anneau ' + i, 'cylinder', [0, y, 0], [.239, .045, .239], gold, gilt)),
]);

const capital = piece('capital', 'Chapiteau de lotus', 1.16, [
  shape('Corolle', 'cone', [0, -.029, 0], [.41, .35, .41], turquoise, { ...glaze, rotate: [Math.PI, 0, 0] }),
  shape('Feuilles', 'cylinder', [0, .239, 0], [.403, .065, .403], lapis, glaze),
  shape('Or', 'cylinder', [0, .306, 0], [.423, .042, .423], gold, gilt),
  shape('Tailloir', 'box', [0, .408, 0], [.436, .09, .436], '#9b4937'),
]);

export function column(b: PyramidBuilder, id: string, name: string, x: number, z: number, scale: number) {
  return b.group('colonne-' + id, name,
    b.place(shaft, 'fut-' + id, [x, 1.22 * scale, z], scale),
    b.place(capital, 'base-' + id, [x, .49 * scale, z], scale, { rotationX: Math.PI }),
    b.place(capital, 'chapiteau-' + id, [x, 1.97 * scale, z], scale));
}

function aureole() {
  const rays = stroke('Rayons du Soleil', { ...gilt, glow: .66 });
  for (let i = 0; i < 44; i++) {
    const a = i * turn / 44, x = Math.cos(a), y = Math.sin(a), r = i % 2 ? .929 : 1.058;
    path(rays, .114, i % 2 ? gold : '#fe641e', .016, .73 * x, .73 * y, x * r, y * r);
  }
  oval(rays, [0, 0, .123], .675, .675, .032, gold);
  return piece('aureole', 'Soleil du levant', .92, [
    shape('Halo', 'sphere', [0, 0, 0], [.62, .116, .62], '#ea4b19', { glow: .86, rotate: [Math.PI / 2, 0, 0] }),
  ], [rays]);
}

function rosette() {
  const lines = stroke('Rosace de faïence', { ...gilt, glow: .34 });
  const origin: [number, number, number] = [0, 0, 0];
  for (const radius of [.4, 1.36, 1.51]) ring(lines, origin, radius, .036, gold, Math.round(radius * 208));
  for (let j = 0; j < 16; j++) {
    const a = j * turn / 16;
    const tip = polar(origin, j % 2 ? 1.11 : 1.28, a);
    for (const s of [-1, 1]) {
      const p = polar(origin, .818, a + s * .139);
      line(lines, tip, p, .023, turquoise, up);
      line(lines, p, polar(origin, .478, a), .023, turquoise, up);
    }
    dot(lines, polar(origin, .292, a), .11, '#ff8648', up, right);
  }
  return piece('rosette', 'Rosace de faïence', 1, [], [lines]);
}

export function offerings() {
  const collar = stroke('Collier du vase', { ...gilt, glow: .17 });
  ring(collar, [0, .541, 0], .265, .037, turquoise, 60);
  ring(collar, [0, .457, 0], .299, .024, gold, 75);
  ankh(collar, [0, .294, .318], .11);
  return piece('urn', 'Vase à offrandes', 1, [
    shape('Panse', 'sphere', [0, .363, 0], [.283, .351, .283], lapis, glaze),
    shape('Goulot', 'cylinder', [0, .675, 0], [.16, .147, .16], turquoise, glaze),
    shape('Lèvre', 'cylinder', [0, .79, 0], [.216, .048, .216], gold, gilt),
    shape('Ouverture', 'cylinder', [0, .817, 0], [.149, .145, .149], '#211830', { cut: true }),
    shape('Base', 'cylinder', [0, .052, 0], [.188, .053, .188], gold, gilt),
  ], [collar]);
}

export function coins() {
  const strokeOr = stroke('Pièces martelées', { ...gilt, glow: .32 });
  const rng = randomSequence(79);
  for (let i = 0; i < 368; i++) {
    const r = rng() ** .5, a = turn * rng();
    const y = (.405 - .39 * r) * (.75 + .25 * rng());
    const p = polar([0, y, 0], r, a);
    dot(strokeOr, p, .084, i % 3 ? gold : '#ff9321', [Math.cos(a) * .41, 1, Math.sin(a) * .41], right);
  }
  return piece('coins', 'Pièces d’or', 1, [], [strokeOr]);
}

export function chamber(b: PyramidBuilder) {
  const walls = enclosure(b);
  const vase = offerings(), heap = coins();
  const rows: string[] = [], treasures: string[] = [], fires: string[] = [];
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'ouest' : 'est';
    rows.push(column(b, side + '-sud', 'Colonne sud-' + side, s * 3.25, .29, 2.12),
      column(b, side + '-nord', 'Colonne nord-' + side, s * 3.25, -4.96, 2.12));
    treasures.push(b.group('offrande-' + side, 'Offrandes ' + side,
      b.place(vase, 'amphore-' + side, [s * 3.98, .063, -2.59], 1.63, { rotationY: s * .56 }),
      b.place(vase, 'vase-' + side, [s * 3.61, .063, -1.9], .93),
      b.place(heap, 'or-' + side, [s * 3.17, .063, -2.78], 1, { castShadow: false })));
    fires.push(brazier(b, 'royal-' + side, 'Brasero royal ' + side, [s * 1.858, .069, -3.29], 1.31));
  }
  b.logic.gadgets.push({
    id: 'ciel-etoile', kind: 'light', type: 'point', position: [0, 3.725, .334],
    enabled: true, combine: 'overwrite', color: '#59ceff', intensity: 2.37, range: 7.4,
    yaw: 0, pitch: 0, angle: 90, softness: .5, pattern: 'plain', shadows: false, invert: false,
  });
  return b.group('salle', 'Salle du pharaon', walls,
    b.place(rosette(), 'rosace', [0, .117, -.825], 1.19, { castShadow: false }),
    b.group('colonnade', 'Colonnes de lotus', ...rows), b.group('tresor', 'Trésor', ...treasures),
    b.group('feu-royal', 'Feu du sanctuaire', ...fires),
    b.place(aureole(), 'aureole', [0, 2.84, -6.411], 2.08),
    sarcophagus(b));
}
