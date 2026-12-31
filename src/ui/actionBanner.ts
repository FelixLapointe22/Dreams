import type { DreamsEditorController } from '../editor/editorController';
import { PORTS } from '../logic/logicTypes';
import { byId } from './controls';

export function bindActionBanner(editor: DreamsEditorController): () => void {
  const { logic } = editor;
  const root = byId('action-banner');
  const title = byId('action-title');
  const choices = byId('action-choices', 'select');
  choices.onchange = () => logic.chooseOverlap(choices.value);
  const cancel = byId('action-cancel');
  const confirm = byId('action-confirm');
  const mute = byId('action-mute');
  mute.onclick = () => byId('play-mute-btn').click();
  const resize = new ResizeObserver(() => {
    byId('app').style.setProperty('--banner-height', root.offsetHeight + 'px');
  });
  resize.observe(root);
  editor.signal.addEventListener('abort', () => resize.disconnect(), { once: true });

  function show(text: string, back: string, discard: () => void, action?: string, accept?: () => void): void {
    title.textContent = text;
    cancel.textContent = back;
    cancel.onclick = discard;
    confirm.hidden = !action;
    confirm.textContent = action ?? '';
    confirm.onclick = accept ?? null;
    root.hidden = false;
  }

  return () => {
    mute.hidden = !logic.testing;
    choices.hidden = !logic.overlaps.length;
    const pen = editor.interaction.tablet && editor.interaction.fingerMode === 'view';
    const placement = editor.pendingPlacement;
    if (placement) {
      const cancel = () => editor.resolvePlacement(false);
      const commit = () => editor.resolvePlacement(true);
      if (editor.awaitingSecondPoint) {
        show(pen ? 'Posez le second point au Pencil' : 'Touchez le second point', 'Annuler', cancel);
      } else if (placement.kind === 'stamp') {
        const n = placement.preview.length;
        const text = n < placement.requested ? n + ' sur ' + placement.requested + ' · Limite de la scène'
          : n === 1 ? 'Un objet' : n + ' copies';
        show(text, 'Annuler', cancel, n ? 'Poser' + (n > 1 ? ' ' + n : '') : undefined, commit);
      } else {
        show('Empreinte', 'Annuler', cancel, editor.brush.op === 'sub' ? 'Creuser' : 'Poser', commit);
      }
    } else if (editor.brush.mode === 'sculpt' && editor.brush.detailLevel !== undefined &&
        !editor.puppet.isPossessed && !editor.navigation.active) {
      const level = editor.brush.detailLevel;
      const action = level === 1 ? 'Affiner' : level === -1 ? 'Alléger' : 'Réinitialiser';
      const count = editor.splats.getCounts().sculpt.toLocaleString('fr-FR');
      show(action + (editor.objects.busy ? ' · Calcul…' : ' · ' + count + ' points'), 'Terminé', () => editor.setDetailBrush());
    } else if (logic.recording) {
      show('Enregistrement de pose', 'Annuler', () => logic.finishRecording(false),
        'Valider la pose', () => logic.finishRecording(true));
    } else if (logic.testing) {
      mute.textContent = byId('play-mute-btn').textContent;
      show('Test en cours', 'Arrêter', () => logic.stop(),
        editor.guides.pauseEffects ? 'Reprendre' : 'Pause', () => byId('guide-pause-btn').click());
    } else if (logic.overlaps.length) {
      choices.replaceChildren(new Option('Choisir…', ''), ...logic.overlaps.map(({ gadget }) => {
        const index = logic.graph.gadgets.indexOf(gadget) + 1;
        return new Option(PORTS[gadget.kind].label + ' ' + index, gadget.id);
      }));
      show(logic.wiring ? 'Plusieurs destinations' : 'Gadgets superposés', 'Annuler', () => logic.chooseOverlap());
    } else if (logic.wiring || logic.choosingSource) {
      show(logic.wiring ? 'Choisissez la destination' : 'Choisissez la source',
        'Annuler le fil', () => logic.select(logic.selectedId));
    } else if (logic.aiming || logic.placing === 'light') {
      const verb = logic.aiming ? 'Visez la cible' : 'Touchez la zone à éclairer';
      show(verb + (pen ? ' au Pencil' : ''), 'Annuler', () => logic.select(logic.selectedId));
    } else if (logic.placing) {
      show(pen ? 'Placez le gadget au Pencil' : 'Touchez la scène pour placer le gadget', 'Annuler', () => logic.select(logic.selectedId));
    } else if (editor.brush.mode === 'logic' && logic.selected?.kind === 'light' &&
        byId('studio-sidebar').hidden && !editor.puppet.isPossessed) {
      show(logic.selected.type === 'spot' ? 'Spot' : 'Lampe', 'Fermer', () => logic.select(null),
        'Régler', () => logic.onEditLight?.());
    } else {
      root.hidden = true;
    }
  };
}
