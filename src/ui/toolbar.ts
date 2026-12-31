import type { DreamsEditorController } from '../editor/editorController';
import { buttons, byId, describe, pressed } from './controls';
import { decide } from './decision';
import { FilePanel } from './filePanel';
import { ToolSheet } from './toolSheet';
import { bindSurfacePanel } from './surfacePanel';
import { bindImagePanel } from './imagePanel';
import { bindLights } from './lights';
import { bindRiverbank } from './riverbankPanel';
import { bindObjectPanel } from './objectPanel';

/** The edge tab owns the whole press, even over a control that will reappear. */
function bindInterfaceVisibility(editor: DreamsEditorController, app: HTMLElement) {
  const hide = byId('quick-hide', 'button');
  const restore = byId('restore-interface', 'button');
  const { signal } = editor;
  let fromMenu = false;
  let pointer: number | undefined;
  const cancel = () => { pointer = undefined; };
  hide.onclick = () => {
    fromMenu = true;
    editor.setInterfaceHidden(true);
    if (!editor.interfaceHidden) fromMenu = false;
  };
  restore.onpointerdown = event => {
    if (event.button !== 0 || !event.isPrimary) return;
    pointer = event.pointerId;
    restore.setPointerCapture(event.pointerId);
  };
  restore.onpointerup = event => {
    if (event.pointerId !== pointer) return;
    const rect = restore.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientY < rect.top ||
        event.clientX >= rect.right || event.clientY >= rect.bottom) return cancel();
    // Touch clicks are hit-tested again after pointerup. Keep the tab in
    // place through that click so it cannot hit Play underneath. Some pens
    // send no compatibility click, so finish those on the following frame.
    if (event.pointerType === 'pen') requestAnimationFrame(() => {
      if (!signal.aborted && pointer === event.pointerId) editor.setInterfaceHidden(false);
    });
  };
  restore.onpointercancel = cancel;
  window.addEventListener('blur', cancel, { signal });
  window.addEventListener('resize', cancel, { signal });
  document.addEventListener('visibilitychange', cancel, { signal });
  restore.onclick = event => {
    if (!event.detail || pointer !== undefined) editor.setInterfaceHidden(false);
  };

  return () => {
    hide.disabled = !editor.canHideInterface;
    const hidden = editor.interfaceHidden;
    if (app.classList.contains('observing') === hidden) return;
    cancel();
    app.classList.toggle('observing', hidden);
    restore.hidden = !hidden;
    if (hidden) {
      byId('studio-message').classList.add('hidden');
      restore.focus({ preventScroll: true });
    } else {
      const target = fromMenu ? byId('settings-btn') : editor.renderer.domElement;
      target.focus({ preventScroll: true });
      fromMenu = false;
    }
  };
}

export function bindToolbar(editor: DreamsEditorController) {
  const sheet = new ToolSheet(editor);
  const files = new FilePanel(editor, () => sheet.close(true));
  const objects = bindObjectPanel(editor, sheet);
  bindRiverbank(editor,sheet);
  const lights = bindLights(editor, sheet);
  const quality = bindImagePanel(editor, sheet);
  const surface = bindSurfacePanel(editor);
  const project = byId('project-btn', 'button');
  const name = project.querySelector('span')!;
  editor.confirmLostMarks = async count => await decide({
    title: 'Retirer les retouches sans support ?', description: count + ' retouche(s) sur les exemplaires concernés.',
    accept: 'Retirer et terminer', destructive: true,
  }) === 'accept';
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
  const syncVisibility = bindInterfaceVisibility(editor, app);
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
  fold.onclick = () => {
    sheet.close();
    editor.interaction.paletteFolded = !editor.interaction.paletteFolded;
    editor.refreshUi();
  };
  for (const id of ['reset-view-btn', 'quick-reset']) {
    byId(id).onclick = () => {
      sheet.close(true);
      editor.resetCameraView();
      editor.refreshUi();
    };
  }

  function syncActions(): void {
    if (editor.drawing) return;
    const locked = !editor.canManageFiles;
    project.disabled = files.button.disabled = play.disabled = locked;
    byId('quick-reset', 'button').disabled = !!editor.pendingPlacement || editor.objects.busy || !!editor.logic.engine;
    const dirty = editor.dirty;
    project.classList.toggle('dirty', dirty);
    describe(project, 'Projet · ' + editor.projectName + (dirty ? ' · Modifications non enregistrées' : ''));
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
    quality();
    syncVisibility();
    name.textContent = editor.projectName;
    if (playing && !app.classList.contains('playing')) byId('studio-message').classList.add('hidden');
    app.classList.toggle('playing', playing);
    const { tablet, paletteFolded } = editor.interaction;
    app.classList.toggle('touch', editor.interaction.hasTouch);
    fold.hidden = !tablet;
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
    surface();
    for (const tab of tabs) pressed(tab, tab.dataset.mode === mode);
  }
  return { sync, files };
}
