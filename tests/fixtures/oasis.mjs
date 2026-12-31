// A small, editable composition for the quality checks, independent of the
// starter gallery. Every object is an ordinary source from the local kit.
import { BLANK_STUDIO } from '../../src/catalog/scenes/blankStudio.ts';
import { PYRAMID } from '../../src/catalog/scenes/pyramid.ts';
import { PyramidBuilder } from '../../src/catalog/pyramid/kit.ts';
import { riverbank, bankKeys } from '../../src/catalog/riverbank.ts';
import { createGadget } from '../../src/logic/logicTypes.ts';

export function oasis() {
  const b = new PyramidBuilder();
  const models = Object.fromEntries(bankKeys.map(k => [k, riverbank(k)]));
  const place = (type, id, x, y, z, scale = 1, rotationY = 0, pose = {}) => {
    const model = models[type];
    return b.place(model, id, [x,y,z], scale, {
      rotationY, ...(!model.sculptEdits.length && { castShadow: false }), ...pose,
    });
  };
  b.clones.push({ ...BLANK_STUDIO.clones[0], tintAmount: 1, tintHex: '#ce9b63' });
  b.group('plan-eau', 'Eau et nénuphars',
    place('pool', 'bassin', 0, 0, 0, 1.12),
    place('glints', 'or', .25, .18, .3, 1.26),
    place('lotus', 'fleur', -.43, .18, .4, 1.27),
    place('lotus', 'bouton', -.68, .18, -.12, .67, 1.1),
    place('lotus', 'petales', .73, .18, -.38, .88, -.7),
    place('ripples', 'rides', -.43, .18, .4, 1.21, .65));
  const stones = { id: 'passage', action: 'apply', hardness: .62, metric: [1,1,1],
    values: { roughness: .18, color: [.32,.18,.095] },
    samples: [-.23,-.07,.09,.25].map(x => ({ anchor: 'Socle', position: [x,.259,.12],
      normal: [0,1,0], radius: .19, strength: 1 })) };
  b.group('rive','Rive basse',
    place('slab','dalle-polie', .08, 0, 1.76, 1, -.19, { surfaceStrokes: [stones] }),
    place('slab','dalle', 1.24, 0, 1.27, .94, .78),
    place('split','roc', -1.54, -.1, .98, .84, -.44),
    place('pebble','galet', -.84, 0, 1.66, 1.08, .36),
    place('pebble','petit', -1.18, 0, 1.9, .6, -.45),
    place('pebble','pierre', 1.22, 0, 1.88, .52, -.5));
  b.group('palmeraie','Palmeraie',
    place('palm','palmier', -2.22, 0, -.48, 1.1, .33),
    place('palm','palmier-est', 2.49, 0, -.68, .87, 2.8),
    place('reeds','touffe', -1.53, .09, -.19, 1.55, .7),
    place('reeds','roseaux', 1.64, .1, .1, 1.37, -.6),
    place('reeds','papyrus', -.86, .09, -1.28, .96),
    place('reeds','premier-plan', -1.67, .02, 1.65, .75));
  b.group('porte','Porte du couchant',
    place('pillar','gauche', -.65, 0, -2.58),
    place('pillar','droite', 1.06, 0, -2.58, 1, -.18),
    place('lintel','frise', .205, 2.49, -2.58, 1.08),
    place('wall','ruine', -2.11, 0, -2.61, 1.12, -.08),
    place('wall','muret', 2.34, 0, -2.35, .85, 2.9),
    place('split','roc-est', 1.95, -.02, -.94, 1.2, -.21));
  models.lintel.sculptEdits[0].recipe = { secondary: 6, mix: .28, value: .07, size: .1, impasto: .35, seed: 8 };
  models.lintel.edges = { strength: .6, angle: 40 };
  // Reuse the authored desert scenery behind the kit. A single edition of
  // each patch travels with the project even when the pattern repeats.
  const background = [];
  function scenery(key, x, y, z, scale, yaw, tintHex, tintAmount) {
    const model = PYRAMID.objects.find(m=>m.id==='object-sun-'+key);
    const id = 'fond-'+background.length;
    b.place(model,id,[x,y,z],scale,{rotationY:yaw,tintHex,tintAmount,castShadow:false});
    background.push(id);
  }
  for (let i=-3; i<=3; i++) {
    scenery('dune', i*4,-.65,-7+.61*Math.sin(i),3.14,1.73*i,'#c68556',.54);
    scenery('dune', i*6-2,-.45,-13+.73*Math.cos(i),4.87,1.65*i,'#ac6955',.77);
  }
  scenery('mesa',-9.2,-.27,-13,2.14,.95,'#824458',.68);
  scenery('mesa',5.24,-.42,-14,2.84,-.44,'#794553',.68);
  for (let i=0; i<14; i++) {
    const a = i*2.39996, r = 2.45+i*.14;
    scenery('ripples',r*Math.cos(a),0,r*Math.sin(a),.62+i*.024,.22+i*.02,'#e6af66',.42);
  }
  b.group('dunes','Dunes',...background);
  const lamp = { ...createGadget('light', [.205,2.32,-2.13], ''), id: 'lueur', type: 'point',
    intensity: 1.8, range: 3, color: '#ffac4d', shadows: false, link: { cloneId: 'frise', offset: [0,-.17/1.08,.45/1.08] } };
  b.logic.gadgets.push(lamp);
  const plans = [
    { id: 'rive', name: 'Vue de la rive', position: [1.79,2.54,7.32], target: [0,1.44,-.36], fov: 38, far: 160 },
    { id: 'lotus', name: 'Lotus', position: [1.24,1.15,2.91], target: [-.4,.26,.4], fov: 32, far: 160,
      focus: { enabled: true, distance: 3.13, blur: .74 } },
  ];
  return {
    ...BLANK_STUDIO, id: 'oasis', name: 'La porte du couchant',
    description: 'Retouches de matière, éclairage lié et deux cadrages sur la rive.',
    objects: [...b.objects.values()], clones: b.clones, groups: b.groups, logic: b.logic,
    spawnPoint: [0,.06,4.25],
    atmosphere: { ...BLANK_STUDIO.atmosphere, theme: 'desert', sunShadows: true, shadowSoftness: .34,
      sunAzimuth: 162, sunElevation: 21, sunIntensity: 1.16, ambient: .99, windStrength: .44 },
    visuals: {
      plans, opening: 'rive', contact: { strength: .51, radius: .32 },
      grade: { exposure: .03, temperature: -14, contrast: 1.09, saturation: .99, highlights: .23 },
      bloom: { threshold: .94, intensity: .25, extent: .027 },
      fog: [{ id: 'eau', name: 'Fraîcheur du bassin', position: [0,.31,0], size: [3,.48,3], rotation: [0,0,0],
        shape: 'ellipsoid', color: '#b2edee', fade: .78, density: .12, scatter: .18, source: 'sun' },
        { id: 'poussiere', name: 'Poussière du désert', position: [0,1,-10], size: [38,12,13], rotation: [0,0,0],
          shape: 'box', color: '#edbb9c', fade: .42, density: .089, scatter: 0 }],
    },
  };
}
