import type { DreamsEditorController } from '../editor/editorController';
import { neutralGrade, type SceneVisuals } from '../quality';
import { byId, decimal, percent } from './controls';
import { button, group, range, toggle } from './qualityControls';
import { ImageSheet, metre, note } from './imageSheet';
import { plansPanel } from './plansPanel';
import { moodsPanel } from './moodsPanel';
import { fogPanel } from './fogPanel';
import type { ToolSheet } from './toolSheet';

function gradePanel(ui: ImageSheet) {
  const { editor } = ui;
  const grade = { ...editor.visuals.grade ?? neutralGrade };
  function preview(original = false) {
    const next: SceneVisuals = { ...editor.visuals, grade };
    if (Object.entries(neutralGrade).every(([k,n]) => grade[k as keyof typeof grade] === n)) delete next.grade;
    editor.visualPreview = original ? undefined : next;
    return next;
  }
  function render() {
    ui.show('Étalonnage',
      note('Touchez un libellé pour remettre ce réglage à zéro.'),
      range('Exposition','exposure',grade.exposure,-3,3,.1,n => { grade.exposure=n; preview(); },n => decimal(n)+' IL',undefined,0),
      range('Température','temperature',grade.temperature,-100,100,1,n => { grade.temperature=n; preview(); },String,undefined,0),
      range('Contraste','contrast',grade.contrast,.5,1.5,.01,n => { grade.contrast=n; preview(); },percent,undefined,1),
      range('Saturation','saturation',grade.saturation,0,1.6,.01,n => { grade.saturation=n; preview(); },percent,undefined,1),
      range('Hautes lumières','highlights',grade.highlights,0,1,.01,n => { grade.highlights=n; preview(); },percent,undefined,0),
      group(button('Neutre', () => { Object.assign(grade,neutralGrade); render(); })));
    ui.root.lastElementChild!.append(ui.compare(preview));
    ui.root.append(ui.actions(() => ui.save(preview())));
    preview();
  }
  render();
}

function effectPanel(ui: ImageSheet,key: 'bloom'|'contact'|'bounce') {
  const { editor } = ui;
  const bloom = key === 'bloom', bounce = key === 'bounce';
  const name = byId('image-'+key).textContent!;
  let active = !!editor.visuals[key];
  const glow = { ...editor.visuals.bloom ?? { threshold:1.1, intensity:.2, extent:.02 } };
  const diffuse = { ...(bounce ? editor.visuals.bounce : editor.visuals.contact) ??
    (bounce ? { strength:.25, radius:2 } : { strength:.35, radius:.25 }) };
  const mode = bloom ? 'sources' : 'bounce';
  let inspect = false;
  function preview(compare = false) {
    const next: SceneVisuals = { ...editor.visuals };
    if (active && !compare) {
      if (bloom) next.bloom = glow;
      else next[key] = diffuse;
    } else delete next[key];
    if (bounce) editor.compareBounce = active && compare;
    editor.diagnostic = active && !compare && inspect ? mode : undefined;
    editor.visualPreview = next;
    return next;
  }
  function render() {
    ui.show(name,toggle('Activer',()=> active, v => { active=v; inspect=false; render(); },'effect-enabled'));
    if (active) {
      if (bloom) ui.root.append(
        range('Seuil','bloom-threshold',glow.threshold,.25,4,.01,v => { glow.threshold=v; preview(); },decimal),
        range('Intensité','bloom-intensity',glow.intensity,0,1,.01,v => { glow.intensity=v; preview(); }),
        range('Étendue','bloom-extent',glow.extent,.005,.08,.001,v => { glow.extent=v; preview(); },
          n=> (n*100).toLocaleString('fr-FR')+' %'),
        note('Si tout est noir dans les sources, baissez le seuil ou augmentez la lueur d’une matière.'));
      else ui.root.append(
        range('Force',key+'-strength',diffuse.strength,0,1,.01,v => { diffuse.strength=v; preview(); }),
        range('Portée',key+'-radius',diffuse.radius,bounce ? .5 : .03, bounce ? 6 : 1, bounce ? .1 : .01,
          v => { diffuse.radius=v; preview(); },metre));
      if (bounce) ui.root.append(note('Expérimental · Éclairage diffus du soleil sur le décor fixe.'));
      if (bloom || bounce) ui.root.append(toggle(bloom?'Voir les sources':'Rebond seul',()=> inspect,
        value => { inspect=value; preview(); },'effect-diagnostic'));
      ui.root.append(group(ui.compare(preview),button('Réinitialiser',()=>{ active=inspect=false; render(); })));
    }
    ui.root.append(ui.actions(() => ui.save(preview())));
    preview();
  }
  render();
}

export function bindImagePanel(editor: DreamsEditorController, sheet: ToolSheet) {
  const panel = new ImageSheet(editor,sheet);
  for (const key of ['contact','bounce','bloom'] as const) {
    const id = 'image-'+key;
    byId(id).onclick = () => panel.open(id,()=> effectPanel(panel,key));
  }
  byId('image-grade').onclick = () => panel.open('image-grade',()=>gradePanel(panel));
  byId('camera-plans').onclick = () => panel.open('camera-plans',()=>plansPanel(panel));
  byId('image-moods').onclick = () => panel.open('image-moods',()=>moodsPanel(panel));
  byId('image-fog').onclick = () => panel.open('image-fog',()=>fogPanel(panel));
  return () => panel.sync();
}
