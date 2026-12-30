import { Vector2, Vector3 } from 'three';
import type { DreamsEditorController } from './editorController.ts';
import { editorShortcut } from './editorShortcuts.ts';
import { effectiveRadius } from './tools/brushGeometry.ts';
import type { StrokeTool } from './tools/strokeTool.ts';
import type { TransformKind } from './tools/cloneTransform.ts';
import type { EditorViewport } from './viewport/editorViewport.ts';
import type { FreeCamera } from './viewport/freeCamera.ts';
import { TouchCamera } from './viewport/touchCamera.ts';

interface Press {
  id: number;
  type: string;
  start: PointerEvent;
  last: Vector2;
  started: boolean;
  dragging?: boolean;
  adjusting: boolean;
  play: boolean;
  flight?: FreeCamera;
  handle?: TransformKind;
}

/** Only contacts starting on the canvas or its handles participate. Mouse
 * orbit and pan are delegated to OrbitControls. Touch owns its entire sequence
 * so a second finger can cancel work before handing off to the camera. */
export function bindEditorInput(
  editor: DreamsEditorController, viewport: EditorViewport, strokes: StrokeTool, signal: AbortSignal,
): void {
  const dom = viewport.renderer.domElement;
  const aimGuide = document.createElement('i');
  aimGuide.className = 'touch-aim';
  aimGuide.hidden = true;
  aimGuide.setAttribute('aria-hidden', 'true');
  dom.after(aimGuide);
  signal.addEventListener('abort', () => aimGuide.remove(), { once: true });
  const { cursor, camera } = viewport;
  const { puppet, logic, brush, guides, interaction, navigation } = editor;
  const touchCamera = new TouchCamera(viewport);
  const fingers = new Map<number, Vector2>();
  let navigating = false;
  let pinched = false;
  let active: Press | null = null;
  let wait = 0;
  let buffered: PointerEvent[] = [];
  const startSize = new Vector2();
  const continuous = () => brush.mode === 'paint' || (brush.mode === 'sculpt' && brush.application === 'smear');
  const mouseStroke = () => active?.type === 'mouse' && !active.play && strokes.active &&
    (continuous() || strokes.movingClones);
  const placementTool = () => brush.mode === 'sculpt' && brush.application === 'stamp'
    || brush.mode === 'assembly' && !editor.objects.selection && brush.assembly.subTool === 'stamp';

  function pressure(event: PointerEvent): number {
    if (interaction.constantRadius || event.pointerType !== 'pen' || !event.pressure) return 1;
    return Math.max(.15, event.pressure);
  }

  function aim(event: PointerEvent, drag = false): void {
    const { clientX: x, clientY: y } = event;
    const offset = event.pointerType === 'touch' && placementTool() && interaction.offsetAim ? (y < 40 ? 28 : -28) : 0;
    cursor.inside = true;
    if (!viewport.anchor) viewport.pressure = pressure(event);
    viewport.aim(x, y + offset, drag ? strokes : undefined);
    if (offset && interaction.showCursor) {
      aimGuide.hidden = false;
      aimGuide.style.transform = `translate(${x}px, ${y}px) scaleY(${Math.sign(offset)})`;
    }
  }

  function preview(): void {
    // SDF projection schedules the full repack. Immediate previews for
    // everything else are coalesced into a single repack per displayed frame.
    if (!strokes.dragSurface && strokes.placement?.kind !== 'imprint') editor.scheduleStrokePreview();
  }

  function begin(): void {
    if (!active || active.started) return;
    clearTimeout(wait);
    const event = active.start;
    active.started = true;
    aim(event, active.adjusting);
    const vertical = event.shiftKey || (brush.mode === 'assembly' && interaction.dragPlane === 'view');
    if (editor.objects.selection) {
      // Pick on release. A second finger can still cancel and orbit.
    } else if (brush.mode === 'logic') {
      logic.pointerDown(cursor.raycaster, cursor.position, vertical, event.pointerType === 'touch');
    } else if (active.adjusting) {
      viewport.anchor = null;
      viewport.pressure = pressure(event);
      strokes.resume(cursor, pressure(event));
      viewport.syncPreview();
      preview();
    } else if (brush.mode === 'coat' && !Object.values(brush.coatChannels).some(Boolean)) {
      editor.onMessage?.('Choisissez au moins une propriété.');
    } else if (brush.mode === 'coat' && cursor.onClone && !brush.coatChannels.applyTint) {
      editor.hint('Seule la teinte peut être appliquée à un objet.');
    } else if (brush.mode === 'paint' && guides.surfaceSnap && !cursor.onSurface) {
      editor.hint('Aucune surface ici. Choisissez Air pour peindre dans le vide.');
    } else if (brush.mode === 'sculpt' && brush.op === 'sub' && !cursor.onSurface) {
      editor.hint('Visez une sculpture pour la creuser.');
    } else {
      const result = strokes.begin(cursor, cursor.raycaster.ray,
        camera.getWorldDirection(new Vector3()).negate(), vertical, pressure(event), editor.remainingSplats, event.shiftKey);
      if (result === 'overBudget') editor.onMessage?.('Espace insuffisant. Retirez un objet ou réduisez la précision.');
      else preview();
    }
    const samples = buffered;
    buffered = [];
    for (const sample of samples) move(sample);
  }

  /** Sample the screen path, not a straight line between two hits in space.
   * Re-picking the original surface keeps distant islands and gaps separate. */
  function draw(last: Vector2, event: PointerEvent, distance: number): void {
    const rect = dom.getBoundingClientRect();
    const from = viewport.pressure;
    // A released Pencil reports zero pressure. Keep the last in-contact size.
    const to = event.type === 'pointerup' ? from : pressure(event);
    const radius = effectiveRadius(brush.mode, brush.radius, Math.min(from, to));
    const depth = Math.max(camera.near, camera.position.distanceTo(cursor.position));
    const pixels = radius * camera.projectionMatrix.elements[5] * rect.height / (2 * depth);
    // Half a projected radius, bounded to avoid excessive raycasts on a
    // window-sized jump. StrokeTool still enforces world-space spacing.
    const fine = brush.radius < .08;
    const step = Math.max(fine ? .25 : 2, Math.min(10, pixels * .5));
    const count = Math.min(fine ? 512 : 64, Math.ceil(distance / step));
    for (let i = 1; i <= count; i++) {
      const t = i / count;
      const x = last.x + (event.clientX - last.x) * t;
      const y = last.y + (event.clientY - last.y) * t;
      cursor.update(x, y, rect, camera, viewport.controls.target, strokes);
      if (brush.mode === 'paint' && guides.surfaceSnap && !cursor.onSurface) strokes.breakRibbon();
      else if (brush.mode === 'sculpt' && brush.op === 'sub' && !cursor.onSurface) continue;
      else if (strokes.move(cursor, from + (to - from) * t)) preview();
    }
    viewport.pressure = to;
    viewport.syncPreview();
  }

  function move(event: PointerEvent): void {
    if (!active) return;
    if (active.handle) {
      editor.handles.move(event.clientX, event.clientY, event.shiftKey);
      return;
    }
    const { last } = active;
    const dx = event.clientX - last.x;
    const dy = event.clientY - last.y;
    if (active.play || active.flight || navigation.spawn) {
      if (active.play) puppet.handlePointerDrag(dx, dy);
      else if (active.flight) {
        if (active.flight === navigation.flight) active.flight.turn(dx, dy);
      } else if (dx || dy) navigation.aim(event.clientX, event.clientY);
      last.set(event.clientX, event.clientY);
      return;
    }
    const distance = Math.hypot(dx, dy);
    if (!active.started) {
      buffered.push(event);
      if (distance >= 6) begin();
      return;
    }
    // Wait for deliberate movement before turning a selection tap into a
    // translation. Keep last at the original press until then.
    if (strokes.movingClones && !active.dragging) {
      if (distance < (active.type === 'touch' ? 6 : 3)) return;
      active.dragging = true;
    }
    // A one-pixel jitter at a silhouette can switch from a rock to the floor.
    if (strokes.active && brush.mode !== 'assembly' && distance < 2) return;
    if (strokes.active && continuous()) draw(last, event, distance);
    else {
      aim(event, true);
      if (brush.mode === 'logic') logic.pointerMove(cursor.raycaster.ray);
      else if (strokes.placement?.kind === 'imprint') strokes.aimImprint(cursor, pressure(event));
      else if (brush.mode === 'coat' && cursor.onClone && !brush.coatChannels.applyTint) return;
      else if (strokes.move(cursor, pressure(event))) preview();
    }
    last.set(event.clientX, event.clientY);
  }

  function end(cancel: boolean): void {
    if (!active) return;
    clearTimeout(wait);
    if (!cancel && !active.play && !active.flight && !active.started) begin();
    const { play, flight, type, started, adjusting, handle } = active;
    active = null;
    buffered = [];
    if (play || flight) return;
    if (navigation.spawn) {
      navigation.endAim(cancel);
      editor.endGesture('empty');
      return;
    }
    if (type === 'touch' || cancel) {
      cursor.inside = false;
      aimGuide.hidden = true;
    }
    if (handle) {
      const tap = !cancel && editor.handles.drag?.moved === false;
      editor.endGesture(editor.handles.finish(cancel));
      if (tap) editor.handles.adjust(handle);
      return;
    }
    if (editor.objects.selection) {
      editor.endGesture('empty');
      if (!cancel) editor.objects.pick(cursor.raycaster.ray);
      return;
    }
    if (brush.mode === 'logic') {
      logic.pointerUp(cancel);
      editor.endGesture(cancel ? 'cancel' : 'commit');
      return;
    }
    if (cancel) {
      if (started) strokes.abort();
      editor.endGesture('cancel');
      return;
    }
    if (!strokes.active) {
      editor.endGesture('empty');
      return;
    }

    const placement = strokes.placement;
    if (placement) {
      const copies = placement.kind === 'stamp';
      const firstPoint = copies && interaction.series === 'points' && !adjusting;
      const reduced = copies && placement.preview.length < placement.requested;
      if (placement.kind === 'imprint' && brush.op === 'sub' && !cursor.onSurface) {
        strokes.abort();
        editor.endGesture('empty');
        return;
      }
      if (type === 'touch' || interaction.confirmPlacement || firstPoint || reduced || adjusting) {
        strokes.park(firstPoint);
        editor.endGesture('empty');
        return;
      }
    }
    strokes.finish();
    if (brush.mode === 'assembly') editor.scheduleStrokePreview();
    editor.endGesture(strokes.changed ? 'commit' : 'empty');
  }

  function capture(event: PointerEvent): void {
    event.stopImmediatePropagation();
    dom.setPointerCapture(event.pointerId);
  }

  function start(event: PointerEvent): void {
    if (editor.objects.busy) { event.stopImmediatePropagation(); return; }
    const handle = event.target instanceof Element
      ? event.target.closest<HTMLElement>('[data-handle]')?.dataset.handle as TransformKind | undefined : undefined;
    const touch = event.pointerType === 'touch';
    const pen = event.pointerType === 'pen';
    if (puppet.isPossessed || navigation.flight) {
      capture(event);
      if (active || puppet.paused) return;
      if (navigation.flight) dom.focus({ preventScroll: true });
    } else {
      const orbit = !!navigation.spawn && navigation.placement === 'view';
      if (event.button !== 0 || event.altKey || (orbit && !touch)) {
        if (active) event.stopImmediatePropagation();
        return;
      }
      if (pen && !pinched && interaction.touchProfile === 'auto') {
        // If the palm arrived before the pen, remove its provisional dab.
        if (active?.type === 'touch') end(true);
        fingers.clear();
        navigating = false;
        if (!interaction.hasPen) {
          interaction.hasPen = true;
          editor.hint('Le Pencil crée. Le doigt déplace la vue.');
          editor.refreshUi();
        }
      }
      capture(event);
      if (touch) {
        if (active && active.type !== 'touch') return;
        fingers.set(event.pointerId, new Vector2(event.clientX, event.clientY));
        if (fingers.size === 2) {
          end(true);
          navigating = pinched = true;
          const [a, b] = fingers.values();
          touchCamera.begin(a, b);
          return;
        }
        if (pinched || fingers.size > 2) return;
        if (!handle && (navigation.spawn ? orbit : interaction.fingerMode === 'view')) {
          viewport.stopOrbit();
          navigating = true;
          return;
        }
      }
      if (active || navigating) return;
      viewport.stopOrbit();
      startSize.set(window.innerWidth, window.innerHeight);
      editor.beginGesture();
    }

    active = {
      id: event.pointerId, type: event.pointerType, start: event,
      last: new Vector2(event.clientX, event.clientY),
      adjusting: !!editor.pendingPlacement, started: false, play: puppet.isPossessed,
      flight: navigation.flight,
    };
    if (active.play || active.flight) return;
    if (navigation.spawn) {
      dom.focus({ preventScroll: true });
      active.started = true;
      navigation.beginAim();
      navigation.aim(event.clientX, event.clientY);
      return;
    }
    if (handle) {
      event.preventDefault();
      active.handle = handle;
      active.started = true;
      cursor.inside = false;
      viewport.syncPreview();
      editor.handles.start(handle, event.clientX, event.clientY);
      return;
    }
    if (!touch) begin();
    else {
      aim(event, active.adjusting);
      wait = window.setTimeout(begin, 90);
    }
  }

  function handleMove(event: PointerEvent): void {
    if (event.target !== dom && !(active?.id === event.pointerId && (active.handle || mouseStroke()))) return;
    const finger = fingers.get(event.pointerId);
    if (finger) {
      const dx = event.clientX - finger.x;
      const dy = event.clientY - finger.y;
      finger.set(event.clientX, event.clientY);
      if (navigating) {
        if (fingers.size === 2) {
          const [a, b] = fingers.values();
          touchCamera.pinch(a, b);
        } else if (fingers.size === 1 && !pinched) {
          touchCamera.drag(dx, dy, !navigation.spawn && interaction.panWithFinger);
        }
        return;
      }
    }
    if (active) {
      if (active.id !== event.pointerId) return;
      if (mouseStroke() && !(event.buttons & 1)) {
        end(false); // No pointerup reached this window. Do not paint the hover.
        return;
      }
      const samples = !active.play && !navigation.active && (continuous() || active.handle === 'rotate')
        ? event.getCoalescedEvents?.() : undefined;
      if (samples?.length) {
        for (const sample of samples) move(sample);
      } else move(event);
    } else if (event.pointerType !== 'touch' && !navigating && !puppet.isPossessed && !navigation.active) aim(event);
  }

  function release(event: PointerEvent): void {
    if (active?.id === event.pointerId) {
      // A capture change does not mean the mouse button was released. Window
      // listeners still own the gesture, including over the palette and dock.
      if (event.type === 'lostpointercapture' && mouseStroke()) return;
      const released = event.type === 'pointerup';
      const selecting = brush.mode === 'assembly' && brush.assembly.subTool === 'select' && !editor.objects.selection;
      const placing = guides.snapToGrid && placementTool() &&
        (event.clientX !== active.last.x || event.clientY !== active.last.y);
      if (released && !active.play && !active.flight && (navigation.spawn || active.handle || continuous() || selecting || placing)) move(event);
      if (event.target !== dom) cursor.inside = false;
      end(!released);
    }
    if (fingers.delete(event.pointerId)) {
      if (!fingers.size) navigating = pinched = false;
      else if (fingers.size === 2) {
        const [a, b] = fingers.values();
        touchCamera.begin(a, b);
      }
    }
  }

  function interrupt(): void {
    end(true);
    navigation.flight?.release();
    fingers.clear();
    navigating = pinched = false;
    cursor.inside = false;
    viewport.syncPreview();
  }

  dom.addEventListener('contextmenu', event => event.preventDefault(), { signal });
  // If the mouse was released outside the window, finish the previous
  // stroke before the next press reaches either the canvas or a control.
  window.addEventListener('pointerdown', event => {
    if (active?.id === event.pointerId && mouseStroke()) end(false);
  }, { capture: true, signal });
  dom.addEventListener('pointerdown', start, { capture: true, signal });
  editor.handles.root.addEventListener('pointerdown', start, { capture: true, signal });
  window.addEventListener('pointermove', handleMove, { capture: true, signal });
  window.addEventListener('pointerup', release, { capture: true, signal });
  window.addEventListener('pointercancel', release, { capture: true, signal });
  dom.addEventListener('lostpointercapture', release, { signal });
  dom.addEventListener('pointerleave', event => {
    if (!active && event.pointerType !== 'touch') {
      cursor.inside = false;
      viewport.syncPreview();
    }
  }, { signal });
  dom.addEventListener('wheel', event => {
    if (navigation.active) {
      if (navigation.flight) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const dy = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? event.deltaY : event.deltaY * 32;
        navigation.flight.advance(-Math.max(-2, Math.min(2, dy * .007)));
      }
      return;
    }
    if (!puppet.isPossessed && (!event.shiftKey || brush.mode === 'logic') && !active) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (puppet.isPossessed) puppet.handleWheel(event.deltaY);
    else if (event.shiftKey) editor.stepRadius(event.deltaY < 0 ? .08 : -.08);
  }, { capture: true, passive: false, signal });

  window.addEventListener('keydown', event => {
    if (event.code === 'Escape' && active && !active.play && !active.flight) interrupt();
    else editorShortcut(editor, event);
  }, { signal });
  window.addEventListener('keyup', event => {
    puppet.handleKeyUp(event);
    navigation.flight?.keyUp(event.code);
  }, { signal });
  window.addEventListener('blur', interrupt, { signal });
  window.addEventListener('resize', () => {
    if (mouseStroke() && Math.abs(startSize.x - window.innerWidth) <= 2 &&
        Math.abs(startSize.y - window.innerHeight) <= 2) return;
    if (active || navigating) interrupt();
  }, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) interrupt(); }, { signal });
  signal.addEventListener('abort', () => clearTimeout(wait), { once: true });
}
