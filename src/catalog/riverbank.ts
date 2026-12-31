import type { ObjectSource, Point3, SculptPrimitive, PaintStroke } from '../types.ts';
import { dot, line, offset, polar, randomSequence, stroke, turn, up } from './marks.ts';
import { front, right, shape } from './pyramid/kit.ts';
import { lotus, palmLeaves, palmTrunk } from './pyramid/oasis.ts';

export const bankMaterials = [
  ['Grès chaud','#c89360',1,.82,0,0],['Calcaire clair','#dfc7a0',0,.74,0,0],
  ['Pierre mouillée','#73665b',0,.24,0,0],['Feuille de rive','#397954',2,.53,-.22,0],
  ['Bronze ancien','#996336',1,.38,.76,0],['Écume','#baddd8',4,.62,-.10,.08],
] as const;
export const banks = {
  slab:['Dalle érodée', 'Rive','Calcaire, grès'],
  split:['Bloc de grès fendu','Rive','Grès chaud, argile'],
  pebble:['Petit galet plat','Rive','Pierre mouillée, quartz'],
  palm:['Palmier incliné','Végétation','Écorce, palmes et dattes'],
  reeds:['Touffe de roseaux','Végétation','Feuille de rive et graines'],
  lotus:['Lotus ouvert','Végétation','Pétales de cire et feuilles'],
  pillar:['Pilier ébréché','Ruines','Grès chaud, bronze'],
  lintel:['Linteau gravé','Ruines','Calcaire clair, lapis et bronze'],
  wall:['Fragment de muret','Ruines','Grès chaud, calcaire'],
  pool:['Bassin peu profond','Eau et accents','Pierre mouillée, turquoise'],
  ripples:['Rides peintes','Eau et accents','Écume, turquoise'],
  glints:['Éclats sur l’eau','Eau et accents','Écume, or pâle'],
} as const;
export type BankKey = keyof typeof banks;
export const bankKeys = Object.keys(banks) as BankKey[];
const sand = '#c89360', ivory = '#dfc7a0', wet = '#73665b', bronze = '#996336';
const cut = { cut:true, blend:.018 };
const stone = { roughness:.82, profile:1 as const, blend:.022 };
const metal = { waxMetal:.76, roughness:.38 };
const ornament = { roughness:.24, blend:.018 };

/** The factory returns independent editor records. Only the chosen edition
 * becomes a project model, including its local marks and seeded pigments. */
export function riverbank(key: BankKey): ObjectSource {
  const sculpt: SculptPrimitive[] = [], paint: PaintStroke[] = [];
  const rng = randomSequence(1473);
  let detail = .9;
  switch(key) {
    case 'slab':
      sculpt.push(shape('Socle','box',[0,.114,0],[.61,.145,.398],ivory,{blend:.064}),
        shape('Assise','sphere',[.095,.085,.034],[.65,.116,.41],sand,{blend:.095}),
        shape('Coin','box',[-.6,.23,.386],[.216,.23,.143],sand,{...cut,rotate:[.3,.7,0]}),
        shape('Usure','sphere',[.51,.264,-.35],[.205,.07,.185],ivory,cut));
      break;
    case 'split':
      sculpt.push(shape('Roche','box',[0,.303,0],[.485,.324,.405],sand,stone),
        shape('Épaule','sphere',[.19,.574,-.05],[.32,.133,.42],'#d9a56e',{blend:.127}),
        shape('Faille','box',[-.09,.58,0],[.049,.418,.66],'#995f39',{ ...cut,rotate:[0,.18,-.32] }),
        shape('Biseau','box',[.485,.646,.345],[.315,.15,.23],sand,{...cut,rotate:[-.3,.56,-.5]}));
      break;
    case 'pebble': {
      sculpt.push(shape('Galet','sphere',[0,.087,0],[.32,.119,.208],wet,ornament),
        shape('Pointe','sphere',[.17,.08,.04],[.22,.1,.137],'#7f7260',{...ornament,blend:.075}));
      const vein = stroke('Filon',{roughness:.3});
      for(let i=0;i<33;i++){
        const a=i*turn/33;
        dot(vein,[-.113+.024*Math.cos(a),.087+.112*Math.sin(a),.19*Math.cos(a)],.016,'#c3b294',up,right,.8);
      }
      paint.push(vein);
      detail=1.4;
      break;
    }
    case 'palm': {
      const trunk=palmTrunk(), leaves=palmLeaves();
      for (const s of leaves.paintStrokes) for (const p of s.samples) p.position=offset(p.position,.31,2.31,0);
      paint.push(...trunk.paintStrokes,...leaves.paintStrokes);
      sculpt.push(...trunk.sculptEdits);
      break;
    }
    case 'reeds': {
      const roots = stroke('Pieds',{ profile:2, anisotropy:.44, roughness:.53, waxMetal:-.22 });
      const leaves = stroke('Feuilles',{ profile:2, anisotropy:.39, effect:1, effectAmount:.43, glow:.07 });
      const stalks = stroke('Tiges',{ anisotropy:1.9, roughness:.7 });
      const ears = stroke('Épis',{ profile:1, anisotropy:.38, glow:.07 });
      for (let i=0; i<68; i++) {
        const a = i*2.399, x = Math.cos(a), z = Math.sin(a);
        const base = polar([0,0,0], rng()*.38, a);
        const dr = .07 + .28*rng(), h = .21 + rng()*.54;
        const tangent: Point3 = [z,0,-x];
        const n: Point3 = [x*h,-dr,z*h];
        const tint = ['#397954','#75a552','#236554','#a2b847','#4c914e'][i%5];
        // Overlap the stationary base and the oscillating tip.
        dot(roots,polar(base,.09*dr,a,.15*h),h*.09,tint,n,tangent);
        dot(leaves,polar(base,.47*dr,a,.59*h),Math.hypot(h,dr)*.23,tint,n,tangent);
        if (i%8) continue;
        const height = .54 + rng()*.35;
        const stem: Point3 = [x*.14,height,z*.14];
        for (let k=1; k<=24; k++) {
          const t = k/24;
          dot(stalks,polar(base,t*.14,a,height*t),.018,'#659247',n,stem);
        }
        dot(ears,polar(base,.14,a,height),.089,'#be6b31',n,tangent);
        dot(ears,polar(base,.143,a,height+.055),.048,'#fed576',n,tangent);
      }
      paint.push(roots,leaves,stalks,ears);
      break;
    }
    case 'lotus':
      paint.push(...lotus().paintStrokes);
      break;
    case 'pillar':
      sculpt.push(shape('Plinthe','box',[0,.111,0],[.5,.135,.5],sand,stone),
        shape('Base','cylinder',[0,.31,0],[.42,.08,.42],ivory),
        shape('Fût','cylinder',[0,1.315,0],[.31,.94,.31],sand,stone),
        shape('Bague','cylinder',[0,2.11,0],[.354,.075,.354],bronze,metal),
        shape('Chapiteau','box',[0,2.35,0],[.5,.15,.5],ivory),
        shape('Éclat','box',[.43,2.47,.35],[.27,.31,.32],sand,{...cut,rotate:[.337,.57,-.68]}),
        shape('Accroc','sphere',[-.313,.8,.09],[.105,.17,.128],ivory,cut));
      detail=.65;
      break;
    case 'lintel': {
      sculpt.push(shape('Traverse','box',[0,.25,0],[1.25,.25,.259],ivory),
        shape('Bandeau','box',[0,.445,0],[1.25,.055,.312],sand,stone),
        shape('Gravure','box',[0,.235,.251],[1.09,.106,.047],'#284360',cut),
        shape('Brisure','sphere',[-1.25,.47,-.215],[.22,.1,.17],sand,cut));
      const carving=stroke('Chevrons',{...metal, profile:1});
      for (let i=-5;i<=5;i++) {
        const p: Point3=[.188*i,.297,.213];
        for (const side of [-1,1]) line(carving,p,offset(p,side*.078,-.123,0),.022,bronze,front);
      }
      paint.push(carving);
      detail=.76;
      break;
    }
    case 'wall':
      for (let row=0;row<3;row++) for (let i=0;i<3-row;i++) {
        const x=-.75+.5*i+row*.25;
        sculpt.push(shape('Pierre '+row+'-'+i,'box',[x,.164+row*.345,0],[.246,.17,.25],
          [sand,ivory,'#bc8453'][(i+row)%3],{...stone,blend:.009}));
      }
      sculpt.push(shape('Retour','box',[.75,.158,0],[.249,.177,.25],ivory),
        shape('Entaille','box',[-.32,1.023,.21],[.138,.092,.16],sand,{...cut,rotate:[.38,.41,-.36]}));
      detail=.77;
      break;
    case 'pool': {
      detail=.5;
      sculpt.push(shape('Bord','cylinder',[0,.098,0],[1.51,.127,1.51],wet,ornament),
        shape('Cuvette','cylinder',[0,.25,0],[1.32,.193,1.32],'#227c76',cut));
      const water=stroke('Eau',{roughness:.2,waxMetal:.18,glow:.13,anisotropy:1.25});
      for(let i=0;i<1450;i++) {
        const f=Math.sqrt((i+.5)/1450);
        dot(water,polar([0,.157,0],1.307*f,i*2.39996),.083,f>.88?'#35afa3':i%7?'#137e82':'#226781',up,right,.86);
      }
      paint.push(water);
      break;
    }
    case 'ripples': {
      const foam=stroke('Rides',{roughness:.62,waxMetal:-.1,glow:.08,anisotropy:2.3});
      for (let j=0;j<4;j++) for (let i=0;i<31;i++) {
        const a=.055*i+.57+j*2.69;
        dot(foam,polar([0,.014,0],.26+.098*j,a),.015+.007*Math.sin(i*.104),j%2?'#baddd8':'#54c5bc',up,
          [-Math.sin(a),0,Math.cos(a)],.72);
      }
      paint.push(foam);
      break;
    }
    case 'glints': {
      const lights=stroke('Scintillements',{roughness:.26,anisotropy:3.4,glow:.67,effect:5,effectAmount:.29});
      for(let i=0;i<58;i++) dot(lights,polar([0,.023,0],.71*Math.sqrt(rng()),turn*rng()),
        .015+.019*rng(),i%3?'#baddd8':'#fff0c1',up,right,.73);
      paint.push(lights);
    }
  }
  return { id:'object-oasis-'+key as ObjectSource['id'],name:banks[key][0],
    sculptureDetail:detail,sculptEdits:sculpt,paintStrokes:paint };
}
