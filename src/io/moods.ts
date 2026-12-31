import { NIGHT } from '../catalog/forest/night.ts';
import type { AtmosphereSettings } from '../types.ts';
import type { SceneVisuals } from '../quality.ts';
import { validateSky } from './sceneSchema.ts';
import { validateVisuals } from './visualSchema.ts';

export const families = {
  sky:'Ciel', image:'Image', movement:'Mouvement', softness:'Douceur du soleil',
  contact:'Ombres de contact', bounce:'Rebond de couleur',
};
export type Family = keyof typeof families;
export interface Mood {
  id: string;
  name: string;
  groups: Family[];
  sky: AtmosphereSettings;
  effects: Pick<SceneVisuals,'grade'|'bloom'|'contact'|'bounce'>;
}

const noon: AtmosphereSettings = { theme:'desert', ambient:.99, sunAzimuth:151, sunElevation:26, sunIntensity:1.37,
  fogDensity:.211, windStrength:.44, sunShadows:true };
const dusk: AtmosphereSettings = { ...noon, theme:'dusk', ambient:.66, sunAzimuth:264, sunElevation:10, sunIntensity:1.15, fogDensity:.32 };
export const presets: Mood[] = [
  { id:'noon', name:'Midi sur le parvis', groups:['sky','image','movement'], sky:noon, effects:{} },
  { id:'dusk', name:'Soleil derrière les gradins', groups:['sky','image','movement'], sky:dusk, effects:{} },
  { id:'copper', name:'Fin de journée cuivrée', groups:['sky','image','movement'], sky:dusk,
    effects:{ grade:{ exposure:.3, temperature:12, contrast:1.05, saturation:.9, highlights:.2 } } },
  NIGHT,
];

export function combineMood(card: Mood, selected: Set<Family>, atmosphere: AtmosphereSettings, original: SceneVisuals) {
  const sky = { ...atmosphere }, effects = { ...original };
  for (const group of card.groups) {
    if (!selected.has(group)) continue;
    switch (group) {
      case 'sky': {
        const { theme,ambient,sunAzimuth,sunElevation,sunIntensity,fogDensity,sunShadows } = card.sky;
        Object.assign(sky,{theme,ambient:ambient??1,sunAzimuth,sunElevation,sunIntensity,fogDensity,sunShadows:!!sunShadows});
        break;
      }
      case 'softness': sky.shadowSoftness=card.sky.shadowSoftness??0; break;
      case 'movement': sky.windStrength=card.sky.windStrength; break;
      case 'image':
        if (card.effects.grade) effects.grade={ ...card.effects.grade };
        else delete effects.grade;
        if (card.effects.bloom) effects.bloom={ ...card.effects.bloom };
        else delete effects.bloom;
        break;
      default: {
        const effect = card.effects[group];
        if (effect) effects[group]={ ...effect };
        else delete effects[group];
      }
    }
  }
  return { sky, effects };
}

const key = 'splatshaper-moods';
export function readMoods(): Mood[] {
  const stored = localStorage.getItem(key);
  if (!stored) return [];
  const {version,items} = JSON.parse(stored);
  if (version !== 1 || !Array.isArray(items)) throw Error('Bibliothèque incompatible');
  const ids = new Set(presets.map(c=>c.id));
  for (const card of items) {
    if (typeof card.id !== 'string' || !card.id || ids.has(card.id) || typeof card.name !== 'string' ||
      !card.name.trim() || card.name.length>60 || !Array.isArray(card.groups) || !card.groups.length ||
      !card.groups.every((g: string) => Object.hasOwn(families,g)) ||
      Object.keys(card.effects).some(k=>!['grade','bloom','contact','bounce'].includes(k))) throw Error('Ambiance incompatible');
    ids.add(card.id);
    validateSky(card.sky);
    validateVisuals(card.effects,new Set());
  }
  return items;
}

export function writeMoods(items: Mood[], previous: Mood[]) {
  if (JSON.stringify(readMoods()) !== JSON.stringify(previous)) throw Error('Bibliothèque modifiée');
  localStorage.setItem(key,JSON.stringify({ version:1,items }));
}
