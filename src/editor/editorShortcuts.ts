import type { EditorMode } from '../types.ts';
import type { DreamsEditorController } from './editorController.ts';

const modes: Record<string, EditorMode> = {
  '1': 'sculpt', '2': 'paint', '3': 'coat', '4': 'effects', '5': 'assembly', '6': 'logic',
};
const shortcuts = {
  m: 'mirrorX', k: 'kaleidoscope', g: 'showGrid', ' ': 'pauseEffects',
} as const;

export function editorShortcut(editor: DreamsEditorController, event: KeyboardEvent): void {
  if (document.querySelector('dialog[open]') || event.defaultPrevented || event.isComposing) return;
  const { puppet, logic, brush, guides, interaction, navigation } = editor;
  const { target, code } = event;
  const checkbox = target instanceof HTMLInputElement && target.type === 'checkbox';
  if (target instanceof HTMLInputElement && !checkbox || target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement || target instanceof HTMLElement && target.isContentEditable) return;
  if (event.key.toLowerCase() === 'h' && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
    if (!event.repeat) editor.setInterfaceHidden(!editor.interfaceHidden);
    return;
  }
  if (editor.interfaceHidden || checkbox) return;
  if (code === 'Tab') {
    // Keep the original shortcut on the canvas. Shift-Tab and focus inside a
    // sheet or dialog are always left to the browser.
    if (navigation.spawn || !interaction.tabToPlay || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
    if (!puppet.isPossessed && target !== document.body && target !== editor.renderer.domElement) return;
    event.preventDefault();
    if (!event.repeat) editor.togglePlayPossess();
    return;
  }
  if (code === 'Space' && target instanceof HTMLElement && target.matches('button:focus-visible, summary')) return;
  if (puppet.isPossessed) {
    puppet.handleKeyDown(event);
    return;
  }
  const plain = !event.altKey && !event.metaKey && !event.ctrlKey;
  if (editor.objects.busy) return;
  if (editor.drawing && !editor.movingSelection) {
    if (plain && code === 'KeyR' && brush.mode === 'sculpt' && brush.form.followStroke) {
      event.preventDefault();
      editor.turnRibbon(event.shiftKey ? -15 : 15);
    }
    return;
  }
  if (!navigation.active && plain && !logic.recording && !editor.objects.selection && event.key.toLowerCase() === 'a') {
    event.preventDefault();
    if (event.repeat) return;
    guides.snapToGrid = !guides.snapToGrid;
    editor.updateGuides();
    if (!editor.drawing) editor.refreshUi();
    return;
  }
  if (editor.drawing) return;
  if (navigation.active) {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (code === 'Escape' || (code === 'KeyF' && navigation.flight) || (code === 'KeyP' && navigation.spawn)) {
      event.preventDefault();
      if (!event.repeat) navigation.finish();
    } else if (code === 'Enter' && navigation.spawn && !(target instanceof HTMLButtonElement)) {
      event.preventDefault();
      if (!event.repeat) document.getElementById('spawn-apply')?.click();
    } else if (navigation.flight?.keyDown(code)) event.preventDefault();
    return;
  }
  if (code === 'Escape') {
    if (editor.pendingPlacement) editor.resolvePlacement(false);
    else if (brush.detailLevel !== undefined) editor.setDetailBrush();
    else if (editor.objects.selection) editor.objects.cancelSelection();
    else if (editor.objects.draft) document.getElementById('cancel-object-btn')?.click();
    else if (brush.mode === 'assembly' && brush.assembly.subTool === 'select' && editor.assembly.selection.multiple) {
      document.getElementById('leave-multi-btn')?.click();
    } else if (brush.mode === 'assembly' && editor.assembly.groups.scope) {
      editor.objects.groupAction('exit');
    } else if (brush.mode === 'logic') {
      logic.cancelTool();
      editor.refreshUi();
    }
    return;
  }
  if (plain && event.code === 'KeyC') {
    if (!event.repeat) navigation.focus(event.shiftKey);
    return;
  }
  if (logic.recording || editor.pendingPlacement || editor.objects.selection) return;

  const key = event.key.toLowerCase();
  if (event.metaKey || event.ctrlKey) {
    if (brush.mode === 'assembly' && brush.assembly.subTool === 'select' && (key === 'd' || key === 'g')) {
      event.preventDefault();
      if (event.repeat) return;
      if (key === 'd') editor.objects.duplicate();
      else editor.objects.groupAction(event.shiftKey ? 'ungroup' : 'group');
      return;
    }
    if (key === 'a' && brush.mode === 'assembly' && brush.assembly.subTool === 'select') {
      event.preventDefault();
      editor.assembly.selectAllClones();
      editor.scheduleStrokePreview();
      editor.refreshUi();
      return;
    }
    if (key === 'z' || key === 'y') {
      event.preventDefault();
      if (key === 'y' || event.shiftKey) editor.redo();
      else editor.undo();
    }
    return;
  }
  if (event.altKey) return;
  if (key === 'f' || key === 'p') {
    if (!event.repeat) navigation.start(key === 'f' ? 'flight' : 'spawn');
  } else if ((key === 'delete' || key === 'backspace') && (brush.mode === 'assembly' || brush.mode === 'logic')) {
    event.preventDefault();
    if (brush.mode === 'assembly') editor.deleteSelectedClone();
    else logic.removeSelected();
  } else if (Object.hasOwn(modes, key)) {
    const next = modes[key];
    if (next !== brush.mode) editor.setMode(next);
  } else if (key === '[' || key === ']') {
    editor.stepRadius(key === '[' ? -.12 : .14);
  } else if (key === 't' && brush.mode === 'sculpt') {
    event.preventDefault();
    if (!event.repeat) editor.toggleApplication();
  } else if (key === 'x') {
    if (brush.detailLevel !== undefined) {
      if (!event.repeat) editor.setDetailBrush(brush.detailLevel === 1 ? -1 : 1);
      return;
    }
    brush.op = brush.op === 'add' ? 'sub' : 'add';
    editor.rebuildGhostMeshes();
    editor.refreshUi();
  } else if (key === 's') {
    if (!event.repeat) editor.toggleSurface();
  } else if (Object.hasOwn(shortcuts, key)) {
    event.preventDefault();
    if (event.repeat) return;
    const setting = shortcuts[key as keyof typeof shortcuts];
    guides[setting] = !guides[setting];
    if (setting !== 'pauseEffects') editor.updateGuides();
    editor.refreshUi();
  }
}
