import { MathUtils } from 'three';
import { combineMood, families, presets, readMoods, writeMoods, type Family, type Mood } from '../io/moods';
import { decide } from './decision';
import { field, ImageSheet, note, uniqueName } from './imageSheet';
import { button, group, node, toggle } from './qualityControls';

export function moodsPanel(ui: ImageSheet) {
  const { editor } = ui;
  const { atmosphere, visuals, viewport } = editor;
  const view = viewport.currentView();
  let mine: Mood[] = [];
  let available = true;
  try { mine=readMoods(); } catch { available=false; }
  editor.freezePreview = true;
  const { grade,bloom,contact,bounce } = visuals;
  const initial: Mood = {
    id:'',name:'',groups:['sky','image'],
    sky:{ ...atmosphere, ambient:atmosphere.ambient??1, sunShadows:!!atmosphere.sunShadows },
    effects:{ grade,bloom,contact,bounce },
  };
  const original = () => {
    editor.visualPreview = editor.skyPreview = undefined;
    editor.updateAtmosphere();
    editor.splats.setStudioLighting(editor.guides.studioLighting);
  };
  const choices = (list: Family[],selected: Set<Family>,update: ()=>void) => group(...list.map(g =>
    toggle(families[g],()=>selected.has(g),on=>{ if(on) selected.add(g); else selected.delete(g); update(); },'mood-'+g)));

  function store(items: Mood[]) {
    try {
      writeMoods(items,mine);
      mine=items;
      list();
    } catch {
      editor.onMessage?.('Copie locale indisponible. Les cartes existantes sont conservées.',4500);
    }
  }
  async function remove(card: Mood) {
    if (await decide({ title:'Supprimer « '+card.name+' » ?',description:'Les créations conservent leurs réglages.',
      destructive:true,accept:'Supprimer' }) === 'accept' && ui.root.isConnected && ui.sheet.currentPage==='quality') {
      store(mine.filter(item=>item!==card));
    }
  }

  function edit(card: Mood, action: 'copy'|'new'|'rename'|'replace') {
    original();
    const all = [...presets,...mine];
    const create = action==='copy'||action==='new';
    const rename = action==='rename';
    const source = action==='replace' ? initial : card;
    const selected = new Set(source.groups);
    const input = field('Nom de l’ambiance',create ? uniqueName('Ambiance',all) : card.name);
    const error = note('');
    const preview = node('div');
    function update() {
      const result = combineMood(source,selected,atmosphere,visuals);
      preview.replaceChildren(ui.thumbnail(view,result.sky,result.effects));
    }
    const save = async () => {
      const name = input.value.trim();
      if (!name || !selected.size) { error.textContent='Choisissez un nom et au moins un groupe.'; return; }
      if (all.some(p=> (create || p!==card) && p.name.toLowerCase()===name.toLowerCase())) {
        error.textContent='Ce nom existe déjà. Donnez un autre nom à la copie.';
        input.focus();
        return;
      }
      if (action==='replace' && await decide({ title:'Remplacer « '+card.name+' » ?',
        description:'La carte prendra les valeurs actuelles de la scène.',accept:'Remplacer' })!=='accept') return;
      if (!input.isConnected) return;
      const value = { ...source, id:create?MathUtils.generateUUID():card.id, name, groups:[...selected] };
      store(create ? [...mine,value] : mine.map(c=>c===card?value:c));
    };
    ui.show(rename?'Renommer':'Mémoriser une ambiance',input,error,preview);
    if (!rename) ui.root.append(choices(action==='copy'?card.groups:Object.keys(families) as Family[],selected,update));
    if (editor.guides.studioLighting) ui.root.append(note('La carte enregistre l’éclairage de la création.'));
    ui.root.append(group(button('Annuler',list),button('Enregistrer',()=>void save(),'mood-save')));
    update();
  }

  function use(card: Mood) {
    const selected = new Set(card.groups.filter(g=>g!=='movement'));
    let before = false;
    function preview() {
      const {sky,effects} = combineMood(card,selected,atmosphere,visuals);
      editor.skyPreview=before?atmosphere:sky;
      editor.visualPreview=before?visuals:effects;
      editor.splats.setStudioLighting(false);
      editor.updateAtmosphere();
    }
    function apply() {
      const result = combineMood(card,selected,atmosphere,visuals);
      ui.save(result.effects,result.sky);
    }
    ui.show(card.name,button('Toutes les ambiances',list),note('Groupes à appliquer'),
      choices(card.groups,selected,preview),
      toggle('Original / Aperçu',()=>before,v=>{ before=v; preview(); },'mood-original'));
    if (editor.logic.graph.gadgets.some(g=>g.kind==='keyframe'&&Object.keys(g.sky).length)) {
      ui.root.append(note('Les images clés du ciel restent actives en jeu.'));
    }
    if (available) ui.root.append(button('Enregistrer une copie',()=>edit({...card,groups:[...selected]},'copy')));
    ui.root.append(ui.actions(apply));
    preview();
  }

  function list() {
    original();
    ui.show('Ambiances');
    function show(card: Mood, personal: boolean) {
      const {sky,effects} = combineMood(card,new Set(card.groups),atmosphere,visuals);
      const div = node('div','qv-card');
      const pick = button(card.name,()=>use(card));
      pick.dataset.mood = card.id;
      pick.prepend(ui.thumbnail(view,sky,effects));
      div.append(pick,note(card.groups.map(g=>families[g]).join(' · ')));
      if (personal) div.append(group(button('Renommer',()=>edit(card,'rename')),button('Remplacer',()=>edit(card,'replace')),
        button('Supprimer',()=>void remove(card))));
      ui.root.append(div);
    }
    for (const card of presets) show(card,false);
    ui.root.append(node('strong','','Mes ambiances'));
    if (!available) ui.root.append(note('Bibliothèque locale incompatible ou indisponible.'));
    else {
      ui.root.append(button('Mémoriser l’état actuel',()=>edit(initial,'new'),'mood-add'));
      for (const card of mine) show(card,true);
    }
  }
  list();
}
