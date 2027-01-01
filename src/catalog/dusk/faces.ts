import type { ObjectSource, SculptPrimitive } from '../../types.ts';
import { dot, line, stroke } from '../marks.ts';
import { enamel, gold, piece, right, shape, turquoise } from '../pyramid/kit.ts';
import { electrum, lacquer, weather } from './finish.ts';

type Size = [number, number, number];
interface Features { skin: string; bands: [string, string]; metal: string; gilded: boolean; crown?: boolean }

/** Heads are modelled several times larger than the bodies they rest on. The
 * sampling step is fixed in local space, so this is what keeps eyelids, lips
 * and pleats legible on a giant. */
function head(id: string, name: string, { skin, bands, metal, gilded, crown }: Features): ObjectSource {
  const k = 2.5;
  const at = (x: number, y: number, z: number): Size => [x * k, y * k, z * k];
  const soft = { roughness: gilded ? .36 : .68, recipe: { secondary: 9 as const, mix: .16, size: .1, value: .06, impasto: .16, seed: 44 } };
  const trim = { roughness: .3, waxMetal: .6, glow: .02 };
  const cloth = gilded ? { ...enamel, roughness: .26 } : { roughness: .72 };
  const metalwork = gilded ? trim : { roughness: .46, waxMetal: .3 };
  // Thin alternating slices follow the flare of the headcloth, so the pleats
  // are real relief that catches the low sun.
  const pleats: SculptPrimitive[] = Array.from({ length: 22 }, (_, i) => {
    const y = .335 - i * .0335, t = Math.max(0, (.13 - y) / .5);
    const dome = y > .1 ? Math.sqrt(Math.max(.02, 1 - ((y - .1) / .262) ** 2)) : 1;
    const wide = (.262 + .125 * Math.min(1, t * 1.25) - .05 * Math.max(0, t - .75) * 4) * dome;
    const deep = (y > -.2 ? .225 - .05 * t : .12) * Math.sqrt(dome), swell = i % 2 ? .008 : 0;
    return shape('Pli ' + (i + 1), 'cylinder', at(0, y, -.075 - .02 * t), at(wide + swell, i % 2 ? .0115 : .022, deep + swell), bands[i % 2],
      { ...cloth, blend: .004, ...(gilded && i % 2 && trim) });
  });
  const lappets = [-1, 1].flatMap(s => Array.from({ length: 9 }, (_, i) =>
    shape(`Retombée ${s} ${i + 1}`, 'box', at(s * (.215 - .005 * i), -.245 - .034 * i, .055 + .008 * i), at(.078 + (i % 2 ? .006 : 0), i % 2 ? .0115 : .022, .038 + (i % 2 ? .006 : 0)),
      bands[i % 2], { ...cloth, blend: .004, rotate: [0, s * .16, 0], ...(gilded && i % 2 && trim) })));
  const ink = stroke('Khôl', { roughness: .4, waxMetal: -.2 });
  for (const s of [-1, 1]) {
    for (const [lift, hex] of [[.0225, '#17121f'], [-.0195, '#2a1a28']] as const)
      for (let i = 0; i <= 14; i++) {
        const t = i / 14, x = .038 + .092 * t, y = .03 + lift * Math.sin(Math.PI * (.08 + .92 * t)) ;
        dot(ink, at(s * x, y, .203 - .052 * t * t), .0088 * k, hex, [s * .45 * t, 0, 1], right);
      }
    line(ink, at(s * .13, .032, .152), at(s * .188, .024, .098), .0085 * k, '#17121f', [s, 0, .7], .004 * k);
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      dot(ink, at(s * (.035 + .115 * t), .077 + .013 * Math.sin(Math.PI * t) - .009 * t, .208 - .062 * t * t), .0082 * k, gilded ? '#1c2f63' : '#6d3a2d', [s * .5 * t, .1, 1], right);
    }
  }
  const source = piece(id, name, gilded ? 1.06 : 1.2, [
    shape('Visage', 'sphere', at(0, .01, .02), at(.196, .245, .186), skin, soft),
    shape('Pommettes', 'sphere', at(0, -.035, .082), at(.165, .085, .118), skin, { ...soft, blend: .12 }),
    shape('Mâchoire', 'sphere', at(0, -.135, .055), at(.124, .1, .134), skin, { ...soft, blend: .12 }),
    shape('Menton', 'sphere', at(0, -.198, .118), at(.048, .034, .046), skin, { ...soft, blend: .07 }),
    shape('Arcade', 'sphere', at(0, .078, .155), at(.128, .017, .05), skin, { ...soft, blend: .06 }),
    ...[-1, 1].flatMap(s => [
      shape('Orbite ' + s, 'sphere', at(s * .083, .032, .226), at(.055, .029, .034), skin, { ...soft, cut: true, blend: .035 }),
      shape('Œil ' + s, 'sphere', at(s * .083, .031, .162), at(.046, .022, .03), '#fff0d2', { roughness: .16, waxMetal: -.4, blend: .004, glow: .12 }),
      shape('Iris ' + s, 'sphere', at(s * .08, .031, .186), at(.0165, .0185, .0115), gilded ? '#10616a' : '#3a2119', { roughness: .1, blend: .002, glow: .1 }),
      shape('Narine ' + s, 'sphere', at(s * .021, -.062, .2), at(.019, .015, .021), skin, { ...soft, blend: .025 }),
      shape('Oreille ' + s, 'sphere', at(s * .212, .0, .068), at(.026, .06, .026), skin, { ...soft, blend: .012 }),
    ]),
    shape('Nez', 'sphere', at(0, -.012, .194), at(.0215, .072, .034), skin, { ...soft, blend: .05 }),
    shape('Pointe du nez', 'sphere', at(0, -.058, .216), at(.022, .02, .021), skin, { ...soft, blend: .03 }),
    shape('Lèvre haute', 'sphere', at(0, -.112, .187), at(.05, .0115, .02), gilded ? '#bb5a3d' : '#b06a49', { ...soft, blend: .012 }),
    shape('Lèvre basse', 'sphere', at(0, -.134, .184), at(.042, .0135, .02), gilded ? '#c9694a' : '#bd7752', { ...soft, blend: .012 }),
    ...pleats, ...lappets,
    shape('Bandeau', 'cylinder', at(0, .148, -.022), at(.238, .014, .206), metal, metalwork),
    shape('Cobra', 'sphere', at(0, .2, .196), at(.021, .05, .016), metal, metalwork),
    shape('Tête du cobra', 'sphere', at(0, .245, .212), at(.013, .015, .022), gilded ? turquoise : metal, gilded ? lacquer : metalwork),
    ...Array.from({ length: 6 }, (_, i) => shape('Barbe ' + (i + 1), 'cylinder', at(0, -.235 - .034 * i, .125 + .004 * i), at(.027 + .003 * (i % 2) + .001 * i, .019, .027),
      i % 2 ? bands[1] : bands[0], { ...(gilded && i % 2 ? trim : cloth), blend: .004 })),
    ...(crown ? [
      shape('Couronne rouge', 'cylinder', at(0, .36, -.075), at(.238, .1, .21), '#a9553a', { roughness: .56, blend: .03 }),
      shape('Lisière', 'cylinder', at(0, .272, -.075), at(.248, .016, .22), gold, electrum),
      shape('Couronne blanche', 'sphere', at(0, .55, -.085), at(.166, .3, .15), '#f0cf9c', { roughness: .5, blend: .04 }),
      shape('Bulbe', 'sphere', at(0, .835, -.085), at(.058, .064, .056), '#f0cf9c', { roughness: .5, blend: .08 }),
      shape('Dossier rouge', 'box', at(0, .56, -.255), at(.075, .24, .028), '#a9553a', { roughness: .56, blend: .04 }),
    ] : []),
  ], [ink]);
  if (gilded) return source;
  const stone = (p: SculptPrimitive) => !/^(Œil|Iris)/.test(p.id);
  return weather(weather(source, 'poussiere-visage', { color: [.94, .64, .38], roughness: 1 }, { mode: 'top', slope: 32 }, stone),
    'ombres-visage', { color: [.3, .13, .09] }, { mode: 'grooves', width: .06, sensitivity: .72 }, p => /^(Pli|Retombée|Barbe)/.test(p.id));
}

export const HEAD_SCALE = 1 / 2.5;
export const kingHead = () => head('dusk-king-head', 'Visage du roi',
  { skin: '#e9b57f', bands: ['#c98a55', '#5f8f8a'], metal: '#e0a24c', gilded: false, crown: true });
export const sphinxHead = () => head('dusk-sphinx-head', 'Visage du sphinx',
  { skin: '#e8a768', bands: ['#23549f', gold], metal: gold, gilded: true });
