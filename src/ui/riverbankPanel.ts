import type { DreamsEditorController } from '../editor/editorController';
import { bankKeys, banks, bankMaterials, riverbank, type BankKey } from '../catalog/riverbank';
import manifest from '../catalog/riverbank/manifest.json';
import { defaultRecipe } from '../quality';
import { SPLAT_PROFILES } from '../types';
import { byId, percent, pressed } from './controls';
import { button, node, select } from './qualityControls';
import { field, note } from './imageSheet';
import type { ToolSheet } from './toolSheet';

const pictures = import.meta.glob<string>('../catalog/riverbank/*.webp',{ eager:true, query:'?url', import:'default' });
const normalize = (str: string) => str.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const metres = (n: number) => n.toLocaleString('fr-FR',{maximumFractionDigits:2});

export function bindRiverbank(editor: DreamsEditorController, sheet: ToolSheet) {
  const { brush } = editor;
  const choices = byId('oasis-materials');
  const palette = byId('oasis-palette');
  palette.onclick = () => {
    choices.hidden = !choices.hidden;
    palette.setAttribute('aria-expanded',String(!choices.hidden));
  };
  const feedback = note('');
  const swatches: HTMLButtonElement[] = [];
  for (const [name,colorHex,profile,roughness,waxMetal,glow] of bankMaterials) {
    const swatch = button(name,()=>{
      Object.assign(brush,{colorHex,profile,roughness,waxMetal,glow,recipe:{...defaultRecipe}});
      feedback.textContent = SPLAT_PROFILES.find(p=>p.id===profile)!.label+' · Rugosité '+percent(roughness)+
        ' · Finition '+percent(waxMetal)+' · Lueur '+percent(glow);
      swatches.forEach(b=>pressed(b,b===swatch));
      editor.rebuildGhostMeshes();
      editor.refreshUi();
    });
    const color=node('i');
    color.style.backgroundColor=colorHex;
    swatch.prepend(color);
    swatches.push(swatch);
    choices.append(swatch);
  }
  choices.append(feedback);

  const root = byId('oasis-kit'), open=byId('oasis-open');
  const search = field('Rechercher dans la collection','');
  search.type='search';
  const cards=node('div','oasis-grid');
  const empty = node('div','stack');
  let category='Tout';
  const categories = ['Tout',...new Set(bankKeys.map(k=>banks[k][1]))];
  const filter=select('Famille',categories.map(c=>[c,c]),category,v=>{ category=v; list(); },'oasis-family');
  function picture(key: BankKey) {
    const img=node('img');
    img.alt='';
    img.onerror=()=>img.hidden=true;
    img.src=pictures['../catalog/riverbank/'+key+'.webp'];
    return img;
  }
  function stats(key: BankKey,full=false) {
    const { size,count,animated,decorative } = manifest[key];
    return note((full?size.map(metres).join(' × '):metres(Math.max(...size)))+' m · '+count.toLocaleString('fr-FR')+
      ' points'+(animated?' · Animé':'')+(decorative?' · Décoratif':''));
  }
  function place(key: BankKey) {
    try {
      if (editor.objects.use(riverbank(key))) {
        list();
        sheet.close(true);
      }
    } catch {
      editor.onMessage?.('Ce modèle est indisponible. Choisissez une autre carte.',3600);
    }
  }
  function show(key: BankKey) {
    root.replaceChildren(button('Retour à la collection',list),picture(key),node('strong','',banks[key][0]),
      stats(key,true),note('Appui au centre de la base · '+banks[key][2]),
      button('Placer',()=>place(key),'oasis-place'));
    if (manifest[key].count>editor.remainingSplats) root.append(note('Espace insuffisant pour ce modèle.'));
  }
  function list() {
    cards.replaceChildren();
    if (search.parentElement !== root) root.replaceChildren(search,filter,cards,empty);
    empty.replaceChildren();
    const query=normalize(search.value);
    for (const key of bankKeys) {
      const [name,family]=banks[key];
      if (category!=='Tout' && family!==category || !normalize(banks[key].join(' ')).includes(query)) continue;
      const card = button(name,()=>show(key));
      card.dataset.oasis=key;
      card.prepend(picture(key));
      card.append(stats(key));
      cards.append(card);
    }
    empty.hidden = !!cards.childElementCount;
    if (!cards.childElementCount) empty.append(note('Aucun modèle trouvé.'),button('Effacer le filtre',()=>{
      category='Tout'; search.value=''; filter.querySelector('select')!.value=category; list(); search.focus();
    }));
  }
  search.oninput = list;
  open.setAttribute('aria-expanded','false');
  open.onclick = () => {
    root.hidden=!root.hidden;
    open.setAttribute('aria-expanded',String(!root.hidden));
    if (!root.hidden) list();
  };
}
