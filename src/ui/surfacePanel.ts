import type { DreamsEditorController } from '../editor/editorController';
import type { ZoneSettings } from '../quality';
import { SPLAT_PROFILES, type SplatProfileId } from '../types';
import { byId, decimal, degrees, percent } from './controls';
import { button, cloneLabels, group, node, range, select, toggle } from './qualityControls';
import { materialPreview } from './materialPreview';
import { decide } from './decision';

export function bindSurfacePanel(editor: DreamsEditorController) {
  const { brush } = editor, z = brush.zone;
  const zone = byId('zone-brush'), recipes = byId('recipe-fields'), edges = byId('edge-fields');
  const swatch = materialPreview(editor);
  let previousSeed: number | undefined;
  let previousRecipe = brush.recipe;
  const changed = () => { editor.rebuildGhostMeshes(); editor.refreshUi(); };
  const percentField = (label: string, key: 'strength' | 'hardness' | 'alignment' | 'sensitivity') =>
    range(label, 'zone-' + key, z[key], key === 'strength' ? .01 : 0, 1, .01, n => { z[key] = n; });
  const channel = (key: 'roughness' | 'waxMetal' | 'glow', label: string) =>
    toggle(label, () => z[key], on => { z[key] = on; }, 'zone-' + key);

  function drawZone() {
    zone.replaceChildren(select('Portée', [['whole','Objet entier'],['zone','Zone']], z.active ? 'zone' : 'whole',
      v => { z.active = v === 'zone'; changed(); }, 'coat-scope'));
    if (!z.active) return;
    zone.append(select('Cible', [['auto','Automatique'],['solid','Sculpture'],['paint','Trait peint']], z.target,
      v => { z.target = v as ZoneSettings['target']; changed(); }, 'zone-target'));
    if (brush.coatChannels.applyFinish && !z.comb) zone.append(group(channel('roughness','Rugosité'),
      channel('waxMetal','Cire / métal'), channel('glow','Lueur')));
    zone.append(percentField('Dureté','hardness'), percentField('Intensité','strength'),
      toggle(z.comb ? 'Effacer la direction' : 'Effacer la retouche', () => z.erase, on => { z.erase = on; }, 'zone-erase'),
      toggle('Peigne', () => z.comb, on => { z.comb = on; changed(); }, 'zone-comb'));
    if (z.comb) zone.append(percentField('Alignement','alignment'),
      range('Dispersion','comb-spread',z.spread,0,45,1,n => { z.spread = n; },degrees),
      toggle('Aperçu des directions',()=>editor.showDirections,on=>{editor.showDirections=on;},'show-directions'),
      node('p','','Glissez dans le sens du grain. L’orientation se voit mieux avec des touches allongées.'));
    zone.append(select('Masque', [['all','Partout'],['ridges','Arêtes'],['grooves','Creux'],['top','Faces supérieures']],
      z.mask, v => { z.mask = v as ZoneSettings['mask']; changed(); }, 'zone-mask'));
    if (z.mask !== 'all') {
      if (z.mask === 'top') zone.append(range('Pente maximale','zone-slope',z.slope,0,90,1,n => { z.slope = n; },degrees));
      else zone.append(range('Largeur','mask-width',z.width,.01,.3,.01,n => { z.width = n; },n => Math.round(n*100)+' cm'),
        percentField('Sensibilité','sensitivity'));
      zone.append(toggle('Inverser', () => z.invert, on => { z.invert = on; }),
        toggle('Voir le masque', () => editor.showMask, on => { editor.showMask = on; }));
    }
    // A user can paint directly in the scene without selecting a group
    // or switching to Objects first. Offer only editable, marked copies.
    const { assembly } = editor;
    const { groups } = assembly;
    const copies = assembly.getClones().filter(c => c.surfaceStrokes?.length &&
      (!groups.scope || groups.unitOf(c.id)));
    if (!copies.length) return;
    const labels = cloneLabels(assembly);
    const names = copies.map(c => [c.id, labels.get(c.id)!] as [string, string]);
    let current = copies.find(c => c.id === assembly.selectedCloneId) ?? copies[0];
    zone.append(select('Retouches par exemplaire', names, current.id,
      id => { current = copies.find(c => c.id === id)!; }, 'zone-copy'));
    zone.append(button('Retouches de cet exemplaire · Tout retirer', async () => {
      const clone = current;
      editor.previewSelectedClone({ surfaceStrokes: undefined }, clone);
      const answer = await decide({ title: 'Retirer les retouches ?', description:
        'Aperçu de la matière partagée sur ' + labels.get(clone.id) + '.',
        accept: 'Tout retirer', destructive: true });
      editor.previewSelectedClone();
      if (answer === 'accept' && assembly.getClones().includes(clone))
        editor.updateSelectedCloneProps({ surfaceStrokes: undefined }, clone);
    }, 'zone-clear-copy'));
  }

  function drawRecipe() {
    const r = brush.recipe;
    if (previousRecipe !== r) {
      previousSeed = undefined;
      previousRecipe = r;
    }
    recipes.replaceChildren(swatch.canvas,select('Seconde touche', [['','Aucune'], ...SPLAT_PROFILES.map(p =>
      [String(p.id), p.label] as [string,string])], String(r.secondary ?? ''), v => {
      if (v === '') delete r.secondary;
      else r.secondary = Number(v) as SplatProfileId;
      drawRecipe();
    }, 'recipe-secondary'));
    if (r.secondary !== undefined) recipes.append(range('Mélange','recipe-mix',r.mix,0,1,.01,n => { r.mix = n; }));
    recipes.append(range('Variation de taille','recipe-size',r.size,0,.25,.01,n => { r.size = n; }, n => '±' + percent(n)),
      range('Valeur du pigment','recipe-value',r.value,0,.12,.01,n => { r.value = n; }, n => '±' + percent(n)),
      range('Empâtement','impasto',r.impasto,0,1,.01,n => { r.impasto = n; }),
      button('Redistribuer', () => {
        previousSeed = r.seed++;
        drawRecipe();
        editor.hint('Nouvelle répartition · ' + r.seed);
      },'recipe-redistribute'));
    if (previousSeed !== undefined) recipes.append(button('Annuler la redistribution', () => {
      r.seed = previousSeed!;
      previousSeed = undefined;
      drawRecipe();
    }));
    swatch.update();
  }
  let edgeCount = 0;
  function drawEdges() {
    if (editor.objects.preparingEdges) {
      edges.replaceChildren(node('p','advice','Calcul des arêtes…'),
        button('Annuler le calcul', () => editor.objects.cancelEdges(), 'cancel-edges'));
      return;
    }
    const settings = editor.sdf.edges;
    const set = (next?: typeof settings) => {
      if (editor.drawing || editor.objects.busy || editor.pendingPlacement) return;
      if (JSON.stringify(settings) === JSON.stringify(next)) return;
      edgeCount = editor.splats.getCounts().sculpt;
      void editor.objects.applyEdges(next);
    };
    edges.replaceChildren(toggle('Préserver les arêtes', () => !!editor.sdf.edges,
      on => set(on ? { strength: .6, angle: 40 } : undefined), 'preserve-edges'));
    if (!settings) return;
    const cost = node('p', 'advice', (editor.objects.draft?.name ?? 'Sculpture libre') + ' · ' +
      (editor.sdf.pending ? 'Calcul…' : (edgeCount ? edgeCount + ' → ' : '') + editor.splats.getCounts().sculpt + ' points'));
    const estimate = (n: number,angle=settings.angle) => {
      cost.textContent = 'Estimation · ' + editor.sdf.estimateEdges({strength:n,angle}).toLocaleString('fr-FR') +
        ' points · calcul au relâchement';
    };
    edges.append(toggle('Voir les zones',()=>editor.showEdges,on=>{editor.showEdges=on;},'show-edges'),
      node('p','advice','Turquoise · arêtes automatiques. Hachures orange · réglages manuels.'),
      range('Force','edge-strength',settings.strength,0,1,.01,estimate,percent,strength => set({ ...settings, strength })),
      range('Angle minimal','edge-angle',settings.angle,15,90,1,angle=>estimate(settings.strength,angle),degrees,angle => set({ ...settings, angle })),
      cost, node('p','','Les ordres de détail manuels gardent la priorité. Rayon actuel · ' + decimal(brush.radius) + ' m'));
  }
  return () => {
    if (!zone.parentElement!.hidden) drawZone();
    if (!byId('section-style-flecks').hidden) drawRecipe();
    if (!edges.hidden) drawEdges();
  };
}
