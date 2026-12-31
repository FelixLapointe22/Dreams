import type { DreamsEditorController } from '../editor/editorController';
import type { Vector2 } from 'three';
import { byId, pressed } from './controls';

/** A stick owns only its own pointer. The other hand remains free to look around. */
export function bindStick(stick: HTMLElement, target: () => Vector2 | undefined): () => void {
  const thumb = stick.firstElementChild as HTMLElement;
  let pointer: number | null = null;
  let x = 0, y = 0, reach = 1;

  function center(): void {
    pointer = null;
    target()?.set(0, 0);
    thumb.style.transform = '';
  }

  function move(event: PointerEvent): void {
    if (event.pointerId !== pointer) return;
    const dx = event.clientX - x, dy = event.clientY - y;
    const distance = Math.hypot(dx, dy);
    const scale = Math.min(1, reach / Math.max(1, distance));
    thumb.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;
    const speed = Math.max(0, Math.min(1, (distance / reach - .12) / .88));
    target()?.set(dx, -dy).setLength(speed);
  }

  stick.onpointerdown = event => {
    if (pointer !== null || !target()) return;
    const bounds = stick.getBoundingClientRect();
    x = bounds.left + bounds.width / 2;
    y = bounds.top + bounds.height / 2;
    reach = (bounds.width - thumb.clientWidth) / 2;
    pointer = event.pointerId;
    stick.setPointerCapture(pointer);
    move(event);
  };
  stick.onpointermove = move;
  stick.onpointerup = stick.onpointercancel = stick.onlostpointercapture = event => {
    if (event.pointerId === pointer) center();
  };
  return center;
}

export function bindPlayControls(editor: DreamsEditorController): () => void {
  const { puppet, signal } = editor;
  const center = bindStick(byId('play-stick'), () => puppet.paused ? undefined : puppet.stick);
  const enable = byId('play-touch');
  enable.onclick = () => {
    editor.interaction.chooseProfile('tablet');
    editor.refreshUi();
  };
  byId('play-away').onclick = () => puppet.handleWheel(1);
  byId('play-closer').onclick = () => puppet.handleWheel(-1);
  const jump = byId('play-jump');
  const run = byId('play-run');
  const menu = byId('pause-menu');
  const banner = byId('play-hud-banner');

  function pause(paused: boolean): void {
    if (!puppet.isPossessed || puppet.paused === paused) return;
    center();
    editor.releasePointers?.();
    puppet.releaseInput();
    puppet.paused = paused;
    if (paused) editor.logic.audio.stop();
    editor.refreshUi();
  }

  jump.onpointerdown = event => {
    if (event.pointerType === 'touch' || event.button === 0) puppet.triggerJump();
  };
  jump.onclick = event => {
    if (event.detail === 0 && !event.pointerType) puppet.triggerJump();
  };
  run.onclick = () => {
    puppet.running = !puppet.running;
    pressed(run, puppet.running);
  };
  byId('play-reset').onclick = () => puppet.respawn();
  byId('play-pause').onclick = () => pause(true);
  puppet.onPauseToggle = () => pause(!puppet.paused);
  byId('play-resume').onclick = () => pause(false);
  byId('play-return').onclick = () => {
    puppet.respawn();
    pause(false);
  };
  byId('play-swap').onclick = () => {
    const swapped = banner.classList.toggle('swapped');
    pressed(byId('play-swap'), swapped);
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); }, { signal });
  window.addEventListener('blur', () => pause(true), { signal });
  window.addEventListener('pagehide', () => pause(true), { signal });
  return () => {
    if (!puppet.isPossessed) center();
    enable.hidden = !editor.interaction.hasTouch || editor.interaction.tablet;
    byId('play-swap').hidden = !editor.interaction.tablet;
    banner.classList.toggle('paused', puppet.paused);
    byId('play-pause').hidden = puppet.paused;
    menu.hidden = !puppet.paused;
    pressed(run, puppet.running);
  };
}
