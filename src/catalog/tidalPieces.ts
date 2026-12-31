import { Color } from 'three';
import type { ObjectSource, PaintStroke, Point3, PrimitiveType, SculptPrimitive } from '../types.ts';
import { dot, line, polar, randomSequence, ring, stroke, turn, up } from './marks.ts';
import { scenePrimitive } from './primitives.ts';

const front: Point3 = [0, 0, 1];
const right: Point3 = [1, 0, 0];
const ice = '#91feef', gold = '#fcb45e', light = '#ffe59e';
const copper = '#b3643d', lapis = '#172749', stone = '#467083', jade = '#12978c';

export function solid(id: string, type: PrimitiveType, position: Point3, scale: Point3, hex: string,
  options: Parameters<typeof scenePrimitive>[6] = {}) {
  // Work in physical half-extents, accounting for the sculpt tool's inset.
  const [x, y, z] = scale;
  if (type === 'box') scale = [x / .82, y / .82, z / .82];
  if (type === 'cylinder' || type === 'cone') scale = [x / .82, y / .85, z / .82];
  return scenePrimitive(id, type, 'add', position, scale, new Color(hex).toArray() as Point3, {
    blend: .018, ruffle: 0, roughness: .47, ...options,
  });
}

function piece(id: string, name: string, sculptEdits: SculptPrimitive[], paintStrokes: PaintStroke[], detail = 1): ObjectSource {
  return { id: `object-tide-${id}`, name, sculptureDetail: detail, sculptEdits, paintStrokes };
}

const brass = () => stroke('Or brossé', { waxMetal: .58, roughness: .32, glow: .13 });
const inlay = () => stroke('Nacre', { waxMetal: -.15, roughness: .27, glow: .64 });

/** The same little observatory is used at different heights around the quay.
 * Radial ribs follow the onion dome all the way to the lantern. */
function tower() {
  const metal = brass(), glass = inlay(), tile = stroke('Émail', { waxMetal: .36, roughness: .24 });
  const shape = [
    solid('socle', 'cylinder', [0, .12, 0], [.64, .12, .64], lapis),
    solid('socle-or', 'cylinder', [0, .26, 0], [.56, .035, .56], gold, { waxMetal: .48 }),
    solid('fut', 'cylinder', [0, 1, 0], [.47, .79, .47], stone),
    solid('tambour', 'cylinder', [0, 1.77, 0], [.55, .11, .55], lapis),
    solid('corniche', 'cylinder', [0, 1.9, 0], [.65, .047, .65], copper, { waxMetal: .54 }),
    solid('coupole', 'sphere', [0, 1.92, 0], [.59, .58, .59], jade, { roughness: .24, waxMetal: .35 }),
    solid('fleche', 'cone', [0, 2.56, 0], [.16, .33, .16], copper, { waxMetal: .56 }),
    solid('perle', 'sphere', [0, 2.92, 0], [.08, .08, .08], light, { glow: 1.1 }),
  ];
  for (const [y, r] of [[.36, .473], [.43, .475], [1.6, .475], [1.73, .555], [1.86, .65], [1.94, .65], [2.48, .145]]) {
    ring(metal, [0, y, 0], r, .025, gold, Math.ceil(turn * r * 36));
  }
  for (let i = 0; i < 12; i++) {
    const a = i * turn / 12, n: Point3 = [Math.cos(a), 0, Math.sin(a)];
    const p = (u: number, y: number, r = .503): Point3 => [r * n[0] - u * n[2], y, r * n[2] + u * n[0]];
    for (let j = -3; j <= 3; j++) {
      const w = j * .018;
      line(glass, p(w, .63), p(w, 1.39 - Math.abs(w) * 1.7), .021, i % 3 ? '#ffb348' : ice, n);
    }
    for (const sign of [-1, 1]) {
      line(metal, p(sign * .084, .55), p(sign * .084, 1.34), .019, gold, n);
      line(metal, p(sign * .084, 1.34), p(0, 1.46), .019, light, n);
    }
    for (let j = 0; j < 41; j++) {
      const t = j / 41 * Math.PI / 2, r = .605 * Math.cos(t), y = 1.92 + .59 * Math.sin(t);
      dot(metal, p(0, y, r), .024, gold, [n[0] * Math.cos(t), Math.sin(t), n[2] * Math.cos(t)]);
      if (j % 5 === 2) dot(tile, polar([0, y, 0], r, a + turn / 24), .041 * Math.cos(t), ice, n);
    }
  }
  return piece('tower', 'Belvédère', shape, [metal, glass, tile], 1.28);
}

function pier() {
  const metal = brass(), jadeGlass = inlay();
  const shape = [
    solid('corbeau', 'box', [0, -.43, 0], [.32, .4, .265], stone, { blend: .047 }),
    solid('console', 'box', [0, -.105, 0], [.375, .107, .32], lapis),
    solid('pointe', 'sphere', [0, -.96, -.046], [.29, .51, .244], lapis),
    solid('socle', 'box', [0, -.81, 0], [.315, .073, .267], copper, { waxMetal: .37 }),
  ];
  for (const s of [-1, 1]) {
    line(metal, [s * .32, -.078, .333], [0, -.18, .333], .019, gold, front);
    line(metal, [s * .23, -.23, .278], [s * .23, -.61, .278], .024, gold, front);
    line(metal, [s * .23, -.61, .278], [0, -.765, .278], .024, gold, front);
    for (let i = 0; i < 12; i++) {
      const t = i / 12;
      line(jadeGlass, [s * .011 * i, -.47 - .21 * (1 - t), .278],
        [s * .011 * i, -.47 + .21 * (1 - t), .278], .016, t < .72 ? jade : ice, front);
    }
  }
  return piece('pier', 'Console émaillée', shape, [metal, jadeGlass], 1.5);
}

function arcade() {
  const metal = brass(), stars = inlay();
  const shape = [
    solid('gauche', 'cylinder', [-.53, .7, 0], [.102, .71, .102], stone),
    solid('droite', 'cylinder', [.53, .7, 0], [.102, .71, .102], stone),
    solid('frise', 'box', [0, 1.49, 0], [.638, .123, .147], lapis),
  ];
  for (const s of [-1, 1]) {
    for (const y of [.06, .16, 1.19, 1.32]) {
      ring(metal, [s * .53, y, 0], .113, .021, gold, 32);
    }
    for (let i = 0; i < 35; i++) {
      const t = i / 34;
      const x = s * .46 * Math.cos(Math.PI / 2 * t), y = .91 + .535 * Math.sin(Math.PI / 2 * t);
      line(metal, [x, y, .107], [x, y, -.107], .026, i % 4 ? copper : gold, front);
      dot(stars, [x, y, .13], .023, i % 3 ? light : ice, front);
    }
    line(metal, [s * .635, 1.62, .15], [0, 1.62, .15], .026, gold, front);
  }
  for (let i = -4; i <= 4; i++) dot(stars, [i * .135, 1.54, .156], .037, i % 2 ? jade : gold, front);
  return piece('arcade', 'Galerie des astres', shape, [metal, stars], 1.37);
}

/** One twelfth of the enamel dial. Kept as its own linked edition so the
 * relief, numerals and the petal-shaped tracery can all be edited together. */
function hour() {
  const metal = brass(), stars = inlay(), face = stroke('Céramique', { roughness: .27, waxMetal: .22 });
  const at = (a: number, r: number, depth = 0): Point3 => [r * Math.sin(a), r * Math.cos(a), depth];
  for (let i = 0; i < 52; i++) {
    const a = turn / 12 * ((i + .5) / 52 - .5);
    for (let k = 0; k < 94; k++) {
      const r = .32 + k * .01845, relief = Math.cos(a * 12) * Math.sin(r * Math.PI);
      const ink = r > 1.99 ? copper : r > 1.54 ? lapis : r > 1.4 ? jade :
        r < .68 ? '#0c3851' : relief > .19 ? '#164e66' : '#133b54';
      dot(face, at(a, r, .023 * relief), .0225, ink, front, right);
    }
    for (const [r, z, size] of [[.56, .052, .016], [.67, .06, .021], [1.44, .05, .016],
      [1.516, .05, .028], [1.935, .057, .028], [2.055, .053, .05]]) {
      dot(metal, at(a, r, z), size, gold, front, right);
    }
    dot(stars, at(a, 1.995, .078), .017, ice, front, right);
  }
  for (let j = -2; j <= 2; j++) {
    const a = j * turn / 60;
    line(metal, at(a, j ? 1.79 : 1.61, .085), at(a, 1.9, .085), j ? .019 : .04, light, front);
    dot(stars, at(a, 1.585, .08), .023, ice, front, right);
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j <= 60; j++) {
      const t = j / 60, r = .572 + t * .832;
      dot(metal, at(side * .165 * Math.sin(t * Math.PI), r, .057), .02, gold, front);
      dot(stars, at(side * .087 * Math.sin(t * Math.PI), r, .061), .016, ice, front);
    }
    line(metal, [0, 2.36, .012], [side * .107, 2.064, .038], .025, gold, front);
    line(metal, [side * .107, 2.064, .038], [0, 2.18, .053], .024, light, front);
  }
  dot(stars, [0, 2.315, .04], .058, light, front);
  dot(stars, [0, 1.055, .09], .059, ice, front);
  return piece('hour', 'Pétale du cadran', [], [face, metal, stars]);
}

function hand() {
  const metal = brass(), glass = inlay();
  for (const s of [-1, 1]) {
    line(metal, [0, -.395, 0], [s * .078, .1, 0], .029, copper, front);
    line(metal, [s * .078, .1, 0], [0, 1.64, 0], .04, light, front, .017);
    line(metal, [0, 1.69, 0], [s * .11, 1.24, 0], .025, gold, front);
    line(metal, [s * .11, 1.24, 0], [0, 1.06, 0], .025, light, front);
  }
  line(glass, [0, .1, 0], [0, 1.512, 0], .025, '#fff7c9', front);
  return piece('hand', 'Aiguille des marées', [], [metal, glass]);
}

function cascade() {
  const water = stroke('Cascade', { profile: 2, effect: 3, effectAmount: .81, roughness: .19, glow: .53 });
  const foam = stroke('Écume', { effect: 4, effectAmount: .29, glow: .69 });
  const random = randomSequence(365);
  for (let i = 0; i < 46; i++) {
    const x = (random() - .5) * .62, z = random() * .1;
    const h = 2.07 + random() * .53 - x * x * 7;
    for (let j = 0; j < 89; j++) {
      const t = j / 89;
      dot(water, [x * (1 + t * .12), -.018 - t * h, z + .38 * Math.sqrt(t)], .024 + .011 * random(),
        j < 5 || i % 7 === 0 ? ice : i % 3 ? '#1ddad8' : '#178aac', front, right, .81 - .53 * t);
    }
    for (let j = 0; j < 9; j++) {
      dot(foam, [x * 1.2, -h + .44 * random(), .36 + z + random() * .18], .009 + random() * .03, ice);
    }
  }
  const spout = brass(), stream = stroke('Rigole', { roughness: .13, glow: .48, effect: 3, effectAmount: .55 });
  for (let i = -19; i <= 19; i++) {
    const x = i * .0175;
    for (let j = 0; j < 26; j++) {
      const a = j / 25 * Math.PI / 2;
      dot(stream, [x, .081 * Math.cos(a), -.31 + .436 * Math.sin(a)], .029, i % 3 ? '#2fcac9' : ice,
        [0, Math.cos(a), Math.sin(a)], right);
    }
    dot(spout, [x, .085, .125], .03, light, front);
    dot(spout, [x, .035, .153], .042, copper, front);
    dot(spout, [x, -.004, .17], .018, gold, front);
  }
  return piece('cascade', 'Voile d’écume', [], [water, foam, spout, stream]);
}

/** A single planted rosette, including leaves, stamens and drifting pollen. */
function garden() {
  const random = randomSequence(716), greens = stroke('Feuilles', { effect: 1, effectAmount: .52, roughness: .61 });
  const flowers = stroke('Fleurs de feu', { glow: .49, effect: 1, effectAmount: .23 });
  const seeds = stroke('Pollen', { effect: 4, glow: 1, effectAmount: .66 });
  for (let k = 0; k < 36; k++) {
    const a = turn * k / 36 + random() * .3, r = .17 + random() * .26, h = .17 + random() * .22;
    const x = Math.cos(a), z = Math.sin(a);
    const leaf = k % 4 === 0 ? '#52cda0' : k % 2 ? '#11665e' : '#249478';
    for (let j = 0; j < 19; j++) {
      const t = j / 19, y = h * Math.sin(t * 2.32), w = .082 * Math.sin(Math.PI * t);
      for (let l = -2; l <= 2; l++) {
        dot(greens, [x * t * r - z * w * l / 2, y - .08 * Math.abs(l) * w, z * t * r + x * w * l / 2],
          .028, l === 0 ? '#72c477' : leaf, [-x * Math.cos(t * 2.32), .68, -z * Math.cos(t * 2.32)], [-z, 0, x]);
      }
    }
    if (k % 4) continue;
    const cx = x * r * .55, cy = .26 + random() * .24, cz = z * r * .55;
    line(greens, [cx / 2, .08, cz / 2], [cx, cy, cz], .015, '#82a84e', front);
    for (let j = 0; j < 6; j++) {
      const theta = j * turn / 6;
      line(flowers, [cx, cy, cz], polar([cx, cy, cz], .087, theta, -.011), .034, k % 3 ? '#ff704d' : '#ffb545', up, .018);
    }
    dot(flowers, [cx, cy + .027, cz], .031, light, up);
    dot(seeds, [cx, cy + random() * .48, cz], .014, light);
  }
  return piece('garden', 'Corail fleuri', [], [greens, flowers, seeds]);
}

function lamp() {
  const metal = brass(), fire = stroke('Luciole', { glow: 1.1, effect: 5, effectAmount: .32 });
  for (const y of [-.2, -.174, .174, .2]) ring(metal, [0, y, 0], .154, .022, gold, 54);
  for (let i = 0; i < 8; i++) {
    const a = i * turn / 8;
    line(metal, polar([0, -.18, 0], .147, a), polar([0, .18, 0], .147, a), .013, gold);
    line(metal, polar([0, .18, 0], .147, a), [0, .29, 0], .019, copper);
  }
  for (let i = 0; i < 550; i++) {
    const a = i * 2.399963, v = i * 2 / 550 - 1;
    const n = polar([0, v, 0], Math.sqrt(1 - v * v), a);
    dot(fire, [.123 * n[0], .19 * v, .123 * n[2]], .027, v > 0 ? '#ffaf48' : '#fff593', n);
  }
  return piece('lamp', 'Lampion', [], [metal, fire]);
}

function tile() {
  const stone = stroke('Malachite', { waxMetal: .21, roughness: .28 });
  const seam = brass();
  for (let i = 0; i < 106; i++) {
    const r = .54 + i * .02039, steps = Math.ceil(r * turn / 24 / .016);
    for (let j = 0; j < steps; j++) {
      const a = ((j + .5) / steps - .5) * turn / 24;
      const vein = Math.cos(r * 17 + 1.7 * Math.sin(45 * a + r * 7));
      const tile = r > 2.4 ? '#044465' : r > 1.88 ? '#182943' :
        vein > .78 ? '#227480' : vein > 0 ? '#195d70' : '#1b4c60';
      dot(stone, [r * Math.sin(a), 0, r * Math.cos(a)], .024, tile, up, right);
    }
    dot(seam, [r * Math.sin(turn / 48), .012, r * Math.cos(turn / 48)], .011, gold, up);
  }
  return piece('tile', 'Malachite', [], [stone, seam]);
}

// Construct only when the preset opens, never just to draw a gallery card.
export function tidalPieces() {
  return [tower(), pier(), arcade(), hour(), hand(), cascade(), garden(), lamp(), tile()];
}
