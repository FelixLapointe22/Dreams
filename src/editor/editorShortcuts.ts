import type { EditorMode } from '../types.ts';
import type { DreamsEditorController } from './editorController.ts';

const modes: Record<string, EditorMode> = {
  '1': 'sculpt', '2': 'paint', '3': 'coat', '4': 'effects', '5': 'assembly', '6': 'logic',
};
const shortcuts = {
  m: 'mirrorX', k: 'kaleidoscope', s: 'surfaceSnap', g: 'showGrid', ' ': 'pauseEffects',
} as const;

export function editorShortcut(editor: DreamsEditorController, event: KeyboardEvent): void {
  if (document.querySelector('dialog[open]') || event.defaultPrevented || event.isComposing) return;
  const { puppet, logic, brush, guides, interaction } = editor;
  const { target, code } = event;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement ||
      target instanceof HTMLElement && target.isContentEditable) return;
  if (code === 'Tab') {
    // Keep the original shortcut on the canvas. Shift-Tab and focus inside a
    // sheet or dialog are always left to the browser.
    if (!interaction.tabToPlay || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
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
  if (editor.drawing || editor.objects.busy) return;
  if (code === 'Escape') {
    if (editor.pendingPlacement) editor.resolvePlacement(false);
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
  if ((key === 'delete' || key === 'backspace') && (brush.mode === 'assembly' || brush.mode === 'logic')) {
    event.preventDefault();
    if (brush.mode === 'assembly') editor.deleteSelectedClone();
    else logic.removeSelected();
  } else if (Object.hasOwn(modes, key)) {
    const next = modes[key];
    if (next !== brush.mode) editor.setMode(next);
  } else if (key === '[' || key === ']') {
    editor.stepRadius(key === '[' ? -.12 : .14);
  } else if (key === 'x') {
    brush.op = brush.op === 'add' ? 'sub' : 'add';
    editor.rebuildGhostMeshes();
    editor.refreshUi();
  } else if (Object.hasOwn(shortcuts, key)) {
    event.preventDefault();
    const setting = shortcuts[key as keyof typeof shortcuts];
    guides[setting] = !guides[setting];
    if (setting !== 'pauseEffects') editor.updateGuides();
    editor.refreshUi();
  }
}
