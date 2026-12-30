import { Vector2 } from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { standardPad, type PadList } from '../gamepads.ts';
import type { FreeCamera } from './freeCamera.ts';

const DEAD_ZONE = .14;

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
  private armed = false;

  /** A stick still held when the game or a dialog closes must return to rest
   * first, so the restored view does not drift away. */
  suspend(flight?: FreeCamera): void {
    this.armed = false;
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
    const { move, look } = this;
    readStick(move, pad.axes[0], pad.axes[1]);
    readStick(look, pad.axes[2], pad.axes[3]);
    const triggers = readTrigger(pad.buttons[7]) - readTrigger(pad.buttons[6]);
    const resting = !move.lengthSq() && !look.lengthSq() && !triggers;
    if (!this.armed) {
      this.armed = resting;
      return;
    }
    const step = Math.min(.05, dt);
    if (flight) {
      flight.pad.set(move.x, triggers, -move.y);
      if (look.lengthSq()) flight.turn(look.x * step * 500, look.y * step * 400);
      return;
    }
    if (resting) return;
    // Same directions and speeds as the third-person camera in the game.
    if (look.x) controls.rotateLeft(look.x * step * 2.6);
    if (look.y) controls.rotateUp(look.y * step * 2);
    if (triggers) controls.dollyIn(Math.exp(-triggers * step * 1.6));
    if (move.lengthSq()) {
      const pixels = (controls.domElement as HTMLElement).clientHeight * step * .8;
      controls.pan(-move.x * pixels, -move.y * pixels);
    }
  }
}
