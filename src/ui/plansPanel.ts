import { MathUtils } from 'three';
import type { CameraPlan, Focus, SceneVisuals } from '../quality';
import { degrees } from './controls';
import { decide } from './decision';
import { field, ImageSheet, metre, note, uniqueName } from './imageSheet';
import { button, group, node, range, toggle } from './qualityControls';

export function plansPanel(ui: ImageSheet) {
  const { editor } = ui;
  const { viewport, visuals } = editor;
  const plans = visuals.plans ?? [];
  const full = plans.length >= 12;

  function save(items: CameraPlan[], opening: string | null | undefined = visuals.opening) {
    const next: SceneVisuals = { ...visuals, plans:items };
    if (!items.length) delete next.plans;
    if (opening) next.opening = opening;
    else delete next.opening;
    ui.save(next);
  }

  function pick(p: CameraPlan) {
    viewport.recall(p);
    ui.close();
    editor.refreshUi();
  }

  async function remove(p: CameraPlan) {
    const home = p.id === visuals.opening;
    if (await decide({ title:'Supprimer « '+p.name+' » ?', accept:'Supprimer', destructive:true,
      description: home ? 'La Galerie reprendra sa dernière vue. Le fichier retrouvera sa vue initiale.' :
      'Vous pourrez annuler la suppression.' }) === 'accept') {
      save(plans.filter(plan => plan !== p),home ? null : visuals.opening);
    }
  }

  function form(action: 'new'|'rename'|'duplicate'|'replace'|'lens', plan?: CameraPlan) {
    const before = viewport.currentView();
    const creating = action === 'new' || action === 'duplicate';
    const optics = action === 'new' || action === 'replace' || action === 'lens';
    const source = plan && action !== 'replace' ? plan : before;
    const draft: CameraPlan = { ...structuredClone(source), fov:source.fov ?? 46,
      name:creating ? uniqueName('Plan',plans) : plan!.name, id: creating ? MathUtils.generateUUID() : plan!.id };
    const title = { new:'Mémoriser cette vue',rename:'Renommer',duplicate:'Dupliquer',replace:'Mettre à jour',lens:'Mise au point' }[action];
    const input = field('Nom du plan',draft.name);
    const reset = () => { if (optics && editor.visuals === visuals && !editor.puppet.isPossessed) viewport.recall(before,false); };
    ui.onLeave(reset);
    if (action === 'lens') viewport.recall(draft,false);
    const message = note('');
    message.setAttribute('role','alert');
    function commit() {
      const name = input.value.trim();
      if (!name || plans.some(p => p.id !== draft.id && p.name.toLowerCase() === name.toLowerCase())) {
        message.textContent = name ? 'Un plan porte déjà ce nom.' : 'Donnez un nom au plan.';
        input.focus();
        return;
      }
      draft.name = name;
      ui.onLeave();
      if (action === 'lens') { viewport.recall(before,false); viewport.recall(draft); }
      save(creating ? [...plans,draft] : plans.map(p => p === plan ? draft : p));
    }
    const previews = node('div',action === 'replace' ? 'qv-pair' : '');
    const update = () => {
      if (optics) viewport.setLens(draft.fov,draft.focus);
      previews.replaceChildren(ui.thumbnail(draft));
      if (action === 'replace') previews.prepend(ui.thumbnail(plan!));
    };
    function draw() {
      ui.show(title,previews,note(action === 'replace' ? 'Cadre enregistré · Cadre actuel' : 'Recadrage de la Galerie · 8 × 5'),input,message);
      update();
      if (optics) {
        ui.root.append(range('Angle de champ vertical','plan-fov',draft.fov,20,90,1,n => {
          draft.fov=n; viewport.setLens(n,draft.focus);
        },degrees,update),button('Revenir à 46°',()=>{ draft.fov=46; draw(); }),
        toggle('Mise au point',()=> !!draft.focus?.enabled,enabled => {
          draft.focus = { distance:MathUtils.clamp(editor.camera.position.distanceTo(editor.controls.target),.1,draft.far-.01),
            blur:.25,...draft.focus,enabled };
          draw();
        },'plan-focus'));
        if (draft.focus?.enabled) focusFields(draft.focus);
      }
      const row = ui.actions(commit,()=>{ reset(); ui.onLeave(); list(); });
      row.lastElementChild!.textContent = creating ? 'Enregistrer' : action === 'replace' ? 'Remplacer' : 'Appliquer';
      ui.root.append(row);
    }

    function focusFields(focus: Focus) {
      const limit = draft.far-.01;
      const fine = node('input');
      const label = node('label','qv-number','Distance en m');
      label.append(fine);
      Object.assign(fine,{ type:'number',min:.1,max:limit,step:.01,value:focus.distance.toFixed(2) });
      const set = (n: number) => {
        focus.distance = MathUtils.clamp(n,.1,limit);
        fine.value = focus.distance.toFixed(2);
        viewport.setLens(draft.fov,focus);
      };
      fine.onchange = () => { if (Number.isFinite(fine.valueAsNumber)) set(fine.valueAsNumber); draw(); };
      ui.root.append(button('Toucher le sujet',()=> editor.pickSurface((ray,uv) => {
        const hit = editor.subjectAt(ray,uv);
        if (!hit) return false;
        set(hit.depth);
        draw();
        editor.hint('Distance nette · '+metre(focus.distance));
        return true;
      }),'pick-focus'),range('Distance nette','focus-distance',focus.distance,.1,limit,.01,set,metre,update),label,
      range('Flou','focus-blur',focus.blur,0,1,.01,v=>{ focus.blur=v; viewport.setLens(draft.fov,focus); },undefined,update),
      toggle('Zone nette',()=>editor.diagnostic==='focus',on=>{ editor.diagnostic=on?'focus':undefined; }),
      note('La bande verte indique la zone nette. La distance reste fixe pendant l’orbite.'));
    }
    draw();
  }

  function list() {
    ui.show('Plans · '+plans.length+'/12');
    ui.root.append(full ? note('Douze plans enregistrés. Mettez à jour une carte existante.') :
      button('Mémoriser cette vue',()=>form('new'),'plan-add'));
    for (const p of plans) {
      const home = visuals.opening === p.id;
      const card = node('div','qv-card');
      const pickPlan = button(p.name+' · '+degrees(p.fov)+(home?' · À l’ouverture':''),()=>pick(p));
      pickPlan.prepend(ui.thumbnail(p));
      pickPlan.dataset.plan = p.id;
      card.append(pickPlan,button('Mise au point',()=>form('lens',p)),
        button('Mettre à jour avec la vue actuelle',()=>form('replace',p)),
        button(home ? 'Retirer de l’ouverture' : 'Utiliser à l’ouverture',()=>save(plans,home ? null : p.id)),
        group(button('Renommer',()=>form('rename',p)),button('Supprimer',()=>void remove(p))));
      if (!full) card.lastElementChild!.append(button('Dupliquer',()=>form('duplicate',p)));
      ui.root.append(card);
    }
  }
  list();
}
