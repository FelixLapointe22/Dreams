import { MathUtils, Vector2, Vector3 } from 'three';
import type { EditorMode } from '../types.ts';
import type { DreamsEditorController } from './editorController.ts';
import type { StrokeTool } from './tools/strokeTool.ts';
import type { EditorViewport } from './viewport/editorViewport.ts';

const modes: Record<string, EditorMode> = {
  '1': 'sculpt', '2': 'paint', '3': 'coat', '4': 'effects', '5': 'assembly', '6': 'logic',
};
const shortcuts = {
  m: 'mirrorX', k: 'kaleidoscope', s: 'surfaceSnap', g: 'showGrid', ' ': 'pauseEffects',
} as const;

function pressure(event: PointerEvent): number {
  return event.pointerType === 'pen' ? Math.max(0.15, event.pressure) : 1;
}

function changeRadius(editor: DreamsEditorController, viewport: EditorViewport, factor: number): void {
  const { brush } = editor;
  brush.radius = MathUtils.clamp(Number((brush.radius * factor).toFixed(2)), 0.08, 2.2);
  viewport.syncPreview();
  editor.refreshUi();
}

function keyDown(editor: DreamsEditorController, viewport: EditorViewport, event: KeyboardEvent): void {
  if (document.querySelector('dialog[open]')) return;
  const { puppet, logic, brush, guides } = editor;
  const { target, code } = event;
  if (code === 'Escape' && brush.mode === 'logic' && !puppet.isPossessed) {
    logic.cancelTool();
    editor.refreshUi();
    return;
  }
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement ||
      (target instanceof HTMLSelectElement && code !== 'Tab')) return;
  if (code === 'Tab') {
    event.preventDefault();
    if (!event.repeat) editor.togglePlayPossess();
    return;
  }
  if (puppet.isPossessed) {
    puppet.handleKeyDown(event);
    return;
  }
  if (logic.recording) return;

  const key = event.key.toLowerCase();
  if (event.metaKey || event.ctrlKey) {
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
    editor.setMode(modes[key]);
  } else if (key === '[' || key === ']') {
    changeRadius(editor, viewport, key === '[' ? 0.88 : 1.14);
  } else if (key === 'x') {
    brush.op = brush.op === 'add' ? 'sub' : 'add';
    editor.rebuildGhostMeshes();
    editor.refreshUi();
  } else if (Object.hasOwn(shortcuts, key)) {
    event.preventDefault();
    const setting = shortcuts[key as keyof typeof shortcuts];
    guides[setting] = !guides[setting];
    editor.updateGuides();
    editor.refreshUi();
  }
}

/** Route the active pointer to one tool. Leave secondary clicks and Alt drags to OrbitControls. */
export function bindEditorInput(
  editor: DreamsEditorController, viewport: EditorViewport, strokes: StrokeTool, signal: AbortSignal,
): void {
  const dom = viewport.renderer.domElement;
  const { cursor, camera } = viewport;
  const { puppet, logic, brush } = editor;
  const previous = new Vector2();
  let pointer: number | null = null;

  dom.addEventListener('contextmenu', event => event.preventDefault(), { signal });
  dom.addEventListener('pointerdown', event => {
    if (pointer !== null) return;
    if (!puppet.isPossessed) {
      cursor.inside = true;
      viewport.aim(event.clientX, event.clientY);
      if (event.button !== 0 || event.altKey) return;
    }
    event.stopImmediatePropagation();
    pointer = event.pointerId;
    dom.setPointerCapture(pointer);
    previous.set(event.clientX, event.clientY);
    if (puppet.isPossessed) return;
    if (brush.mode === 'logic') {
      logic.pointerDown(cursor.raycaster, cursor.position, event.shiftKey);
      return;
    }

    const viewNormal = camera.getWorldDirection(new Vector3()).negate();
    const result = strokes.begin(
      cursor, cursor.raycaster.ray, viewNormal, event.shiftKey, pressure(event), editor.remainingSplats,
    );
    if (result === 'overBudget') {
      editor.onMessage?.('Espace insuffisant. Retirez un objet ou réduisez la précision.');
      return;
    }
    preview();
    editor.refreshStrokeUi();
  }, { capture: true, signal });

  dom.addEventListener('pointermove', event => {
    if (pointer !== null && pointer !== event.pointerId) return;
    if (puppet.isPossessed) {
      if (pointer !== null) {
        puppet.handlePointerDrag(event.clientX - previous.x, event.clientY - previous.y);
        previous.set(event.clientX, event.clientY);
      }
      return;
    }
    cursor.inside = true;
    // Ignore pen and trackpad jitter, especially near a silhouette where even
    // a single pixel can switch the ray from a foreground object to the floor.
    if (strokes.active && brush.mode !== 'assembly' &&
        Math.hypot(event.clientX - previous.x, event.clientY - previous.y) < 2) return;
    viewport.aim(event.clientX, event.clientY, strokes);
    if (brush.mode === 'logic') logic.pointerMove(cursor.raycaster.ray);
    else if (strokes.move(cursor, pressure(event))) {
      previous.set(event.clientX, event.clientY);
      preview();
    }
  }, { signal });

  function preview(): void {
    // Sculpt has its own immediate overlay. The projection queue requests a
    // repack when the full splats arrive. Other brushes can share placed objects.
    if (!strokes.dragSurface) editor.scheduleStrokePreview();
  }

  function finish(event: PointerEvent): void {
    if (pointer !== event.pointerId) return;
    pointer = null;
    if (dom.hasPointerCapture(event.pointerId)) dom.releasePointerCapture(event.pointerId);
    logic.pointerUp();
    if (!strokes.active) return;
    const clones = strokes.clonePreview;
    strokes.finish();
    // The final paint stroke has exactly the preview's data. Placed clones
    // switch from translucent previews to selected, full-opacity instances.
    if (clones) editor.scheduleStrokePreview();
    editor.refreshStrokeUi();
  }

  dom.addEventListener('pointerup', finish, { signal });
  dom.addEventListener('pointercancel', finish, { signal });
  dom.addEventListener('lostpointercapture', finish, { signal });
  dom.addEventListener('pointerleave', () => {
    if (!strokes.active) {
      cursor.inside = false;
      viewport.syncPreview();
    }
  }, { signal });

  dom.addEventListener('wheel', event => {
    if (!puppet.isPossessed && (!event.shiftKey || brush.mode === 'logic')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (puppet.isPossessed) puppet.handleWheel(event.deltaY);
    else changeRadius(editor, viewport, event.deltaY < 0 ? 1.08 : 0.92);
  }, { capture: true, passive: false, signal });

  window.addEventListener('keydown', event => keyDown(editor, viewport, event), { signal });
  window.addEventListener('keyup', event => puppet.handleKeyUp(event), { signal });
}
