import { Vector2, Vector3 } from 'three';
import type { DreamsEditorController } from './editorController.ts';
import { editorShortcut } from './editorShortcuts.ts';
import { MIN_PEN_PRESSURE, motionSamples, pressureAt, pressureCurve } from './tools/inputSamples.ts';
import { TouchSequence } from './tools/touchSequence.ts';
import { effectiveRadius, sculptRadius } from './tools/brushGeometry.ts';
import { zoneValues } from './tools/zone.ts';
import type { StrokeTool } from './tools/strokeTool.ts';
import type { TransformKind } from './tools/cloneTransform.ts';
import type { EditorViewport } from './viewport/editorViewport.ts';
import type { FreeCamera } from './viewport/freeCamera.ts';
import { TouchCamera } from './viewport/touchCamera.ts';

interface Press {
  id: number;
  type: string;
  start: PointerEvent;
  curve: number;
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
  const fingers = new TouchSequence();
  let active: Press | null = null;
  let wait = 0;
  let buffered: PointerEvent[] = [];
  const startSize = new Vector2();
  const detailing = () => brush.mode === 'sculpt' && brush.detailLevel !== undefined;
  const zone = () => brush.mode === 'coat' && brush.zone.active;
  const continuous = () => zone() || brush.mode === 'paint' || detailing() || (brush.mode === 'sculpt' && brush.application === 'smear');
  const mouseStroke = () => active?.type === 'mouse' && !active.play && strokes.active &&
    (continuous() || strokes.movingClones);
  const placementTool = () => brush.mode === 'sculpt' && !detailing() && brush.application === 'stamp'
    || brush.mode === 'assembly' && !editor.objects.selection && brush.assembly.subTool === 'stamp';

  function pressure(event: PointerEvent): number {
    if (!active) return 1;
    // Some pens report zero on initial contact. Start light instead of
    // leaving a full-height blob before the first pressure sample arrives.
    const initial = brush.mode === 'sculpt' ? MIN_PEN_PRESSURE : 1;
    return pressureAt(event.pressure, active.curve, event.type === 'pointerdown' ? initial : viewport.pressure);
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
    if (!strokes.detailStroke && !strokes.dragSurface && strokes.placement?.kind !== 'imprint') editor.scheduleStrokePreview(!!strokes.paintPreview);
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
      const expanded = event.pointerType === 'touch' || interaction.tablet && event.pointerType === 'pen';
      logic.pointerDown(cursor.raycaster, cursor.position, event.shiftKey || interaction.logicPlane === 'view', expanded);
    } else if (active.adjusting) {
      viewport.anchor = null;
      viewport.pressure = pressure(event);
      strokes.resume(cursor, pressure(event));
      viewport.syncPreview();
      preview();
    } else if (zone() && !Object.keys(zoneValues(brush, [0,0,0])).length) {
      editor.hint('Choisissez une propriété à modifier');
    } else if (zone() && cursor.zoneHit?.blocked) {
      editor.hint(cursor.zoneHit.label);
    } else if (zone() && cursor.zoneHit?.paint !== undefined && brush.zone.mask !== 'all') {
      editor.hint('Choisissez Partout pour retoucher un trait peint.');
    } else if (!zone() && brush.mode === 'coat' && !Object.values(brush.coatChannels).some(Boolean)) {
      editor.onMessage?.('Choisissez au moins une propriété.');
    } else if (!zone() && brush.mode === 'coat' && cursor.onClone && !brush.coatChannels.applyTint) {
      editor.hint('Seule la teinte peut être appliquée à un objet.');
    } else if (brush.mode === 'paint' && guides.surfaceSnap && !cursor.onSurface) {
      editor.hint('Aucune surface ici. Choisissez Air pour peindre dans le vide.');
    } else if (detailing() && (!cursor.onSurface || cursor.onClone)) {
      editor.hint(cursor.onClone ? 'Ouvrez « Modifier » pour ajuster les formes d’un objet.' : 'Visez une surface sculptée.');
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
    // A released Pencil reports zero pressure. Keep the last in-contact force.
    const to = event.type === 'pointerup' ? from : pressure(event);
    const path = strokes.sculptPath;
    const scale = path ? Math.min(brush.form.scaleX, brush.form.scaleY, brush.form.scaleZ) : 1;
    const lightest = Math.min(from, to);
    const radius = detailing() ? brush.radius : scale * (brush.mode === 'sculpt' ? sculptRadius(brush, lightest, cursor.onSurface) :
      effectiveRadius(brush.mode, brush.radius, lightest));
    const depth = Math.max(camera.near, camera.position.distanceTo(cursor.position));
    const pixels = radius * camera.projectionMatrix.elements[5] * rect.height / (2 * depth);
    // Half a projected radius, bounded to avoid excessive raycasts on a
    // window-sized jump. StrokeTool still enforces world-space spacing.
    const fine = brush.mode === 'sculpt' ? radius < .08 : brush.radius < .08;
    const step = Math.max(fine ? .25 : 2, Math.min(10, pixels * .5));
    const count = Math.min(fine ? 512 : 64, Math.ceil(distance / step));
    // A ray can jump from a silhouette to a distant floor in one pixel.
    // Do not weave a straight strip of matter across that depth change.
    const previous = (path || zone() || brush.mode === 'paint' && guides.surfaceSnap) && cursor.position.clone();
    const maxSpan = Math.max(2 * radius, 6 * distance / count * radius / pixels);
    for (let i = 1; i <= count; i++) {
      const t = i / count;
      const x = last.x + (event.clientX - last.x) * t;
      const y = last.y + (event.clientY - last.y) * t;
      cursor.update(x, y, rect, camera, viewport.controls.target, strokes);
      if (previous) {
        if (previous.distanceTo(cursor.position) > maxSpan) strokes.breakRibbon();
        previous.copy(cursor.position);
      }
      if (brush.mode === 'paint' && guides.surfaceSnap && !cursor.onSurface) strokes.breakRibbon();
      else if (brush.mode === 'sculpt' && brush.op === 'sub' && !cursor.onSurface) strokes.breakRibbon();
      else if (strokes.move(cursor, from + (to - from) * t)) preview();
    }
    viewport.strokeFrame = path?.orientation;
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
    const threshold = active.type !== 'pen' ? 2 :
      event.type === 'pointerup' ? 1e-7 : brush.radius < .08 ? .5 : 2;
    if (strokes.active && brush.mode !== 'assembly' && distance < threshold) {
      if (active.type === 'pen' && pressure(event) !== viewport.pressure) {
        viewport.pressure = pressure(event);
        if (strokes.placement?.kind === 'imprint') {
          viewport.pressure = Math.max(strokes.placement.pressure, viewport.pressure);
          strokes.aimImprint(cursor, viewport.pressure);
        } else if (brush.mode === 'sculpt' && (brush.op === 'add' || cursor.onSurface)) {
          strokes.press(viewport.pressure);
        }
        viewport.syncPreview();
      }
      return;
    }
    if (strokes.active && continuous()) draw(last, event, distance);
    else {
      aim(event, true);
      if (brush.mode === 'logic') logic.pointerMove(cursor.raycaster.ray, cursor.position);
      else if (strokes.placement?.kind === 'imprint') strokes.aimImprint(cursor, pressure(event));
      else if (!zone() && brush.mode === 'coat' && cursor.onClone && !brush.coatChannels.applyTint) return;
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
    if (type === 'touch' || type === 'pen' && logic.testing || cancel) {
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
    // The final pen coordinate can be closer to the previous sample than
    // the normal dab spacing. Close that segment, without duplicating taps
    // or bridging a gap in a snapped surface. Shaped paths close themselves.
    if (type === 'pen' && continuous() && !strokes.sculptPath &&
        (cursor.onSurface || (brush.mode === 'paint' ? !guides.surfaceSnap : brush.op === 'add'))) {
      if (strokes.move(cursor, viewport.pressure, true)) preview();
    }
    if (zone() && strokes.active && !strokes.changed && !brush.zone.comb && !cursor.zoneHit?.blocked)
      editor.hint('Zone trop fine ici · Essayez Détail → Affiner');
    const detail = strokes.detailStroke;
    strokes.finish();
    if (brush.mode === 'assembly') editor.scheduleStrokePreview();
    editor.endGesture(strokes.changed ? 'commit' : 'empty');
    if (detail?.samples.length) void editor.objects.applyDetail(detail);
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
    // Mouse drags go straight to OrbitControls. The pen cannot edit or
    // interfere with a finger navigating while the tools are hidden.
    if (editor.interfaceHidden && !touch) {
      if (pen || fingers.navigating) event.stopImmediatePropagation();
      return;
    }
    if (puppet.isPossessed || navigation.flight) {
      capture(event);
      if (active || puppet.paused) return;
      if (navigation.flight) dom.focus({ preventScroll: true });
    } else {
      const orbit = !!navigation.spawn && navigation.placement === 'view';
      if (event.button !== 0 || event.altKey || (orbit && !touch)) {
        if (active || fingers.navigating) event.stopImmediatePropagation();
        return;
      }
      if (pen && (!active || active.type === 'touch') &&
          (interaction.tablet || interaction.touchProfile !== 'draw')) {
        // Release provisional work before picking. Existing fingers have
        // no owner until lifted, even when the pen interrupts a pinch.
        if (active) end(true);
        fingers.clear();
        if (!interaction.hasPen) {
          interaction.hasPen = true;
          if (interaction.hasTouch && interaction.fingerMode === 'view') {
            editor.hint('Le Pencil crée. Le doigt déplace la vue.');
          }
          editor.refreshUi();
        }
      }
      capture(event);
      if (touch) {
        if (active && active.type !== 'touch') return;
        const camera = editor.interfaceHidden || !handle && (navigation.spawn ? orbit : interaction.fingerMode === 'view');
        const action = fingers.down(event.pointerId, event.clientX, event.clientY, camera);
        if (action === 'pinch') {
          end(true);
          touchCamera.begin(...fingers.pair);
          return;
        }
        if (action !== 'tool') {
          viewport.stopOrbit();
          cursor.inside = false;
          viewport.syncPreview();
          return;
        }
      }
      if (active || fingers.navigating) return;
      viewport.stopOrbit();
      startSize.set(window.innerWidth, window.innerHeight);
      editor.beginGesture();
    }

    active = {
      id: event.pointerId, type: event.pointerType, start: event, curve: pressureCurve(interaction, event.pointerType),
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
    if (event.pointerType === 'touch' && !active?.play && !active?.flight) {
      const motion = fingers.move(event.pointerId, event.clientX, event.clientY);
      if (motion === 'pinch') touchCamera.pinch(...fingers.pair);
      else if (typeof motion === 'object') touchCamera.drag(motion.dx, motion.dy, !navigation.spawn && interaction.panWithFinger);
      if (motion !== 'tool') return;
    }
    if (active) {
      if (active.id !== event.pointerId) return;
      if (mouseStroke() && !(event.buttons & 1)) {
        end(false); // No pointerup reached this window. Do not paint the hover.
        return;
      }
      if (!active.play && !navigation.active && (continuous() || active.handle === 'rotate' || active.type === 'pen')) {
        for (const sample of motionSamples(event)) move(sample);
      } else move(event);
    } else if (!editor.interfaceHidden && event.pointerType !== 'touch' && !fingers.navigating && !puppet.isPossessed && !navigation.active &&
        !(logic.testing && event.pointerType === 'pen')) aim(event);
  }

  function release(event: PointerEvent): void {
    if (active?.id === event.pointerId) {
      // A capture change does not mean the mouse button was released. Window
      // listeners still own the gesture, including over the palette and dock.
      if (event.type === 'lostpointercapture' && mouseStroke()) return;
      const released = event.type === 'pointerup';
      const selecting = brush.mode === 'assembly' && brush.assembly.subTool === 'select' && !editor.objects.selection;
      const moved = event.clientX !== active.last.x || event.clientY !== active.last.y;
      const endpoint = moved && (placementTool() || brush.mode === 'logic' || active.type === 'pen');
      if (released && !active.play && !active.flight && (navigation.spawn || active.handle || continuous() || selecting || endpoint)) move(event);
      if (event.target !== dom) cursor.inside = false;
      end(!released);
    }
    if (event.pointerType === 'touch') fingers.up(event.pointerId, event.type !== 'pointerup');
  }

  function interrupt(): void {
    end(true);
    navigation.flight?.release();
    if (fingers.navigating) viewport.stopOrbit();
    fingers.clear();
    aimGuide.hidden = true;
    cursor.inside = false;
    viewport.syncPreview();
  }

  editor.releasePointers = interrupt;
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
    if (editor.interfaceHidden) return;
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
    else if (active && !event.ctrlKey && brush.form.followStroke) {
      const delta = event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? .5 : 12);
      editor.turnRibbon(Math.max(-30, Math.min(30, -delta)));
    }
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
  window.addEventListener('pagehide', interrupt, { signal });
  window.addEventListener('resize', () => {
    if (mouseStroke() && Math.abs(startSize.x - window.innerWidth) <= 2 &&
        Math.abs(startSize.y - window.innerHeight) <= 2) return;
    if (active || fingers.navigating) interrupt();
  }, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) interrupt(); }, { signal });
  signal.addEventListener('abort', () => clearTimeout(wait), { once: true });
}
