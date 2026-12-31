import type { DreamsEditorController } from '../editor/editorController';
import { SCENE_PRESETS } from '../editor/presets';
import { buttons, byId, describe, pressed } from './controls';
import { decide } from './decision';
import { FilePanel } from './filePanel';
import { ToolSheet } from './toolSheet';
import { bindLights } from './lights';
import { bindObjectPanel } from './objectPanel';

export function bindToolbar(editor: DreamsEditorController) {
  const sheet = new ToolSheet(editor);
  const files = new FilePanel(editor, () => sheet.close(true));
  const objects = bindObjectPanel(editor, sheet);
  const lights = bindLights(editor, sheet);
  const project = byId('project-btn', 'button');
  const name = project.querySelector('span')!;
  const preset = byId('preset-select', 'select');
  const localScene = new Option('', '');
  localScene.disabled = true;
  for (const scene of SCENE_PRESETS) preset.add(new Option(scene.name, scene.id));
  preset.onchange = () => {
    const found = SCENE_PRESETS.find(scene => scene.id === preset.value);
    preset.value = editor.presetId ?? '';
    if (found) void files.openPreset(found);
  };
  const reload = byId('reload-preset');
  reload.onclick = () => {
    const current = SCENE_PRESETS.find(scene => scene.id === editor.presetId);
    if (current) void files.openPreset(current);
  };

  editor.confirmRemoval = async (kind, count, objects = 1) => {
    const object = kind === 'object';
    const links = object ? (count === 1 ? 'gadget sera détaché' : 'gadgets seront détachés')
      : (count === 1 ? 'fil sera retiré' : 'fils seront retirés');
    const result = await decide({
      title: objects > 1 ? 'Supprimer les ' + objects + ' objets ?' : object ? 'Supprimer cet objet ?' : 'Supprimer ce gadget ?',
      description: (count ? count + ' ' + links + '. ' : '') + 'Vous pourrez annuler cette suppression.',
      accept: !count ? 'Supprimer' : object ? 'Supprimer et détacher' : 'Supprimer avec les fils',
      destructive: true,
    });
    return result === 'accept';
  };

  const app = byId('app');
  const play = byId('possess-play-btn', 'button');
  const playBanner = byId('play-hud-banner');
  const leave = byId('unpossess-btn');
  const undo = byId('undo-btn', 'button');
  const redo = byId('redo-btn', 'button');
  const tabs = buttons('.mode-tab');
  const editOnly = ['project-actions', 'editor-mode-nav', 'settings-btn', 'palette'].map(id => byId(id));
  const selectionActions = buttons('[data-assembly], [data-application], #application-btn, [data-series], [data-form-preset=ribbon]');

  // Do not invalidate the whole dock while a frame is being drawn. Capture
  // competing contacts here. The thumb can still adjust radius and pressure.
  const blocked = new Set<number>();
  app.addEventListener('pointerdown', event => {
    blocked.delete(event.pointerId);
    if (!editor.drawing || event.target === editor.renderer.domElement ||
        event.target instanceof Element && event.target.closest('.track, #object-handles, #twist-grip')) return;
    blocked.add(event.pointerId);
    event.stopImmediatePropagation();
    event.preventDefault();
  }, { capture: true, signal: editor.signal });
  app.addEventListener('pointerup', event => {
    const { pointerId } = event;
    if (blocked.has(pointerId)) window.setTimeout(() => blocked.delete(pointerId), 500);
  }, { capture: true, signal: editor.signal });
  app.addEventListener('pointercancel', event => blocked.delete(event.pointerId),
    { capture: true, signal: editor.signal });
  app.addEventListener('click', event => {
    if (blocked.delete(event.pointerId) || editor.drawing) {
      event.stopImmediatePropagation();
      event.preventDefault();
    }
  }, { capture: true, signal: editor.signal });

  play.onclick = () => editor.togglePlayPossess(true);
  leave.onclick = () => editor.togglePlayPossess(false);
  undo.onclick = () => editor.undo();
  redo.onclick = () => editor.redo();
  const fold = byId('fold-palette');
  const tabletFiles = byId('tablet-files', 'button');
  const tabletReset = byId('tablet-reset');
  fold.onclick = () => {
    sheet.close();
    editor.interaction.paletteFolded = !editor.interaction.paletteFolded;
    editor.refreshUi();
  };
  tabletFiles.onclick = () => files.open();
  tabletReset.onclick = () => {
    sheet.close();
    editor.resetCameraView();
    editor.refreshUi();
  };
  byId('reset-view-btn').onclick = () => {
    editor.resetCameraView();
    editor.refreshUi();
  };

  function syncActions(): void {
    if (editor.drawing) return;
    const locked = !editor.canManageFiles;
    project.disabled = tabletFiles.disabled = files.button.disabled = play.disabled = locked;
    const dirty = editor.dirty;
    project.classList.toggle('dirty', dirty);
    for (const id of ['project-state', 'file-state']) {
      const state = byId(id);
      state.hidden = !dirty;
      state.textContent = dirty ? 'Modifications non enregistrées' : '';
      state.classList.toggle('advice', dirty);
    }
    const historyLocked = locked && !editor.objects.draft || !!editor.pendingPlacement || editor.objects.busy;
    undo.disabled = historyLocked || !editor.canUndo();
    redo.disabled = historyLocked || !editor.canRedo();
    const pending = !!editor.pendingPlacement;
    byId('slider-detail', 'input').disabled = pending || !!editor.objects.selection || editor.objects.busy;
    for (const button of selectionActions) button.disabled = pending;
    for (const tab of tabs) tab.disabled = editor.objects.busy || !!editor.objects.selection ||
      (!!editor.objects.draft && (tab.dataset.mode === 'assembly' || tab.dataset.mode === 'logic')) ||
      (pending || !!editor.logic.recording) && tab.dataset.mode !== editor.brush.mode;
  }
  editor.onStrokeSync(syncActions);

  function sync(): void {
    const { mode } = editor.brush;
    const playing = editor.puppet.isPossessed;
    syncActions();
    sheet.render();
    if (editor.presetId === null) {
      localScene.text = editor.projectName;
      if (!localScene.isConnected) preset.prepend(localScene);
    } else localScene.remove();
    reload.hidden = editor.presetId === null;
    name.textContent = editor.projectName;
    describe(project, 'Projet · ' + editor.projectName);
    preset.value = editor.presetId ?? '';
    byId('preset-description').textContent = SCENE_PRESETS.find(scene => scene.id === editor.presetId)?.description ?? '';
    if (playing && !app.classList.contains('playing')) byId('studio-message').classList.add('hidden');
    app.classList.toggle('playing', playing);
    const { tablet, paletteFolded } = editor.interaction;
    app.classList.toggle('touch', editor.interaction.hasTouch);
    tabletReset.hidden = tabletFiles.hidden = fold.hidden = !tablet;
    byId('palette').classList.toggle('folded', tablet && paletteFolded);
    fold.setAttribute('aria-expanded', String(!paletteFolded));
    describe(fold, paletteFolded ? 'Déplier la palette' : 'Replier la palette');
    app.classList.toggle('right-handed', editor.interaction.paletteRight);
    play.hidden = playing || !!editor.objects.draft;
    project.hidden = !!editor.objects.draft;
    leave.hidden = !playing;
    playBanner.classList.toggle('hidden', !playing);
    for (const node of editOnly) node.hidden = playing;
    if (mode === 'assembly' && !editor.objects.selection) byId('palette').hidden = true;
    objects();
    lights();
    for (const tab of tabs) pressed(tab, tab.dataset.mode === mode);
  }
  return { sync, files };
}
