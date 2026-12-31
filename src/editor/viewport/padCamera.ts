import { Vector2 } from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DEAD_ZONE, standardPad, type PadList } from '../gamepads.ts';
import type { FreeCamera } from './freeCamera.ts';

/** Radial, so a diagonal starts as smoothly as a straight line. */
function readStick(out: Vector2, x = 0, y = 0): void {
  const length = out.set(x, y).length();
  if (length > DEAD_ZONE) out.setLength(Math.min(1, (length - DEAD_ZONE) / (1 - DEAD_ZONE)));
  else out.set(0, 0);
}

function readTrigger(button?: GamepadButton): number {
  const value = button?.value || Number(!!button?.pressed);
  return value > DEAD_ZONE ? Math.min(1, (value - DEAD_ZONE) / (1 - DEAD_ZONE)) : 0;
}

/** In the editor, a gamepad moves the view and nothing else. It never reads
 * the face buttons, aims a tool or touches the project. */
export class PadCamera {
  private readonly move = new Vector2();
  private readonly look = new Vector2();
  private readonly ready = { move: false, look: false, zoom: false };
  private flight?: FreeCamera;

  /** A stick still held when the game, a flight or a dialog closes must return
   * to rest first, so the restored view does not drift away. Each control waits
   * on its own: a worn stick that never centres cannot lock the others. */
  suspend(flight?: FreeCamera): void {
    this.ready.move = this.ready.look = this.ready.zoom = false;
    flight?.pad.set(0, 0, 0);
  }

  update(
    dt: number, pads: PadList, controls: OrbitControls, flight?: FreeCamera,
  ): void {
    // Other layouts may rest a trigger axis at −1, which would spin the view.
    const pad = standardPad(pads);
    if (!pad) {
      this.suspend(flight);
      return;
    }
    // The same stick walks in flight and pans in orbit. Never carry it over.
    if (flight !== this.flight) this.suspend(flight);
    this.flight = flight;
    const { move, look, ready } = this;
    readStick(move, pad.axes[0], pad.axes[1]);
    readStick(look, pad.axes[2], pad.axes[3]);
    const inward = readTrigger(pad.buttons[7]);
    const outward = readTrigger(pad.buttons[6]);
    let zoom = inward - outward;
    if (!ready.move) {
      ready.move = !move.lengthSq();
      move.set(0, 0);
    }
    if (!ready.look) {
      ready.look = !look.lengthSq();
      look.set(0, 0);
    }
    if (!ready.zoom) {
      ready.zoom = !inward && !outward;
      zoom = 0;
    }
    const step = Math.min(.05, dt);
    if (flight) {
      flight.pad.set(move.x, zoom, -move.y);
      if (look.lengthSq()) flight.turn(look.x * step * 500, look.y * step * 400);
      return;
    }
    // Same directions and speeds as the third-person camera in the game.
    if (look.x) controls.rotateLeft(look.x * step * 2.6);
    if (look.y) controls.rotateUp(look.y * step * 2);
    if (zoom) controls.dollyIn(Math.exp(-zoom * step * 1.6));
    if (move.lengthSq()) {
      const pixels = (controls.domElement as HTMLElement).clientHeight * step * .8;
      controls.pan(-move.x * pixels, -move.y * pixels);
    }
  }
}
